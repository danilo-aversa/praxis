import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startLearningSession,ipc } from '../qa/learning-session.mjs';
import { courseFixture,ids,names } from '../qa/learning-fixture.mjs';
import { auditLayout } from './layout-audit.mjs';

// Supplemental UI-owner acceptance. Real Electron, SQLite, IPC and authored fixture.
// The deterministic clock is a host-only QA seam, never a renderer API.
process.env.PRAXIS_QA_CLOCK='1';
const output='qa-output/progression-ui';
await mkdir(output,{recursive:true});
let session,page;
const report={scenarios:[],screens:[]};
const main=()=>page.getByRole('main');
const nav=name=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true});
const tab=name=>page.getByRole('navigation',{name:'Profile sections'}).getByRole('button',{name,exact:true});
const button=(name,root=main())=>root.getByRole('button',{name,exact:true});
const field=(name,root=main())=>root.getByLabel(name,{exact:true});
const heading=name=>main().getByRole('heading',{name,exact:true});
const call=(method,...args)=>ipc(page,method,...args);
const check=async(name,fn)=>{console.log('PROGRESSION UX START '+name);await fn();report.scenarios.push(name);console.log('PROGRESSION UX PASS '+name);};
const epoch=Date.UTC(2026,11,1,10);
const clock=days=>writeFile(join(session.dir,'bootstrap','qa-clock-ms.txt'),String(epoch+days*86400000));
const capture=async(name,width=1024,scale=1)=>{
  const w=await session.app.browserWindow(page);await w.evaluate((win,n)=>win.setContentSize(n,760),width);
  await page.setViewportSize({width,height:760});await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  await page.waitForFunction(width=>innerWidth===width,width);await page.evaluate(()=>scrollTo(0,0));
  const audit=await page.evaluate(auditLayout);report.screens.push({name,scale,...audit});
  await page.screenshot({path:join(output,name+'.png'),animations:'disabled',scale:'css'});
  await writeFile(join(output,name+'.json'),JSON.stringify(audit,null,2));
  assert.equal(audit.counts.errors,0,name+' '+JSON.stringify(audit.issues));
};
const openProfile=async()=>{await nav('Profile').click();await heading('Profile').waitFor();await heading('Experience').waitFor();};
const openTab=async(name,target=name)=>{await tab(name).click();await heading(target).waitFor();};
const metric=async(label,expected)=>{const entry=main().locator('dl>div').filter({has:page.getByText(label,{exact:true})});await entry.locator('dd').getByText(String(expected),{exact:true}).waitFor();};
const disclose=async(label,root=main())=>root.locator('summary').filter({hasText:new RegExp('^'+label+'$')}).click();
const activity=title=>main().locator('section[aria-label="'+title+'"]');
const submitActivityUI=async(a,start)=>{
  const root=activity(a.title);await button(start,root).click();
  for(const q of a.questions){const group=root.getByRole('group',{name:q.prompt,exact:true});await group.getByRole('radio',{name:q.choices.find(c=>c.id===q.correctChoiceId).text,exact:true}).check();}
  await button('Submit answers',root).click();await root.getByText(/^Passed ·/).waitFor();
};
const findAndAdd=async(query,kind,predicate)=>{
  await field('Find path resources').fill(query);await field('Resource type').selectOption(kind);await button('Search path resources').click();
  const actual=await call('searchContent',{query,kind,offset:0,limit:20});const h=actual.items.find(predicate);assert.ok(h,'Missing actual resource search hit: '+query);
  await button('Add '+h.title).click();console.log('PATH added '+h.title);
};
try{
  session=await startLearningSession({output});page=session.page;page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(15000);await clock(0);
  const fixture=courseFixture({mutateLesson:lessons=>{lessons[0].objectives[0].text='Trace a linear search and determine the first matching index.';lessons[1].objectives[0].text='Maintain the sorted search interval and choose the correct half.';}});
  const imported=await session.importBytes('progression-ui',fixture.archive);assert.equal(imported.status,'imported');
  const concept=await call('saveConcept',{label:'Retrieval conditions',aliases:[],definition:'Conditions for recalling learned material.',explanation:'Original supplemental UI fixture.',topicIds:[],language:'en'});
  await check('empty experience, explicit zero skills and hidden achievement',async()=>{
    await openProfile();await metric('Profile level',1);await metric('Profile XP',0);
    const meter=main().getByRole('progressbar',{name:'Profile progress toward next level'});assert.equal(await meter.evaluate(e=>e.value),0);
    await capture('profile-zero');
    await openTab('Skills');await button('TypeScript').click();await heading('TypeScript').waitFor();await main().getByText('No defined objectives.',{exact:true}).waitFor();
    await openTab('Classes','Professional classes');await button('Developer').click();await heading('Skill membership and weights').waitFor();await metric('Class XP',0);
    await openTab('Achievements');assert.equal(await main().getByText('Exact result',{exact:true}).count(),0);
  });
  await check('actual Reader results, mapped skill allocations and unlocks',async()=>{
    await nav('Library').click();await heading('Library').waitFor();await button(names.course).click();await heading(names.course).waitFor();await button(names.first).click();await main().getByRole('article',{name:'Lesson content'}).waitFor();
    const lesson=fixture.lessons[0];await submitActivityUI(lesson.tasks[0],'Start task');
    await activity(lesson.tasks[0].title).getByText('Recorded: +20 XP · Level 1',{exact:true}).waitFor();
    await submitActivityUI(lesson.finalAssessment,'Start Final Assessment');await activity(lesson.finalAssessment.title).getByText(/^Recorded: \+100 XP/).waitFor();
    await submitActivityUI(lesson.tasks[1],'Start task');await activity(lesson.tasks[1].title).getByText(/^Recorded: \+80 XP/).waitFor();
    assert.equal((await call('getProfile')).level.xp,200);
    await button('View profile').click();await heading('Experience').waitFor();await metric('Profile XP',200);await metric('Profile level',2);await capture('profile-earned');
    await button('XP grants').click();await heading('XP grants').waitFor();await main().getByText('+100 XP',{exact:true}).waitFor();await main().getByText('+50 XP',{exact:true}).waitFor();await disclose('Grant details',main().locator('li').filter({has:page.getByText('+100 XP',{exact:true})}));await main().getByText(/algorithms: 70 XP/).waitFor();
    await openTab('Skills');await button('Algorithms').click();await heading('Objectives and evidence').waitFor();await metric('Skill XP',140);await main().getByText('Developing',{exact:true}).first().waitFor();assert.equal((await call('getProfile')).skills.find(s=>s.id==='algorithms').objectives.every(o=>o.applicationCount===0),true);
    await openTab('Classes','Professional classes');await button('Developer').click();await metric('Class XP',56);await capture('class-detail');
    await openTab('Achievements');await main().getByText('Exact result',{exact:true}).waitFor();await main().getByText('First assessment',{exact:true}).waitFor();
  });
  await check('native due retrieval, real receipt, history and voluntary postponement',async()=>{
    await clock(2);await openTab('Review','Review queue');await button('Start review').click();await heading('Retrieval session').waitFor();
    const queued=(await call('listReviews',0,20,true)).items;assert.equal(queued.length,1);const frozen=await call('startReview',queued[0].id);
    assert.ok(!Object.hasOwn(frozen.question,'correctChoiceId'));
    const authored=[...fixture.lessons[0].tasks.flatMap(a=>a.questions),...fixture.lessons[0].finalAssessment.questions,...fixture.lessons[0].blocks.filter(b=>b.type==='quiz').map(b=>b.question)].find(q=>q.id===frozen.question.id);
    assert.ok(authored);await main().getByRole('radio',{name:authored.choices.find(c=>c.id===authored.correctChoiceId).text,exact:true}).check();await button('Submit review').click();await heading('Review result').waitFor();await main().getByText('Correct retrieval',{exact:true}).waitFor();assert.equal((await call('getProfile')).level.xp,210);await capture('review-result');
    await button('Evidence history').click();await heading('Evidence history').waitFor();await main().getByText('Retention · Correct',{exact:true}).waitFor();
    await openTab('Review','Review queue');await button('All scheduled reviews').click();await button('Reschedule review').click();await field('Reschedule in days').selectOption('7');await button('Confirm reschedule').click();await main().getByText(/Review rescheduled to/).waitFor();
    assert.equal((await call('getProfile')).level.xp,210);assert.ok(Date.parse((await call('listReviews',0,20,false)).items[0].dueAt)>=epoch+9*86400000);
    await clock(10);await button('Due reviews').click();await button('Skip for today').click();await heading('No reviews due').waitFor();assert.equal((await call('getProfile')).level.xp,210);
  });
  await check('versioned paths, keyboard reorder, dirty guard, canonical return and skip',async()=>{
    await openTab('Learning paths');await button('New learning path').click();await field('Path title').fill('Review search fundamentals');await field('Learning goal').fill('Study retrieval and test boundaries.');
    await findAndAdd(names.first,'lesson',h=>h.locator.lessonId===ids.first);
    await findAndAdd(names.course,'course',h=>h.locator.courseId===ids.course);
    await findAndAdd(concept.label,'concept',h=>h.locator.conceptId===concept.id);
    const rows=()=>main().locator('li[aria-label^="Step "]');assert.equal(await rows().count(),3);
    await button('Move up',rows().nth(1)).click();await disclose('Step options',rows().nth(2));console.log('PATH before native switch');const toggle=rows().nth(2).getByRole('switch',{name:'Optional resource'});await toggle.click();assert.equal(await toggle.isChecked(),true);console.log('PATH after native switch');await field('Add prerequisite',rows().nth(2)).selectOption({index:1});
    await nav('Settings').click();await main().getByText('Save or discard this learning path before leaving.',{exact:true}).waitFor();
    console.log('PATH before save');await button('Save learning path').click();await heading('Review search fundamentals').waitFor();console.log('PATH saved');
    let path=(await call('listLearningPaths',0,20)).items[0];assert.deepEqual(path.steps.map(s=>s.resource.kind),['course','lesson','concept']);assert.equal(path.steps[2].optional,true);assert.equal(path.steps[2].prerequisites[0],path.steps[0].id);
    await button('Skip optional step').click();await main().getByText('Optional resource skipped.',{exact:true}).waitFor();path=(await call('listLearningPaths',0,20)).items[0];assert.equal(path.steps[2].skipped,true);
    console.log('PATH before concept return');await button('Open '+concept.label).click();await heading('Knowledge Base').waitFor();await heading(concept.label).waitFor();await button('Return to profile').click();await heading('Review search fundamentals').waitFor();
    console.log('PATH before Reader return');await button('Open '+names.first).click();await main().getByRole('article',{name:'Lesson content'}).waitFor();await button('Return to profile').click();await heading('Review search fundamentals').waitFor();
    await capture('path-detail');
    await session.restart();page=session.page;page.setDefaultTimeout(10000);await openProfile();await openTab('Learning paths');await button('Review search fundamentals').click();await heading('Review search fundamentals').waitFor();assert.equal((await call('getLearningPath',path.id)).steps[2].skipped,true);
  });
  await check('actual 200 percent geometry and explicit draft discard',async()=>{
    await nav('Settings').click();await field('Text scale').selectOption('2');await page.waitForFunction(async()=> (await window.praxis.getAppearance()).textScale===2);
    await openProfile();await capture('profile-zoom200',640,2);
    await openTab('Learning paths');await button('Review search fundamentals').click();await button('Edit learning path').click();await field('Learning goal').fill('Unsaved goal');await capture('path-edit-zoom200',640,2);
    await button('Cancel editing').click();await page.getByRole('dialog').getByRole('button',{name:'Discard edits',exact:true}).click();await heading('Review search fundamentals').waitFor();
    assert.equal((await call('listLearningPaths',0,20)).items[0].goal,'Study retrieval and test boundaries.');
  });
  assert.deepEqual(session.errors,[]);assert.deepEqual(session.requests,[]);
  console.log('PROGRESSION_UX '+JSON.stringify({scenarios:report.scenarios,screens:report.screens.map(s=>({name:s.name,counts:s.counts}))}));
}catch(error){report.failure=String(error);console.error(error);if(page){try{report.failureText=(await page.locator('body').innerText({timeout:3000})).slice(0,12000);await page.screenshot({path:join(output,'failure.png'),timeout:5000});}catch{}}throw error;}finally{await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));await session?.dispose();}
