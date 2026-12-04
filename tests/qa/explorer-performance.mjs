import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {setTimeout as sleep} from 'node:timers/promises';
import {cpus,totalmem,platform,release,arch} from 'node:os';
import {startExplorerSession,callForExplorer,templateRef,modelRef,explorerCourse,lessonReference,definition,commandSession,sequenceConfig,ledger,reportFor,closeReport} from './explorer-session.mjs';
import {summary,measureReady,processMetrics,osCounters,normalizedIdle} from './performance-metrics.mjs';
import {nav,heading,command,goLibrary,openCourse,openLesson} from './learning-ui-acceptance.mjs';
import {pickArchive} from './learning-session.mjs';
import {courseFixture} from './learning-fixture.mjs';
const output=process.env.PRAXIS_QA_EXPLORER_PERF_OUTPUT??'qa-output/explorer-performance',report={...reportFor('performance'),environment:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramBytes:totalmem(),runner:process.env.RUNNER_NAME??'local',power:'unknown',gpu:'not qualified',cache:'process warm; OS disk cache not flushed'},samples:{preview:[],state:[],step:[],configure:[],longTrace:[],uiStep:[],uiOpen:[],readerNavigation:[],readerConcurrent:[],pendingFeedback:[],durableFromClick:[],idle:[],growth:[]}};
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
 report.overlap=[];for(let i=0;i<20;i++){
   await command(root,'Reset model').click();await history(0).waitFor();
   const corpus=courseFixture({courseId:'qa-d-work-'+i,long:true,mutateLesson:ls=>{const original=structuredClone(ls[0]);ls.splice(0,ls.length,...Array.from({length:20},(_,j)=>({...structuredClone(original),id:'lesson-'+j,title:'Concurrent lesson '+j})));}});
   const path=join(s.dir,'concurrent-'+i+'.praxis-course');await writeFile(path,corpus.archive);await pickArchive(s.app,path);
   const t=performance.now(),work=page.evaluate(async()=>{const p=window.praxis.importCourse();const operation=await window.praxis.getStorageOperation();return {operation,receipt:await p};});let finished=false;work.then(()=>{finished=true;},()=>{finished=true;});
   // The actual storage-operation marker and unfinished request must both be
   // present at input dispatch; no inference from Promise.all alone.
   let operation=await call('getStorageOperation');for(let j=0;j<5&&!operation&&!finished;j++)operation=await call('getStorageOperation');
   // Observe DOM feedback on the renderer clock, starting at the actual click,
   // not at the Playwright dispatch. Keep the existing durable readiness sample.
   await command(root,'Step').evaluate(button=>{
     const model=button.closest('.px-model'),sample={click:null,pending:null,durable:null,priorState:null};
     if(!model)throw new Error('Missing native model root');
     const observe=()=>{
       if(sample.click===null)return;
       const status=model.querySelector('[aria-label="Model operation status"]');
       if(sample.pending===null&&status?.textContent?.includes('Awaiting local confirmation')&&status.getClientRects().length){
         sample.pending=performance.now()-sample.click;
         sample.priorState=status.parentElement.textContent.includes('History position 0/0');
       }
       if(sample.durable===null&&[...model.querySelectorAll('.px-model-meta')].some(el=>el.textContent.includes('History position 1/1')))sample.durable=performance.now()-sample.click;
     };
     const observer=new MutationObserver(observe);
     observer.observe(model,{subtree:true,childList:true,characterData:true,attributes:true});
     button.addEventListener('click',()=>{sample.click=performance.now();},{capture:true,once:true});
     model.__qaPendingObservation={sample,observer};
   });
   // Refresh the marker after installing the observer; no stale overlap claim.
   operation=await call('getStorageOperation');
   const start=performance.now(),overlap=!finished&&operation?.kind==='import-course';
   const result=await measureReady(()=>command(root,'Step').click(),()=>history(1).waitFor());
   const feedback=await root.evaluate(model=>{const record=model.__qaPendingObservation;record.observer.disconnect();delete model.__qaPendingObservation;return record.sample;});
   const imported=await work;assert.equal(imported.receipt.status,'imported');
   assert.ok(Number.isFinite(feedback.click)&&Number.isFinite(feedback.durable),'native click/durable DOM observation missing');
   if(feedback.pending!==null){assert.equal(feedback.priorState,true,'pending feedback must retain last confirmed history');assert.ok(feedback.pending<=feedback.durable);}
   report.samples.readerConcurrent.push(result);
   if(overlap){report.samples.durableFromClick.push(feedback.durable);if(feedback.pending!==null)report.samples.pendingFeedback.push(feedback.pending);}
   report.overlap.push({cycle:i,elapsed:performance.now()-t,inputStarted:start-t,observedOverlap:overlap,operation,importOperation:imported.operation,feedback});
   if(overlap&&feedback.durable>100)assert.notEqual(feedback.pending,null,'sustained overlapping Step had no pending DOM feedback');
 }
 assert.ok(report.overlap.some(x=>x.observedOverlap),'no actual concurrent import overlap measured');
 // Playback actually starts; navigate away and assert no subsequent mutation.
 await command(root,'Reset model').click();await history(0).waitFor();await command(root,'Run').click();await history(1).waitFor();await nav(page,'Home').click();await heading(page,'Home').waitFor();await sleep(500);const stopped=await call('getExplorerSession',m.id);await sleep(1200);assert.deepEqual(await call('getExplorerSession',m.id),stopped);
 await sleep(5000);const before=await osCounters(await processMetrics(s.app));for(let i=0;i<12;i++){await sleep(5000);report.samples.idle.push(await processMetrics(s.app));}
 report.normalizedIdleCpu=normalizedIdle(before,await osCounters(report.samples.idle.at(-1)));
 report.summary=Object.fromEntries(Object.entries(report.samples).filter(([k])=>!['idle','growth'].includes(k)).map(([k,v])=>[k,summary(v)]));
 report.summary.idlePssKiB=summary(report.samples.idle.map(x=>x.pssKiB).filter(Number.isFinite));report.summary.idlePrivateBytesKiB=summary(report.samples.idle.map(x=>x.privateBytesKiB).filter(Number.isFinite));
 assert.deepEqual(await ledger(call),baseline);assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_EXPLORER_PD15 '+JSON.stringify({dataset:report.dataset,summary:report.summary,normalizedIdleCpu:report.normalizedIdleCpu,observedOverlap:report.overlap.filter(x=>x.observedOverlap).length,pendingNotObserved:report.overlap.filter(x=>x.observedOverlap&&x.feedback.pending===null).length}));
}catch(error){report.errors.push(String(error));console.error('EXPLORER PD15 FAILURE',error);throw error;}
finally{await closeReport(s,output,'baseline',report);}
