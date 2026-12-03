import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { cpus } from 'node:os';
export const summary=values=>{assert.ok(values.every(x=>Number.isFinite(x)&&x>=0),'invalid duration sample');const s=[...values].sort((a,b)=>a-b);return s.length?{n:s.length,p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1],max:s.at(-1),mean:s.reduce((a,b)=>a+b,0)/s.length}:{n:0};};

export async function processMetrics(app){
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
export async function osCounters(metric){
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
export function normalizedIdle(before,after,logicalCpus=cpus().length){
  if(before.unavailable||after.unavailable)return {unavailable:before.unavailable??after.unavailable};
  const old=new Map(before.rows.map(r=>[r.pid,r]));
  if(old.size!==after.rows.length||after.rows.some(r=>old.get(r.pid)?.identity!==r.identity))return {unavailable:'app process set changed during idle interval; cumulative CPU incomplete'};
  const delta=after.rows.reduce((n,r)=>n+r.cpuSeconds-old.get(r.pid).cpuSeconds,0);
  const elapsedSeconds=(after.t-before.t)/1000;
  if(delta<0||elapsedSeconds<=0)return {unavailable:'invalid OS CPU counter delta'};
  return {meanPercentOfMachine:100*delta/(elapsedSeconds*logicalCpus),elapsedSeconds,logicalCpus,cpuSeconds:delta,processCount:old.size,source:after.source};
}

export async function measureReady(action,ready){
  const start=performance.now();
  await action();await ready();
  return performance.now()-start;
}
