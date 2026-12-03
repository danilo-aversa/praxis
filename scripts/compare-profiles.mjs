import { readFile,writeFile } from 'node:fs/promises';
const load=async variant=>JSON.parse(await readFile('release/comparison-'+variant+'.json','utf8'));
const base=await load('base'),candidate=await load('candidate');
const fields=['startup','navigation','input','storage','concurrentUiInput','concurrentPreferenceIpc','idlePssKiB','idleWorkingSetKiB'];
const metrics=Object.fromEntries(fields.map(key=>[key,{base:base.summary[key],candidate:candidate.summary[key],p95Delta:candidate.summary[key]?.p95-base.summary[key]?.p95}]));
const processes=report=>report.samples.idle.map(sample=>sample.processes.map(p=>({type:p.type,workingSetKiB:p.memory?.workingSetSize,privateBytesKiB:p.memory?.privateBytes})));
const comparison={baseSha:base.sha,candidateSha:candidate.sha,profile:base.profile,metrics,baseCpu:base.normalizedIdleCpu,candidateCpu:candidate.normalizedIdleCpu,baseProcesses:processes(base),candidateProcesses:processes(candidate),notes:'Same runner, same independent QA script and dataset, baseline then candidate; AppImage extracted once; OS caches uncontrolled. No numerical threshold waiver.'};
await writeFile('release/comparison-summary.json',JSON.stringify(comparison,null,2));
console.log('PRAXIS_COMPARISON '+JSON.stringify({...comparison,baseProcesses:undefined,candidateProcesses:undefined}));
