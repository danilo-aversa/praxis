import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {startProgressionSession,callForProgression,makeProgressionCourse,reference,inputFor,pageAll,auditProfile,durableSnapshot,assertNoAnswerKeys} from './progression-session.mjs';
import {allAttempts,assertPublicLesson} from './learning-session.mjs';
import {token,conceptInput} from './content-session.mjs';
const output=process.env.PRAXIS_QA_PROGRESSION_OUTPUT??'qa-output/progression';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',harnessSha:process.env.GITHUB_SHA??'local',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],errors:[]};
let s;const check=async(name,fn)=>{await fn();report.scenarios.push(name);console.log('PROGRESSION PASS '+name);};
const f=makeProgressionCourse(),r=reference(f),l=f.lessons[0],r2=reference(f,1),l2=f.lessons[1];
let accepted,coreInput,finalInput,path,concept,reviewItem;
try{
 s=await startProgressionSession({output});const call=callForProgression(s),profile=()=>auditProfile(call);
 const submit=(ref,activity,wrong=[])=>call('submitActivity',inputFor(ref,activity,wrong));
 const xp=async(expected)=>{const a=await profile();assert.equal(a.profile.level.xp,expected);return a;};
 await check('zero profile, zero skill/class members, no unearned achievements',async()=>{
   const p=await xp(0);assert.deepEqual(p.grants,[]);assert.deepEqual(p.evidence,[]);assert.deepEqual(p.achievements,[]);
   assert.equal(p.profile.dueCount,0);assert.ok(p.profile.classes.some(c=>c.members.some(m=>m.level.xp===0)));
   assert.deepEqual(await pageAll(call,'listLearningPaths'),[]);assert.deepEqual(await pageAll(call,'listReviews',true),[]);
 });
 await check('import, browsing, practice, failed and invalid submissions mint no XP',async()=>{
   assert.equal((await s.importBytes('original',f.archive)).status,'imported');assert.equal((await s.importBytes('duplicate',f.archive)).status,'duplicate');
   const lesson=await call('getLesson',r);assertPublicLesson(lesson);assert.equal(lesson.progress.completed,false);
   await call('saveAnchor',r,l.blocks[0].id);
   const practice=l.blocks.find(b=>b.type==='quiz');assert.equal((await submit(r,{id:practice.id,questions:[practice.question]})).attempt.passed,true);
   const failed=await submit(r,l.tasks[0],[l.tasks[0].questions[0].id]);assert.equal(failed.attempt.passed,false);
   await assert.rejects(call('submitActivity',inputFor(r,l.finalAssessment)));
   await assert.rejects(call('submitActivity',{...inputFor(r,l.tasks[0]),answers:{}}));
   const a=await xp(0);assert.equal(a.grants.length,0);assert.equal(a.achievements.length,0);
 });
 await check('first Core pass earns one 20-XP grant with exact 70/30 attribution',async()=>{
   coreInput=inputFor(r,l.tasks[0]);const a=await call('submitActivity',coreInput);assert.equal(a.attempt.passed,true);
   assert.ok(a.progression,'missing C progression receipt');assert.equal(a.progression.level.xp,20);
   assert.equal(a.progression.grants.length,1);assert.equal(a.progression.grants[0].kind,'core');
   const p=await xp(20);assert.equal(p.grants.length,1);const g=p.grants[0];
   assert.equal(g.attemptId,a.attempt.id);assert.deepEqual(g.allocations,[{skillId:'algorithms',xp:14},{skillId:'reasoning',xp:6}]);assert.equal(g.unallocated,0);
   assert.ok(p.profile.skills.find(x=>x.id==='algorithms').objectives.some(o=>o.status==='developing'));
   assert.ok(p.profile.skills.every(x=>x.covered===0),'unverified MCQ claimed demonstrated mastery');
   const before=durableSnapshot(p);const replay=await call('submitActivity',coreInput);assert.equal(replay.replayed,true);assert.equal(replay.attempt.id,a.attempt.id);assert.deepEqual(durableSnapshot(await xp(20)),before);
   await assert.rejects(call('submitActivity',{...coreInput,answers:{[l.tasks[0].questions[0].id]:'b'}}));
   await submit(r,l.tasks[0]);assert.deepEqual((await xp(20)).grants,p.grants);
 });
 await check('final and Full Completion separate, first-pass only, achievements persist',async()=>{
   const fail=await submit(r,l.finalAssessment,[l.finalAssessment.questions[0].id]);assert.equal(fail.attempt.passed,false);await xp(20);
   finalInput=inputFor(r,l.finalAssessment);const final=await call('submitActivity',finalInput);
   assert.equal(final.progress.completed,true);assert.equal(final.progress.fullCompletion,false);await xp(120);
   const advanced=await submit(r,l.tasks[1]);assert.equal(advanced.progress.fullCompletion,true);
   const p=await xp(200);assert.deepEqual(p.grants.map(g=>g.kind).sort(),['advanced','core','final','full']);
   assert.ok(p.achievements.length>0,'no actual milestone achievement');
   assert.equal(p.profile.skills.find(x=>x.id==='algorithms').level.xp,140);assert.equal(p.profile.skills.find(x=>x.id==='reasoning').level.xp,60);
   assert.ok(p.profile.skills.every(x=>x.covered===0));
   await submit(r,l.tasks[1]);await submit(r,l.finalAssessment);await submit(r,l.finalAssessment,[l.finalAssessment.questions[0].id]);assert.deepEqual((await xp(200)).grants,p.grants);
   const before=await profile(),history=await allAttempts(s.page,r);await s.restart();assert.deepEqual(await allAttempts(s.page,r),history);
   assert.deepEqual(durableSnapshot(await xp(200)),durableSnapshot(before));
   const rebuilt=await call('rebuildProgression');assert.equal(rebuilt.level.xp,200);assert.deepEqual(durableSnapshot(await xp(200)),durableSnapshot(before));
   assert.equal((await call('submitActivity',finalInput)).replayed,true);assert.deepEqual(durableSnapshot(await xp(200)),durableSnapshot(before));
   accepted=await profile();
 });
 await check('duplicate course identity, cosmetic revision and actual fork cannot farm XP',async()=>{
   const changed=makeProgressionCourse({revisionId:'r2',version:2,parentRevisionId:'r1',mutateLesson:ls=>{ls[0].title='Retitled QA objective';ls[0].blocks.reverse();}});
   assert.equal((await s.importBytes('cosmetic',changed.archive)).status,'update-available');
   await call('activateRevision',f.manifest.id,'r2');const rr=reference(changed),ll=changed.lessons[0];
   await submit(rr,ll.tasks[0]);await submit(rr,ll.finalAssessment);await submit(rr,ll.tasks[1]);assert.deepEqual((await xp(200)).grants,accepted.grants);
   const copy=makeProgressionCourse({courseId:'qa-progression-copy'});assert.equal((await s.importBytes('copy',copy.archive)).status,'imported');
   const cr=reference(copy);await submit(cr,copy.lessons[0].tasks[0]);await submit(cr,copy.lessons[0].finalAssessment);await submit(cr,copy.lessons[0].tasks[1]);assert.deepEqual((await xp(200)).grants,accepted.grants);
   const draft=await call('openRevisionDraft',f.manifest.id,'r2',true);const fork=(await call('commitDraft',token(draft))).course;
   const fr={courseId:fork.id,revisionId:fork.revisionId,lessonId:l.id};
   await submit(fr,l.tasks[0]);await submit(fr,l.finalAssessment);await submit(fr,l.tasks[1]);assert.deepEqual((await xp(200)).grants,accepted.grants);
 });
 await check('materially distinct objective can earn credit; unmapped XP is unallocated',async()=>{
   const changed=makeProgressionCourse({courseId:'qa-progression-material',mutateLesson:ls=>{ls[0].objectives[0].text='Identify a unique deterministic QA boundary for immutable counters.';ls[0].tasks=ls[0].tasks.filter(t=>t.kind==='core');}});
   assert.equal((await s.importBytes('material',changed.archive)).status,'imported');const rr=reference(changed);
   await submit(rr,changed.lessons[0].tasks[0]);const complete=await submit(rr,changed.lessons[0].finalAssessment);assert.equal(complete.progress.completed,true);assert.equal(complete.progress.fullCompletion,true);
   const p=await xp(320);assert.equal(p.profile.unallocated,120);assert.equal(p.profile.skills.find(x=>x.id==='algorithms').level.xp,140);
   assert.equal(p.grants.filter(g=>g.source.courseId===changed.manifest.id&&g.kind==='full').length,0,'no advanced objectives but full bonus');
 });
 await check('review queue, schedule and voluntary reschedule: no early rewards or answer keys',async()=>{
   const before=await profile(),rows=await pageAll(call,'listReviews',false);assert.ok(rows.length>0);
   assert.equal(before.profile.dueCount,(await pageAll(call,'listReviews',true)).length);
   reviewItem=rows.find(x=>x.available);assert.ok(reviewItem);
   for(const days of [0,31,-1,1.5])await assert.rejects(call('rescheduleReview',reviewItem.id,days));
   const updated=await call('rescheduleReview',reviewItem.id,3);assert.equal(updated.id,reviewItem.id);
   assert.ok(Math.abs(Date.parse(updated.dueAt)-Date.now()-3*86400000)<60000);
   assert.deepEqual((await xp(320)).grants,before.grants);
   const after=await pageAll(call,'listReviews',false);await s.restart();assert.deepEqual(await pageAll(call,'listReviews',false),after);
 });
 await check('optional path stable order, actual refs, explicit missing, advisory prerequisites and stale writes',async()=>{
   concept=await call('saveConcept',conceptInput('QA progression path concept'));
   const step1={id:'step-one',resource:{kind:'lesson',...r2},optional:false,prerequisites:[]};
   const step2={id:'step-two',resource:{kind:'concept',conceptId:concept.id},optional:true,prerequisites:['step-one']};
   const missing={id:'step-missing',resource:{kind:'course',courseId:'missing-qa-course',revisionId:'r1'},optional:true,prerequisites:[]};
   const data={title:'QA learning path',goal:'Study without browsing restrictions',steps:[step1,step2,missing]};
   path=await call('saveLearningPath',data);assert.deepEqual(path.steps.map(x=>x.id),data.steps.map(x=>x.id));
   assert.equal(path.steps[0].available,true);assert.equal(path.steps[0].completed,false);assert.equal(path.steps[1].available,true);assert.equal(path.steps[2].available,false);
   assert.ok(path.steps[1].blockedBy.includes(step1.id));assertPublicLesson(await call('getLesson',r2));await call('getConcept',concept.id);
   await assert.rejects(call('skipPathStep',path.id,step1.id,true));
   const skipped=await call('skipPathStep',path.id,step2.id,true);assert.equal(skipped.steps.find(x=>x.id===step2.id).skipped,true);
   const reordered={...data,steps:[step2,step1,missing]};const revised=await call('saveLearningPath',reordered,{id:path.id,version:skipped.version});
   assert.deepEqual(revised.steps.map(x=>x.id),reordered.steps.map(x=>x.id));
   await assert.rejects(call('saveLearningPath',data,{id:path.id,version:path.version}));
   await s.restart();assert.deepEqual(await pageAll(call,'listLearningPaths'),[revised]);
   assert.equal((await xp(320)).profile.level.xp,320);
   await call('deleteLearningPath',revised.id,revised.version);assert.deepEqual(await pageAll(call,'listLearningPaths'),[]);
 });
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_PROGRESSION_SERVICE_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length}));
}catch(error){report.errors.push(String(error));throw error;}
finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'service.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
