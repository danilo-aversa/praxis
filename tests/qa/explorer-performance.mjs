import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {setTimeout as sleep} from 'node:timers/promises';
import {cpus,totalmem,platform,release,arch} from 'node:os';
import {startExplorerSession,callForExplorer,templateRef,modelRef,explorerCourse,lessonReference,definition,commandSession,sequenceConfig,ledger,reportFor,closeReport} from './explorer-session.mjs';
import {summary,measureReady,processMetrics,osCounters,normalizedIdle} from './performance-metrics.mjs';
import {nav,heading,command,goLibrary,openCourse,openLesson} from './learning-ui-acceptance.mjs';
import {pickArchive} from './learning-session.mjs';
import {courseFixture} from './learning-fixture.mjs';
const output=process.env.PRAXIS_QA_EXPLORER_PERF_OUTPUT??'qa-output/explorer-performance',report={...reportFor('performance'),environment:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramBytes:totalmem(),runner:process.env.RUNNER_NAME??'local',power:'unknown',gpu:'not qualified',cache:'process warm; OS disk cache not flushed'},samples:{preview:[],state:[],step:[],configure:[],longTrace:[],uiStep:[],uiOpen:[],readerNavigation:[],readerConcurrent:[],idle:[],growth:[]}};
let s;
try{
 s=await startExplorerSession({output});const call=callForExplorer(s);const baseline=await ledger(call);
 const config={type:'search-comparison',values:Array.from({length:64},(_,i)=>i),target:63},def=definition(config),actions=Array.from({length:64},()=>({kind:'step'}));
 const sample=async(key,fn,validate)=>{const t=performance.now(),v=await fn();report.samples[key].push(performance.now()-t);validate(v);return v;};
 let session=await call('openExplorer',templateRef('search-comparison'));
 for(let i=0;i<20;i++){
   await sample('preview',()=>call('previewExplorer',def,actions),f=>{assert.equal(f.state.done,true);assert.equal(f.state.linear.found,63);assert.equal(f.state.binary.found,63);});
   session=await sample('configure',()=>commandSession(call,session,{kind:'configure',config}),v=>assert.equal(v.cursor,0));
   session=await sample('step',()=>commandSession(call,session,{kind:'step'}),v=>assert.equal(v.cursor,1));
   await sample('state',()=>call('getExplorerSession',session.id),v=>assert.deepEqual(v.frame,session.frame));
 }
 const seq=sequenceConfig();const trace=Array.from({length:128},(_,i)=>i%2?{kind:'remove'}:{kind:'insert',value:i});for(let i=0;i<20;i++)await sample('longTrace',()=>call('previewExplorer',definition(seq),trace),v=>{assert.equal(v.step,128);assert.equal(v.state.operations,128);assert.deepEqual(v.state.values,[]);});
 await assert.rejects(call('previewExplorer',definition(seq),[...trace,{kind:'remove'}]));
 // Real model and ordinary Reader, same fixture with the long mixed lesson.
 const f=explorerCourse({courseId:'qa-explorer-perf',long:true}),r=lessonReference(f);
 assert.equal((await s.importBytes('perf',f.archive)).status,'imported');report.dataset={courseId:r.courseId,lessons:f.lessons.length,blocks:f.lessons.reduce((n,l)=>n+l.blocks.length,0),searchValues:64,traceActions:128};
 const page=s.page;await page.emulateMedia({reducedMotion:'reduce'});await goLibrary(page);await openCourse(page,f.manifest.title);await openLesson(page,f.lessons[0].title);
 const block=page.locator('[data-block-id="'+modelRef(r).blockId+'"]');await command(block,'Open model').click();const root=block.locator('.px-model');await command(root,'Step').waitFor();
 let m=await call('openExplorer',modelRef(r));
 const history=n=>root.getByText('History position '+n+'/'+n+' · limit 128 actions',{exact:false});
 for(let i=0;i<20;i++){
   await command(root,'Reset model').click();await history(0).waitFor();
   report.samples.uiStep.push(await measureReady(()=>command(root,'Step').click(),()=>history(1).waitFor()));
   assert.equal((await call('getExplorerSession',m.id)).cursor,1);
 }
 // Actual long-lived ordinary navigation/reopen, verify correct model state on each return.
 for(let i=0;i<22;i++){
   const toHome=await measureReady(()=>nav(page,'Home').click(),()=>heading(page,'Home').waitFor());
   await goLibrary(page);await openCourse(page,f.manifest.title);
   const toReader=await measureReady(()=>command(page,f.lessons[0].title).click(),()=>page.getByRole('article',{name:'Lesson content'}).waitFor());
   const toModel=await measureReady(()=>command(block,'Open model').click(),()=>history(1).waitFor());
   if(i>=2){report.samples.readerNavigation.push(toHome,toReader);report.samples.uiOpen.push(toModel);}
   if([2,10,21].includes(i))report.samples.growth.push({cycle:i,...await processMetrics(s.app)});
 }
 // Real import/index writes concurrent with a visible model input. Report overlap
 // only when the operation is actually observed active, never infer from Promise.all.
 report.overlap=[];report.samples.pendingFeedback=[];for(let i=0;i<20;i++){
   await command(root,'Reset model').click();await history(0).waitFor();
   const corpus=courseFixture({courseId:'qa-d-work-'+i,long:true,mutateLesson:ls=>{const original=structuredClone(ls[0]);ls.splice(0,ls.length,...Array.from({length:20},(_,j)=>({...structuredClone(original),id:'lesson-'+j,title:'Concurrent lesson '+j})));}});
   const path=join(s.dir,'concurrent-'+i+'.praxis-course');await writeFile(path,corpus.archive);await pickArchive(s.app,path);
   const t=performance.now(),work=page.evaluate(async()=>{const p=window.praxis.importCourse();const operation=await window.praxis.getStorageOperation();return {operation,receipt:await p};});let finished=false;work.then(()=>{finished=true;},()=>{finished=true;});
   // The actual storage-operation marker and unfinished request must both be
   // present at input dispatch; no inference from Promise.all alone.
   let operation=await call('getStorageOperation');for(let j=0;j<5&&!operation&&!finished;j++)operation=await call('getStorageOperation');
   const start=performance.now(),overlap=!finished&&operation?.kind==='import-course';
   // Install an observer before the click; measure actual DOM feedback, not locator polling.
   await root.evaluate(el=>{const report={click:null,pending:null,confirmed:null};window.__dTrace=report;const observer=new MutationObserver(()=>{if(report.click===null)return;if(report.pending===null&&el.querySelector('[aria-label="Model operation status"]')?.textContent?.includes('Awaiting local confirmation'))report.pending=performance.now()-report.click;if(report.confirmed===null&&el.textContent.includes('History position 1/1 · limit 128 actions')){report.confirmed=performance.now()-report.click;observer.disconnect();}});observer.observe(el,{subtree:true,childList:true,characterData:true});el.querySelectorAll('button').forEach(button=>{if(button.textContent.trim()==='Step')button.addEventListener('click',()=>{report.click=performance.now();},{capture:true,once:true});});});
   const result=await measureReady(()=>command(root,'Step').click(),()=>history(1).waitFor());const timing=await page.evaluate(()=>window.__dTrace);report.samples.pendingFeedback.push(timing.pending);const imported=await work;assert.equal(imported.receipt.status,'imported');report.samples.readerConcurrent.push(result);report.overlap.push({cycle:i,elapsed:performance.now()-t,inputStarted:start-t,observedOverlap:overlap,operation,importOperation:imported.operation,domTiming:timing});
 }
 const traceLines=async name=>(await readFile(join(s.env.PRAXIS_BOOTSTRAP_DIR,name),'utf8')).trim().split('\n').map(JSON.parse);
 const mainTrace=await traceLines('d-main-trace.jsonl'),workerTrace=await traceLines('d-worker-trace.jsonl');
 // Trace entries are serialized per owner. The final twenty imports are the concurrent corpus; pair each with the subsequent Step.
 const imports=mainTrace.filter(x=>x.kind==='import-course').slice(-20),wi=workerTrace.filter(x=>x.kind==='import-course').slice(-20);
 const transitions=imports.map((x,i)=>{const index=mainTrace.indexOf(x),step=mainTrace.slice(index+1).find(y=>y.kind==='explorer-write'&&y.command==='step');assert.ok(step);return {importMainMs:x.finished-x.started,importWorkerMs:wi[i].finished-wi[i].started,importInstallMs:wi[i].importedMs,indexMs:wi[i].indexMs,stepQueueMs:step.queueMs,stepMainMs:step.finished-step.started,dom:report.overlap[i].domTiming};});
 report.stageTrace=transitions;
 const sums=Object.fromEntries(['importMainMs','importWorkerMs','importInstallMs','indexMs','stepQueueMs','stepMainMs'].map(k=>[k,summary(transitions.map(x=>x[k]))]));
 console.log('PRAXIS_D_LATENCY_STAGES '+JSON.stringify({platform:process.platform,overlap:report.overlap.filter(x=>x.observedOverlap).length,missingPending:report.samples.pendingFeedback.filter(x=>x===null).length,pending:summary(report.samples.pendingFeedback.filter(Number.isFinite)),committedDom:summary(transitions.map(x=>x.dom.confirmed).filter(Number.isFinite)),stages:sums,rows:transitions}));
 if(process.env.PRAXIS_D_LATENCY_PAIR==='1'){
   assert.deepEqual(await ledger(call),baseline);assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
   console.log('PRAXIS_D_LATENCY_PAIR_PASS');
 }else{
 // Playback actually starts; navigate away and assert no subsequent mutation.
 await command(root,'Reset model').click();await history(0).waitFor();await command(root,'Run').click();await history(1).waitFor();await nav(page,'Home').click();await heading(page,'Home').waitFor();await sleep(500);const stopped=await call('getExplorerSession',m.id);await sleep(1200);assert.deepEqual(await call('getExplorerSession',m.id),stopped);
 await sleep(5000);const before=await osCounters(await processMetrics(s.app));for(let i=0;i<12;i++){await sleep(5000);report.samples.idle.push(await processMetrics(s.app));}
 report.normalizedIdleCpu=normalizedIdle(before,await osCounters(report.samples.idle.at(-1)));
 report.summary=Object.fromEntries(Object.entries(report.samples).filter(([k])=>!['idle','growth'].includes(k)).map(([k,v])=>[k,summary(v.filter(Number.isFinite))]));
 report.summary.idlePssKiB=summary(report.samples.idle.map(x=>x.pssKiB).filter(Number.isFinite));report.summary.idlePrivateBytesKiB=summary(report.samples.idle.map(x=>x.privateBytesKiB).filter(Number.isFinite));
 assert.deepEqual(await ledger(call),baseline);assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_EXPLORER_PD15 '+JSON.stringify({dataset:report.dataset,summary:report.summary,normalizedIdleCpu:report.normalizedIdleCpu,observedOverlap:report.overlap.filter(x=>x.observedOverlap).length}));
 }
}catch(error){report.errors.push(String(error));console.error('EXPLORER PD15 FAILURE',error);throw error;}
finally{await closeReport(s,output,'baseline',report);}
