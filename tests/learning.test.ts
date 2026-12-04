import { afterEach,expect,it } from 'vitest';
import { mkdtempSync,rmSync,writeFileSync,readdirSync,existsSync,unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { initializeConfig,pathsFor } from '../src/infrastructure/storage/config.ts';
import { openDatabase } from '../src/infrastructure/storage/database.ts';
import { Janitor } from '../src/infrastructure/storage/janitor.ts';
import { LearningService } from '../src/infrastructure/learning/service.ts';
// @ts-expect-error Original fixture script is JavaScript and not a production dependency.
import { writeFixture,fixtureEntries,zipFixture } from '../scripts/create-course-fixture.mjs';
const roots:string[]=[],dbs:DatabaseSync[]=[];
const cid='praxis-dev-algorithms',ref={courseId:cid,revisionId:'r1',lessonId:'linear'};
function setup(){
  const root=mkdtempSync(join(tmpdir(),'praxis-learning-'));roots.push(root);
  const paths=pathsFor(initializeConfig(join(root,'bootstrap','storage.json'),{root:join(root,'data'),overrides:{}}));
  const open=()=>{const db=openDatabase(paths.database);dbs.push(db);return {db,service:new LearningService(db,paths.library,new Janitor(db,paths))};};
  return {root,paths,open,...open()};
}
afterEach(()=>{for(const db of dbs.splice(0))try{db.close();}catch{};for(const dir of roots.splice(0))rmSync(dir,{recursive:true,force:true});});
const submit=(activityId:string,answers:Record<string,string>,submissionId=randomUUID())=>({...ref,activityId,answers,submissionId});
const passFinal={'f1':'choice-2','f2':'choice-1','f3':'choice-3','f4':'choice-2','f5':'choice-2'};
it('imports actual deflated native package, hides keys, gates final, preserves immutable attempts and evidence across restart',async()=>{
  const f=setup(),path=writeFixture(join(f.root,'course.praxis-course'));
  expect((await f.service.importCourse(path)).status).toBe('imported');
  expect((await f.service.importCourse(path)).status).toBe('duplicate');
  expect(f.service.listCourses().items).toHaveLength(1);
  expect(f.service.getCourse(cid).modules[0]?.lessons).toHaveLength(2);
  const l=f.service.getLesson(ref);expect(l.blocks.map(b=>b.type)).toEqual(['heading','text','code','diagram','quiz']);
  expect(JSON.stringify(l)).not.toContain('correctChoiceId');expect(JSON.stringify(l)).not.toContain('"feedback"');
  expect(()=>f.service.submit(submit('final',passFinal))).toThrow('Core Tasks');
  expect(f.service.submit(submit('self-check',{'practice-linear':'choice-2'})).evidence).toEqual([]);
  const core=submit('trace-task',{'core-trace':'choice-2'}),first=f.service.submit(core);
  expect(first.attempt.passed).toBe(true);expect(first.evidence).toHaveLength(1);
  expect(f.service.submit(core)).toMatchObject({replayed:true,attempt:first.attempt,evidence:first.evidence});
  expect(()=>f.service.submit({...core,answers:{'core-trace':'choice-1'}})).toThrow('Submission ID conflict');
  expect(f.service.submit(submit('trace-task',{'core-trace':'choice-2'})).evidence).toEqual([]);
  expect(f.service.submit(submit('cost-task',{'core-cost':'choice-3'})).progress.finalEligible).toBe(true);
  const failed=f.service.submit(submit('final',{...passFinal,f1:'choice-1'}));
  expect(failed.attempt.percent).toBe(80);expect(failed.attempt.passed).toBe(false);expect(failed.progress.completed).toBe(false);
  const passing=f.service.submit(submit('final',{...passFinal,f5:'choice-1'}));expect(passing.attempt.percent).toBe(80);expect(passing.progress).toMatchObject({completed:true,fullCompletion:false});
  expect(f.service.submit(submit('advanced-task',{'advanced-trace':'choice-3'})).progress.fullCompletion).toBe(true);
  expect(f.service.submit(submit('final',{...passFinal,f1:'choice-1'})).progress.completed).toBe(true);
  const anchor=f.service.saveAnchor(ref,'code');f.db.close();const again=f.open().service;
  expect(again.getResume()).toEqual(anchor);expect(again.getLesson(ref).progress.fullCompletion).toBe(true);
  expect(again.listAttempts(ref).items).toHaveLength(8);expect(again.listAttempts(ref,0,2).nextOffset).toBe(2);
  expect(again.getCourse(cid).completedCount).toBe(1);
});
it('rejects unsafe ZIPs, unsupported content, missing objective coverage, hash mismatch and preserves active library',async()=>{
  const f=setup(),valid=writeFixture(join(f.root,'valid.praxis-course'),{deflate:false});
  expect((await f.service.importCourse(valid)).status).toBe('imported');
  const variants=[
    [...fixtureEntries(),{name:'../escape.json',bytes:Buffer.from('{}')}],
    [...fixtureEntries(),fixtureEntries()[0]],
    fixtureEntries().map((e:{name:string;bytes:Buffer})=>e.name==='manifest.json'?{...e,attrs:0xa1ff0000}:e),
    fixtureEntries({mutate:(_m:unknown,d:Map<string,any>)=>{d.get('linear').blocks[0].type='html';}}),
    fixtureEntries({mutate:(_m:unknown,d:Map<string,any>)=>{d.get('linear').finalAssessment.questions=d.get('linear').finalAssessment.questions.filter((q:any)=>q.objectiveId==='trace');}}),
    fixtureEntries().map((e:{name:string;bytes:Buffer})=>e.name==='lessons/linear.json'?{...e,bytes:Buffer.from('{}')}:e)
  ];
  for(const [i,entries] of variants.entries()){const path=join(f.root,'bad-'+i+'.praxis-course');writeFileSync(path,zipFixture(entries));expect((await f.service.importCourse(path)).status).toBe('rejected');}
  const bad=join(f.root,'bad-archive.praxis-course');writeFileSync(bad,Buffer.from('not zip'));expect((await f.service.importCourse(bad)).status).toBe('rejected');
  expect(f.service.listCourses().items).toHaveLength(1);expect(f.service.getLesson(ref).title).toBe('Linear search');
  expect(readdirSync(join(f.paths.library,'praxis-courses'))).toHaveLength(1);
});
it('retains explicit successor and historical progress; rejects same-revision conflict and incompatible lineage',async()=>{
  const f=setup(),path=writeFixture(join(f.root,'r1.praxis-course'));await f.service.importCourse(path);
  const old=submit('trace-task',{'core-trace':'choice-2'});f.service.submit(old);f.service.saveAnchor(ref,'code');
  const conflict=writeFixture(join(f.root,'conflict.praxis-course'),{mutate:(m:any)=>{m.title='Changed';}});
  expect((await f.service.importCourse(conflict)).status).toBe('conflict');
  expect((await f.service.importCourse(writeFixture(join(f.root,'r3.praxis-course'),{revision:3}))).status).toBe('conflict');
  expect((await f.service.importCourse(writeFixture(join(f.root,'r2.praxis-course'),{revision:2}))).status).toBe('update-available');
  expect(f.service.getCourse(cid).revisionId).toBe('r1');expect(f.service.activateRevision(cid,'r2').revisionId).toBe('r2');
  expect(f.service.getLesson({...ref,revisionId:'r2'}).progress.coreSucceeded).toEqual([]);
  expect(f.service.getLesson(ref).progress.coreSucceeded).toEqual(['trace-task']);expect(f.service.listAttempts(ref).items[0]?.id).toBe(old.submissionId);
  expect(f.service.activateRevision(cid,'r1').revisionId).toBe('r1');
});
it('recovers interrupted publication, never activates partial course, leaves unowned durable files alone',async()=>{
  const f=setup(),path=writeFixture(join(f.root,'course.praxis-course'));
  expect((await f.service.importCourse(path,()=>{},()=>{throw Error('interrupted');})).status).toBe('rejected');
  expect(f.service.listCourses().items).toEqual([]);
  const dir=join(f.paths.library,'praxis-courses');writeFileSync(join(dir,'unknown.txt'),'keep');
  f.db.close();const again=f.open();again.service.recoverImports();
  expect(readdirSync(dir)).toEqual(['unknown.txt']);
  expect((await again.service.importCourse(path)).status).toBe('imported');
  const files=readdirSync(dir).filter(n=>n.endsWith('.praxis-course'));unlinkSync(join(dir,files[0]!));
  expect(again.service.listCourses().items[0]?.available).toBe(false);expect(()=>again.service.getLesson(ref)).toThrow();
  expect(existsSync(join(dir,'unknown.txt'))).toBe(true);
});
it('handles a long lesson and bounded list with no preloading of unrelated content',async()=>{
  const f=setup();expect((await f.service.importCourse(writeFixture(join(f.root,'long.praxis-course'),{long:true}))).status).toBe('imported');
  expect(f.service.getLesson(ref).blocks).toHaveLength(185);expect(f.service.getLesson({...ref,lessonId:'binary'}).blocks).toHaveLength(5);
  expect(()=>f.service.listCourses(0,101)).toThrow('Invalid page bounds');expect(()=>f.service.saveAnchor(ref,'missing')).toThrow('Unknown reading anchor');
});

it('migrates a genuine v2-shaped database without modifying Foundation records and FTS index',()=>{
  const f=setup();f.db.close();const path=join(f.paths.database,'praxis.sqlite');
  const old=new DatabaseSync(path);
  try{
    old.exec('DROP TABLE explorer_sessions; DROP TABLE explorer_catalog; DROP TABLE progression_review_rewards; DROP TABLE progression_path_skips; DROP TABLE progression_paths; DROP TABLE progression_sessions; DROP TABLE progression_review_seen; DROP TABLE progression_reviews; DROP TABLE progression_objective_totals; DROP TABLE progression_observations; DROP TABLE progression_history_info; DROP TABLE progression_history; DROP TABLE progression_deferred; DROP TABLE progression_claims; DROP TABLE progression_reserved; DROP TABLE progression_unlocks; DROP TABLE progression_totals; DROP TABLE progression_allocations; DROP TABLE progression_grants; DROP TABLE content_index_pending; DROP TABLE content_search_docs; DROP TABLE content_compatible; DROP TABLE content_exact; DROP TABLE content_fts; DROP TABLE content_memberships; DROP TABLE content_collections; DROP TABLE kb_links; DROP TABLE kb_relations; DROP TABLE kb_memberships; DROP TABLE kb_concepts; DROP TABLE kb_topics; DROP TABLE content_draft_lessons; DROP TABLE content_drafts; DROP TABLE content_owned; DROP TABLE learning_resume; DROP TABLE learning_anchors; DROP TABLE learning_evidence; DROP TABLE learning_attempts; DROP TABLE learning_imports; DROP TABLE learning_revisions; DROP TABLE learning_courses; PRAGMA user_version=2');
    old.prepare('INSERT INTO learner_records VALUES (?,?)').run('legacy-record','retained');
    old.prepare('INSERT INTO library_search VALUES (?,?)').run('legacy-record','existing learning material');
  }finally{old.close();}
  const {db,service}=f.open();expect(db.prepare('PRAGMA user_version').get()?.user_version).toBe(6);
  expect(db.prepare('SELECT value FROM learner_records WHERE id=?').get('legacy-record')?.value).toBe('retained');
  expect(db.prepare("SELECT content_id FROM library_search WHERE library_search MATCH 'material'").get()?.content_id).toBe('legacy-record');
  expect(service.listCourses().items).toEqual([]);
});
it('enforces compressed and expansion bounds, CRC and cancellation without partial activation',async()=>{
  const f=setup(),path=join(f.root,'invalid.praxis-course');
  const entries=fixtureEntries();writeFileSync(path,zipFixture(entries.map((e:{name:string;bytes:Buffer})=>e.name==='manifest.json'?{...e,bytes:Buffer.alloc(4*1024*1024+1,65)}:e)));
  expect((await f.service.importCourse(path)).diagnostics.join(' ')).toMatch(/expansion bounds/);
  const bytes=zipFixture(entries,{deflate:false});const start=30+bytes.readUInt16LE(26);bytes[start]^=1;writeFileSync(path,bytes);
  expect((await f.service.importCourse(path)).diagnostics.join(' ')).toMatch(/payload checksum/);
  writeFixture(path);let checks=0;const cancelled=await f.service.importCourse(path,()=>{if(++checks>=3)throw Error('Storage operation cancelled.');});
  expect(cancelled.status).toBe('cancelled');expect(f.service.listCourses().items).toEqual([]);
  expect(f.db.prepare('SELECT count(*) AS n FROM learning_imports').get()?.n).toBe(0);
  expect((await f.service.importCourse(path)).status).toBe('imported');
});
