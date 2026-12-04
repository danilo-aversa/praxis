import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdir,writeFile,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { cpus,totalmem,platform,release,arch } from 'node:os';
import { startLearningSession,lessonRef,ipc,pickArchive } from './learning-session.mjs';
import { courseFixture,courseCases,ids,names } from './learning-fixture.mjs';
import { nav,heading,command,goLibrary,openCourse,openLesson,lessonReady,waitUnbusy } from './learning-ui-acceptance.mjs';
import { measureReady,summary,processMetrics,osCounters,normalizedIdle } from './performance-metrics.mjs';

const output='qa-output/learning-performance';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local-unrecorded',harnessSha:process.env.GITHUB_SHA??'local-unrecorded',profile:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramBytes:totalmem(),runner:process.env.RUNNER_NAME??'local',packaged:!!process.env.PRAXIS_QA_EXECUTABLE,cache:'process-cold Reader open; OS cache not flushed; repeated navigation within one configured session',dataset:'two original two-lesson courses, one has a 125-block mixed lesson, 2000 unregistered 64-byte scan files',power:'unknown',gpu:'not qualified'},samples:{firstLessonOpen:[],navigation:[],input:[],longLessonOpen:[],concurrentInput:[],concurrentInspection:[],navigationStages:[],inputStages:[],growth:[],idle:[]},unavailable:[],errors:[]};
let s;
try{
  s=await startLearningSession({output,prefix:'praxis-qa-learning-perf-'});
  const fixtures=courseCases();
  assert.equal((await s.importBytes('small',fixtures.valid)).status,'imported');
  assert.equal((await s.importBytes('long',fixtures.long)).status,'imported');
  report.profile.viewport=await s.page.evaluate(()=>({width:innerWidth,height:innerHeight,scale:devicePixelRatio}));
  report.profile.resourceSaver=(await ipc(s.page,'getAppearance')).resourceSaver;
  const call=(method,...args)=>ipc(s.page,method,...args);
  const reach=async(title)=>{await goLibrary(s.page);await openCourse(s.page,title);await waitUnbusy(s.page);};
  // Separate first local Reader open from process launch. Each sample starts a new process.
  for(let i=0;i<20;i++){
    await s.restart();await reach(names.course);
    const duration=await measureReady(()=>command(s.page,names.first).click(),()=>lessonReady(s.page,names.first));
    await waitUnbusy(s.page);
    assert.equal(await s.page.getByRole('article',{name:'Lesson content'}).locator('[data-block-id]').count(),5);
    report.samples.firstLessonOpen.push(duration);
  }
  report.samples.growth.push({cycle:'initial-reader',...await processMetrics(s.app)});
  // Preserve the original end-to-ready definition and corpus; stage boundaries
  // are automation observations, not attributed to IPC or renderer internals.
  const navigationStages=async(button,title,cycle,direction)=>{
    const start=performance.now();
    await command(s.page,button).click();const actionReturned=performance.now();
    await lessonReady(s.page,title);const ready=performance.now();
    await waitUnbusy(s.page);const unbusy=performance.now();
    return {cycle,direction,actionMs:actionReturned-start,readyAfterActionMs:ready-actionReturned,readyMs:ready-start,unbusyAfterReadyMs:unbusy-ready};
  };
  for(let i=0;i<50;i++){
    const forward=await navigationStages('Next lesson',names.second,i,'forward');
    const back=await navigationStages('Previous lesson',names.first,i,'back');
    if(i>=2){report.samples.navigation.push(forward.readyMs,back.readyMs);report.samples.navigationStages.push(forward,back);}
    if([0,2,10,25,49].includes(i))report.samples.growth.push({cycle:i,...await processMetrics(s.app)});
  }
  const radio=async i=>{
    const group=s.page.getByRole('article',{name:'Lesson content'}).getByRole('group',{name:'What is the first step?',exact:true});
    const control=group.getByRole('radio').nth(i%2);
    const wasChecked=await control.isChecked(),start=performance.now();
    await control.check();const actionReturned=performance.now();
    assert.equal(await control.isChecked(),true);const verified=performance.now();
    report.samples.inputStages.push({index:i,wasChecked,actionMs:actionReturned-start,verifyMs:verified-actionReturned,totalMs:verified-start});
    return verified-start;
  };
  for(let i=0;i<20;i++)report.samples.input.push(await radio(i));
  // Long lesson open samples after route disposal; actual 125 semantic blocks.
  for(let i=0;i<20;i++){
    await waitUnbusy(s.page);await command(s.page,'Back to library').click();await heading(s.page,'Library').waitFor();
    await openCourse(s.page,names.long);await waitUnbusy(s.page);
    report.samples.longLessonOpen.push(await measureReady(()=>command(s.page,names.first).click(),()=>lessonReady(s.page,names.first)));
    await waitUnbusy(s.page);
    assert.equal(await s.page.getByRole('article',{name:'Lesson content'}).locator('[data-block-id]').count(),125);
  }
  report.samples.growth.push({cycle:'long-reader',...await processMetrics(s.app)});
  // Measure actual user input while a real worker scan runs. Overlap is recorded, not assumed.
  const scan=join(s.state.paths.cache,'qa-reader-scan');await mkdir(scan);
  for(let i=0;i<2000;i++)await writeFile(join(scan,String(i)),Buffer.alloc(64,97));
  for(let i=0;i<20;i++){
    const t=performance.now();
    const pending=s.page.evaluate(async()=>{const p=window.praxis.inspectStorage();const operation=await window.praxis.getStorageOperation();return {operation,inspection:await p};});
    const elapsed=await radio(i);const result=await pending;
    assert.ok(result.inspection.categories.length>0);
    report.samples.concurrentInput.push(elapsed);report.samples.concurrentInspection.push({durationMs:performance.now()-t,observedOverlap:result.operation?.kind==='inspect'});
  }
  await rm(scan,{recursive:true});
  // Real imported course under Reader load; use the actual picker seam, not a mock backend.
  const extra=courseFixture({courseId:'qa-background-course',long:true});const file=join(s.dir,'background.praxis-course');await writeFile(file,extra.archive);
  await pickArchive(s.app,file);
  const started=performance.now();
  const importing=s.page.evaluate(async()=>{const promise=window.praxis.importCourse();const operation=await window.praxis.getStorageOperation();return {operation,result:await promise};});
  const inputMs=await radio(0),imported=await importing;
  assert.equal(imported.result.status,'imported',JSON.stringify(imported.result));
  report.backgroundImport={durationMs:performance.now()-started,inputMs,operation:imported.operation,scope:'direct real IPC from Reader, native picker seam; overlap only if reported'};
  await sleep(5000);const initial=await processMetrics(s.app),before=await osCounters(initial);
  for(let i=0;i<12;i++){await sleep(5000);report.samples.idle.push(await processMetrics(s.app));}
  report.normalizedIdleCpu=normalizedIdle(before,await osCounters(report.samples.idle.at(-1)));
  assert.equal((await call('getLesson',lessonRef(ids.long))).blocks.length,125);
  assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
  for(const name of ['firstLessonOpen','input','longLessonOpen','concurrentInput'])assert.equal(report.samples[name].length,20,name+' sample count');
  assert.equal(report.samples.navigation.length,96);
  report.summary=Object.fromEntries(['firstLessonOpen','navigation','input','longLessonOpen','concurrentInput'].map(k=>[k,summary(report.samples[k])]));
  report.summary.idlePssKiB=summary(report.samples.idle.map(m=>m.pssKiB).filter(Number.isFinite));
  report.summary.idlePrivateBytesKiB=summary(report.samples.idle.map(m=>m.privateBytesKiB).filter(Number.isFinite));
  report.summary.concurrentInspection=summary(report.samples.concurrentInspection.map(m=>m.durationMs));
  assert.equal(report.samples.navigationStages.length,96);
  assert.equal(report.samples.inputStages.length,41);
  const stages=report.samples.navigationStages;
  report.navigationDiagnostics={action:summary(stages.map(x=>x.actionMs)),readyAfterAction:summary(stages.map(x=>x.readyAfterActionMs)),unbusyAfterReady:summary(stages.map(x=>x.unbusyAfterReadyMs)),top10:[...stages].sort((a,b)=>b.readyMs-a.readyMs).slice(0,10)};
  report.inputDiagnostics={ordinary:report.samples.inputStages.slice(0,20),duringInspection:report.samples.inputStages.slice(20,40),duringImport:report.samples.inputStages.at(-1),ordinaryNoops:report.samples.inputStages.slice(0,20).filter(x=>x.wasChecked).length,inspectionNoops:report.samples.inputStages.slice(20,40).filter(x=>x.wasChecked).length};
  console.log('PRAXIS_READER_PD15_STAGES '+JSON.stringify({navigation:report.navigationDiagnostics,input:report.inputDiagnostics}));
  report.observedInspections=report.samples.concurrentInspection.filter(x=>x.observedOverlap).length;
  report.unavailable.push('True OS-cold boot and reference-device/battery; Windows private resident footprint; no full search/Explorer/runtime yet; no calibrated hosted hard numerical threshold.');
  console.log('PRAXIS_READER_PD15 '+JSON.stringify({summary:report.summary,normalizedIdleCpu:report.normalizedIdleCpu,backgroundImport:report.backgroundImport,observedInspections:report.observedInspections}));
}catch(error){report.errors.push(String(error));throw error;}
finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'baseline.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
