import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startLearningSession,ipc } from '../qa/learning-session.mjs';
import { courseFixture,ids,names } from '../qa/learning-fixture.mjs';
import { auditLayout } from './layout-audit.mjs';
const output='qa-output/explorer-ui';
await mkdir(output,{recursive:true});
let session,page,active='startup';
const report={scenarios:[],screens:[],errors:[]};
const main=()=>page.getByRole('main');
const nav=name=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true});
const button=(name,root=main())=>root.getByRole('button',{name,exact:true});
const field=(name,root=main())=>root.getByLabel(name,{exact:true});
const heading=name=>main().getByRole('heading',{name,exact:true});
const call=(method,...args)=>ipc(page,method,...args);
const step=async(name,fn)=>{active=name;console.log('EXPLORER UX STEP '+name);return fn();};
const check=async(name,fn)=>{await step(name,fn);report.scenarios.push(name);console.log('EXPLORER UX PASS '+name);};
const attach=()=>{page=session.page;page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(15000);};
const model=()=>main().locator('.px-model').first();
const details=async(label,root=main())=>{const el=root.locator('summary').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')});await el.waitFor();if(!await el.evaluate(e=>e.parentElement.open))await el.click();};
const template=type=>({kind:'template',modelType:type});
const blockId='search-model';
const definition={schemaVersion:1,title:'QA first-match comparison',description:'Observe first matching index in a sorted sequence with duplicate values.',config:{type:'search-comparison',values:[1,3,3,5,8,13,21],target:3}};
const fixture=courseFixture({mutateManifest:m=>m.schemaVersion=2,mutateLesson:lessons=>{
  const l=lessons[0];l.blocks.splice(2,0,{id:blockId,type:'explorer',definition});
  l.tasks[0]={id:ids.core,title:'Observe first match',instructions:'Complete both searches and report the first matching index.',kind:'core',questions:[],passPercent:100,scenario:{id:'observed-index',blockId,objectiveId:l.objectives[0].id,metric:'linear-index',operator:'eq',value:1}};
}});
const ref={kind:'lesson',courseId:ids.course,revisionId:ids.r1,lessonId:ids.first,blockId};
const state=async(r)=>call('openExplorer',r);
const waitState=async(r,expected)=>{const s=await state(r);await page.waitForFunction(async({id,expected})=>{const next=await window.praxis.getExplorerSession(id);return Object.entries(expected).every(([k,v])=>next[k]===v);},{id:s.id,expected});return call('getExplorerSession',s.id);};
const openExplorer=async()=>{await nav('Explorer').click();await heading('Explorer').waitFor();await heading('Model catalog').waitFor();};
const openTemplate=async(title)=>{await openExplorer();await button('Open '+title).click();await main().getByText('Current observation',{exact:true}).waitFor();};
const openLesson=async()=>{await nav('Library').click();await heading('Library').waitFor();await button(names.course).click();await heading(names.course).waitFor();await button(names.first).click();await page.getByRole('article',{name:'Lesson content'}).waitFor();};
const scope=()=>main().locator('[data-block-id="'+blockId+'"]');
const screenshot=async(name,{zoom=1,width=1024,height=760,scroll}={})=>{
  const w=await session.app.browserWindow(page);await w.evaluate((win,{width,height,zoom})=>{win.webContents.setZoomFactor(zoom);win.setContentSize(width,height);},{width,height,zoom});
  await page.waitForFunction(({width,height,zoom})=>Math.abs(innerWidth-width/zoom)<=2&&Math.abs(innerHeight-height/zoom)<=2,{width,height,zoom});
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  if(scroll)await scroll.evaluate(e=>{e.scrollIntoView({block:'start',behavior:'instant'});window.scrollBy(0,-90);});else await page.evaluate(()=>scrollTo(0,0));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const a=await page.evaluate(auditLayout);
  report.screens.push({name,zoom,counts:a.counts});
  await writeFile(join(output,name+'.json'),JSON.stringify(a,null,2));
  if(zoom===1)await page.screenshot({path:join(output,name+'.png'),animations:'disabled',scale:'css'});
  else await writeFile(join(output,name+'.png'),Buffer.from(await w.evaluate(async win=>(await win.webContents.capturePage()).toPNG().toString('base64')),'base64'));
  assert.equal(a.counts.errors,0,name+' '+JSON.stringify(a.issues));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),name+' whole document overflow');
  if(zoom!==1)await w.evaluate(win=>{win.webContents.setZoomFactor(1);win.setContentSize(1024,760);});
};
const apply=async(root=model())=>{await button('Apply inputs (reset history)',root).click();};
const finishSearch=async(r,root=model())=>{for(let i=0;i<64;i++){const s=await state(r);if(s.frame.state.done)return s;await button('Step',root).click();await waitState(r,{cursor:s.cursor+1});}throw Error('Search exceeded bound');};
try{
 session=await startLearningSession({output});attach();
 assert.equal((await session.importBytes('explorer-native',fixture.archive)).status,'imported');
 const xp=async()=> (await call('getProfile')).level.xp;
 await check('standalone search: native keyboard, exact back/replay, validation, bounded playback',async()=>{
   await openTemplate('Linear and binary search');const r=template('search-comparison'),initial=await state(r);
   assert.equal(initial.cursor,0);await button('Step',model()).focus();await button('Step',model()).press('Enter');const one=await waitState(r,{cursor:1});assert.equal(one.frame.state.linear.comparisons,1);assert.equal(one.frame.state.binary.comparisons,1);
   await button('Back step',model()).click();await waitState(r,{cursor:0});await button('Replay next',model()).click();const replay=await waitState(r,{cursor:1});assert.deepEqual(replay.frame,one.frame);
   await details('Model inputs',model());await field('Sorted integer values',model()).fill('3, 1');await apply();await model().getByText(/Binary search requires nondecreasing input/).waitFor();assert.equal((await state(r)).cursor,1);
   await field('Sorted integer values',model()).fill('1, 3, 3, 5, 8, 13, 21');await field('Target',model()).fill('3');await apply();await waitState(r,{cursor:0,historyLength:0});await page.waitForFunction(()=>document.activeElement?.textContent?.trim()==='Model inputs'&&document.activeElement?.parentElement?.open===false);
   await button('Step',model()).click();await waitState(r,{cursor:1});await screenshot('search-step',{scroll:model().getByRole('heading',{name:'Current observation'})});
   const done=await finishSearch(r);assert.equal(done.frame.state.linear.found,1);assert.equal(done.frame.state.binary.found,1);assert.equal(done.frame.state.linear.comparisons,2);assert.equal(done.frame.state.binary.comparisons,3);
   await button('Reset model',model()).click();await waitState(r,{cursor:0});await field('Playback speed',model()).selectOption('1200');await button('Run',model()).click();await waitState(r,{cursor:1});await button('Pause',model()).click();const paused=await state(r);await page.waitForTimeout(1400);assert.equal((await state(r)).cursor,paused.cursor,'paused playback advanced');
   await button('Run',model()).click();await nav('Home').click();await heading('Home').waitFor();const before=await state(r);await page.waitForTimeout(1400);assert.equal((await state(r)).cursor,before.cursor,'unmounted playback advanced');assert.equal(await xp(),0);
 });
 await check('stack/queue boundaries and actual operation counts',async()=>{
   await openTemplate('Stack and queue');const r=template('stack-queue');await details('Model inputs',model());await field('Sequence mode',model()).selectOption('queue');await field('Capacity',model()).fill('2');await field('Initial values',model()).fill('4, 5');await apply();await waitState(r,{cursor:0});
   await field('Insert value',model()).fill('9');await button('Enqueue',model()).click();const full=await waitState(r,{cursor:1});assert.equal(full.frame.state.message,'full');assert.equal(full.frame.state.operations,0);
   await button('Dequeue',model()).click();const removed=await waitState(r,{cursor:2});assert.equal(removed.frame.state.removed,4);assert.deepEqual(removed.frame.state.values,[5]);await button('Enqueue',model()).click();const queued=await waitState(r,{cursor:3});assert.deepEqual(queued.frame.state.values,[5,9]);await screenshot('queue-state',{scroll:model().getByRole('heading',{name:'Queue (front → rear)'})});
   await details('Model inputs',model());await field('Sequence mode',model()).selectOption('stack');await field('Initial values',model()).fill('4, 5');await apply();await waitState(r,{cursor:0});await button('Pop',model()).click();assert.equal((await waitState(r,{cursor:1})).frame.state.removed,5);
   await button('Pop',model()).click();await waitState(r,{cursor:2});await button('Pop',model()).click();const empty=await waitState(r,{cursor:3});assert.equal(empty.frame.state.message,'empty');assert.equal(empty.frame.state.operations,2);assert.equal(await xp(),0);
 });
 await check('directed BFS visual and complete text state, deterministic rewind',async()=>{
   await openTemplate('Breadth-first graph traversal');const r=template('graph-traversal');
   await button('Step',model()).click();const one=await waitState(r,{cursor:1});assert.deepEqual(one.frame.state.queue,['b','c']);await details('Graph text alternative',model());await model().getByText('a → b',{exact:true}).waitFor();await screenshot('graph-state',{scroll:model().getByText('Directed graph',{exact:true})});
   await button('Back step',model()).click();await waitState(r,{cursor:0});await button('Replay next',model()).click();assert.deepEqual((await waitState(r,{cursor:1})).frame,one.frame);
   for(let i=1;i<4;i++){await button('Step',model()).click();await waitState(r,{cursor:i+1});}
   const end=await state(r);assert.deepEqual(end.frame.state.visited,['a','b','c','d']);assert.equal(end.frame.state.edgeChecks,4);assert.equal(end.frame.state.done,true);assert.equal(await xp(),0);
 });
 await check('Reader inline and expanded same durable session, exact anchor, actual scenario receipts',async()=>{
   await openLesson();await field('Reading outline').selectOption(blockId);await button('Open model',scope()).click();await scope().getByText('Current observation',{exact:true}).waitFor();const initial=await state(ref);
   await button('Step',scope()).click();await waitState(ref,{cursor:1});await button('Expand model',scope()).click();await button('Return to lesson',scope()).waitFor();assert.equal((await state(ref)).id,initial.id);assert.equal((await state(ref)).cursor,1);assert.equal((await call('getResume')).blockId,blockId);await screenshot('expanded-search',{scroll:scope().getByRole('heading',{name:'Current observation'})});
   await button('Return to lesson',scope()).click();await field('Reading outline').waitFor();assert.equal(await field('Reading outline').inputValue(),blockId);assert.equal((await call('getResume')).blockId,blockId);
   await button('Start scenario',main().locator('section[aria-label="Observe first match"]')).click();await button('Submit scenario',scope()).waitFor();await finishSearch(ref,scope());
   await field('Observed answer',scope()).fill('2');await button('Submit scenario',scope()).click();await scope().getByText(/^Scenario not passed/).waitFor();assert.equal(await xp(),0);
   await field('Observed answer',scope()).fill('1');await button('Submit scenario',scope()).click();await scope().getByText(/^Scenario passed/).waitFor();assert.equal(await xp(),20);await screenshot('scenario-receipt',{scroll:scope().getByLabel('Scenario result',{exact:true})});
   await button('Submit scenario',scope()).click();await scope().getByText(/^Previously recorded:/).waitFor();assert.equal(await xp(),20);
   await button('Return to lesson',scope()).click();await button('Start Final Assessment').waitFor();assert.equal(await button('Start Final Assessment').isEnabled(),true);
   const attempts=await call('listAttempts',{courseId:ref.courseId,revisionId:ref.revisionId,lessonId:ref.lessonId},0,20);assert.equal(attempts.items.filter(a=>a.activityId===ids.core).length,2);assert.ok(attempts.items.some(a=>a.passed&&a.criteria[0].modelObservation?.observed===1));
   await session.restart();attach();await openExplorer();await field('Find models').fill(definition.title);await button('Search models').click();await button('Open '+definition.title).click();await model().getByText('Current observation',{exact:true}).waitFor();const resumed=await state(ref);assert.equal(resumed.id,initial.id);assert.equal(resumed.frame.state.done,true);
   await button('Open source lesson').click();await scope().waitFor();await field('Reading outline').waitFor();assert.equal(await field('Reading outline').inputValue(),blockId);await button('Return to Explorer').click();await model().getByText('Current observation',{exact:true}).waitFor();assert.equal((await state(ref)).id,initial.id);
 });
 await check('actual 200 percent zoom: seven destinations stay reachable',async()=>{
   await screenshot('explorer-zoom200',{zoom:2,width:640,height:480});
   const w=await session.app.browserWindow(page);await w.evaluate(win=>{win.webContents.setZoomFactor(2);win.setContentSize(640,480);});await page.waitForFunction(()=>Math.abs(innerWidth-320)<=2);
   await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
   const geometry=await page.getByRole('navigation',{name:'Main navigation'}).locator('button').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {label:e.getAttribute('aria-label'),visible:r.top>=0&&r.bottom<=innerHeight+1,hit:hit===e||e.contains(hit)};}));assert.equal(geometry.length,7);assert.ok(geometry.every(x=>x.visible&&x.hit),JSON.stringify(geometry));
   await w.evaluate(win=>{win.webContents.setZoomFactor(1);win.setContentSize(1024,760);});
 });
 await check('author registered model and scenario through native Editor, validate/preview/commit',async()=>{
   await nav('Library').click();await button(names.course).click();await button('Course actions').click();await button('Fork course').click();await page.getByRole('dialog').getByRole('button',{name:'Fork course',exact:true}).click();
   await field('Course title').waitFor();await field('Course title').fill('QA authored Explorer');await button('Edit lesson').first().click();await field('Lesson title').waitFor();
   await field('Block type').selectOption('explorer');await button('Add block').click();await field('Model template').selectOption('stack-queue');await button('Add model block').click();
   await field('Model title').fill('Authored queue');await field('Model explanation').fill('Observe queue removal and remaining items.');await field('Sequence mode').selectOption('queue');await field('Capacity').fill('3');await field('Initial values').fill('4, 5');await button('Apply model configuration').click();await main().getByText('Model configuration validated and applied to draft.',{exact:true}).waitFor();await screenshot('editor-model',{scroll:field('Model title')});
   await button('Preview model configuration').click();await model().getByText('Draft preview · no session, attempt or XP is recorded.',{exact:true}).waitFor();await button('Dequeue',model()).click();await model().getByText('Removed 4.',{exact:true}).waitFor();assert.equal(await xp(),20);
   await button('Close configuration preview').click();await button('Tasks & assessment').click();await button('New Explorer task').click();await field('Scenario model').selectOption({label:'Authored queue'});await field('Observation metric').selectOption('size');await field('Predicate value').fill('1');await button('Add scenario task').click();await main().getByText('Advanced · Explorer scenario',{exact:true}).waitFor();
   await button('Validate draft').click();await main().getByText('Draft is valid.',{exact:true}).waitFor();await button('Commit revision').click();await page.getByRole('dialog').getByRole('button',{name:'Commit revision',exact:true}).click();await button('Open course').waitFor();
   const published=(await call('listExplorerModels','Authored queue',0,20)).items.find(x=>x.origin==='course');assert.ok(published);const current=await call('getLesson',{courseId:published.ref.courseId,revisionId:published.ref.revisionId,lessonId:published.ref.lessonId});assert.ok(current.tasks.some(t=>t.scenario?.blockId===published.ref.blockId&&t.scenario.metric==='size'));assert.equal(await xp(),20);
 });
 assert.deepEqual(session.errors,[]);assert.deepEqual(session.requests,[]);
 console.log('PRAXIS_EXPLORER_UX '+JSON.stringify({scenarios:report.scenarios.length,screens:report.screens}));
}catch(e){report.errors.push(String(e));report.failedStep=active;console.error('EXPLORER UX FAILURE '+active,e);if(page){try{report.failureText=(await page.locator('body').innerText({timeout:3000})).slice(0,16000);console.error(report.failureText);await page.screenshot({path:join(output,'failure.png'),timeout:5000});}catch{}}throw e;}
finally{await writeFile(join(output,'summary.json'),JSON.stringify(report,null,2));if(session){let timer;try{await Promise.race([session.dispose(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Disposable test shutdown timed out')),10000);})]);}catch(e){try{session.app?.process()?.kill();}catch{}if(!report.errors.length)throw e;}finally{clearTimeout(timer);}}}
