import { _electron as electron } from 'playwright';
import { mkdtemp, rm, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir, cpus, totalmem, platform, release, arch } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
const root=await mkdtemp(join(tmpdir(),'praxis-profile-'));
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(root,'bootstrap')};
if(env.PRAXIS_REQUIRE_PACKAGED==='1')assert.ok(env.PRAXIS_EXECUTABLE,'Packaged executable is required');
const launch=()=>electron.launch({...(env.PRAXIS_EXECUTABLE?{executablePath:env.PRAXIS_EXECUTABLE,args:[]}:{args:['.']}),env,timeout:60000});
const stats=a=>{const b=[...a].sort((x,y)=>x-y);return {samples:a.length,p50:b[Math.ceil(b.length*.5)-1],p95:b[Math.ceil(b.length*.95)-1],max:b.at(-1),values:a};};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let app;
try{
  app=await launch();let page=await app.firstWindow();
  assert.equal(await app.evaluate(({app})=>app.isPackaged),!!env.PRAXIS_EXECUTABLE);
  await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),join(root,'data'));
  await app.close();app=undefined;
  const samples=Number(env.PRAXIS_PROFILE_SAMPLES??5),launchTimes=[];
  for(let i=0;i<samples;i++){
    const start=performance.now();
    app=await launch();page=await app.firstWindow();
    const status=await page.evaluate(()=>window.praxis.getStorage());
    assert.equal(status.configured,true);assert.equal(status.recoveryError,undefined);
    await page.getByRole('heading',{name:/^(Your library is empty|Home)$/}).first().waitFor();
    launchTimes.push(performance.now()-start);
    if(i<samples-1){await app.close();app=undefined;}
  }
  if(env.PRAXIS_PROFILE_STARTUP_ONLY==='1'){
    const report={os:platform()+' '+release(),cpu:cpus()[0]?.model,logicalCores:cpus().length,ramBytes:totalmem(),cache:'process-cold repeated launches; OS cache not flushed',packaged:!!env.PRAXIS_EXECUTABLE,startupToUsableHomeMs:stats(launchTimes)};
    await writeFile(env.PRAXIS_PROFILE_OUTPUT??'release/profile.json',JSON.stringify(report,null,2));
    console.log('PRAXIS_STARTUP_PROFILE '+JSON.stringify(report));
  }else{
  const state=await page.evaluate(()=>window.praxis.getStorage());
  await page.evaluate(()=>window.praxis.setAppearance({resourceSaver:true}));
  // Synthetic 2,000 files, 1 KiB each; explicitly report dataset, not course performance.
  const fixture=join(state.paths.library,'profile-fixture');await mkdir(fixture);
  for(let i=0;i<2000;i++)await writeFile(join(fixture,'file-'+i),Buffer.alloc(1024,65));
  const scans=[],pings=[],overlap=[];
  for(let i=0;i<5;i++){
    const start=performance.now();
    const sample=await page.evaluate(async()=>{
      const scan=window.praxis.inspectStorage();
      const operation=await window.praxis.getStorageOperation();
      const ping=performance.now();await window.praxis.getAppearance();const elapsed=performance.now()-ping;
      const result=await scan;
      return {elapsed,overlap:operation?.kind==='inspect',bytes:result.categories.find(c=>c.category==='library').bytes};
    });
    assert.ok(sample.bytes>=2048000);scans.push(performance.now()-start);pings.push(sample.elapsed);overlap.push(sample.overlap);
  }
  const metrics=()=>app.evaluate(({app})=>app.getAppMetrics());
  await metrics();await delay(1000);
  const idle=[];
  for(let i=0;i<12;i++){
    await delay(5000);
    const processes=await metrics();
    const pss=[];
    if(platform()==='linux')for(const p of processes){
      try{const s=await readFile('/proc/'+p.pid+'/smaps_rollup','utf8');const v=s.match(/^Pss:\s+(\d+) kB/m);if(v)pss.push(Number(v[1]));}catch{}
    }
    idle.push({processes,pssKiB:pss.length===processes.length?pss.reduce((a,b)=>a+b,0):null});
  }
  const report={os:platform()+' '+release(),arch:arch(),cpu:cpus()[0]?.model,logicalCores:cpus().length,ramBytes:totalmem(),display:'virtual hosted runner; default 1100x760',power:'unknown',cache:'process-cold, OS cache not cleared; no reboot',packaged:!!env.PRAXIS_EXECUTABLE,dataset:'2000 x 1024-byte synthetic files',startupToUsableHomeMs:stats(launchTimes),inspectionMs:stats(scans),concurrentPreferenceIpcMs:stats(pings),inspectionOverlapObserved:overlap.filter(Boolean).length,idleIntervalMs:5000,idle,notes:'Electron workingSetSize/privateBytes and CPU metrics raw; Linux PSS separately where readable. No physical laptop or warm navigation certification.'};
  await mkdir('release',{recursive:true});await writeFile('release/profile.json',JSON.stringify(report,null,2));
  console.log('PRAXIS_PROFILE '+JSON.stringify({...report,idle:idle.map(x=>({processCount:x.processes.length,pssKiB:x.pssKiB,workingSetKiB:x.processes.reduce((s,p)=>s+(p.memory?.workingSetSize??0),0),cpuPercent:x.processes.reduce((s,p)=>s+(p.cpu?.percentCPUUsage??0),0)}))}));
  }
}finally{if(app)await app.close();await rm(root,{recursive:true,force:true});}
