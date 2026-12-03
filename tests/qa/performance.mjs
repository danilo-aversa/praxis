import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdtemp,mkdir,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir,cpus,totalmem,release,platform,arch } from 'node:os';
import { join } from 'node:path';
import { launchDesktop,readyPage,homeReady } from './desktop-session.mjs';
const dir=await mkdtemp(join(tmpdir(),'praxis-qa-perf-'));
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
const output='qa-output/performance';await mkdir(output,{recursive:true});
const report={schema:1,sha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local-unrecorded',harnessSha:process.env.GITHUB_SHA??'local-unrecorded',profile:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramBytes:totalmem(),runner:process.env.RUNNER_NAME??'local',packaged:!!process.env.PRAXIS_QA_EXECUTABLE,cache:'process-cold; OS page cache not flushed, warm after initial configured relaunch',dataset:'empty configured Foundation; 2000 unregistered 64-byte scan files',viewport:'1100x760 target; actual recorded',gpu:'not qualified',power:'unknown'},samples:{startup:[],navigation:[],input:[],storage:[],concurrentInput:[],idle:[],growth:[]},unavailable:[],errors:[]};
let app,page;
const summary=values=>{const s=[...values].sort((a,b)=>a-b);return s.length?{n:s.length,p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1],max:s.at(-1),mean:s.reduce((a,b)=>a+b,0)/s.length}:{n:0};};
async function close(){if(app){await app.close();app=undefined;}}
async function launch(){const t=performance.now();app=await launchDesktop(env);page=await readyPage(app);return t;}
async function metrics(){
  const raw=await app.evaluate(({app})=>app.getAppMetrics().map(m=>({pid:m.pid,type:m.type,cpu:m.cpu.percentCPUUsage,memory:m.memory})));
  const result={processes:raw,workingSetKiB:raw.reduce((s,m)=>s+(m.memory?.workingSetSize??0),0),cpuRawSumPercent:raw.reduce((s,m)=>s+(m.cpu??0),0)};
  if(process.platform==='linux'){
    const pss=await Promise.all(raw.map(async m=>{try{return Number((await readFile('/proc/'+m.pid+'/smaps_rollup','utf8')).match(/^Pss:\s+(\d+) kB/m)?.[1]??NaN);}catch{return NaN;}}));
    if(pss.every(Number.isFinite))result.pssKiB=pss.reduce((a,b)=>a+b,0);
  }
  if(process.platform==='win32')result.privateBytesKiB=raw.reduce((s,m)=>s+(m.memory?.privateBytes??0),0);
  return result;
}
// Sample OS cumulative CPU time independently of Electron's instantaneous CPU estimate.
// Only compare identical process identities; do not silently count vanished processes as zero.
async function osCounters(metric){
  const pids=metric.processes.map(p=>p.pid).sort((a,b)=>a-b);
  try{
    if(process.platform==='linux'){
      const hz=Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8'}).trim());
      const rows=await Promise.all(pids.map(async pid=>{
        const stat=await readFile('/proc/'+pid+'/stat','utf8');
        const fields=stat.slice(stat.lastIndexOf(')')+2).trim().split(/\s+/);
        return {pid,identity:fields[19],cpuSeconds:(Number(fields[11])+Number(fields[12]))/hz};
      }));
      assert.ok(rows.every(r=>Number.isFinite(r.cpuSeconds)&&r.identity));
      return {t:performance.now(),rows,source:'/proc/pid/stat + CLK_TCK'};
    }
    if(process.platform==='win32'){
      const ps="$ids=@("+pids.join(",")+"); $rows=@(Get-Process -Id $ids -ErrorAction Stop | ForEach-Object { [pscustomobject]@{pid=$_.Id; identity=$_.StartTime.ToUniversalTime().Ticks.ToString(); cpuSeconds=$_.TotalProcessorTime.TotalSeconds} }); $rows | ConvertTo-Json -Compress";
      const raw=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',ps],{encoding:'utf8',timeout:15000}));
      const rows=Array.isArray(raw)?raw:[raw];
      assert.ok(rows.length===pids.length&&rows.every(r=>Number.isFinite(r.cpuSeconds)&&r.identity));
      return {t:performance.now(),rows,source:'Get-Process TotalProcessorTime'};
    }
    return {unavailable:'OS cumulative CPU counters unsupported'};
  }catch(error){return {unavailable:String(error)};}
}
function normalizedIdle(before,after){
  if(before.unavailable||after.unavailable)return {unavailable:before.unavailable??after.unavailable};
  const old=new Map(before.rows.map(r=>[r.pid,r]));
  if(old.size!==after.rows.length||after.rows.some(r=>old.get(r.pid)?.identity!==r.identity))return {unavailable:'app process set changed during idle interval; cumulative CPU incomplete'};
  const delta=after.rows.reduce((n,r)=>n+r.cpuSeconds-old.get(r.pid).cpuSeconds,0);
  const elapsedSeconds=(after.t-before.t)/1000;
  if(delta<0||elapsedSeconds<=0)return {unavailable:'invalid OS CPU counter delta'};
  return {meanPercentOfMachine:100*delta/(elapsedSeconds*cpus().length),elapsedSeconds,logicalCpus:cpus().length,cpuSeconds:delta,processCount:old.size,source:after.source};
}
// Cycle 4 diagnostic only: same existing harness, no production flags or forced GC.
const uiPhases=[];
async function uiPhase(label){
  const m=await metrics();
  const processDetails=await Promise.all(m.processes.map(async p=>{
    let pssKiB=null;
    if(process.platform==='linux'){try{pssKiB=Number((await readFile('/proc/'+p.pid+'/smaps_rollup','utf8')).match(/^Pss:\s+(\d+) kB/m)?.[1]??NaN);}catch{}}
    return {pid:p.pid,type:p.type,workingSetKiB:p.memory?.workingSetSize,privateBytesKiB:p.memory?.privateBytes,pssKiB:Number.isFinite(pssKiB)?pssKiB:null};
  }));
  const dom=await page.evaluate(()=>({nodes:document.querySelectorAll('*').length,fonts:[...document.fonts].filter(f=>f.status==='loaded').length,animations:document.getAnimations().filter(a=>a.playState==='running'||a.pending).length,settingsMounted:!!document.querySelector('.px-storage-editor')||[...document.querySelectorAll('h2')].some(h=>h.textContent==='Settings'),resources:performance.getEntriesByType('resource').map(e=>e.name.split('/').at(-1)).filter(Boolean)}));
  let heap=null,counters=null,cdpError=null;
  try{const session=await page.context().newCDPSession(page);try{heap=await session.send('Runtime.getHeapUsage');counters=await session.send('Memory.getDOMCounters');}finally{await session.detach();}}catch(e){cdpError=String(e);}
  uiPhases.push({label,pssKiB:m.pssKiB,processDetails,dom,heap,counters,cdpError});
  console.log('PRAXIS_UI_MEMORY_PHASE '+JSON.stringify(uiPhases.at(-1)));
}
async function route(name,ready){
  const button=page.getByRole('button',{name,exact:true});
  const t=performance.now();await button.click();await ready.waitFor();return performance.now()-t;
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
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  await sleep(500);await uiPhase('initial-configured-home');
  const appearanceSupported=await page.evaluate(()=>typeof window.praxis.getAppearance==='function');
  report.profile.resourceSaver=appearanceSupported?(await page.evaluate(()=>window.praxis.getAppearance())).resourceSaver:null;
  const requests=[];page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.context().setOffline(true);
  const hasRoutes=await page.getByRole('button',{name:'Settings',exact:true}).count()>0;
  if(hasRoutes){
    const settings=page.getByRole('heading',{name:'Settings',exact:true});
    const home=page.getByRole('heading',{name:'Your library is empty',exact:true});
    for(let i=0;i<50;i++){
      const a=await route('Settings',settings);if(i===0){await page.evaluate(()=>document.fonts.ready.then(()=>undefined));await uiPhase('first-settings');}const b=await route('Home',home);
      if(i===0){await uiPhase('first-return-home');}if(i===49){await uiPhase('after-50-route-cycles');}
      if(i>=2)report.samples.navigation.push(a,b);
      if([2,10,25,49].includes(i))report.samples.growth.push({cycle:i,...await metrics()});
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
  await rm(scan,{recursive:true});
  await sleep(5000);const primed=await metrics(); // prime Electron CPU counters
  await uiPhase('before-60-second-idle');
  const beforeIdle=await osCounters(primed);
  for(let i=0;i<12;i++){await sleep(5000);report.samples.idle.push(await metrics());}
  report.normalizedIdleCpu=normalizedIdle(beforeIdle,await osCounters(report.samples.idle.at(-1)));
  await uiPhase('after-60-second-idle');report.uiPhases=uiPhases;
  console.log('PRAXIS_PD15_IDLE_CPU '+JSON.stringify(report.normalizedIdleCpu));
  report.offline={rendererNetworkBlocked:true,observedHttpRequests:requests,scope:'Chromium renderer context only; not OS disconnect or main-process network proof'};
  assert.deepEqual(requests,[]);
  report.summary={startup:summary(report.samples.startup),navigation:summary(report.samples.navigation),input:summary(report.samples.input),storage:summary(report.samples.storage),concurrentUiInput:summary(report.samples.concurrentUiInput??[]),concurrentPreferenceIpc:summary(report.samples.concurrentInput.map(x=>x.pingMs).filter(Number.isFinite)),idleCpuRaw:summary(report.samples.idle.map(x=>x.cpuRawSumPercent)),idleWorkingSetKiB:summary(report.samples.idle.map(x=>x.workingSetKiB)),idlePssKiB:summary(report.samples.idle.map(x=>x.pssKiB).filter(Number.isFinite)),idlePrivateBytesKiB:summary(report.samples.idle.map(x=>x.privateBytesKiB).filter(Number.isFinite))};
  report.unavailable.push('OS-cold boot, physical battery/low-end GPU, Windows private resident footprint, true overlapping background work (concurrent automation dispatch does not prove overlap); uncalibrated numerical gates');
  console.log('PRAXIS_PD15_BASELINE '+JSON.stringify(report.summary));
}catch(error){report.errors.push(String(error));throw error;}
finally{try{await writeFile(join(output,'baseline.json'),JSON.stringify(report,null,2));await close();}finally{await rm(dir,{recursive:true,force:true});}}
