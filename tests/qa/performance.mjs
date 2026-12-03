import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir,cpus,totalmem,release,platform,arch } from 'node:os';
import { join } from 'node:path';
import { launchDesktop,readyPage,homeReady } from './desktop-session.mjs';
import { summary,processMetrics,osCounters,normalizedIdle,measureReady } from './performance-metrics.mjs';
const dir=await mkdtemp(join(tmpdir(),'praxis-qa-perf-'));
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
const output='qa-output/performance';await mkdir(output,{recursive:true});
const report={schema:1,sha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local-unrecorded',harnessSha:process.env.GITHUB_SHA??'local-unrecorded',profile:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramBytes:totalmem(),runner:process.env.RUNNER_NAME??'local',packaged:!!process.env.PRAXIS_QA_EXECUTABLE,cache:'process-cold; OS page cache not flushed, warm after initial configured relaunch',dataset:'empty configured Foundation; 2000 unregistered 64-byte scan files',viewport:'1100x760 target; actual recorded',gpu:'not qualified',power:'unknown'},samples:{startup:[],navigation:[],input:[],storage:[],concurrentInput:[],idle:[],growth:[]},unavailable:[],errors:[]};
let app,page;
async function close(){if(app){await app.close();app=undefined;}}
async function launch(){const t=performance.now();app=await launchDesktop(env);page=await readyPage(app);return t;}
const metrics=()=>processMetrics(app);
async function route(name,ready){
  const button=page.getByRole('button',{name,exact:true});
  return measureReady(()=>button.click(),()=>ready.waitFor());
}
async function feedback(field,value){
  await field.focus();const t=performance.now();await field.fill(value);
  assert.equal(await field.inputValue(),value);return performance.now()-t;
}
try{
  await launch();await page.getByRole('button',{name:'Use this directory'}).waitFor();
  await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),join(dir,'data'));
  await close();
  for(let i=0;i<21;i++){
    const t=await launch();await homeReady(page);const elapsed=performance.now()-t;
    if(i===0)report.firstConfiguredProcessLaunchMs=elapsed;else report.samples.startup.push(elapsed);
    if(i<20)await close();
  }
  report.profile.viewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scale:devicePixelRatio}));
  const state=await homeReady(page);
  const appearanceSupported=await page.evaluate(()=>typeof window.praxis.getAppearance==='function');
  report.profile.resourceSaver=appearanceSupported?(await page.evaluate(()=>window.praxis.getAppearance())).resourceSaver:null;
  const requests=[];page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.context().setOffline(true);
  const hasRoutes=await page.getByRole('button',{name:'Settings',exact:true}).count()>0;
  assert.ok(hasRoutes,'integrated Settings route missing');
  assert.ok(appearanceSupported,'integrated appearance service missing');
  report.samples.growth.push({cycle:'initial-home',...await metrics()});
  if(hasRoutes){
    const settings=page.getByRole('heading',{name:'Settings',exact:true});
    const home=page.getByRole('heading',{name:'Your library is empty',exact:true});
    for(let i=0;i<50;i++){
      const a=await route('Settings',settings);const b=await route('Home',home);
      if(i>=2)report.samples.navigation.push(a,b);
      if([0,2,10,25,49].includes(i))report.samples.growth.push({cycle:i,...await metrics()});
    }
    await route('Settings',settings);
    // Input scenario uses an actual editable field when exposed by the UI.
    const inspect=page.getByRole('button',{name:'Inspect storage',exact:true});
    if(await inspect.count()){
      await inspect.click();await page.getByText('Measured storage',{exact:true}).waitFor();
      const disclosure=page.getByText('Retention policies',{exact:true});
      if(await disclosure.count())await disclosure.click();
    }
    const field=page.getByRole('spinbutton',{name:'Maximum age (days)',exact:true});
    if(await field.count()){
      const initial=await field.inputValue();for(let i=0;i<20;i++)report.samples.input.push(await feedback(field,String(i+1)));
      await field.fill(initial);
    }else report.unavailable.push('ordinary editable Settings input not exposed by current renderer');
    await route('Home',home);
  }else report.unavailable.push('Home/Settings routes not exposed by scaffold renderer');
  const scan=join(state.paths.cache,'qa-unregistered-scan');await mkdir(scan);
  for(let i=0;i<2000;i++)await writeFile(join(scan,String(i)),Buffer.alloc(64,97));
  for(let i=0;i<20;i++){
    const result=await page.evaluate(async()=>{
      const started=performance.now();let ticks=0,maxGap=0,previous=started;
      const timer=setInterval(()=>{const n=performance.now();maxGap=Math.max(maxGap,n-previous);previous=n;ticks++;},10);
      try{
        const inspectionPromise=window.praxis.inspectStorage();
        let pingMs=null,operation=null;
        if(typeof window.praxis.getAppearance==='function'){
          const ping=performance.now();await window.praxis.getAppearance();pingMs=performance.now()-ping;
          operation=await window.praxis.getStorageOperation();
        }
        const inspection=await inspectionPromise;
        return {duration:performance.now()-started,ticks,maxGap,categories:inspection.categories.length,pingMs,operation};
      }
      finally{clearInterval(timer);}
    });
    assert.ok(result.categories>0);report.samples.storage.push(result.duration);report.samples.concurrentInput.push({ticks:result.ticks,maxGapMs:result.maxGap,durationMs:result.duration,pingMs:result.pingMs,operation:result.operation});
  }
  if(hasRoutes){
    await route('Settings',page.getByRole('heading',{name:'Settings',exact:true}));
    const inspect=page.getByRole('button',{name:'Inspect storage',exact:true});
    if(await inspect.count()){
      await inspect.click();await page.getByText('Measured storage',{exact:true}).waitFor();
      const disclosure=page.getByText('Retention policies',{exact:true});
      if(await disclosure.count())await disclosure.click();
    }
    const field=page.getByRole('spinbutton',{name:'Maximum age (days)',exact:true});
    if(await field.count()){
      const initial=await field.inputValue();
      report.samples.concurrentUiInput=[];
      for(let i=0;i<20;i++){
        const pending=page.evaluate(()=>window.praxis.inspectStorage());
        const duration=await feedback(field,String(i+1));
        await pending;
        report.samples.concurrentUiInput.push(duration);
      }
      await field.fill(initial);
    }
    await route('Home',page.getByRole('heading',{name:'Your library is empty',exact:true}));
  }
  assert.equal(report.samples.navigation.length,96);
  assert.equal(report.samples.input.length,20);
  assert.equal(report.samples.concurrentUiInput?.length,20);
  report.overlap={observedInspections:report.samples.concurrentInput.filter(x=>x.operation?.kind==='inspect').length,total:20};
  await rm(scan,{recursive:true});
  await sleep(5000);const primed=await metrics(); // prime Electron CPU counters
  const beforeIdle=await osCounters(primed);
  for(let i=0;i<12;i++){await sleep(5000);report.samples.idle.push(await metrics());}
  report.normalizedIdleCpu=normalizedIdle(beforeIdle,await osCounters(report.samples.idle.at(-1)));
  console.log('PRAXIS_PD15_IDLE_CPU '+JSON.stringify(report.normalizedIdleCpu));
  // Check real service remains available after idle, including worker recreation on newer candidates.
  const beforeWake=performance.now();
  const awake=await page.evaluate(()=>window.praxis.inspectStorage());
  assert.equal(awake.categories.find(c=>c.category==='database').path,state.paths.database);
  const backup=await page.evaluate(()=>window.praxis.backupDatabase());
  assert.ok(backup.endsWith('.sqlite'));
  report.postIdleWake={inspectionAndBackupMs:performance.now()-beforeWake,metrics:await metrics()};
  console.log('PRAXIS_PD15_WAKE '+JSON.stringify({durationMs:report.postIdleWake.inspectionAndBackupMs,overlap:report.overlap}));
  report.offline={rendererNetworkBlocked:true,observedHttpRequests:requests,scope:'Chromium renderer context only; not OS disconnect or main-process network proof'};
  assert.deepEqual(requests,[]);
  report.summary={startup:summary(report.samples.startup),navigation:summary(report.samples.navigation),input:summary(report.samples.input),storage:summary(report.samples.storage),concurrentUiInput:summary(report.samples.concurrentUiInput??[]),concurrentPreferenceIpc:summary(report.samples.concurrentInput.map(x=>x.pingMs).filter(Number.isFinite)),idleCpuRaw:summary(report.samples.idle.map(x=>x.cpuRawSumPercent)),idleWorkingSetKiB:summary(report.samples.idle.map(x=>x.workingSetKiB)),idlePssKiB:summary(report.samples.idle.map(x=>x.pssKiB).filter(Number.isFinite)),idlePrivateBytesKiB:summary(report.samples.idle.map(x=>x.privateBytesKiB).filter(Number.isFinite))};
  report.unavailable.push('OS-cold boot, physical battery/low-end GPU, Windows private resident footprint, true overlapping background work (concurrent automation dispatch does not prove overlap); uncalibrated numerical gates');
  console.log('PRAXIS_PD15_BASELINE '+JSON.stringify(report.summary));
}catch(error){report.errors.push(String(error));throw error;}
finally{try{await writeFile(join(output,'baseline.json'),JSON.stringify(report,null,2));await close();}finally{await rm(dir,{recursive:true,force:true});}}
