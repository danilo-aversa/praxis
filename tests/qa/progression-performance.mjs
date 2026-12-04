import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {cpus,totalmem,platform,release,arch} from 'node:os';
import {setTimeout as sleep} from 'node:timers/promises';
import {courseFixture} from './learning-fixture.mjs';
import {startProgressionSession,callForProgression,reference,inputFor,assertLevel} from './progression-session.mjs';
import {conceptInput} from './content-session.mjs';
import {nav,heading,command,waitUnbusy} from './learning-ui-acceptance.mjs';
import {summary,measureReady,processMetrics,osCounters,normalizedIdle} from './performance-metrics.mjs';
const full=process.env.PRAXIS_QA_LARGE_CORPUS==='1',courses=full?100:25,lessonsPerCourse=20,concepts=full?10000:2000,blocksPerLesson=25,credited=Math.min(100,courses*lessonsPerCourse);
const output=process.env.PRAXIS_QA_PROGRESSION_PERF_OUTPUT??'qa-output/progression-performance';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',harnessSha:process.env.GITHUB_SHA??'local',profile:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramBytes:totalmem(),runner:process.env.RUNNER_NAME??'local',packaged:!!process.env.PRAXIS_QA_EXECUTABLE,cache:'warm indexed search and repeated routes; OS disk cache not flushed',power:'unknown',gpu:'not qualified'},dataset:{courses,lessons:courses*lessonsPerCourse,blocks:courses*lessonsPerCourse*blocksPerLesson,concepts,credited,full},samples:{profileIPC:[],ledgerIPC:[],reviewIPC:[],searchIPC:[],profileUI:[],ledgerUI:[],reviewUI:[],navigation:[],growth:[],idle:[]},errors:[]};
let s;
try{
 s=await startProgressionSession({output});const call=callForProgression(s),started=performance.now();
 let awarded=0;
 for(let i=0;i<courses;i++){
   const f=courseFixture({courseId:'qa-c-scale-'+i,mutateManifest:m=>{m.title='QA scale course '+i;},mutateLesson:ls=>{
     const templates=structuredClone(ls);
     ls.splice(0,ls.length,...Array.from({length:lessonsPerCourse},(_,j)=>{
       const l=structuredClone(templates[j%2]);l.id='lesson-'+j;l.title='QA scale lesson '+i+' '+j;
       l.objectives[0].text='Independent scale objective '+i+' '+j;
       for(let n=l.blocks.length;n<blocksPerLesson;n++){const block=structuredClone(l.blocks[1+(n%3)]);block.id='scale-block-'+n;l.blocks.push(block);}
       return l;
     }));
   }});
   assert.equal((await s.importBytes('scale-'+i,f.archive)).status,'imported');
   for(let j=0;j<f.lessons.length&&awarded<credited;j++){const result=await call('submitActivity',inputFor(reference(f,j),f.lessons[j].tasks[0]));assert.equal(result.attempt.passed,true);assert.equal(result.progression.grants.length,1);awarded++;}
 }
 for(let i=0;i<concepts;i++)await call('saveConcept',conceptInput('QA scale concept '+i,['qascalealias'+i],[]));
 assert.equal(awarded,credited);report.seedMs=performance.now()-started;
 const rebuildStart=performance.now();const rebuild=await call('rebuildSearch');assert.deepEqual(rebuild.errors,[]);report.rebuildMs=performance.now()-rebuildStart;
 const p=await call('getProfile');assertLevel(p.level);assert.equal(p.level.xp,credited*20);assert.equal(p.grantCount,credited);
 const scheduled=await call('listReviews',0,20,false);assert.equal(scheduled.items.length,20);
 await s.setClock(Math.max(...scheduled.items.map(x=>Date.parse(x.dueAt))));assert.equal((await call('getProfile')).dueCount,credited);
 report.profile.viewport=await s.page.evaluate(()=>({width:innerWidth,height:innerHeight,scale:devicePixelRatio}));
 const sample=async(key,fn,validate)=>{const t=performance.now();const result=await fn();report.samples[key].push(performance.now()-t);validate(result);};
 for(let i=0;i<20;i++){
   await sample('profileIPC',()=>call('getProfile'),x=>assert.equal(x.grantCount,credited));
   await sample('ledgerIPC',()=>call('listGrants',i%5*20,20),x=>assert.equal(x.items.length,20));
   await sample('reviewIPC',()=>call('listReviews',i%5*20,20,true),x=>assert.equal(x.items.length,20));
   await sample('searchIPC',()=>call('searchContent',{query:'qascalealias'+i,kind:'concept',limit:20}),x=>{assert.equal(x.complete,true);assert.equal(x.items[0].title,'QA scale concept '+i);assert.equal(x.items[0].exact,true);});
 }
 const page=s.page,section=label=>page.getByRole('navigation',{name:'Profile sections'}).getByRole('button',{name:label,exact:true});
 const profileReady=async()=>{await heading(page,'Experience').waitFor();await page.getByText('Recorded grants',{exact:true}).waitFor();await waitUnbusy(page);};
 for(let i=0;i<52;i++){
   const home=await measureReady(()=>nav(page,'Home').click(),()=>heading(page,'Home').waitFor());
   const profile=await measureReady(()=>nav(page,'Profile').click(),profileReady);
   if(i>=2){report.samples.navigation.push(home,profile);report.samples.profileUI.push(profile);}
   if(i<20){
     report.samples.ledgerUI.push(await measureReady(()=>command(page,'XP grants').click(),()=>page.getByText('Records 1–20',{exact:true}).waitFor()));
     await command(page,'Back to overview').click();await profileReady();
     report.samples.reviewUI.push(await measureReady(()=>section('Review').click(),()=>command(page,'Start review').first().waitFor()));
     await section('Overview').click();await profileReady();
   }
   if([2,10,25,51].includes(i))report.samples.growth.push({cycle:i,...await processMetrics(s.app)});
 }
 await sleep(5000);const before=await osCounters(await processMetrics(s.app));for(let i=0;i<12;i++){await sleep(5000);report.samples.idle.push(await processMetrics(s.app));}
 report.normalizedIdleCpu=normalizedIdle(before,await osCounters(report.samples.idle.at(-1)));
 report.summary=Object.fromEntries(['profileIPC','ledgerIPC','reviewIPC','searchIPC','profileUI','ledgerUI','reviewUI','navigation'].map(k=>[k,summary(report.samples[k])]));
 report.summary.idlePssKiB=summary(report.samples.idle.map(x=>x.pssKiB).filter(Number.isFinite));report.summary.idlePrivateBytesKiB=summary(report.samples.idle.map(x=>x.privateBytesKiB).filter(Number.isFinite));
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_PROGRESSION_PD15 '+JSON.stringify({dataset:report.dataset,seedMs:report.seedMs,rebuildMs:report.rebuildMs,summary:report.summary,normalizedIdleCpu:report.normalizedIdleCpu}));
}catch(e){report.errors.push(String(e));throw e;}finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'baseline.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
