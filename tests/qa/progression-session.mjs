import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startContentSession,callFor} from './content-session.mjs';
import {courseFixture,ids} from './learning-fixture.mjs';
import {assertGrantAccounting,levelAt,normalizedClass,candidate} from './progression-oracle.mjs';

export const methods=['getProfile','listGrants','listLearningEvidence','rebuildProgression','listReviews','startReview','submitReview','rescheduleReview','listLearningPaths','getLearningPath','saveLearningPath','deleteLearningPath','skipPathStep'];
export const demoText=['Trace a linear search and determine the first matching index.','Explain logarithmic reduction and termination.'];
export const makeProgressionCourse=(opts={})=>courseFixture({...opts,courseId:opts.courseId??'qa-progression',mutateLesson:lessons=>{
  lessons.forEach((l,i)=>{l.objectives[0].text=demoText[i];});
  opts.mutateLesson?.(lessons);
}});
export async function startProgressionSession(opts={}){
  const s=await startContentSession({prefix:'praxis-qa-progression-',qaClock:Date.UTC(2026,0,1,12),...opts});
  try{const missing=await s.page.evaluate(m=>m.filter(k=>typeof window.praxis?.[k]!=='function'),methods);assert.deepEqual(missing,[],'Required integrated C API missing');return s;}catch(e){await s.dispose();throw e;}
}
export const callForProgression=callFor;
export const reference=(fixture,index=0)=>({courseId:fixture.manifest.id,revisionId:fixture.manifest.revisionId,lessonId:fixture.lessons[index].id});
export const inputFor=(ref,activity,wrong=[])=>({...ref,submissionId:randomUUID(),activityId:activity.id,answers:Object.fromEntries(activity.questions.map(q=>[q.id,wrong.includes(q.id)?q.choices.find(c=>c.id!==q.correctChoiceId).id:q.correctChoiceId]))});
export async function pageAll(call,method,...args){
  const result=[],keys=new Set();let offset=0;
  for(let i=0;i<10000;i++){const p=await call(method,offset,2,...args);assert.ok(Array.isArray(p.items)&&p.items.length<=2,method+' unbounded page');
    for(const row of p.items){assert.ok(typeof row.id==='string'&&!keys.has(row.id),method+' duplicate/missing ID');keys.add(row.id);result.push(row);}
    if(p.nextOffset===null)return result;assert.ok(Number.isInteger(p.nextOffset)&&p.nextOffset>offset,method+' cursor not advancing');offset=p.nextOffset;
  }throw Error(method+' pagination did not terminate');
}
export function assertLevel(actual){
  const expect=levelAt(actual.xp);assert.equal(actual.level,expect.level);assert.equal(actual.threshold,expect.floor);assert.equal(actual.remaining,expect.remaining);
  assert.equal(actual.nextThreshold,actual.xp+actual.remaining);assert.ok(Math.abs(actual.fraction-(actual.xp-actual.threshold)/(actual.nextThreshold-actual.threshold))<1e-10);
}
export function assertNoAnswerKeys(value){
  if(!value||typeof value!=='object')return;
  for(const [k,v] of Object.entries(value)){assert.ok(!['correctChoiceId','answerKey','solution','feedback'].includes(k),'Review disclosed '+k+' before submit');assertNoAnswerKeys(v);}
}
export async function auditProfile(call){
  const profile=await call('getProfile'),grants=await pageAll(call,'listGrants'),evidence=await pageAll(call,'listLearningEvidence');
  assert.equal(profile.policy.version,1);assert.equal(profile.policy.provisional,true);
  assert.deepEqual(profile.policy.rewards,{core:candidate.core,advanced:candidate.advanced,final:candidate.final,full:candidate.full,review:candidate.review});
  assert.deepEqual(profile.policy.reviewIntervalsDays,candidate.intervalDays);assert.equal(profile.policy.maxReviewSlots,5);
  assert.equal(grants.length,profile.grantCount);assertLevel(profile.level);
  assertGrantAccounting(grants.map(g=>({key:g.slot,xp:g.xp,allocations:g.allocations})),{totalXp:profile.level.xp,skills:profile.skills.map(s=>({id:s.id,xp:s.level.xp}))});
  let unallocated=0;for(const g of grants){assert.equal(g.policyVersion,1);assert.equal(g.xp,profile.policy.rewards[g.kind]);assert.ok(g.attemptId&&g.source.courseId);assert.equal(g.unallocated,g.xp-g.allocations.reduce((n,a)=>n+a.xp,0));unallocated+=g.unallocated;}
  assert.equal(profile.unallocated,unallocated);
  const skills=new Map(profile.skills.map(s=>[s.id,s]));
  assert.ok(skills.size>=4);
  for(const skill of profile.skills){assertLevel(skill.level);assert.equal(skill.total,skill.objectives.length);assert.equal(skill.covered,skill.objectives.filter(o=>o.status!=='unverified').length);for(const objective of skill.objectives){assert.equal(objective.applicationCount,0,'MCQ claimed application');assert.equal(objective.assistance,'unverified');}}
  for(const c of profile.classes){assertLevel(c.level);assert.equal(c.level.xp,normalizedClass(c.members.map(m=>({id:m.skillId,weight:m.weight,xp:m.level.xp}))));for(const m of c.members){assert.deepEqual(m.level,skills.get(m.skillId).level);assert.equal(m.covered,skills.get(m.skillId).covered);}}
  const achievements=profile.achievements.filter(a=>a.unlockedAt!==null);assert.equal(new Set(achievements.map(a=>a.id)).size,achievements.length);
  for(const a of achievements)assert.ok(a.sourceId&&Date.parse(a.unlockedAt)>0);
  for(const e of evidence){assert.equal(e.assistance,'unverified');assert.ok(['theory','retention'].includes(e.kind));assert.ok(e.attemptId&&e.objectiveId);}
  return {profile,grants,evidence,achievements};
}
export function durableSnapshot(audit){
  return {level:audit.profile.level,unallocated:audit.profile.unallocated,skills:audit.profile.skills,classes:audit.profile.classes,grants:audit.grants,achievements:audit.achievements,evidence:audit.evidence};
}
