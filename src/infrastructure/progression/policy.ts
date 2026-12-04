import type { Level,RewardPolicy,SkillAllocation,RewardKind } from '../../shared/progression.ts';
import { sha256,insist } from '../learning/schema.ts';
import type { AuthoredLesson,AuthoredActivity } from '../learning/schema.ts';
export const policy:RewardPolicy={version:1,provisional:true,rewards:{core:20,advanced:30,final:100,full:50,review:10},reviewIntervalsDays:[1,3,7,14,30],maxReviewSlots:5,registryRevision:1};
export const dayMs=86400000;
export const normalize=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
export const objectiveKey=(s:string)=>sha256(normalize(s));
export function level(xp:number):Level{
  insist(Number.isSafeInteger(xp)&&xp>=0,'Invalid XP');
  const total=BigInt(xp),t=(l:bigint)=>50n*l*(l-1n);
  let lo=1n,hi=2n;while(t(hi)<=total)hi*=2n;
  while(hi-lo>1n){const mid=(lo+hi)/2n;if(t(mid)<=total)lo=mid;else hi=mid;}
  const threshold=Number(t(lo)),nextThreshold=Number(t(lo+1n));
  insist(Number.isSafeInteger(nextThreshold),'XP level overflow');
  return {xp,level:Number(lo),threshold,nextThreshold,remaining:nextThreshold-xp,fraction:(xp-threshold)/(nextThreshold-threshold)};
}
export function allocate(xp:number,weights:Record<string,number>):{allocations:SkillAllocation[];unallocated:number}{
  insist(Number.isSafeInteger(xp)&&xp>=0&&xp<=100,'Invalid grant');
  const entries=Object.entries(weights).sort(([a],[b])=>a.localeCompare(b));
  if(!entries.length)return {allocations:[],unallocated:xp};
  const sum=entries.reduce((n,[,w])=>{insist(Number.isSafeInteger(w)&&w>0&&w<=10000,'Invalid allocation weight');return n+w;},0);
  const parts=entries.map(([skillId,w])=>({skillId,xp:Math.floor(xp*w/sum),remainder:xp*w%sum}));
  let remaining=xp-parts.reduce((n,p)=>n+p.xp,0);
  for(const p of [...parts].sort((a,b)=>b.remainder-a.remainder||a.skillId.localeCompare(b.skillId)))if(remaining>0){p.xp++;remaining--;}
  return {allocations:parts.filter(p=>p.xp>0).map(({skillId,xp})=>({skillId,xp})),unallocated:0};
}
export function classXp(members:{xp:number;weight:number}[]){
  insist(members.length>0,'Empty class');let sum=0n,weights=0n;
  for(const m of members){insist(Number.isSafeInteger(m.xp)&&m.xp>=0&&Number.isSafeInteger(m.weight)&&m.weight>0,'Invalid class weight/XP');sum+=BigInt(m.xp)*BigInt(m.weight);weights+=BigInt(m.weight);}
  return Number(sum/weights);
}
export const demoObjectives=[
  {id:'linear-trace',label:'Trace linear search',text:'Trace a linear search and determine the first matching index.',weights:{algorithms:70,reasoning:30}},
  {id:'linear-cost',label:'Analyze linear search cost',text:'Explain worst-case work and the missing-value case.',weights:{algorithms:50,reasoning:50}},
  {id:'binary-invariant',label:'Trace binary search intervals',text:'Maintain the sorted search interval and choose the correct half.',weights:{algorithms:70,reasoning:30}},
  {id:'binary-cost',label:'Analyze binary search cost',text:'Explain logarithmic reduction and termination.',weights:{algorithms:50,reasoning:50}},
] as const;
export const skills=[
  {id:'algorithms',label:'Algorithms',description:'Trace and analyze search algorithms.',kind:'transversal',objectiveIds:demoObjectives.map(o=>o.id)},
  {id:'reasoning',label:'Computational reasoning',description:'Analyze invariants, costs and termination.',kind:'transversal',objectiveIds:demoObjectives.map(o=>o.id)},
  {id:'git',label:'Git',description:'Version control workflows; no qualified objective in this demo.',kind:'tool',objectiveIds:[]},
  {id:'typescript',label:'TypeScript',description:'Typed programming; no qualified objective in this demo.',kind:'technology',objectiveIds:[]},
] as const;
export const classes=[
  {id:'developer',label:'Developer',description:'Implement and reason about software.',members:[{skillId:'algorithms',weight:40,core:true},{skillId:'typescript',weight:40,core:true},{skillId:'git',weight:20,core:false}]},
  {id:'architect',label:'Architect',description:'Reason about design and computational trade-offs.',members:[{skillId:'reasoning',weight:60,core:true},{skillId:'algorithms',weight:40,core:true}]},
  {id:'tester',label:'Tester',description:'Evaluate behavior and edge cases.',members:[{skillId:'reasoning',weight:60,core:true},{skillId:'git',weight:40,core:false}]},
] as const;
export function objectiveKeys(l:AuthoredLesson,a?:AuthoredActivity){
  const ids=a?new Set([...a.questions.map(q=>q.objectiveId),...('scenario' in a&&a.scenario?[String((a.scenario as {objectiveId:string}).objectiveId)]:[])]):null;
  return [...new Set(l.objectives.filter(o=>!ids||ids.has(o.id)).map(o=>objectiveKey(o.text)))].sort();
}
export const rewardSlot=(kind:RewardKind,keys:string[],cycle=0)=>sha256(JSON.stringify([kind,[...new Set(keys)].sort(),cycle]));
export function weightsFor(keys:string[]){
  const weights:Record<string,number>={};for(const o of demoObjectives)if(keys.includes(objectiveKey(o.text)))for(const [id,w] of Object.entries(o.weights))weights[id]=(weights[id]??0)+w;
  // Do not attribute unknown objectives to the known subset.
  return keys.every(k=>demoObjectives.some(o=>objectiveKey(o.text)===k))?weights:{};
}
