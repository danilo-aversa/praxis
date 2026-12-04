import assert from 'node:assert/strict';
import { writeFile,mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { cpus,totalmem,platform,release,arch } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { startContentSession,callFor,token,authoredFixture,createAuthored,conceptInput,pickExport,keywords } from './content-session.mjs';
import { courseFixture } from './learning-fixture.mjs';
import { pickArchive } from './learning-session.mjs';
import { field,makeDraftUI,saved } from './content-ui-acceptance.mjs';
import { nav,heading,command,goLibrary,openCourse,openLesson,lessonReady } from './learning-ui-acceptance.mjs';
import { summary,measureReady,processMetrics,osCounters,normalizedIdle } from './performance-metrics.mjs';
const output='qa-output/content-performance';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',harnessSha:process.env.GITHUB_SHA??'local',profile:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramBytes:totalmem(),runner:process.env.RUNNER_NAME??'local',packaged:!!process.env.PRAXIS_QA_EXECUTABLE,cache:'warm indexed search and repeated routes; OS disk cache not flushed',dataset:'20 independent imported courses x 2 lessons (one long lesson), 500 personal concepts; all created via actual IPC, smaller than PD-15 full representative target',power:'unknown',gpu:'not qualified'},samples:{typing:[],save:[],searchIPC:[],searchUI:[],navigation:[],lessonOpen:[],concurrentInput:[],operations:[],growth:[],idle:[]},errors:[]};
let s;try{
 s=await startContentSession({output});const call=callFor(s);let d=await createAuthored(s,authoredFixture({long:true}));
 const authored=(await call('commitDraft',token(d))).course;
 for(let i=0;i<20;i++){const f=courseFixture({courseId:'qa-perf-'+i,long:i===0,mutateManifest:m=>{m.title='QA perf course '+i;}});assert.equal((await s.importBytes('perf-'+i,f.archive)).status,'imported');}
 for(let i=0;i<500;i++)await call('saveConcept',conceptInput('QA concept '+String(i).padStart(3,'0'),['searchalias'+i],[]));
 const rebuild=await call('rebuildSearch');assert.deepEqual(rebuild.errors,[]);report.initialRebuild=rebuild;
 report.profile.viewport=await s.page.evaluate(()=>({width:innerWidth,height:innerHeight,scale:devicePixelRatio}));
 report.profile.resourceSaver=(await call('getAppearance')).resourceSaver;
 for(let i=0;i<20;i++){let p;const t=performance.now();p=await call('searchContent',{query:'searchalias'+i,kind:'concept',limit:30});report.samples.searchIPC.push(performance.now()-t);assert.equal(p.complete,true);assert.equal(p.items[0].title,'QA concept '+String(i).padStart(3,'0'));assert.equal(p.items[0].exact,true);}
 await nav(s.page,'Search').click();await heading(s.page,'Search').waitFor();
 for(let i=0;i<20;i++){await field(s.page,'Search local content').fill('searchalias'+i);await field(s.page,'Content type').selectOption('concept');report.samples.searchUI.push(await measureReady(()=>s.page.getByRole('main').getByRole('button',{name:'Search',exact:true}).click(),()=>command(s.page,'QA concept '+String(i).padStart(3,'0')).waitFor()));}
 // Actual repeat navigation; search results must be usable and home heading correct.
 for(let i=0;i<52;i++){const a=await measureReady(()=>nav(s.page,'Home').click(),()=>heading(s.page,'Home').waitFor());const b=await measureReady(()=>nav(s.page,'Search').click(),()=>field(s.page,'Search local content').waitFor());if(i>=2)report.samples.navigation.push(a,b);if([2,10,25,51].includes(i))report.samples.growth.push({cycle:i,...await processMetrics(s.app)});}
 await goLibrary(s.page);await openCourse(s.page,authored.title);for(let i=0;i<20;i++){
 report.samples.lessonOpen.push(await measureReady(()=>command(s.page,'Linear search and bounds').click(),()=>lessonReady(s.page,'Linear search and bounds')));
 assert.equal(await s.page.getByRole('article',{name:'Lesson content'}).locator('[data-block-id]').count(),125);
 await command(s.page,'Back to library').click();await heading(s.page,'Library').waitFor();await openCourse(s.page,authored.title);
 }
 await makeDraftUI(s,'QA perf editor');const input=field(s.page,'Lesson title');
 for(let i=0;i<20;i++){const v='QA typing '+i;report.samples.typing.push(await measureReady(()=>input.fill(v),async()=>assert.equal(await input.inputValue(),v)));const t=performance.now();await saved(s.page);report.samples.save.push(performance.now()-t);const current=(await call('listDrafts')).items.find(x=>x.title==='QA perf editor');assert.equal((await call('getDraft',current.id)).outline.modules[0].lessons[0].title,v);}
 for(let i=0;i<3;i++){const t=performance.now(),pending=s.page.evaluate(async()=>{const p=window.praxis.rebuildSearch();const op=await window.praxis.getStorageOperation();return {op,result:await p};});for(let j=0;j<7;j++){const v='QA concurrent '+i+' '+j;report.samples.concurrentInput.push(await measureReady(()=>input.fill(v),async()=>assert.equal(await input.inputValue(),v)));}const done=await pending;assert.deepEqual(done.result.errors,[]);report.samples.operations.push({kind:'rebuild',ms:performance.now()-t,observedOverlap:done.op?.kind==='index-rebuild'});await saved(s.page);}
 await pickExport(s.app,join(s.dir,'perf-export.praxis-course'));let t=performance.now();const exporting=s.page.evaluate(async c=>{const p=window.praxis.exportCourse(c.id,c.revisionId);const op=await window.praxis.getStorageOperation();return {op,result:await p};},authored);const elapsed=await measureReady(()=>input.fill('QA export input'),async()=>assert.equal(await input.inputValue(),'QA export input'));const ex=await exporting;assert.equal(ex.result.status,'exported');report.samples.operations.push({kind:'export',ms:performance.now()-t,inputMs:elapsed,observedOverlap:ex.op?.kind==='export-course'});await saved(s.page);
 const importPath=join(s.dir,'background-import.praxis-course');await writeFile(importPath,courseFixture({courseId:'qa-b-perf-background',long:true}).archive);await pickArchive(s.app,importPath);
 t=performance.now();const importing=s.page.evaluate(async()=>{const p=window.praxis.importCourse();const op=await window.praxis.getStorageOperation();return {op,result:await p};});
 const inputDuringImport=await measureReady(()=>input.fill('QA import input'),async()=>assert.equal(await input.inputValue(),'QA import input'));const imp=await importing;assert.equal(imp.result.status,'imported');report.samples.operations.push({kind:'import',ms:performance.now()-t,inputMs:inputDuringImport,observedOverlap:imp.op?.kind==='import-course'});await saved(s.page);
 await sleep(5000);const before=await osCounters(await processMetrics(s.app));for(let i=0;i<12;i++){await sleep(5000);report.samples.idle.push(await processMetrics(s.app));}report.normalizedIdleCpu=normalizedIdle(before,await osCounters(report.samples.idle.at(-1)));
 report.summary=Object.fromEntries(['typing','save','searchIPC','searchUI','navigation','lessonOpen','concurrentInput'].map(k=>[k,summary(report.samples[k])]));
 report.summary.idlePssKiB=summary(report.samples.idle.map(x=>x.pssKiB).filter(Number.isFinite));report.summary.idlePrivateBytesKiB=summary(report.samples.idle.map(x=>x.privateBytesKiB).filter(Number.isFinite));
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_CONTENT_PD15 '+JSON.stringify({summary:report.summary,operations:report.samples.operations,normalizedIdleCpu:report.normalizedIdleCpu}));
}catch(e){report.errors.push(String(e));throw e;}finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'baseline.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
