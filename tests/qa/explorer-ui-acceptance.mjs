import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {auditLayout} from '../ui/layout-audit.mjs';
import {nav,heading,command,goLibrary,openCourse,openLesson,lessonReady} from './learning-ui-acceptance.mjs';
import {field,panel,makeDraftUI,saved} from './content-ui-acceptance.mjs';
import {pickExport} from './content-session.mjs';
import {allAttempts} from './learning-session.mjs';
import {startExplorerSession,callForExplorer,templateRef,modelRef,explorerCourse,lessonReference,definition,searchConfig,ledger,bounded,reportFor,closeReport} from './explorer-session.mjs';

const output=process.env.PRAXIS_QA_EXPLORER_OUTPUT??'qa-output/explorer',report={...reportFor('ui'),captures:[]};
let s,active='startup',baseline,f,r;
const check=async(name,fn)=>{active=name;console.log('EXPLORER UI BEGIN '+name);await fn();report.scenarios.push(name);console.log('EXPLORER UI PASS '+name);};
const model=page=>page.locator('.px-model').filter({hasText:'Current observation'});
const history=(root,c,h=c)=>root.getByText('History position '+c+'/'+h+' · limit 128 actions',{exact:false});
const metric=(root,label)=>root.locator('dt').filter({hasText:new RegExp('^'+label+'$')}).locator('..').locator('dd:visible');
const catalog=async page=>{await nav(page,'Explorer').click();await heading(page,'Explorer').waitFor();await heading(page,'Model catalog').waitFor();};
const backCatalog=async page=>{await command(page,'Back to models').click();await heading(page,'Model catalog').waitFor();};
const openTemplate=async(page,title)=>{await command(page,'Open '+title).click();await model(page).waitFor();return model(page);};
async function capture(name,{zoom=1,scroll}={}){
 const page=s.page;await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
 const win=await s.app.browserWindow(page);await win.evaluate((w,z)=>{w.webContents.setZoomFactor(z);w.setContentSize(1024,760);},zoom);
 await page.waitForFunction(z=>Math.abs(innerWidth-1024/z)<=2,zoom);
 if(scroll)await scroll.scrollIntoViewIfNeeded();else await page.evaluate(()=>scrollTo(0,0));
 await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();});
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const audit=await page.evaluate(auditLayout),file=join(output,name);
 await writeFile(file+'.json',JSON.stringify(audit,null,2));assert.equal(audit.counts.errors,0,JSON.stringify(audit.issues));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'whole-page horizontal overflow');
 if(zoom===1)await page.screenshot({path:file+'.png',fullPage:false,animations:'disabled',scale:'css'});else await writeFile(file+'.png',Buffer.from(await win.evaluate(async w=>(await w.webContents.capturePage()).toPNG().toString('base64')),'base64'));
 report.captures.push({name,zoom,errors:audit.counts.errors});if(zoom!==1)await win.evaluate(w=>w.webContents.setZoomFactor(1));
}
async function configureSearch(root,values,target){
 if(!await field(root,'Sorted integer values').isVisible())await root.getByText('Model inputs',{exact:true}).click();
 await field(root,'Sorted integer values').fill(values);await field(root,'Target').fill(String(target));await command(root,'Apply inputs (reset history)').click();await history(root,0).waitFor();
}
async function stepUI(root,n){
 for(let i=1;i<=n;i++){await command(root,'Step').click();await history(root,i).waitFor();}
}
async function finalQuestion(root){
 await field(root,'Instructions').fill('Select the invariant');await root.getByRole('button',{name:'Add question'}).click();await root.getByText('Question 1',{exact:true}).click();
 await field(root,'Question').fill('Which outcome is correct?');await field(root,'Choice 1').fill('First matching index');await field(root,'Choice 2').fill('Arbitrary index');await field(root,'Correct choice').selectOption({label:'Choice 1 — First matching index'});await field(root,'Feedback').fill('The first matching index is the required result.');
}
try{
 s=await startExplorerSession({output});const call=callForExplorer(s);baseline=await ledger(call);
 await check('catalog, native search keyboard step, first-match result, rewind/replay and no XP',async()=>{
   const page=s.page;await page.emulateMedia({reducedMotion:'reduce'});await catalog(page);
   for(const t of ['Linear and binary search','Stack and queue','Breadth-first graph traversal'])await command(page,'Open '+t).waitFor();
   await capture('catalog-light-1024');
   const root=await openTemplate(page,'Linear and binary search');await configureSearch(root,'1, 3, 5, 7, 9, 11, 13',11);
   await command(root,'Step').focus();await command(root,'Step').press('Enter');await history(root,1).waitFor();
   for(let i=2;i<=6;i++){await command(root,'Step').click();await history(root,i).waitFor();}
   assert.equal(await command(root,'Step').isDisabled(),true);
   assert.deepEqual(await metric(root,'Result').allTextContents(),['Index 5','Index 5']);assert.deepEqual(await metric(root,'Comparisons').allTextContents(),['6','3']);
   const ss=await call('openExplorer',templateRef('search-comparison'));assert.equal(ss.frame.state.done,true);assert.equal(ss.frame.state.binary.found,5);
   await capture('search-light-1024',{scroll:heading(root,'Current observation')});
   await command(root,'Back step').click();await history(root,5,6).waitFor();await command(root,'Replay next').click();await history(root,6).waitFor();assert.deepEqual((await call('getExplorerSession',ss.id)).frame,ss.frame);
   await capture('search-zoom200',{zoom:2,scroll:command(root,'Back step')});
   assert.deepEqual(await ledger(call),baseline);await backCatalog(page);
 });
 await check('queue and graph native controls, textual state and bounds',async()=>{
   const page=s.page,root=await openTemplate(page,'Stack and queue');
   await root.getByText('Model inputs',{exact:true}).click();await field(root,'Sequence mode').selectOption('queue');await field(root,'Capacity').fill('2');await field(root,'Initial values').fill('');await command(root,'Apply inputs (reset history)').click();await history(root,0).waitFor();
   await field(root,'Insert value').fill('10');await command(root,'Enqueue').click();await history(root,1).waitFor();await field(root,'Insert value').fill('20');await command(root,'Enqueue').click();await history(root,2).waitFor();
   await field(root,'Insert value').fill('30');await command(root,'Enqueue').click();await history(root,3).waitFor();assert.equal(await metric(root,'State').innerText(),'full');
   await command(root,'Dequeue').click();await history(root,4).waitFor();assert.equal(await metric(root,'Last removed value').innerText(),'10');assert.equal(await metric(root,'Size').innerText(),'1');await capture('queue-light-1024',{scroll:heading(root,'Current observation')});
   await backCatalog(page);const graph=await openTemplate(page,'Breadth-first graph traversal');await stepUI(graph,4);assert.equal(await metric(graph,'Visited nodes').innerText(),'4');assert.equal(await metric(graph,'Examined directed edges').innerText(),'4');
   const order=graph.getByRole('list',{name:'Visit order'});assert.equal(await order.getByRole('listitem').count(),4);await graph.getByText('Graph text alternative',{exact:true}).click();await graph.getByText('a → b',{exact:true}).waitFor();await capture('graph-light-1024',{scroll:heading(graph,'Current observation')});
   assert.deepEqual(await ledger(call),baseline);
 });
 await check('offscreen playback stops and compatible standalone session survives restart',async()=>{
   const page=s.page;await backCatalog(page);const root=await openTemplate(page,'Linear and binary search');await command(root,'Reset model').click();await history(root,0).waitFor();
   await configureSearch(root,Array.from({length:64},(_,i)=>i).join(', '),63);
   await field(root,'Playback speed').selectOption('1200');await command(root,'Run').click();await command(root,'Pause').waitFor();await history(root,1).waitFor();
   const ss=await call('openExplorer',templateRef('search-comparison'));assert.equal(ss.config.values.length,64);assert.equal(ss.config.target,63);assert.ok(ss.cursor>0&&ss.cursor<64);
   await nav(page,'Home').click();await heading(page,'Home').waitFor();await sleep(500);const stopped=await call('getExplorerSession',ss.id);await sleep(1200);assert.deepEqual(await call('getExplorerSession',ss.id),stopped,'playback advanced while offscreen');
   assert.ok(stopped.cursor>0&&stopped.cursor<64);await bounded('restart',()=>s.restart(),90000);await catalog(s.page);const reopened=await openTemplate(s.page,'Linear and binary search');await history(reopened,stopped.cursor,stopped.historyLength).waitFor();assert.deepEqual((await call('getExplorerSession',ss.id)).frame,stopped.frame);assert.deepEqual(await ledger(call),baseline);
 });
 await check('Reader inline/expanded/catalog share same state; exact return anchor; real scenario result and no replay XP',async()=>{
   const page=s.page;f=explorerCourse();r=lessonReference(f);assert.equal((await s.importBytes('explorer-ui',f.archive)).status,'imported');
   await goLibrary(page);await openCourse(page,f.manifest.title);await openLesson(page,f.lessons[0].title);
   const block=page.locator('[data-block-id="'+modelRef(r).blockId+'"]');await command(block,'Open model').click();const root=model(block);await root.waitFor();await command(root,'Step').click();await history(root,1).waitFor();
   const ss=await call('openExplorer',modelRef(r));await capture('reader-inline-light-1024',{scroll:command(root,'Step')});await command(block,'Expand model').click();await command(block,'Return to lesson').waitFor();await history(root,1).waitFor();await command(root,'Step').click();await history(root,2).waitFor();
   await command(block,'Return to lesson').click();await command(block,'Expand model').waitFor();assert.equal((await call('getLesson',r)).anchor.blockId,modelRef(r).blockId);
   await catalog(page);await field(page,'Find models').fill('QA search comparison');await command(page,'Search models').click();const standalone=await openTemplate(page,'QA search comparison');await history(standalone,2).waitFor();assert.equal((await call('openExplorer',modelRef(r))).id,ss.id);await command(page,'Open source lesson').click();await lessonReady(page,f.lessons[0].title);
   assert.deepEqual(await ledger(call),baseline);await command(page,'Start scenario').click();const activeModel=model(page);await history(activeModel,2).waitFor();for(let i=3;i<=6;i++){await command(activeModel,'Step').click();await history(activeModel,i).waitFor();}
   const scenario=page.getByRole('region',{name:'Explorer scenario'});await field(scenario,'Observed answer').fill('5');await command(scenario,'Submit scenario').click();await scenario.getByText('Scenario passed · 100%',{exact:true}).waitFor();await scenario.getByText('Recorded: +20 XP · Level 1',{exact:true}).waitFor();
   assert.equal((await call('getProfile')).level.xp,20);await capture('scenario-light-1024',{scroll:scenario.getByText('Scenario passed · 100%',{exact:true})});
   const before=await ledger(call),attempts=await allAttempts(page,r);await command(activeModel,'Back step').click();await history(activeModel,5,6).waitFor();await command(activeModel,'Replay next').click();await history(activeModel,6).waitFor();assert.deepEqual(await ledger(call),before);assert.deepEqual(await allAttempts(page,r),attempts);
   await command(block,'Return to lesson').click();await command(block,'Expand model').waitFor();assert.equal((await call('getLesson',r)).anchor.blockId,modelRef(r).blockId);
 });
 await check('native template authoring, validation, preview and scenario configuration, commit/export',async()=>{
   const page=s.page,before=await ledger(call);await makeDraftUI(s,'QA native Explorer author');
   await field(page,'Lesson title').fill('Observe search');await command(page,'Add objective').click();await field(page,'Objective 1').fill('Observe the first matching index.');
   await field(page,'Block type').selectOption('explorer');await command(page,'Add block').click();await field(page,'Model template').selectOption('search-comparison');await command(page,'Add model block').click();
   await field(page,'Model title').fill('Authored search model');await field(page,'Sorted integer values').fill('2, 1');await field(page,'Target').fill('1');await command(page,'Apply model configuration').click();await page.getByText(/Binary search requires nondecreasing input/).waitFor();
   await field(page,'Sorted integer values').fill('1, 3, 5, 7, 9, 11, 13');await field(page,'Target').fill('11');await command(page,'Apply model configuration').click();await page.getByText('Model configuration validated and applied to draft.',{exact:true}).waitFor();
   await command(page,'Preview model configuration').click();const p=model(page);await p.waitFor();await command(p,'Step').click();await history(p,1).waitFor();await capture('author-light-1024',{scroll:command(p,'Step')});assert.deepEqual(await ledger(call),before);
   await command(page,'Close configuration preview').click();await command(page,'Tasks & assessment').click();await command(page,'New Explorer task').click();await field(page,'Observation metric').selectOption('binary-index');await field(page,'Predicate operator').selectOption('eq');await field(page,'Predicate value').fill('5');await command(page,'Add scenario task').click();
   await finalQuestion(panel(page,'Final Assessment'));await saved(page);await command(page,'Validate draft').click();await page.getByText('Draft is valid.',{exact:true}).waitFor();
   await command(page,'Commit revision').click();await page.getByRole('dialog').getByRole('button',{name:'Commit revision',exact:true}).click();await page.getByText('Revision 1 committed.',{exact:true}).waitFor();
   const course=(await call('listCourses')).items.find(c=>c.title==='QA native Explorer author');assert.ok(course);const details=await call('getCourse',course.id),ref={courseId:course.id,revisionId:course.revisionId,lessonId:details.modules[0].lessons[0].id},lesson=await call('getLesson',ref);assert.ok(lesson.blocks.some(b=>b.type==='explorer'&&b.definition.title==='Authored search model'));assert.ok(lesson.tasks.some(t=>t.scenario?.metric==='binary-index'&&t.scenario.value===5));
   const path=join(s.dir,'authored-ui-explorer.praxis-course');await pickExport(s.app,path);await command(page,'Export course').click();await page.getByText('Exported:',{exact:false}).waitFor();assert.ok((await readFile(path)).length>0);assert.deepEqual(await ledger(call),before);
 });
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_EXPLORER_UI_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length,captures:report.captures.length}));
}catch(error){report.failedStep=active;report.errors.push(String(error));console.error('EXPLORER UI FAILURE '+active,error);if(s?.page){await bounded('failure screenshot',()=>s.page.screenshot({path:join(output,'failure.png'),fullPage:true}),5000).catch(()=>{});console.error('EXPLORER UI DOM '+await bounded('failure DOM',()=>s.page.locator('body').innerText(),5000).catch(()=>''));}throw error;}
finally{await closeReport(s,output,'ui',report);}
