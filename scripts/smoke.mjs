import { _electron as electron } from 'playwright';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFixture } from './create-course-fixture.mjs';
import { performance } from 'node:perf_hooks';
const dir=await mkdtemp(join(tmpdir(),'praxis-smoke-'));
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap'),PRAXIS_QA_CLOCK:'1'};
if(process.env.PRAXIS_REQUIRE_PACKAGED==='1')assert.ok(process.env.PRAXIS_EXECUTABLE,'Packaged executable is required');
const launch=(override={})=>electron.launch({...(process.env.PRAXIS_EXECUTABLE?{executablePath:process.env.PRAXIS_EXECUTABLE,args:[]}:{args:['.']}),env:{...env,...override},timeout:60000});
let app;
try {
  app=await launch();
  const page=await app.firstWindow();
  await page.context().setOffline(true);
  assert.equal(await app.evaluate(({app})=>app.isPackaged),!!process.env.PRAXIS_EXECUTABLE);
  await page.getByRole('heading',{name:'Choose your data directory',exact:true}).waitFor();
  const fonts=await page.evaluate(async()=>{
    const probes=[['Space Grotesk','Praxis'],['IBM Plex Sans','Praxis'],['JetBrains Mono','const'],['Noto Sans JP','日本語']];
    return Promise.all(probes.map(async([family,text])=>({family,loaded:(await document.fonts.load('400 15px "'+family+'"',text)).length})));
  });
  for(const font of fonts)assert.ok(font.loaded>0,'Local font did not load offline: '+font.family);
  console.log('PRAXIS_OFFLINE_FONTS_PASS '+JSON.stringify(fonts));
  assert.equal((await page.evaluate(()=>window.praxis.getStorage())).configured,false);
  await page.evaluate(()=>window.praxis.setAppearance({theme:'Aurora',mode:'dark',textScale:1.25,resourceSaver:true}));
  const root=join(dir,'custom');
  const result=await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),root);
  assert.equal(result.restartRequired,true);
  const testClock=join(env.PRAXIS_BOOTSTRAP_DIR,'qa-clock-ms.txt');let clock=Date.UTC(2026,0,1);await writeFile(testClock,String(clock));
  await app.close();app=undefined;
  app=await launch();
  const next=await app.firstWindow();
  await next.context().setOffline(true);
  const state=await next.evaluate(()=>window.praxis.getStorage());
  assert.equal(state.root,root);assert.equal(state.configured,true);assert.equal(state.restartRequired,false);
  assert.deepEqual(await next.evaluate(()=>window.praxis.getAppearance()),{theme:'Aurora',mode:'dark',textScale:1.25,resourceSaver:true});
  await next.getByRole('heading',{name:/^(Your library is empty|Home)$/}).first().waitFor();
  const embedded=await app.evaluate(async({app})=>{
    const { DatabaseSync }=process.getBuiltinModule('node:sqlite');
    const db=new DatabaseSync(':memory:');
    try{db.exec("CREATE VIRTUAL TABLE sample USING fts5(value); INSERT INTO sample VALUES ('praxis');");
      return {versions:process.versions,userData:app.getPath('userData'),match:db.prepare("SELECT value FROM sample WHERE sample MATCH 'praxis'").get()?.value};
    }finally{db.close();}
  });
  assert.equal(embedded.userData,state.paths.session);assert.equal(embedded.match,'praxis');
  console.log(JSON.stringify(embedded));
  const [inspection,initialCourses,initialResume]=await next.evaluate(()=>Promise.all([window.praxis.inspectStorage(),window.praxis.listCourses(),window.praxis.getResume()]));
  assert.equal(initialCourses.items.length,0);assert.equal(initialResume,null);
  assert.equal(inspection.categories.find(c=>c.category==='database').path,state.paths.database);
  await next.evaluate(()=>window.praxis.setRetention('cache',{maxAgeMs:0,maxBytes:0}));
  // A new request after idle retirement must reopen the same durable database.
  await new Promise(resolve=>setTimeout(resolve,3000));
  assert.equal((await next.evaluate(()=>window.praxis.inspectStorage())).categories.find(c=>c.category==='cache').policy.maxBytes,0);
  const cleaned=await next.evaluate(()=>window.praxis.cleanStorage());assert.equal(cleaned.removed,0);
  const backup=await next.evaluate(()=>window.praxis.backupDatabase());assert.ok(backup.endsWith('.sqlite'));
  await writeFile(join(state.paths.library,'test.json'),'preserve');
  // Actual native picker seam, real archive/worker/IPC, offline renderer.
  const source=writeFixture(join(dir,'algorithm-fundamentals.praxis-course'));
  const long=writeFixture(join(dir,'algorithm-long.praxis-course'),{long:true,mutate:m=>{m.id='praxis-dev-algorithms-long';m.title='Algorithm fundamentals (long)';}});
  const bad=join(dir,'invalid.praxis-course');await writeFile(bad,'invalid zip');
  const pick=async path=>app.evaluate(({dialog},p)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[p]});},path);
  await pick(bad);assert.equal((await next.evaluate(()=>window.praxis.importCourse())).status,'rejected');
  await pick(source);const importStart=performance.now();
  const imported=await next.evaluate(()=>window.praxis.importCourse());const importMs=performance.now()-importStart;
  assert.equal(imported.status,'imported');assert.equal((await next.evaluate(()=>window.praxis.importCourse())).status,'duplicate');
  assert.equal((await next.evaluate(()=>window.praxis.listCourses())).items.length,1);
  const ref={courseId:'praxis-dev-algorithms',revisionId:'r1',lessonId:'linear'};
  const doc=await next.evaluate(r=>window.praxis.getLesson(r),ref);assert.equal(doc.blocks.length,5);assert.ok(!JSON.stringify(doc).includes('correctChoiceId'));
  const submit=async(activityId,answers,submissionId=randomUUID())=>next.evaluate(s=>window.praxis.submitActivity(s),{...ref,activityId,answers,submissionId});
  const final={'f1':'choice-2','f2':'choice-1','f3':'choice-3','f4':'choice-2','f5':'choice-2'};
  await assert.rejects(submit('final',final),/Core Tasks/);
  const key=randomUUID(),core=await submit('trace-task',{'core-trace':'choice-2'},key);
  assert.equal(core.attempt.passed,true);assert.equal(core.progression.grants[0].xp,20);assert.equal((await submit('trace-task',{'core-trace':'choice-2'},key)).replayed,true);
  await submit('cost-task',{'core-cost':'choice-3'});
  const fail=await submit('final',{...final,f1:'choice-1'});assert.equal(fail.attempt.percent,80);assert.equal(fail.progress.completed,false);
  const pass=await submit('final',final);assert.equal(pass.progress.completed,true);assert.equal(pass.progress.fullCompletion,false);
  assert.equal((await submit('advanced-task',{'advanced-trace':'choice-3'})).progress.fullCompletion,true);
  const originalProfile=await next.evaluate(()=>window.praxis.getProfile());assert.equal(originalProfile.level.xp,220);assert.equal(originalProfile.grantCount,5);assert.equal((await next.evaluate(()=>window.praxis.listReviews())).items.length,0);
  await next.evaluate(r=>window.praxis.saveAnchor(r,'code'),ref);
  await pick(long);
  const longStart=performance.now();
  const longSample=await next.evaluate(async()=>{
    let settled=false;const pending=window.praxis.importCourse().finally(()=>{settled=true;});let overlap=false;
    for(let i=0;i<20&&!settled;i++){if((await window.praxis.getStorageOperation())?.kind==='import-course'){overlap=true;break;}}
    const t=performance.now();await window.praxis.getAppearance();const pingMs=performance.now()-t;
    return {receipt:await pending,overlap,pingMs};
  });
  const longImportMs=performance.now()-longStart;assert.equal(longSample.receipt.status,'imported');
  const longRef={...ref,courseId:'praxis-dev-algorithms-long'};
  const samples={small:[],long:[],list:[]};
  for(let i=0;i<20;i++){
    for(const [name,r] of [['small',ref],['long',longRef]]){
      const t=performance.now();const doc=await next.evaluate(r=>window.praxis.getLesson(r),r);
      assert.equal(doc.blocks.length,name==='small'?5:185);samples[name].push(performance.now()-t);
    }
    const t=performance.now();assert.equal((await next.evaluate(()=>window.praxis.listCourses())).items.length,2);samples.list.push(performance.now()-t);
  }
  const stat=a=>{const s=[...a].sort((a,b)=>a-b);return {n:a.length,p50:s[Math.ceil(a.length*.5)-1],p95:s[Math.ceil(a.length*.95)-1],max:s.at(-1),samples:a};};
  await new Promise(resolve=>setTimeout(resolve,2500));const wakeStart=performance.now();assert.equal((await next.evaluate(r=>window.praxis.getLesson(r),ref)).progress.fullCompletion,true);const idleWakeLessonMs=performance.now()-wakeStart;
  console.log('PRAXIS_LEARNING_PROFILE '+JSON.stringify({platform:process.platform,packaged:!!env.PRAXIS_EXECUTABLE,scope:'worker+IPC, not Reader rendering; warm repeated operations',importMs,longImportMs,importPingMs:longSample.pingMs,importOverlapObserved:longSample.overlap,idleWakeLessonMs,smallBlocks:5,longBlocks:185,small:stat(samples.small),long:stat(samples.long),list:stat(samples.list)}));
  const moved=join(dir,'moved');
  await next.evaluate(root=>window.praxis.scheduleRelocation({root,overrides:{}}),moved);
  await app.close();app=undefined;
  app=await launch();
  const migration=await app.firstWindow();
  await migration.context().setOffline(true);
  const receipt=await migration.evaluate(()=>window.praxis.getStorage());
  assert.equal(receipt.root,moved);assert.equal(receipt.restartRequired,true);
  await app.close();app=undefined;
  app=await launch();
  const relocated=await app.firstWindow();
  await relocated.context().setOffline(true);
  const updated=await relocated.evaluate(()=>window.praxis.getStorage());
  assert.equal(updated.root,moved);assert.equal(updated.recoveryError,undefined);
  assert.equal(await readFile(join(updated.paths.library,'test.json'),'utf8'),'preserve');
  assert.equal(await readFile(join(state.paths.library,'test.json'),'utf8'),'preserve');
  // Deliberately submit both orders of the original collision in one renderer turn.
  // Actual IPC/worker: no sleep, retry, renderer quiescence wait or error suppression.
  const overlap=await relocated.evaluate(async r=>{
    const a=await Promise.all([window.praxis.getResume(),window.praxis.inspectStorage(),window.praxis.getLesson(r)]);
    const b=await Promise.all([window.praxis.inspectStorage(),window.praxis.listAttempts(r),window.praxis.getResume()]);
    return {a,b};
  },ref);
  assert.equal(overlap.a[0].blockId,'code');
  assert.equal(overlap.a[1].categories.find(c=>c.category==='cache').policy.maxBytes,0);
  assert.equal(overlap.a[2].progress.fullCompletion,true);
  assert.equal(overlap.b[0].categories.find(c=>c.category==='cache').policy.maxBytes,0);
  assert.equal(overlap.b[1].items.length,5);assert.equal(overlap.b[2].blockId,'code');
  console.log('PRAXIS_STORAGE_LEARNING_OVERLAP_PASS');
  console.log('PRAXIS_OFFLINE_LEARNING_SMOKE_PASS');
  // Build a real course from a blank draft through sandboxed IPC, not direct DB manipulation.
  const call=(p,m,...args)=>p.evaluate(({m,args})=>window.praxis[m](...args),{m,args});
  assert.deepEqual(await call(relocated,'getProfile'),originalProfile);
  const due=(await call(relocated,'listReviews',0,20,false)).items[0];clock=Date.parse(due.dueAt);await writeFile(testClock,String(clock));
  const review=await call(relocated,'startReview',due.id);assert.ok(!JSON.stringify(review).includes('correctChoiceId'));
  const keys=JSON.parse(await readFile(new URL('../fixtures/iteration-a/lessons/linear.json',import.meta.url),'utf8'));
  const q=[...keys.tasks.flatMap(t=>t.questions),...keys.finalAssessment.questions,...keys.blocks.flatMap(b=>b.type==='quiz'?[b.question]:[])].find(q=>q.id===review.question.id);
  const reviewed=await call(relocated,'submitReview',review.id,q.correctChoiceId);assert.equal(reviewed.correct,true);assert.equal(reviewed.progression.grants[0].xp,10);
  assert.equal((await call(relocated,'submitReview',review.id,q.correctChoiceId)).replayed,true);
  const plan=await call(relocated,'saveLearningPath',{title:'Original study path',goal:'Review search',steps:[{id:'search-lesson',resource:{kind:'lesson',...ref},optional:false,prerequisites:[]}]});
  assert.equal(plan.steps[0].completed,true);assert.equal((await call(relocated,'listLearningPaths')).items.length,1);
  const progressionTimes=[];for(let i=0;i<20;i++){const t=performance.now();assert.equal((await call(relocated,'getProfile')).level.xp,230);progressionTimes.push(performance.now()-t);}
  console.log('PRAXIS_PROGRESSION_PROFILE '+JSON.stringify({platform:process.platform,packaged:!!env.PRAXIS_EXECUTABLE,profile:stat(progressionTimes),grants:6}));
  console.log('PRAXIS_PROGRESSION_SMOKE_PASS');
  const token=d=>({id:d.id,hash:d.hash});
  const authored=await Promise.all(['linear','binary'].map(async id=>JSON.parse(await readFile(new URL('../fixtures/iteration-a/lessons/'+id+'.json',import.meta.url),'utf8'))));
  let draft=await call(relocated,'createDraft',{title:'Original authoring smoke',language:'en',author:'Praxis test',license:'CC0-1.0'});
  assert.equal((await call(relocated,'validateDraft',token(draft))).valid,false);
  const old=token(draft);
  draft=await call(relocated,'saveDraftOutline',old,{...draft.outline,summary:'Native authoring and offline search',modules:[{id:'search',title:'Algorithms',lessons:authored.map(l=>({id:l.id,title:l.title}))}]});
  await assert.rejects(call(relocated,'saveDraftOutline',old,draft.outline),/Draft changed/);
  assert.equal((await call(relocated,'getDraftLesson',draft.id,'linear')).blocks.length,0);
  const saveTimes=[];
  authored[0].finalAssessment.questions[0].feedback='PRIVATE-KEY-CANARY-ALPHA';
  authored[0].blocks.push({id:'technical-id',type:'code',language:'typescript',code:'const value = Array.prototype.find;'});
  const registry=await call(relocated,'listModelTemplates');assert.equal(registry.length,3);
  const model=registry.find(t=>t.type==='search-comparison').defaultDefinition;
  authored[0].blocks.push({id:'search-model',type:'explorer',definition:model});
  authored[0].tasks[0]={...authored[0].tasks[0],questions:[],passPercent:100,scenario:{id:'search-observation',blockId:'search-model',objectiveId:'trace',metric:'binary-index',operator:'eq',value:1}};
  for(const l of authored){const t=performance.now();draft=await call(relocated,'saveDraftLesson',token(draft),l);saveTimes.push(performance.now()-t);}
  await app.close();app=undefined;
  app=await launch();const contentPage=await app.firstWindow();await contentPage.context().setOffline(true);
  await call(contentPage,'getStorage');assert.deepEqual(await call(contentPage,'getDraft',draft.id),draft);
  assert.equal((await call(contentPage,'validateDraft',token(draft))).valid,true);
  const commitStart=performance.now();const course=(await call(contentPage,'commitDraft',token(draft))).course,commitMs=performance.now()-commitStart;
  assert.equal(course.lessonCount,2);assert.equal((await call(contentPage,'getCourseCapabilities',course.id)).origin,'personal');
  assert.equal((await call(contentPage,'listDrafts')).items.length,0);
  const target={courseId:course.id,revisionId:course.revisionId,lessonId:'linear'};
  assert.ok(!(JSON.stringify(await call(contentPage,'getLesson',target))).includes('correctChoiceId'));
  const topic=await call(contentPage,'saveTopic',{label:'Algorithms',description:'Computing',parentId:null});
  const concept=await call(contentPage,'saveConcept',{label:'Linear search',aliases:['Sequential lookup'],definition:'Examine each item',explanation:'Search from left to right',topicIds:[topic.id],language:'en'});
  const second=await call(contentPage,'saveConcept',{label:'Index',aliases:[],definition:'A position',explanation:'',topicIds:[topic.id],language:'en'});
  await call(contentPage,'addRelation',{fromId:concept.id,toId:second.id,kind:'requires',rationale:'Positions'});
  await assert.rejects(call(contentPage,'addRelation',{fromId:second.id,toId:concept.id,kind:'requires',rationale:''}),/cycle/);
  assert.equal((await call(contentPage,'addConceptLink',concept.id,target,'trace')).missing,false);
  const collection=await call(contentPage,'saveCollection','Algorithms');const resource={kind:'course',courseId:course.id,revisionId:course.revisionId};
  await call(contentPage,'setCollectionItem',collection.id,resource,true);await call(contentPage,'setFavorite',resource,true);
  assert.equal((await call(contentPage,'listCollectionItems',collection.id)).items.length,1);
  const rebuildStart=performance.now();const rebuild=await call(contentPage,'rebuildSearch'),rebuildMs=performance.now()-rebuildStart;assert.deepEqual(rebuild.errors,[]);
  const searchTimes=[];for(let i=0;i<20;i++){const t=performance.now();const hits=await call(contentPage,'searchContent',{query:'Sequential lookup',kind:'concept'});searchTimes.push(performance.now()-t);assert.equal(hits.items[0].locator.conceptId,concept.id);assert.equal(hits.items[0].exact,true);}
  assert.equal((await call(contentPage,'searchContent',{query:'Array.prototype.find'})).items[0].locator.blockId,'technical-id');
  assert.equal((await call(contentPage,'searchContent',{query:'PRIVATE-KEY-CANARY-ALPHA'})).items.length,0);
  const explorerSource={kind:'lesson',...target,blockId:'search-model'};
  let session=await call(contentPage,'openExplorer',explorerSource);
  assert.deepEqual(await call(contentPage,'openExplorer',explorerSource),session);
  const xpBefore=(await call(contentPage,'getProfile')).level.xp;
  const transitionTimes=[];
  while(session.frame.canStep){const t=performance.now();session=await call(contentPage,'commandExplorer',session.id,session.version,{kind:'step'});transitionTimes.push(performance.now()-t);}
  assert.equal(session.frame.state.binary.found,1);assert.equal(session.frame.state.linear.found,1);
  assert.equal((await call(contentPage,'getProfile')).level.xp,xpBefore);
  const request={sessionId:session.id,version:session.version,submissionId:randomUUID(),activityId:'trace-task',prediction:1};
  const scenario=await call(contentPage,'submitExplorerScenario',request);assert.equal(scenario.attempt.passed,true);assert.equal(scenario.evidence[0].modelObservation.observed,1);
  // Same normalized objective already earned in the original course; cannot farm via authored copy.
  assert.equal(scenario.progression.grants.length,0);assert.equal((await call(contentPage,'submitExplorerScenario',request)).replayed,true);
  const template={kind:'template',modelType:'stack-queue'};let queue=await call(contentPage,'openExplorer',template);
  queue=await call(contentPage,'commandExplorer',queue.id,queue.version,{kind:'configure',config:{type:'stack-queue',mode:'queue',capacity:4,values:[1,2]}});
  const timings=[];for(let i=0;i<20;i++){const t=performance.now();queue=await call(contentPage,'commandExplorer',queue.id,queue.version,i%2?{kind:'insert',value:i}:{kind:'remove'});timings.push(performance.now()-t);}
  const graph=registry.find(t=>t.type==='graph-traversal').defaultDefinition,graphFrame=await call(contentPage,'previewExplorer',graph,[{kind:'step'},{kind:'step'},{kind:'step'},{kind:'step'}]);assert.equal(graphFrame.state.done,true);assert.deepEqual(graphFrame.state.visited,['a','b','c','d']);
  assert.ok((await call(contentPage,'listExplorerModels','Search comparison')).items.some(x=>x.ref.kind==='lesson'&&x.ref.blockId==='search-model'));
  let longSearch=await call(contentPage,'openExplorer',{kind:'template',modelType:'search-comparison'});
  longSearch=await call(contentPage,'commandExplorer',longSearch.id,longSearch.version,{kind:'configure',config:{type:'search-comparison',values:Array.from({length:64},(_,i)=>i),target:99}});
  const longTransitions=[],readerConcurrent=[];
  while(longSearch.frame.canStep){
    const t=performance.now(),pending=call(contentPage,'commandExplorer',longSearch.id,longSearch.version,{kind:'step'}).then(v=>{longTransitions.push(performance.now()-t);return v;});
    if(longSearch.cursor%3===0){const rt=performance.now();const doc=await call(contentPage,'getLesson',target);readerConcurrent.push(performance.now()-rt);assert.equal(doc.title,authored[0].title);}
    longSearch=await pending;
  }
  assert.equal(longSearch.frame.state.linear.comparisons,64);assert.equal(longSearch.frame.state.binary.found,null);assert.ok(readerConcurrent.length>=20);
  console.log('PRAXIS_EXPLORER_CONCURRENT_PROFILE '+JSON.stringify({platform:process.platform,packaged:!!env.PRAXIS_EXECUTABLE,scope:'worker+IPC, not renderer or empirical algorithm time',longSearch:stat(longTransitions),readerDuringTransition:stat(readerConcurrent)}));
  console.log('PRAXIS_EXPLORER_PROFILE '+JSON.stringify({platform:process.platform,packaged:!!env.PRAXIS_EXECUTABLE,search:stat(transitionTimes),sequence:stat(timings)}));
  await app.close();app=undefined;app=await launch();const restored=await app.firstWindow();await restored.context().setOffline(true);await call(restored,'getStorage');
  assert.deepEqual(await call(restored,'getExplorerSession',session.id),session);
  assert.equal((await call(restored,'getExplorerSession',queue.id)).historyLength,20);
  console.log('PRAXIS_EXPLORER_SMOKE_PASS');
  const exportPath=join(dir,'author-export.praxis-course');
  await app.evaluate(({dialog},p)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:p});},exportPath);
  const exportStart=performance.now(),exported=await call(restored,'exportCourse',course.id,course.revisionId),exportMs=performance.now()-exportStart;
  assert.equal(exported.status,'exported');assert.equal(exported.path,exportPath);
  await app.evaluate(({dialog},p)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[p]});},exportPath);
  assert.equal((await call(restored,'importCourse')).status,'duplicate');
  console.log('PRAXIS_CONTENT_PROFILE '+JSON.stringify({platform:process.platform,packaged:!!env.PRAXIS_EXECUTABLE,scope:'worker+IPC, not Editor rendering',saveTimes,commitMs,rebuildMs,exportMs,search:stat(searchTimes)}));
  await app.close();app=undefined;
  // Import actual exported bytes into a different isolated profile with no private records.
  const freshEnv={PRAXIS_BOOTSTRAP_DIR:join(dir,'fresh-bootstrap'),PRAXIS_QA_CLOCK:'0'};
  app=await launch(freshEnv);const freshSetup=await app.firstWindow();await freshSetup.context().setOffline(true);
  await call(freshSetup,'configureStorage',{root:join(dir,'fresh-data'),overrides:{}});
  await app.close();app=undefined;app=await launch(freshEnv);
  const fresh=await app.firstWindow();await fresh.context().setOffline(true);await call(fresh,'getStorage');
  await app.evaluate(({dialog},p)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[p]});},exportPath);
  assert.equal((await call(fresh,'importCourse')).status,'imported');
  assert.equal((await call(fresh,'getCourse',course.id)).completedCount,0);
  assert.equal((await call(fresh,'getProfile')).level.xp,0);assert.equal((await call(fresh,'listLearningPaths')).items.length,0);
  assert.equal((await call(fresh,'listConcepts')).items.length,0);assert.equal((await call(fresh,'listFavorites')).items.length,0);assert.equal((await call(fresh,'listAttempts',target)).items.length,0);
  assert.equal((await call(fresh,'getLesson',target)).blocks.length,7);assert.equal((await call(fresh,'openExplorer',explorerSource)).historyLength,0);
  console.log('PRAXIS_NATIVE_CONTENT_SMOKE_PASS');
  await app.close();app=undefined;
  await rm(join(updated.paths.database,'praxis.sqlite'));
  app=await launch();
  const missingDb=await app.firstWindow();
  await missingDb.context().setOffline(true);
  assert.match((await missingDb.evaluate(()=>window.praxis.getStorage())).recoveryError,/SQLite database is missing/);
  await app.close();app=undefined;
  await rm(updated.paths.library,{recursive:true});
  app=await launch();
  const recovery=await app.firstWindow();
  await recovery.context().setOffline(true);
  const failed=await recovery.evaluate(()=>window.praxis.getStorage());
  assert.ok(failed.recoveryError);assert.equal(failed.root,moved);
  assert.equal(await readFile(join(state.paths.library,'test.json'),'utf8'),'preserve');
  console.log('PRAXIS_DESKTOP_SMOKE_PASS');
}finally{if(app)await app.close();await rm(dir,{recursive:true,force:true});}
