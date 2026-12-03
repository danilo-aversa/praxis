import { _electron as electron } from 'playwright';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFixture } from './create-course-fixture.mjs';
import { performance } from 'node:perf_hooks';
const dir=await mkdtemp(join(tmpdir(),'praxis-smoke-'));
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
if(process.env.PRAXIS_REQUIRE_PACKAGED==='1')assert.ok(process.env.PRAXIS_EXECUTABLE,'Packaged executable is required');
const launch=()=>electron.launch({...(process.env.PRAXIS_EXECUTABLE?{executablePath:process.env.PRAXIS_EXECUTABLE,args:[]}:{args:['.']}),env,timeout:60000});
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
  assert.equal(core.attempt.passed,true);assert.equal((await submit('trace-task',{'core-trace':'choice-2'},key)).replayed,true);
  await submit('cost-task',{'core-cost':'choice-3'});
  const fail=await submit('final',{...final,f1:'choice-1'});assert.equal(fail.attempt.percent,80);assert.equal(fail.progress.completed,false);
  const pass=await submit('final',final);assert.equal(pass.progress.completed,true);assert.equal(pass.progress.fullCompletion,false);
  assert.equal((await submit('advanced-task',{'advanced-trace':'choice-3'})).progress.fullCompletion,true);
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
