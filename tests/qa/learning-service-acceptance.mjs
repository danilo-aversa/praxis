import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile,writeFile,rm,stat,rename } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dropProgressionSchema } from './progression-migration.mjs';
import { startLearningSession,lessonRef,ipc,pickArchive,assertPublicLesson,allAttempts } from './learning-session.mjs';
import { snapshot } from './storage-fixture.mjs';
import { courseFixture,courseCases,ids,names } from './learning-fixture.mjs';

const output=process.env.PRAXIS_QA_LEARNING_OUTPUT??'qa-output/learning';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local-unrecorded',harnessSha:process.env.GITHUB_SHA??'local-unrecorded',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],errors:[],offline:'renderer network disabled; Linux network namespace separately verified'};
let s;
const check=async(name,fn)=>{await fn();report.scenarios.push(name);console.log('LEARNING PASS '+name);};
const ref=lessonRef(),other=lessonRef(ids.course,ids.r1,ids.second);
const answer=(questions,wrong=[])=>Object.fromEntries(questions.map(q=>[q.id,wrong.includes(q.id)?'b':'a']));
const submission=(activity,questions,wrong=[],reference=ref)=>({...reference,submissionId:randomUUID(),activityId:activity,answers:answer(questions,wrong)});
let first,core,advanced,final,passedInput,passedReceipt;
try{
  s=await startLearningSession({output});
  const call=(method,...args)=>ipc(s.page,method,...args);
  const variants=courseCases(),get=()=>call('getLesson',ref),library=()=>call('listCourses');
  const submit=input=>call('submitActivity',input);
  const current=async()=>{const v=await get();assertPublicLesson(v);return v.progress;};
  const schemaVersion=await (async()=>{const db=new DatabaseSync(join(s.state.paths.database,'praxis.sqlite'),{readOnly:true});try{return db.prepare('PRAGMA user_version').get().user_version;}finally{db.close();}})();
  assert.ok([3,4,5,6].includes(schemaVersion));
  await check('real startup migrates a disposable Foundation v2 database without losing legacy data',async()=>{
    // Reconstruct the prior schema from the fresh configured root, before any learner data exists.
    // No production path or migration function is patched; real app startup performs v2->v3.
    const dbPath=join(s.state.paths.database,'praxis.sqlite');await s.close();
    const db=new DatabaseSync(dbPath);
    try{
      assert.equal(db.prepare('PRAGMA user_version').get().user_version,schemaVersion);
      if(schemaVersion>=5)dropProgressionSchema(db);
      if(schemaVersion>=4)db.exec('DROP TABLE content_draft_lessons; DROP TABLE content_drafts; DROP TABLE content_compatible; DROP TABLE content_search_docs; DROP TABLE content_owned; DROP TABLE kb_memberships; DROP TABLE kb_topics; DROP TABLE kb_concepts; DROP TABLE kb_relations; DROP TABLE kb_links; DROP TABLE content_memberships; DROP TABLE content_collections; DROP TABLE content_fts; DROP TABLE content_exact; DROP TABLE content_index_pending;');
      db.exec('DROP TABLE learning_resume; DROP TABLE learning_anchors; DROP TABLE learning_evidence; DROP TABLE learning_attempts; DROP TABLE learning_imports; DROP TABLE learning_revisions; DROP TABLE learning_courses; PRAGMA user_version=2;');
      db.prepare('INSERT INTO learner_records VALUES (?,?)').run('legacy-qa','prior Foundation data');
    }finally{db.close();}
    await s.restart();const upgraded=new DatabaseSync(dbPath,{readOnly:true});
    try{
      assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,schemaVersion);
      assert.equal(upgraded.prepare('SELECT value FROM learner_records WHERE id=?').get('legacy-qa').value,'prior Foundation data');
      assert.equal(upgraded.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    }finally{upgraded.close();}
  });
  await check('clean custom storage and cancelled native import',async()=>{
    assert.deepEqual(await library(),{items:[],nextOffset:null});
    await pickArchive(s.app,null);const cancel=await call('importCourse');
    assert.equal(cancel.status,'cancelled');assert.deepEqual((await library()).items,[]);
  });
  await check('valid portable two-lesson import and real public lesson contract',async()=>{
    const result=await s.importBytes('valid',variants.valid);assert.equal(result.status,'imported',JSON.stringify(result));assert.equal(result.course.id,ids.course);
    const page=await library();assert.equal(page.items.length,1);assert.equal(page.items[0].lessonCount,2);assert.equal(page.items[0].completedCount,0);
    const details=await call('getCourse',ids.course);assert.equal(details.title,names.course);
    assert.deepEqual(details.modules.flatMap(m=>m.lessons.map(l=>l.id)),[ids.first,ids.second]);
    first=await get();assertPublicLesson(first);assert.equal(first.title,names.first);
    assert.deepEqual(first.blocks.map(b=>b.type),['heading','text','code','diagram','quiz']);
    core=first.tasks.find(t=>t.kind==='core');advanced=first.tasks.find(t=>t.kind==='advanced');final=first.finalAssessment;
    assert.ok(core&&advanced);assert.equal(final.passPercent,80);assert.equal(final.questions.length,5);
    assert.equal(first.progress.finalEligible,false);assert.equal(first.progress.completed,false);assert.equal(first.progress.fullCompletion,false);
    assertPublicLesson(await call('getLesson',other));
  });
  await check('duplicate idempotency and malformed packages cannot modify active library',async()=>{
    const before=await library(),files=await snapshot(s.state.paths.library),detail=await call('getCourse',ids.course),lesson=await get();
    const duplicate=await s.importBytes('duplicate-identical',variants.valid);assert.equal(duplicate.status,'duplicate');
    for(const name of ['traversal','windowsTraversal','absolute','driveAbsolute','duplicate','symlink','badCrc','truncated','nonZip','unsupportedSchema','unsupportedBlock','duplicateBlock','invalidObjective','invalidDiagram','invalidChoice','missingCore','hashMismatch','unrelatedLineage']){
      const receipt=await s.importBytes(name,variants[name]);
      assert.ok(['rejected','conflict'].includes(receipt.status),name+': '+JSON.stringify(receipt));
      assert.ok(receipt.diagnostics.length>0,name+' missing diagnostic');
      assert.deepEqual(await library(),before,name+' changed library');
      assert.deepEqual(await call('getCourse',ids.course),detail,name+' changed course');
      assert.deepEqual(await get(),lesson,name+' changed lesson');
      assert.deepEqual(await snapshot(s.state.paths.library),files,name+' changed managed library files');
      console.log('IMPORT REJECTED '+name+' '+JSON.stringify(receipt.diagnostics));
    }
    const conflict=await s.importBytes('same-revision-conflict',variants.conflict);
    assert.equal(conflict.status,'conflict');assert.deepEqual(await get(),lesson);
    assert.deepEqual(await snapshot(s.state.paths.library),files);
  });
  await check('final cannot bypass core; invalid submission and anchor reject',async()=>{
    await assert.rejects(submit(submission(final.id,final.questions)));
    await assert.rejects(call('saveAnchor',ref,'missing-block'));
    await assert.rejects(call('getLesson',{...ref,lessonId:'missing-lesson'}));
    await assert.rejects(submit({...submission(core.id,core.questions),answers:{'core-q':'not-a-choice'}}));
    await assert.rejects(submit({...submission(core.id,core.questions),answers:{}}));
    assert.deepEqual(await allAttempts(s.page,ref),[]);assert.equal((await current()).finalEligible,false);
  });
  await check('practice feedback and failed core do not award completion',async()=>{
    const practice=first.blocks.find(b=>b.type==='quiz');
    const p=await submit(submission(practice.id,[practice.question]));assert.equal(p.attempt.kind,'practice');assert.equal(p.evidence.length,0);assert.equal(p.progress.finalEligible,false);
    assert.ok(p.attempt.criteria.every(c=>typeof c.feedback==='string'&&c.feedback.length>0));
    const failed=await submit(submission(core.id,core.questions,['core-q']));
    assert.equal(failed.attempt.passed,false);assert.equal(failed.progress.finalEligible,false);assert.equal(failed.progress.completed,false);
    const ok=await submit(submission(core.id,core.questions));assert.equal(ok.attempt.passed,true);assert.equal(ok.progress.finalEligible,true);assert.equal(ok.progress.completed,false);assert.ok(ok.progress.coreSucceeded.includes(core.id));
    assert.ok(ok.evidence.length>0,'successful core missing evidence');
  });
  await check('final threshold and essential criteria independently gate completion',async()=>{
    const below=await submit(submission(final.id,final.questions,['final-2','final-3']));
    assert.equal(below.attempt.percent,60);assert.equal(below.attempt.passed,false);assert.equal(below.progress.completed,false);
    const critical=await submit(submission(final.id,final.questions,['final-critical']));
    assert.equal(critical.attempt.percent,80);assert.equal(critical.attempt.passed,false);assert.equal(critical.progress.completed,false);
    assert.ok(critical.attempt.criteria.some(c=>c.critical&&!c.correct));
    passedInput=submission(final.id,final.questions,['final-5']);passedReceipt=await submit(passedInput);
    assert.equal(passedReceipt.attempt.percent,80);assert.equal(passedReceipt.attempt.passed,true);
    assert.equal(passedReceipt.progress.completed,true);assert.equal(passedReceipt.progress.fullCompletion,false);
    assert.equal((await call('getCourse',ids.course)).completedCount,1);
  });
  await check('replay returns original result; later genuine failure retains completion',async()=>{
    const before=await allAttempts(s.page,ref);
    const replay=await submit(passedInput);assert.equal(replay.replayed,true);assert.deepEqual(replay.attempt,passedReceipt.attempt);assert.deepEqual(replay.evidence,passedReceipt.evidence);
    await assert.rejects(submit({...passedInput,answers:{...passedInput.answers,'final-5':'a'}}));
    assert.deepEqual(await allAttempts(s.page,ref),before);
    const retry=await submit(submission(final.id,final.questions,['final-critical']));assert.equal(retry.attempt.passed,false);assert.equal(retry.progress.completed,true);
    const repeated=await submit(submission(final.id,final.questions,['final-5']));assert.equal(repeated.attempt.passed,true);assert.equal(repeated.evidence.length,0,'same qualifying criteria duplicated evidence');
    assert.equal((await allAttempts(s.page,ref)).length,before.length+2);
  });
  await check('advanced task derives Full Completion; second lesson remains independent',async()=>{
    const done=await submit(submission(advanced.id,advanced.questions));assert.equal(done.progress.fullCompletion,true);assert.equal(done.progress.completed,true);
    const details=await call('getCourse',ids.course);assert.equal(details.completedCount,1);assert.equal(details.fullCompletionCount,1);
    const next=await call('getLesson',other);assert.equal(next.progress.completed,false);assert.equal(next.progress.finalEligible,false);assert.deepEqual(await allAttempts(s.page,other),[]);
  });
  await check('anchor, immutable history, evidence replay and offline restart',async()=>{
    const anchor=await call('saveAnchor',ref,ids.anchor);assert.equal(anchor.blockId,ids.anchor);
    const history=await allAttempts(s.page,ref);assert.ok(history.length>=8);
    await s.restart();await call('listCourses');
    assert.deepEqual(await call('getResume'),anchor);assert.deepEqual((await get()).anchor,anchor);
    assert.equal((await current()).fullCompletion,true);assert.deepEqual(await allAttempts(s.page,ref),history);
    const replay=await submit(passedInput);assert.equal(replay.replayed,true);assert.deepEqual(replay.attempt,passedReceipt.attempt);assert.deepEqual(replay.evidence,passedReceipt.evidence);
    assert.deepEqual(await allAttempts(s.page,ref),history);
  });
  await check('explicit revision activation preserves historical records; no silent upgrade',async()=>{
    const history=await allAttempts(s.page,ref);const update=await s.importBytes('successor',variants.successor);
    assert.equal(update.status,'update-available',JSON.stringify(update));assert.equal((await call('getCourse',ids.course)).revisionId,ids.r1);
    const details=await call('activateRevision',ids.course,ids.r2);assert.equal(details.revisionId,ids.r2);
    assert.equal(details.completedCount,0);assert.equal(details.fullCompletionCount,0);
    assert.deepEqual(await allAttempts(s.page,ref),history);assert.equal((await get()).progress.fullCompletion,true);
    const newer=await call('getLesson',lessonRef(ids.course,ids.r2));assert.equal(newer.progress.completed,false);assert.equal(newer.progress.finalEligible,false);
    await s.restart();assert.equal((await call('getCourse',ids.course)).revisionId,ids.r2);assert.deepEqual(await allAttempts(s.page,ref),history);
    await call('activateRevision',ids.course,ids.r1);assert.equal((await call('getCourse',ids.course)).completedCount,1);
  });
  await check('Janitor and backup preserve installed learning data and history',async()=>{
    const before=await snapshot(s.state.paths.library),history=await allAttempts(s.page,ref);
    await call('setRetention','cache',{maxAgeMs:0,maxBytes:0});await call('setRetention','staging',{maxAgeMs:0,maxBytes:0});
    await call('cleanStorage');assert.deepEqual(await snapshot(s.state.paths.library),before);
    assert.deepEqual(await allAttempts(s.page,ref),history);assert.equal((await get()).progress.fullCompletion,true);
    const backup=await call('backupDatabase');const db=new DatabaseSync(backup,{readOnly:true});
    try{assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}finally{db.close();}
    const original=join(s.state.paths.database,'praxis.sqlite');assert.ok((await stat(original)).isFile());
  });
  await check('restart recovers only journal-owned interrupted publication',async()=>{
    const history=await allAttempts(s.page,ref),library=s.state.paths.library,dbPath=join(s.state.paths.database,'praxis.sqlite');
    await s.close();
    const db=new DatabaseSync(dbPath);let installed,orphan=randomUUID(),partial=randomUUID();
    try{
      assert.equal(db.prepare('PRAGMA user_version').get().user_version,schemaVersion);
      installed=String(db.prepare('SELECT file_id FROM learning_revisions WHERE course_id=? AND revision_id=?').get(ids.course,ids.r1).file_id);
      const insert=db.prepare('INSERT INTO learning_imports VALUES(?)');
      insert.run(orphan);insert.run(partial);insert.run(installed);
    }finally{db.close();}
    const directory=join(library,'praxis-courses');
    const interrupted=join(directory,orphan+'.praxis-course'),unfinished=join(directory,partial+'.praxis-course.partial'),unowned=join(directory,'unowned.txt');
    await writeFile(interrupted,variants.valid);await writeFile(unfinished,'incomplete');await writeFile(unowned,'unrelated data');
    const installedPath=join(directory,installed+'.praxis-course'),installedBytes=await readFile(installedPath);
    await s.restart();
    await assert.rejects(stat(interrupted),{code:'ENOENT'});await assert.rejects(stat(unfinished),{code:'ENOENT'});
    assert.deepEqual(await readFile(installedPath),installedBytes);assert.equal(await readFile(unowned,'utf8'),'unrelated data');
    assert.deepEqual(await allAttempts(s.page,ref),history);
    const db2=new DatabaseSync(dbPath,{readOnly:true});try{assert.equal(db2.prepare('SELECT count(*) AS n FROM learning_imports').get().n,0);}finally{db2.close();}
    // Lose the installed file, not its learner records. Recovery must not fabricate a new course.
    await s.close();const displaced=installedPath+'.qa-displaced';await rename(installedPath,displaced);
    try{
      await s.restart();assert.equal((await call('getCourse',ids.course)).available,false);
      await assert.rejects(get());assert.deepEqual(await allAttempts(s.page,ref),history);
    }finally{await s.close();await rename(displaced,installedPath);}
    await s.restart();assert.equal((await call('getCourse',ids.course)).available,true);assert.equal((await current()).fullCompletion,true);
  });
  await check('real storage relocation retains installed courses, old data and learner history',async()=>{
    const history=await allAttempts(s.page,ref),before=await snapshot(s.state.paths.library),source=s.state;
    const destination=join(s.dir,'relocated learning');
    await call('scheduleRelocation',{root:destination,overrides:{}});
    await s.close();await s.open();let status=await call('getStorage');
    assert.equal(status.root,destination);assert.equal(status.recoveryError,undefined);
    if(status.restartRequired){await s.close();await s.open();status=await call('getStorage');}
    assert.equal(status.restartRequired,false);assert.equal(status.root,destination);
    // Submit both orders in a single renderer turn, immediately after relocated startup.
    // No UI-quiescence wait, retry, or ignored busy errors.
    const overlap=await s.page.evaluate(async ref=>{
      const a=await Promise.all([window.praxis.getResume(),window.praxis.inspectStorage(),window.praxis.getLesson(ref)]);
      const b=await Promise.all([window.praxis.inspectStorage(),window.praxis.listAttempts(ref,0,2),window.praxis.getResume()]);
      return {a,b};
    },ref);
    assert.deepEqual(overlap.a[0],overlap.b[2]);assert.equal(overlap.a[0].blockId,ids.anchor);
    assert.equal(overlap.a[2].progress.fullCompletion,true);
    for(const inspection of [overlap.a[1],overlap.b[0]])assert.equal(inspection.categories.find(c=>c.category==='library').path,status.paths.library);
    assert.deepEqual(overlap.b[1].items,history.slice(0,2));
    console.log('PRAXIS_QA_RELOCATED_OVERLAP_PASS');
    assert.deepEqual(await snapshot(status.paths.library),before);
    assert.deepEqual(await snapshot(source.paths.library),before);
    assert.equal((await current()).fullCompletion,true);assert.deepEqual(await allAttempts(s.page,ref),history);
    assert.deepEqual(await call('getResume'),(await get()).anchor);
    const db=new DatabaseSync(join(status.paths.database,'praxis.sqlite'),{readOnly:true});
    try{assert.equal(db.prepare('SELECT value FROM learner_records WHERE id=?').get('legacy-qa').value,'prior Foundation data');assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}finally{db.close();}
  });
  assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
  console.log('PRAXIS_LEARNING_SERVICE_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length,history:true,offlineRenderer:true}));
}catch(error){report.errors.push(String(error));throw error;}
finally{
  if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'service.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}
}
