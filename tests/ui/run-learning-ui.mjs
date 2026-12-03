import assert from 'node:assert/strict';
import { mkdir,writeFile,readFile,readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { auditLayout } from './layout-audit.mjs';
import { startLearningSession,pickArchive,ipc,assertPublicLesson } from '../qa/learning-session.mjs';
import { courseFixture,courseCases,ids,names } from '../qa/learning-fixture.mjs';
const output='qa-output/learning-ui';
await mkdir(output,{recursive:true});
const report={screens:[],scenarios:[],errors:[],performance:{}};
let session,page;
const button=name=>page.getByRole('button',{name,exact:true});
const heading=name=>page.getByRole('heading',{name,exact:true});
const check=async(name,fn)=>{await fn();report.scenarios.push(name);console.log('LEARNING UI PASS '+name);};
const ready=async()=>{await page.evaluate(()=>document.fonts.ready.then(()=>undefined));await page.emulateMedia({reducedMotion:'reduce'});};
async function capture(name,width=1024,height=760){
  const window=await session.app.browserWindow(page);
  await window.evaluate((w,{width,height})=>w.setContentSize(width,height),{width,height});
  await page.setViewportSize({width,height});
  await ready();
  await page.waitForFunction(width=>innerWidth===width,width);
  const a=await page.evaluate(auditLayout);
  await page.screenshot({path:join(output,name+'.png'),animations:'disabled',scale:'css'});
  report.screens.push({name,...a});
  await writeFile(join(output,name+'.json'),JSON.stringify(a,null,2));
  assert.equal(a.counts.errors,0,name+' '+JSON.stringify(a.issues));
}
const region=title=>page.getByRole('region',{name:title,exact:true});
async function openCourse(title=names.course){await button(title).click();await heading(title).waitFor();}
async function openFirst(){await button(names.first).click();await heading(names.first).waitFor();await page.getByRole('article',{name:'Lesson content'}).waitFor();await ready();}
async function importArchive(name,data){const path=join(session.dir,name+'.praxis-course');await writeFile(path,data);await pickArchive(session.app,path);await button('Import course').click();}
async function answer(activity,question,choice){
  const group=activity.getByRole('group',{name:question,exact:true});
  await group.getByRole('radio',{name:choice,exact:true}).check();
}
const fixture=courseFixture(),first=fixture.lessons[0],core=first.tasks.find(t=>t.kind==='core'),advanced=first.tasks.find(t=>t.kind==='advanced'),final=first.finalAssessment;
try{
  session=await startLearningSession({output});page=session.page;
  await ready();await heading('Your library is empty').waitFor();
  await check('Library lazy chunks are not initial HTML dependencies',async()=>{
    const names=await readdir('dist/renderer/assets'),chunks=names.filter(n=>/^(reader|library)-[\w-]+\.js$/.test(n));
    assert.equal(chunks.length,2,JSON.stringify(names));
    const html=await readFile('dist/renderer/index.html','utf8');
    assert.ok(chunks.every(n=>!html.includes(n)));
    report.performance.lazyChunks=chunks;
  });
  await check('real native import, cancellation and rejection',async()=>{
    await button('Library').click();await heading('Library').waitFor();await button('Import course').waitFor();await heading('Your library is empty').waitFor();
    await pickArchive(session.app,null);await button('Import course').click();await page.getByText('Import cancelled.',{exact:true}).waitFor();
    await importArchive('invalid',courseCases().traversal);await page.getByText('Course could not be imported.',{exact:true}).waitFor();
    await page.getByText('Import diagnostics',{exact:true}).waitFor();assert.equal((await ipc(page,'listCourses')).items.length,0);
    await importArchive('valid',fixture.archive);await button(names.course).waitFor();assert.equal((await ipc(page,'listCourses')).items.length,1);await capture('library');
    await importArchive('duplicate',fixture.archive);await page.getByText(/This course revision is already installed/).waitFor();assert.equal((await ipc(page,'listCourses')).items.length,1);
  });
  await check('actual Reader blocks, no answer keys, locked assessment',async()=>{
    await openCourse();await capture('course');const start=performance.now();await openFirst();report.performance.firstReaderMs=performance.now()-start;
    const lesson=await ipc(page,'getLesson',{courseId:ids.course,revisionId:ids.r1,lessonId:ids.first});assertPublicLesson(lesson);
    assert.ok(await page.locator('[data-block-id="code"] pre code').textContent());
    await page.getByRole('img',{name:/Diagram/}).waitFor();
    await page.getByText('Complete all Core Tasks to unlock the Final Assessment.',{exact:true}).waitFor();
    assert.equal(await button('Start Final Assessment').count(),0);
    await capture('reader-overview');
  });
  await check('practice keyboard interaction and actual feedback',async()=>{
    const q=first.blocks.find(b=>b.type==='quiz').question;
    const group=page.getByRole('group',{name:q.prompt,exact:true});
    const radios=group.getByRole('radio');await radios.first().focus();await page.keyboard.press('Space');await page.keyboard.press('ArrowDown');assert.equal(await radios.last().isChecked(),true);await page.keyboard.press('ArrowUp');assert.equal(await radios.first().isChecked(),true);
    await button('Check answer').click();await page.getByText('QA feedback: '+q.choices[0].text,{exact:true}).waitFor();
    const progress=(await ipc(page,'getLesson',{courseId:ids.course,revisionId:ids.r1,lessonId:ids.first})).progress;
    assert.equal(progress.finalEligible,false);assert.equal(progress.completed,false);await capture('practice-feedback');
  });
  await check('Core Task unlocks final; fail, retry and pass via native controls',async()=>{
    const task=region(core.title);await task.getByRole('button',{name:'Start task',exact:true}).click();
    await answer(task,core.questions[0].prompt,core.questions[0].choices[0].text);
    await task.getByRole('button',{name:'Submit answers',exact:true}).click();await button('Start Final Assessment').waitFor();
    const assessment=region(final.title);await button('Start Final Assessment').click();
    for(const [i,q] of final.questions.entries())await answer(assessment,q.prompt,q.choices[i===0?1:0].text);
    await assessment.getByRole('button',{name:'Submit answers',exact:true}).click();
    await assessment.getByText(/Not passed · 80%/).waitFor();await capture('final-critical-fail');
    assert.equal((await ipc(page,'getLesson',{courseId:ids.course,revisionId:ids.r1,lessonId:ids.first})).progress.completed,false);
    await assessment.getByRole('button',{name:'Retry',exact:true}).click();
    for(const q of final.questions)await answer(assessment,q.prompt,q.choices[0].text);
    await assessment.getByRole('button',{name:'Submit answers',exact:true}).click();await assessment.getByText(/Passed · 100%/).waitFor();
    const p=(await ipc(page,'getLesson',{courseId:ids.course,revisionId:ids.r1,lessonId:ids.first})).progress;assert.equal(p.completed,true);assert.equal(p.fullCompletion,false);
    await capture('completed');
  });
  await check('Advanced Task, history and Full Completion',async()=>{
    const task=region(advanced.title);await task.getByRole('button',{name:'Start task',exact:true}).click();await answer(task,advanced.questions[0].prompt,advanced.questions[0].choices[0].text);await task.getByRole('button',{name:'Submit answers',exact:true}).click();
    await page.getByText('Full Completion',{exact:true}).first().waitFor();assert.equal((await ipc(page,'getLesson',{courseId:ids.course,revisionId:ids.r1,lessonId:ids.first})).progress.fullCompletion,true);
    await button('Attempt history').click();await page.getByText(/Final Assessment · Not passed · 80%/).waitFor();await page.getByText(/Final Assessment · Passed · 100%/).waitFor();await capture('full-completion');
  });
  await check('stable outline anchor, navigation and restart resume',async()=>{
    const outline=page.getByRole('combobox',{name:'Reading outline',exact:true});
    await outline.selectOption('code');
    await page.waitForFunction(async()=>{const a=await window.praxis.getResume();return a?.blockId==='code';});
    await button('Home').click();await button('Continue studying').waitFor();
    await session.restart();page=session.page;await button('Continue studying').waitFor();await button('Continue studying').click();await heading(names.first).waitFor();
    await page.getByRole('article',{name:'Lesson content'}).waitFor();
    assert.equal(await page.getByRole('combobox',{name:'Reading outline',exact:true}).inputValue(),'code');
    await button('Next lesson').click();await heading(names.second).waitFor();await button('Previous lesson').click();await heading(names.first).waitFor();
    await page.getByText('Full Completion',{exact:true}).first().waitFor();await button('Back to library').click();await button(names.course).waitFor();
  });
  await check('long mixed Reader at narrow width and 200% text',async()=>{
    await importArchive('long',courseCases().long);await button(names.long).waitFor();await openCourse(names.long);await openFirst();
    assert.equal(await page.locator('[data-block-id]').count(),125);
    await page.getByRole('combobox',{name:'Reading outline',exact:true}).selectOption('h-30');
    await page.waitForFunction(async()=>{const a=await window.praxis.getResume();return a?.blockId==='h-30';});
    await capture('long-reader-narrow',640);
    await button('Settings').click();await page.getByRole('combobox',{name:'Text scale',exact:true}).selectOption('2');
    await page.waitForFunction(async()=>(await window.praxis.getAppearance()).textScale===2);
    await button('Home').click();await button('Continue studying').click();await heading(names.first).waitFor();
    await page.getByRole('article',{name:'Lesson content'}).waitFor();await capture('reader-text-scale-200',640);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true);
  });
  assert.deepEqual(session.errors,[]);assert.deepEqual(session.requests,[]);
  console.log(JSON.stringify({learningUI:'PASS',scenarios:report.scenarios.length,screens:report.screens.length,errors:report.screens.reduce((n,r)=>n+r.counts.errors,0),warnings:report.screens.reduce((n,r)=>n+r.counts.warnings,0),performance:report.performance}));
}finally{await writeFile(join(output,'summary.json'),JSON.stringify(report,null,2));if(session)await session.dispose();}
