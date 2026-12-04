import assert from 'node:assert/strict';
import {writeFile,rename} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {dropProgressionSchema} from './progression-migration.mjs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {startProgressionSession,callForProgression,makeProgressionCourse,reference,inputFor,pageAll,auditProfile,durableSnapshot,assertNoAnswerKeys} from './progression-session.mjs';
import {allAttempts,assertPublicLesson} from './learning-session.mjs';
import {token,conceptInput} from './content-session.mjs';
// Failure and historical migration fixtures are applied only to the disposable
// QA database while Electron is closed. Review uses the host-only QA clock.
async function editClosed(s,fn){await s.close();const db=new DatabaseSync(join(s.state.paths.database,'praxis.sqlite'));try{fn(db);}finally{db.close();}await s.restart();}
const output=process.env.PRAXIS_QA_PROGRESSION_OUTPUT??'qa-output/progression';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',harnessSha:process.env.GITHUB_SHA??'local',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],errors:[]};
let s;const check=async(name,fn)=>{console.log('PROGRESSION BEGIN '+name);await fn();report.scenarios.push(name);console.log('PROGRESSION PASS '+name);};
const f=makeProgressionCourse(),r=reference(f),l=f.lessons[0],r2=reference(f,1),l2=f.lessons[1];
let accepted,coreInput,finalInput,path,concept,reviewItem;
try{
 s=await startProgressionSession({output});const call=(method,...args)=>callForProgression(s)(method,...args),profile=()=>auditProfile(call);
 const submit=(ref,activity,wrong=[])=>call('submitActivity',inputFor(ref,activity,wrong));
 const xp=async(expected)=>{const a=await profile();assert.equal(a.profile.level.xp,expected);return a;};
 await check('zero profile, zero skill/class members, no unearned achievements',async()=>{
   const p=await xp(0);assert.deepEqual(p.grants,[]);assert.deepEqual(p.evidence,[]);assert.deepEqual(p.achievements,[]);
   assert.ok(!p.profile.achievements.some(a=>a.hidden),'hidden locked achievement exposed');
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
   assert.ok(p.profile.skills.every(x=>x.objectives.every(o=>!['demonstrated','consolidated'].includes(o.status)&&o.applicationCount===0)),'unverified MCQ claimed demonstrated mastery');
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
   assert.deepEqual(p.achievements.map(a=>a.id).sort(),['first-final','full-lesson','perfect-final']);
   assert.equal(p.profile.skills.find(x=>x.id==='algorithms').level.xp,140);assert.equal(p.profile.skills.find(x=>x.id==='reasoning').level.xp,60);
   assert.ok(p.profile.skills.every(x=>x.objectives.every(o=>!['demonstrated','consolidated'].includes(o.status)&&o.applicationCount===0)));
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
 await check('regrouping already credited objectives with new IDs or additional objectives cannot mint duplicate core rewards',async()=>{
   const before=await xp(200);
   const rekeyed=makeProgressionCourse({courseId:'qa-progression-regroup',mutateLesson:ls=>{
     const lesson=ls[0];lesson.objectives[0].id='rekeyed';
     for(const q of [...lesson.tasks.flatMap(a=>a.questions),...lesson.finalAssessment.questions,...lesson.blocks.filter(b=>b.type==='quiz').map(b=>b.question)])q.objectiveId='rekeyed';
     lesson.objectives.push({id:'extra',text:'Independent additional objective for regrouped credit.'});
     lesson.tasks[0].questions.push({...structuredClone(lesson.tasks[0].questions[0]),id:'extra-q',objectiveId:'extra',prompt:'Which additional condition is satisfied?'});
     // Valid archive must assess every objective in the final, even though this test only submits Core.
     lesson.finalAssessment.questions.push({...structuredClone(lesson.finalAssessment.questions[1]),id:'extra-final-q',objectiveId:'extra',prompt:'Which additional condition is retained?' });
   }});
   assert.equal((await s.importBytes('regrouped',rekeyed.archive)).status,'imported');
   const result=await submit(reference(rekeyed),rekeyed.lessons[0].tasks[0]);assert.equal(result.attempt.passed,true);assert.equal(result.progression.grants.length,0);
   assert.deepEqual((await xp(200)).grants,before.grants);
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
   reviewItem=rows.find(x=>x.available&&x.label===f.lessons[0].objectives[0].text);assert.ok(reviewItem);
   for(const days of [0,31,-1,1.5])await assert.rejects(call('rescheduleReview',reviewItem.id,days));
   const updated=await call('rescheduleReview',reviewItem.id,3);
   await assert.rejects(call('startReview',reviewItem.id));assert.equal(updated.id,reviewItem.id);
   assert.ok(Math.abs(Date.parse(updated.dueAt)-s.clockMs-3*86400000)<60000);
   assert.deepEqual((await xp(320)).grants,before.grants);
   const after=await pageAll(call,'listReviews',false);await s.restart();assert.deepEqual(await pageAll(call,'listReviews',false),after);
 });
 await check('actual review retrieval, grading, replay and bounded rewards using explicit host QA clock',async()=>{
   const before=await profile(),target=reviewItem.id;
   const due=async()=>{const row=(await pageAll(call,'listReviews',false)).find(x=>x.id===target);assert.ok(row);const when=Date.parse(row.dueAt);await s.setClock(when-1);await assert.rejects(call('startReview',target));await s.setClock(when);assert.ok((await pageAll(call,'listReviews',true)).some(x=>x.id===target));};
   await due();
   const session=await call('startReview',target);assertNoAnswerKeys(session);assert.equal(session.assistance,'unverified');assert.deepEqual(await call('startReview',target),session);
   const answerFor=q=>{
     const questions=[...f.lessons.flatMap(l=>[...l.tasks.flatMap(a=>a.questions),...l.finalAssessment.questions,...l.blocks.filter(b=>b.type==='quiz').map(b=>b.question)])];
     const found=questions.find(x=>x.id===q.id&&x.prompt===q.prompt&&JSON.stringify(x.choices)===JSON.stringify(q.choices));
     assert.ok(found,'review question not present in original independent fixture');return found;
   };
   const wrong=answerFor(session.question).choices.find(x=>x.id!==answerFor(session.question).correctChoiceId).id;
   await assert.rejects(call('submitReview',session.id,'invalid-choice'));
   const fail=await call('submitReview',session.id,wrong);assert.equal(fail.correct,false);assert.equal(fail.item.lastResult,'incorrect');assert.equal(fail.item.stage,0);assert.equal(fail.evidence.correct,false);assert.equal(fail.evidence.kind,'retention');
   assert.ok(Math.abs(Date.parse(fail.item.dueAt)-s.clockMs-86400000)<60000);
   assert.deepEqual((await xp(320)).grants,before.grants);assert.equal((await call('submitReview',session.id,wrong)).replayed,true);
   await assert.rejects(call('submitReview',session.id,answerFor(session.question).correctChoiceId));await assert.rejects(call('startReview',target));
   // Host-only deterministic clock advances exact due boundaries; no wall-clock waiting or learner time IPC.
   for(let i=0;i<6;i++){
     await due();const current=await call('startReview',target);assertNoAnswerKeys(current);const choice=answerFor(current.question).correctChoiceId;
     await s.restart();assert.deepEqual(await call('startReview',target),current);
     const result=await call('submitReview',current.id,choice);assert.equal(result.correct,true);assert.equal(result.evidence.kind,'retention');assert.equal(result.evidence.assistance,'unverified');
     assert.equal(result.progression.grants.length,i<5?1:0);assert.equal(result.item.stage,Math.min(i+1,4));
     assert.ok(Math.abs(Date.parse(result.item.dueAt)-s.clockMs-[1,3,7,14,30][result.item.stage]*86400000)<60000);
     const p=await xp(320+10*Math.min(i+1,5));assert.equal((await call('submitReview',current.id,choice)).replayed,true);assert.deepEqual((await profile()).grants,p.grants);
     await assert.rejects(call('startReview',target));assert.ok(p.profile.skills.every(x=>x.objectives.every(o=>!['demonstrated','consolidated'].includes(o.status)&&o.applicationCount===0)),'retrieval with unverified assistance claimed application mastery');
   }
   const end=await xp(370);assert.equal(end.grants.filter(g=>g.kind==='review').length,5);
   assert.equal(end.achievements.filter(a=>a.id==='first-retrieval').length,1);assert.equal(end.evidence.filter(e=>e.kind==='retention'&&e.correct===false).length,1);
   assert.equal(end.evidence.filter(e=>e.kind==='retention'&&e.correct).length,6);
 });
 await check('optional path stable order, actual refs, explicit missing, advisory prerequisites and stale writes',async()=>{
   concept=await call('saveConcept',conceptInput('QA progression path concept'));
   const step1={id:'step-one',resource:{kind:'lesson',...r2},optional:false,prerequisites:[]};
   const step2={id:'step-two',resource:{kind:'concept',conceptId:concept.id},optional:true,prerequisites:['step-one']};
   const retired=await call('saveConcept',conceptInput('QA concept removed after path creation'));
   const missing={id:'step-missing',resource:{kind:'concept',conceptId:retired.id},optional:true,prerequisites:[]};
   const data={title:'QA learning path',goal:'Study without browsing restrictions',steps:[step1,step2,missing]};
   await assert.rejects(call('saveLearningPath',{...data,steps:[{...missing,resource:{kind:'course',courseId:'missing-qa-course',revisionId:'r1'}}]}));
   path=await call('saveLearningPath',data);assert.deepEqual(path.steps.map(x=>x.id),data.steps.map(x=>x.id));
   await call('deleteConcept',retired.id,retired.version);path=(await pageAll(call,'listLearningPaths'))[0];
   assert.equal(path.steps[0].available,true);assert.equal(path.steps[0].completed,false);assert.equal(path.steps[1].available,true);assert.equal(path.steps[2].available,false);
   assert.ok(path.steps[1].blockedBy.includes(step1.id));assertPublicLesson(await call('getLesson',r2));await call('getConcept',concept.id);
   await assert.rejects(call('skipPathStep',path.id,step1.id,true));
   const skipped=await call('skipPathStep',path.id,step2.id,true);assert.equal(skipped.steps.find(x=>x.id===step2.id).skipped,true);
   const reordered={...data,steps:[step2,step1,missing]};const revised=await call('saveLearningPath',reordered,{id:path.id,version:skipped.version});
   assert.deepEqual(revised.steps.map(x=>x.id),reordered.steps.map(x=>x.id));
   await assert.rejects(call('saveLearningPath',data,{id:path.id,version:path.version}));
   await s.restart();assert.deepEqual(await pageAll(call,'listLearningPaths'),[revised]);assert.deepEqual(await call('getLearningPath',revised.id),revised);
   assert.equal((await xp(370)).profile.level.xp,370);
   await call('deleteLearningPath',revised.id,revised.version);assert.deepEqual(await pageAll(call,'listLearningPaths'),[]);
 });
 await check('transaction abort between real attempt and grant rolls back attempt, evidence, XP and schedule',async()=>{
   const before=await xp(370),attempts=await allAttempts(s.page,r2),reviews=await pageAll(call,'listReviews',false);
   const input=inputFor(r2,l2.tasks[0]);
   await editClosed(s,db=>db.exec("CREATE TRIGGER qa_abort_reward BEFORE INSERT ON progression_grants BEGIN SELECT RAISE(ABORT,'QA injected ledger failure'); END;"));
   await assert.rejects(call('submitActivity',input),/QA injected ledger failure/);
   assert.deepEqual(await allAttempts(s.page,r2),attempts);assert.deepEqual(durableSnapshot(await xp(370)),durableSnapshot(before));assert.deepEqual(await pageAll(call,'listReviews',false),reviews);
   assert.equal((await call('getLesson',r2)).progress.finalEligible,false);
   await editClosed(s,db=>db.exec('DROP TRIGGER qa_abort_reward'));
   const good=await call('submitActivity',input);assert.equal(good.attempt.passed,true);assert.equal(good.replayed,false);assert.equal(good.progression.grants.length,1);
   assert.deepEqual(good.progression.grants[0].allocations,[{skillId:'algorithms',xp:10},{skillId:'reasoning',xp:10}]);
   await xp(390);await s.restart();assert.equal((await call('submitActivity',input)).replayed,true);await xp(390);
 });
 // Reconstruct exact v4 learner schema from a real populated disposable app
 // root. No historical grant is allowed; only existing attempts/evidence survive.
 await check('v4 to v5 actual startup migration retains attempts and reserves historical slots without invented evidence',async()=>{
   assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);await s.dispose();s=null;
   s=await startProgressionSession({output:join(output,'migration')});
   const migrated=makeProgressionCourse({courseId:'qa-migration-c'}),mr=reference(migrated),ml=migrated.lessons[0];
   assert.equal((await s.importBytes('legacy',migrated.archive)).status,'imported');
   const oldInput=inputFor(mr,ml.tasks[0]);const a=await call('submitActivity',oldInput);assert.equal(a.attempt.passed,true);
   const before=await allAttempts(s.page,mr),original=a.evidence.map(x=>x.id).sort();
   await editClosed(s,db=>{assert.equal(db.prepare('PRAGMA user_version').get().user_version,6);dropProgressionSchema(db);db.exec('PRAGMA user_version=4;');});
   const reconstructed=await call('rebuildProgression');assert.equal(reconstructed.level.xp,0);assert.equal(reconstructed.historicalAttempts,before.length);assert.equal(reconstructed.historicalPending,0);
   assert.deepEqual(await allAttempts(s.page,mr),before);
   const after=await auditProfile(call);assert.equal(after.grants.length,0);assert.deepEqual(after.evidence.map(x=>x.id).sort(),original);
   assert.equal((await call('submitActivity',oldInput)).replayed,true);assert.equal((await call('getProfile')).level.xp,0);
   const copy=makeProgressionCourse({courseId:'qa-migration-duplicate'});assert.equal((await s.importBytes('duplicate',copy.archive)).status,'imported');
   await submit(reference(copy),copy.lessons[0].tasks[0]);assert.equal((await call('getProfile')).level.xp,0,'legacy reserved slot farmed');
   const newResult=await submit(reference(copy,1),copy.lessons[1].tasks[0]);assert.equal(newResult.progression.grants.length,1);assert.equal((await call('getProfile')).level.xp,20);
   const db=new DatabaseSync(join(s.state.paths.database,'praxis.sqlite'),{readOnly:true});try{assert.equal(db.prepare('PRAGMA user_version').get().user_version,6);assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}finally{db.close();}
 });
 await check('historical archive unavailable defers qualifying XP durably, then restores exactly one grant',async()=>{
   await s.dispose();s=null;s=await startProgressionSession({output:join(output,'deferred')});
   const old=makeProgressionCourse({courseId:'qa-c-deferred-old'}),oldRef=reference(old);
   assert.equal((await s.importBytes('history',old.archive)).status,'imported');
   const legacy=await submit(oldRef,old.lessons[0].tasks[0]);assert.equal(legacy.attempt.passed,true);
   const oldEvidence=legacy.evidence.map(e=>e.id);await s.close();
   const db=new DatabaseSync(join(s.state.paths.database,'praxis.sqlite'));let fileId;
   try{fileId=String(db.prepare('SELECT file_id FROM learning_revisions WHERE course_id=? AND revision_id=?').get(oldRef.courseId,oldRef.revisionId).file_id);dropProgressionSchema(db);db.exec('PRAGMA user_version=4;');}finally{db.close();}
   const archive=join(s.state.paths.library,'praxis-courses',fileId+'.praxis-course'),moved=archive+'.qa-displaced';
   await rename(archive,moved);
   let restored=false;
   try{
     await s.restart();const start=await call('getProfile');assert.equal(start.historicalPending,1);assert.equal(start.level.xp,0);
     const newer=makeProgressionCourse({courseId:'qa-c-deferred-new'});assert.equal((await s.importBytes('newer',newer.archive)).status,'imported');
     const newRef=reference(newer,1),newInput=inputFor(newRef,newer.lessons[1].tasks[0]);const a=await call('submitActivity',newInput);
     assert.equal(a.attempt.passed,true);assert.deepEqual(a.progression.grants,[]);
     const pending=await call('getProfile');assert.equal(pending.historicalPending,1);assert.equal(pending.deferredRewards,1);assert.equal(pending.level.xp,0);
     await s.restart();assert.equal((await call('getProfile')).deferredRewards,1);assert.equal((await call('submitActivity',newInput)).replayed,true);assert.equal((await call('getProfile')).deferredRewards,1);
     await s.close();await rename(moved,archive);restored=true;await s.restart();
     const final=await call('rebuildProgression');assert.equal(final.historicalPending,0);assert.equal(final.deferredRewards,0);assert.equal(final.level.xp,20);
     const ledger=await auditProfile(call);assert.equal(ledger.grants.length,1);assert.equal(ledger.grants[0].attemptId,a.attempt.id);assert.ok(oldEvidence.every(id=>ledger.evidence.some(e=>e.id===id)));
     assert.equal((await call('submitActivity',newInput)).replayed,true);await submit(oldRef,old.lessons[0].tasks[0]);assert.equal((await call('rebuildProgression')).level.xp,20);
   }finally{if(!restored){await s.close();await rename(moved,archive);await s.restart();}}
 });
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_PROGRESSION_SERVICE_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length}));
}catch(error){report.errors.push(String(error));console.error('PROGRESSION SERVICE FAILURE',error);throw error;}
finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'service.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
