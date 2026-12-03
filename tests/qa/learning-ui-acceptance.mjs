import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startLearningSession,lessonRef,ipc,pickArchive,allAttempts } from './learning-session.mjs';
import { courseFixture,courseCases,ids,names } from './learning-fixture.mjs';
import { auditLayout } from '../ui/layout-audit.mjs';

export const nav=(page,name)=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true});
export const heading=(page,name)=>page.getByRole('heading',{name,exact:true});
export const command=(page,name)=>page.getByRole('button',{name,exact:true});
const panel=(page,name)=>page.locator('.px-panel').filter({has:heading(page,name)});
const block=(page,id)=>page.locator('[data-block-id="'+id+'"]');
export async function goLibrary(page){
  await nav(page,'Library').click();await heading(page,'Library').waitFor();
  await command(page,'Import course').waitFor();
}
export async function openCourse(page,title){
  await command(page,title).click();await heading(page,title).waitFor();await heading(page,'Curriculum').waitFor();
}
export async function lessonReady(page,title){
  await heading(page,title).waitFor();await page.getByRole('article',{name:'Lesson content'}).waitFor();
  await heading(page,'Core Tasks').waitFor();
}
export async function openLesson(page,title){
  await command(page,title).click();await lessonReady(page,title);
}
export async function uiImport(s,bytes,filename,notice){
  const path=join(s.dir,filename+'.praxis-course');await writeFile(path,bytes);
  await pickArchive(s.app,path);await command(s.page,'Import course').click();
  await s.page.getByText(notice,{exact:false}).first().waitFor();
}
async function selectAnswers(scope,questions,wrong=[]){
  for(const q of questions){
    const radio=scope.getByRole('group',{name:q.prompt,exact:true}).getByRole('radio',{name:q.choices.find(c=>c.id===(wrong.includes(q.id)?'b':'a')).text,exact:true});
    await radio.check();assert.equal(await radio.isChecked(),true);
  }
}
export async function waitUnbusy(page){await nav(page,'Library').waitFor();await page.waitForFunction(()=>!document.querySelector('nav[aria-label="Main navigation"] button:disabled'));}
export async function runLearningUI(){
  const output=process.env.PRAXIS_QA_LEARNING_OUTPUT??'qa-output/learning';
  let s;const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local-unrecorded',harnessSha:process.env.GITHUB_SHA??'local-unrecorded',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],captures:[],errors:[]};
  const check=async(name,fn)=>{await fn();report.scenarios.push(name);console.log('READER PASS '+name);};
  const capture=async(name,width=1024,zoom=1)=>{
    const page=s.page;await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
    const win=await s.app.browserWindow(page);await win.evaluate((w,{width,zoom})=>{w.webContents.setZoomFactor(zoom);w.setContentSize(width,760);},{width,zoom});
    await page.waitForFunction(({width,zoom})=>Math.abs(innerWidth-width/zoom)<=2,{width,zoom});
    await page.evaluate(()=>scrollTo(0,0));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const layout=await page.evaluate(auditLayout);
    const file=join(output,name);
    if(zoom===1)await page.screenshot({path:file+'.png',fullPage:!name.includes('long'),animations:'disabled',scale:'css'});
    else{
      const data=await win.evaluate(async w=>(await w.webContents.capturePage()).toPNG().toString('base64'));
      const png=Buffer.from(data,'base64');assert.ok(png.readUInt32BE(16)>=width/zoom-2,'native zoom screenshot size');
      await writeFile(file+'.png',png);
    }
    await writeFile(file+'.json',JSON.stringify(layout,null,2));report.captures.push({name,errors:layout.counts.errors,warnings:layout.counts.warnings});
    assert.equal(layout.counts.errors,0,name+' layout errors: '+JSON.stringify(layout.issues));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),name+' document overflow');
  };
  try{
    s=await startLearningSession({output});const call=(method,...args)=>ipc(s.page,method,...args);
    const fixtures=courseCases(),original=courseFixture(),authored=original.lessons[0],ref=lessonRef();
    await check('actual Library import diagnostics, valid course and duplicate',async()=>{
      await goLibrary(s.page);await uiImport(s,fixtures.traversal,'bad','Course could not be imported.');
      await s.page.getByText('Import diagnostics',{exact:true}).click();
      assert.equal((await call('listCourses')).items.length,0);
      await uiImport(s,fixtures.valid,'good','Course imported.');
      await command(s.page,names.course).waitFor();
      await uiImport(s,fixtures.valid,'duplicate','This course revision is already installed.');
      assert.equal((await call('listCourses')).items.length,1);
      await nav(s.page,'Home').click();await heading(s.page,'Home').waitFor();await goLibrary(s.page);
      await capture('library-light-1024');
      await openCourse(s.page,names.course);
      assert.equal(await command(s.page,names.first).count(),1);assert.equal(await command(s.page,names.second).count(),1);
      await openLesson(s.page,names.first);await waitUnbusy(s.page);
      await capture('reader-light-1024');
    });
    await check('native semantic blocks and keyboard self-check',async()=>{
      const page=s.page;
      assert.equal(await page.getByRole('article',{name:'Lesson content'}).locator('[data-block-id]').count(),5);
      await heading(page,'Invariant and strategy').waitFor();assert.match(await block(page,'code').innerText(),/return -1/);
      await block(page,'diagram').getByRole('img',{name:/Diagram/}).waitFor();
      await block(page,'diagram').getByText('Diagram text alternative',{exact:true}).click();
      await block(page,'diagram').getByText('Candidate range',{exact:true}).last().waitFor();
      assert.equal(await command(page,'Start Final Assessment').count(),0);
      await page.getByText('Complete all Core Tasks to unlock the Final Assessment.',{exact:true}).waitFor();
      assert.equal(await page.getByText('QA feedback:',{exact:false}).count(),0,'feedback disclosed before submission');
      const quiz=block(page,ids.practice),radio=quiz.getByRole('radio',{name:authored.blocks[4].question.choices[0].text,exact:true});
      await radio.focus();await page.keyboard.press('Space');assert.equal(await radio.isChecked(),true);
      await command(page,'Check answer').click();await quiz.getByText('Passed · 100% (1/1)',{exact:true}).waitFor();
      assert.equal((await call('getLesson',ref)).progress.finalEligible,false);
    });
    await check('Core task fail/retry/pass unlocks final; final critical fail then pass',async()=>{
      const page=s.page,core=panel(page,'Core Tasks'),final=panel(page,'Final Assessment');
      await core.getByRole('button',{name:'Start task',exact:true}).click();
      await selectAnswers(core,authored.tasks[0].questions,['core-q']);await core.getByRole('button',{name:'Submit answers',exact:true}).click();
      await core.getByText('Not passed · 0% (0/1)',{exact:true}).waitFor();
      assert.equal(await command(page,'Start Final Assessment').count(),0);
      await core.getByRole('button',{name:'Retry',exact:true}).click();
      await selectAnswers(core,authored.tasks[0].questions);await core.getByRole('button',{name:'Submit answers',exact:true}).click();
      await core.getByText('Passed · 100% (1/1)',{exact:true}).waitFor();await final.getByRole('button',{name:'Start Final Assessment',exact:true}).click();
      await selectAnswers(final,authored.finalAssessment.questions,['final-critical']);
      await final.getByRole('button',{name:'Submit answers',exact:true}).click();await final.getByText('Not passed · 80% (4/5)',{exact:true}).waitFor();
      assert.equal((await call('getLesson',ref)).progress.completed,false);
      await final.getByRole('button',{name:'Retry',exact:true}).click();await selectAnswers(final,authored.finalAssessment.questions,['final-5']);
      await final.getByRole('button',{name:'Submit answers',exact:true}).click();await final.getByText('Passed · 80% (4/5)',{exact:true}).waitFor();
      await panel(page,'Results').getByText('Completed',{exact:true}).waitFor();
      assert.equal((await call('getLesson',ref)).progress.fullCompletion,false);
    });
    await check('Advanced task and historical attempts derive Full Completion',async()=>{
      const page=s.page,advanced=panel(page,'Advanced Tasks');
      await advanced.getByRole('button',{name:'Start task',exact:true}).click();await selectAnswers(advanced,authored.tasks[1].questions);
      await advanced.getByRole('button',{name:'Submit answers',exact:true}).click();await advanced.getByText('Passed · 100% (1/1)',{exact:true}).waitFor();
      await panel(page,'Results').getByText('Full Completion',{exact:true}).waitFor();
      await command(page,'Attempt history').click();await panel(page,'Results').getByText(/Final Assessment · Not passed · 80%/).waitFor();
      assert.equal((await allAttempts(page,ref)).length,6);
      await waitUnbusy(page);await command(page,'Next lesson').click();await lessonReady(page,names.second);
      assert.equal(await command(page,'Next lesson').isDisabled(),true);
      assert.equal((await call('getLesson',lessonRef(ids.course,ids.r1,ids.second))).progress.completed,false);
      await waitUnbusy(page);await command(page,'Previous lesson').click();await lessonReady(page,names.first);
      await panel(page,'Results').getByText('Full Completion',{exact:true}).waitFor();
    });
    await check('long mixed Reader, keyboard outline, zoom and durable resume',async()=>{
      await waitUnbusy(s.page);await command(s.page,'Back to library').click();await heading(s.page,'Library').waitFor();
      await uiImport(s,fixtures.long,'long','Course imported.');
      await openCourse(s.page,names.long);await openLesson(s.page,names.first);await waitUnbusy(s.page);
      const page=s.page,longRef=lessonRef(ids.long);
      assert.equal(await page.getByRole('article',{name:'Lesson content'}).locator('[data-block-id]').count(),125);
      await capture('reader-long-light-1024');
      await capture('reader-long-zoom150',960,1.5);
      const outline=page.getByRole('combobox',{name:'Reading outline',exact:true});
      await outline.focus();await page.keyboard.press('End'); // Native select keyboard interaction.
      await outline.selectOption('h-30');
      await page.waitForFunction(async ref=>(await window.praxis.getLesson(ref)).anchor?.blockId==='h-30',longRef);
      assert.ok(await block(page,'h-30').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=-2&&r.top<innerHeight;}));
      await waitUnbusy(page);await nav(page,'Home').click();await command(page,'Continue studying').waitFor();
      await s.restart();await command(s.page,'Continue studying').waitFor();
      await command(s.page,'Continue studying').click();await lessonReady(s.page,names.first);
      await s.page.waitForFunction(async ref=>(await window.praxis.getLesson(ref)).anchor?.blockId==='h-30',longRef);
      assert.ok(await block(s.page,'h-30').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=-2&&r.top<innerHeight;}),'saved anchor not restored in viewport');
      await waitUnbusy(s.page);await command(s.page,'Focus reading').click();await command(s.page,'Show study controls').waitFor();
      await command(s.page,'Show study controls').click();await heading(s.page,'Overview').waitFor();
    });
    assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
    console.log('PRAXIS_LEARNING_UI_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length,captures:report.captures.length}));
  }catch(error){report.errors.push(String(error));throw error;}
  finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'ui.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
}
if(process.argv[1]&&process.argv[1].replaceAll('\\','/').endsWith('/learning-ui-acceptance.mjs'))await runLearningUI();
