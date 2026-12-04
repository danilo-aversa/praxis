import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {startProgressionSession,callForProgression,makeProgressionCourse,reference,auditProfile,pageAll,assertNoAnswerKeys} from './progression-session.mjs';
import {nav,heading,command,goLibrary,openCourse,openLesson,waitUnbusy} from './learning-ui-acceptance.mjs';
import {conceptInput} from './content-session.mjs';
import {auditLayout} from '../ui/layout-audit.mjs';
const output=process.env.PRAXIS_QA_PROGRESSION_OUTPUT??'qa-output/progression';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',harnessSha:process.env.GITHUB_SHA??'local',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],captures:[],errors:[]};
let s,activeStep='startup';const check=async(name,fn)=>{activeStep=name;console.log('PROGRESSION UI BEGIN '+name);await fn();report.scenarios.push(name);console.log('PROGRESSION UI PASS '+name);};
// Bound renderer-evaluate and teardown as well as locator actions. A dirty
// editor's beforeunload must not hide the original failure behind a parent timeout.
async function bounded(name,fn,ms=20000){
 let timer;
 try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('QA deadline: '+name+' ('+ms+'ms)')),ms);})]);}
 finally{clearTimeout(timer);}
}
async function step(name,fn){activeStep=name;console.log('PROGRESSION UI STEP '+name);return bounded(name,fn);}
async function failedCleanup(){
 if(!s)return;
 try{await bounded('graceful cleanup after failure',()=>s.dispose(),10000);}
 catch(e){console.error('QA cleanup failed; terminating disposable Electron process',e);const child=s.app?.process();if(child&&!child.killed)child.kill();throw e;}
}
const f=makeProgressionCourse(),r=reference(f),l=f.lessons[0];
const section=(page,label)=>page.getByRole('navigation',{name:'Profile sections'}).getByRole('button',{name:label,exact:true});
const panel=(page,title)=>page.locator('.px-panel').filter({has:heading(page,title)});
const metric=(page,label)=>page.locator('dt').filter({hasText:new RegExp('^'+label+'$')}).locator('..').locator('dd');
const field=(page,name)=>page.getByLabel(name,{exact:true});
const choose=async(scope,questions)=>{for(const q of questions){const radio=scope.getByRole('group',{name:q.prompt,exact:true}).getByRole('radio',{name:q.choices.find(c=>c.id===q.correctChoiceId).text,exact:true});await radio.focus();await radio.press('Space');assert.equal(await radio.isChecked(),true);}};
async function capture(name,{zoom=1,scroll=null}={}){
 const page=s.page;await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
 const win=await s.app.browserWindow(page);await win.evaluate((w,z)=>{w.webContents.setZoomFactor(z);w.setContentSize(1024,760);},zoom);
 await page.waitForFunction(z=>Math.abs(innerWidth-1024/z)<=2,zoom);
 if(scroll)await scroll.scrollIntoViewIfNeeded();else await page.evaluate(()=>scrollTo(0,0));
 await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();});
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const layout=await page.evaluate(auditLayout),file=join(output,name);
 await writeFile(file+'.json',JSON.stringify(layout,null,2));report.captures.push({name,errors:layout.counts.errors,warnings:layout.counts.warnings,zoom});
 assert.equal(layout.counts.errors,0,name+' layout errors: '+JSON.stringify(layout.issues));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),name+' page overflow');
 if(zoom===1)await page.screenshot({path:file+'.png',fullPage:false,animations:'disabled',scale:'css'});
 else{const bytes=Buffer.from(await win.evaluate(async w=>(await w.webContents.capturePage()).toPNG().toString('base64')),'base64');assert.ok(bytes.readUInt32BE(16)>=1024/zoom-2);await writeFile(file+'.png',bytes);}
 if(zoom!==1)await win.evaluate(w=>w.webContents.setZoomFactor(1));
}
async function profile(){await nav(s.page,'Profile').click();await heading(s.page,'Profile').waitFor();await heading(s.page,'Experience').waitFor();await waitUnbusy(s.page);}
try{
 s=await startProgressionSession({output});const rawCall=callForProgression(s);const call=(m,...args)=>bounded('IPC '+m,()=>rawCall(m,...args));s.page.setDefaultTimeout(15000);
 await check('empty profile, zero XP and hidden achievement absent',async()=>{
   await profile();assert.equal(await metric(s.page,'Profile XP').innerText(),'0');assert.equal(await metric(s.page,'Profile level').innerText(),'1');
   await s.page.getByText('XP reflects qualifying experience, not mastery or professional certification.',{exact:true}).waitFor();
   await section(s.page,'Achievements').click();await heading(s.page,'Achievements').waitFor();assert.equal(await s.page.getByText('Exact result',{exact:true}).count(),0);
   await section(s.page,'Review').click();await s.page.getByText('No reviews due',{exact:true}).waitFor();
 });
 await check('actual Reader Core and Final submissions display durable XP receipts; result links preserve study context',async()=>{
   assert.equal((await s.importBytes('progression-ui',f.archive)).status,'imported');
   await goLibrary(s.page);await openCourse(s.page,f.manifest.title);await openLesson(s.page,l.title);
   const core=panel(s.page,'Core Tasks'),final=panel(s.page,'Final Assessment');
   await core.getByRole('button',{name:'Start task',exact:true}).click();
   await choose(core,l.tasks[0].questions);await core.getByRole('button',{name:'Submit answers',exact:true}).click();
   await core.getByText('Recorded: +20 XP · Level 1',{exact:true}).waitFor();
   assert.equal((await call('getProfile')).level.xp,20);
   await final.getByRole('button',{name:'Start Final Assessment',exact:true}).click();await choose(final,l.finalAssessment.questions);
   await final.getByRole('button',{name:'Submit answers',exact:true}).click();
   await final.getByText('Recorded: +100 XP · Level 2',{exact:true}).waitFor();await panel(s.page,'Results').getByText('Completed',{exact:true}).waitFor();
   await final.getByText('Achievement unlocked:',{exact:false}).first().waitFor();
   assert.equal((await call('getProfile')).level.xp,120);
   await capture('result-light-1024',{scroll:final.getByText('Recorded: +100 XP · Level 2',{exact:true})});
   await panel(s.page,'Results').getByRole('button',{name:'View profile',exact:true}).click();await heading(s.page,'Experience').waitFor();
   assert.equal(await metric(s.page,'Profile XP').innerText(),'120');await command(s.page,'Return to study').click();await heading(s.page,l.title).waitFor();
   await profile();assert.equal(await metric(s.page,'Profile XP').innerText(),'120');await capture('profile-light-1024');
 });
 await check('actual skills, classes, grant and evidence details do not equate XP with mastery',async()=>{
   await section(s.page,'Skills').click();await command(s.page,'Algorithms').click();await heading(s.page,'Objectives and evidence').waitFor();
   assert.equal(await metric(s.page,'Skill XP').innerText(),'84');assert.ok(await s.page.getByText('Developing',{exact:true}).count()>=1);
   await s.page.getByText('1 of 4 objectives with observed evidence',{exact:true}).waitFor();
   await capture('skill-light-1024');
   await capture('skill-zoom150',{zoom:1.5});
   await section(s.page,'Classes').click();await command(s.page,'Developer').click();await heading(s.page,'Skill membership and weights').waitFor();
   assert.equal(await metric(s.page,'Class XP').innerText(),'33');
   const ts=s.page.getByRole('listitem').filter({has:command(s.page,'TypeScript')});await ts.getByText(/Level 1 · 0 XP/).waitFor();
   await s.page.getByText(/including skills with no experience/).waitFor();await capture('class-light-1024');
   await section(s.page,'Achievements').click();await s.page.getByText('Exact result',{exact:true}).waitFor();
   await section(s.page,'Overview').click();await command(s.page,'XP grants').click();await heading(s.page,'XP grants').waitFor();await s.page.getByText('+100 XP',{exact:true}).waitFor();
   await s.page.getByText('Grant details',{exact:true}).first().click();await s.page.getByText(/Reward slot:/).first().waitFor();
   await command(s.page,'Back to overview').click();await command(s.page,'Evidence history').click();await heading(s.page,'Evidence history').waitFor();await s.page.getByText('Theory · Correct',{exact:true}).first().waitFor();
   assert.equal((await auditProfile(call)).profile.level.xp,120);
 });
 await check('actual due retrieval uses native keyboard controls and persists receipt, optional reschedule has no XP',async()=>{
   const before=await pageAll(call,'listReviews',false);assert.equal(before.length,1);const id=before[0].id;
   await s.setClock(Date.parse(before[0].dueAt));await s.restart();await profile();await section(s.page,'Review').click();await command(s.page,'Start review').click();await heading(s.page,'Retrieval session').waitFor();
   const session=await call('startReview',id);assertNoAnswerKeys(session);assert.equal(await command(s.page,'Submit review').isDisabled(),true);
   const authored=[...l.tasks.flatMap(a=>a.questions),...l.finalAssessment.questions,...l.blocks.filter(b=>b.type==='quiz').map(b=>b.question)].find(q=>q.id===session.question.id&&q.prompt===session.question.prompt);assert.ok(authored);
   await s.page.getByText(/Local, unverified assistance/).waitFor();await capture('review-light-1024');
   await choose(panel(s.page,'Retrieval session'),[authored]);await command(s.page,'Submit review').click();await s.page.getByText('Correct retrieval',{exact:true}).waitFor();await s.page.getByText('Recorded: +10 XP · Level 2',{exact:true}).waitFor();
   assert.equal((await call('getProfile')).level.xp,130);await command(s.page,'Back to review queue').click();await s.page.getByText('No reviews due',{exact:true}).waitFor();
   await command(s.page,'All scheduled reviews').click();await command(s.page,'Reschedule review').click();await field(s.page,'Reschedule in days').selectOption('3');await command(s.page,'Confirm reschedule').click();
   await s.page.getByText(/No XP awarded/).waitFor();assert.equal((await call('getProfile')).level.xp,130);
 });
 await check('native learning path creation, resource search, reordering and optional skip; deleted ref explicitly unavailable',async()=>{
   const [a,b]=await step('create two actual concepts',async()=>[await call('saveConcept',conceptInput('QA path concept alpha')),await call('saveConcept',conceptInput('QA path concept beta'))]);
   await step('open path editor',async()=>{await section(s.page,'Learning paths').click();await command(s.page,'New learning path').click();await heading(s.page,'New learning path').waitFor();});
   await step('fill path title and goal',async()=>{await field(s.page,'Path title').fill('QA path UI');await field(s.page,'Learning goal').fill('Recall and compare concepts.');});
   for(const name of [a.label,b.label]){
     await step('search '+name,async()=>{await field(s.page,'Find path resources').fill(name);await field(s.page,'Resource type').selectOption('concept');await command(s.page,'Search path resources').click();});
     await step('add '+name,()=>command(s.page,'Add '+name).click());
   }
   const second=s.page.getByRole('listitem',{name:'Step 2: '+b.label,exact:true});
   await step('mark second resource optional',async()=>{await second.getByText('Step options',{exact:true}).click();const optional=second.getByRole('switch',{name:'Optional resource'});await optional.click();assert.equal(await optional.isChecked(),true);});
   await step('move second resource up',()=>second.getByRole('button',{name:'Move up',exact:true}).click());
   await step('save path and observe success',async()=>{await command(s.page,'Save learning path').click();await s.page.getByText('Learning path saved.',{exact:true}).waitFor();});
   let paths=await pageAll(call,'listLearningPaths');assert.equal(paths.length,1);assert.deepEqual(paths[0].steps.map(x=>x.resource.conceptId),[b.id,a.id]);assert.equal(paths[0].steps[0].optional,true);
   await step('capture actual path',()=>capture('path-light-1024'));
   await step('skip optional resource',async()=>{await command(s.page,'Skip optional step').click();await s.page.getByText('Optional resource skipped.',{exact:true}).waitFor();});
   assert.equal((await pageAll(call,'listLearningPaths'))[0].steps[0].skipped,true);
   await step('delete resource',()=>call('deleteConcept',a.id,a.version));
   activeStep='restart after deletion';console.log('PROGRESSION UI STEP '+activeStep);await bounded(activeStep,()=>s.restart(),90000);s.page.setDefaultTimeout(15000);
   await step('reopen stored path',async()=>{await profile();await section(s.page,'Learning paths').click();await command(s.page,'QA path UI').click();});
   await s.page.getByText(/Resource unavailable/).waitFor();paths=await pageAll(call,'listLearningPaths');assert.equal(paths[0].steps[1].available,false);assert.equal(paths[0].steps[1].completed,false);
   await step('open canonical knowledge resource',async()=>{await command(s.page,'Open '+b.label).click();await heading(s.page,'Knowledge Base').waitFor();await s.page.getByText(b.label,{exact:true}).first().waitFor();});
   await step('return to exact path',async()=>{await command(s.page,'Return to profile').click();await heading(s.page,'QA path UI').waitFor();});
   assert.equal((await call('getProfile')).level.xp,130);
 });
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_PROGRESSION_UI_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length,captures:report.captures.length}));
}catch(error){report.errors.push(String(error));report.failedStep=activeStep;console.error('PROGRESSION UI FAILURE at '+activeStep,error);if(s)try{await bounded('failure screenshot',()=>s.page.screenshot({path:join(output,'failure.png'),fullPage:true}),5000);report.failureText=(await bounded('failure DOM',()=>s.page.locator('body').innerText(),5000)).slice(0,12000);console.error('PROGRESSION UI DOM '+report.failureText);}catch(e){console.error('failure diagnostics',e);}throw error;}
finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'ui.json'),JSON.stringify(report,null,2));}finally{if(report.errors.length){try{await failedCleanup();}catch(e){console.error(e);process.exit(1);}}else await bounded('successful graceful shutdown',()=>s.dispose(),30000);}}}
