import assert from 'node:assert/strict';
import { randomUUID,createHash } from 'node:crypto';
import { readFile,writeFile,rename,stat } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dropProgressionSchema } from './progression-migration.mjs';
import { startContentSession,callFor,token,contentInput,authoredFixture,keywords,pickExport,topicInput,conceptInput,searchAll } from './content-session.mjs';
import { allAttempts,assertPublicLesson } from './learning-session.mjs';
import { courseFixture,ids } from './learning-fixture.mjs';
import { snapshot } from './storage-fixture.mjs';
const output=process.env.PRAXIS_QA_CONTENT_OUTPUT??'qa-output/content';
const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',harnessSha:process.env.GITHUB_SHA??'local',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],errors:[]};
let s,fresh;
const check=async(name,fn)=>{await fn();report.scenarios.push(name);console.log('CONTENT PASS '+name);};
const f=authoredFixture();let d,c1,c2,c3,ref,history,exported,topic,child,concept,other,col,relation,link,resource;
const submit=async(call,ref,activity)=>call('submitActivity',{...ref,submissionId:randomUUID(),activityId:activity.id,answers:Object.fromEntries(activity.questions.map(q=>[q.id,'a']))});
const digest=b=>createHash('sha256').update(b).digest('hex');
try{
 s=await startContentSession({output});const call=callFor(s);
 await check('v3 learning data survives real v4 startup migration',async()=>{
   const old=courseFixture();assert.equal((await s.importBytes('legacy',old.archive)).status,'imported');
   const prior={courseId:ids.course,revisionId:ids.r1,lessonId:ids.first};
   await submit(call,prior,old.lessons[0].tasks[0]);const attempts=await allAttempts(s.page,prior);
   const p=join(s.state.paths.database,'praxis.sqlite');await s.close();let version;
   const db=new DatabaseSync(p);try{
     version=db.prepare('PRAGMA user_version').get().user_version;assert.ok([4,5,6].includes(version));if(version>=5)dropProgressionSchema(db);
     db.exec('DROP TABLE content_draft_lessons; DROP TABLE content_drafts; DROP TABLE content_compatible; DROP TABLE content_search_docs; DROP TABLE content_owned; DROP TABLE kb_memberships; DROP TABLE kb_topics; DROP TABLE kb_concepts; DROP TABLE kb_relations; DROP TABLE kb_links; DROP TABLE content_memberships; DROP TABLE content_collections; DROP TABLE content_fts; DROP TABLE content_exact; DROP TABLE content_index_pending; PRAGMA user_version=3;');
   }finally{db.close();}
   await s.restart();assert.deepEqual(await allAttempts(s.page,prior),attempts);assert.equal((await call('getLesson',prior)).progress.coreSucceeded.length,1);
   const upgraded=new DatabaseSync(p,{readOnly:true});try{assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,version);assert.equal(upgraded.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}finally{upgraded.close();}
   assert.deepEqual((await call('listDrafts')).items,[]);assert.ok((await searchAll(call,{query:old.manifest.title,kind:'course'})).items.some(x=>x.locator.courseId===ids.course));
 });
 await check('empty draft invalid; no installed or searchable draft; stale token cannot overwrite',async()=>{
   d=await call('createDraft',contentInput);assert.ok(d.id&&d.courseId&&d.baseRevisionId===null);assert.deepEqual(d.outline.modules,[]);
   assert.equal((await call('validateDraft',token(d))).valid,false);await assert.rejects(call('commitDraft',token(d)));
   const old=token(d);d=await call('saveDraftOutline',old,{...f.outline,summary:keywords.draft});assert.notEqual(d.hash,old.hash);
   await assert.rejects(call('saveDraftOutline',old,f.outline));assert.deepEqual(await call('getDraft',d.id),d);
   assert.ok(!(await call('listCourses')).items.some(x=>x.id===d.courseId));assert.deepEqual((await call('searchContent',{query:keywords.draft})).items,[]);
   assert.equal((await call('validateDraft',token(d))).valid,false);
 });
 await check('durable independent lesson save, stable reorder, invalid draft commit and restart',async()=>{
   for(const l of f.lessons)d=await call('saveDraftLesson',token(d),l);
   const original=structuredClone(f.lessons[0]);let invalid=structuredClone(original);invalid.tasks=invalid.tasks.filter(t=>t.kind!=='core');
   d=await call('saveDraftLesson',token(d),invalid);assert.equal((await call('validateDraft',token(d))).valid,false);
   const files=await snapshot(s.state.paths.library);await assert.rejects(call('commitDraft',token(d)));assert.deepEqual(await snapshot(s.state.paths.library),files);
   d=await call('saveDraftLesson',token(d),original);
   d=await call('saveDraftOutline',token(d),{...f.outline,modules:[{...f.outline.modules[0],lessons:[...f.outline.modules[0].lessons].reverse()}]});
   await s.restart();assert.deepEqual(await call('getDraft',d.id),d);assert.deepEqual(await call('getDraftLesson',d.id,original.id),original);
   assert.deepEqual(d.outline.modules[0].lessons.map(x=>x.id),[f.lessons[1].id,f.lessons[0].id]);
   d=await call('saveDraftOutline',token(d),f.outline);const v=await call('validateDraft',token(d));assert.equal(v.valid,true,JSON.stringify(v));assert.equal(v.hash,d.hash);
 });
 await check('atomic first commit, public Reader strips keys, real learner history',async()=>{
   const receipt=await call('commitDraft',token(d));c1=receipt.course;assert.equal(receipt.draftId,d.id);assert.equal(c1.id,d.courseId);assert.equal(c1.version,1);assert.equal(c1.lessonCount,2);
   await assert.rejects(call('getDraft',d.id));assert.equal((await call('getCourseCapabilities',c1.id)).origin,'personal');
   ref={courseId:c1.id,revisionId:c1.revisionId,lessonId:f.lessons[0].id};
   const l=await call('getLesson',ref);assertPublicLesson(l);assert.deepEqual(l.blocks.map(b=>b.type),f.lessons[0].blocks.map(b=>b.type));
   assert.equal((await submit(call,ref,f.lessons[0].tasks[0])).attempt.passed,true);
   assert.equal((await submit(call,ref,f.lessons[0].finalAssessment)).progress.completed,true);
   history=await allAttempts(s.page,ref);assert.equal(history.length,2);
 });
 await check('exact byte export, cancel and collision preserve destination, fresh root interoperability',async()=>{
   await pickExport(s.app,null);assert.equal((await call('exportCourse',c1.id,c1.revisionId)).status,'cancelled');
   const path=join(s.dir,'authored-export.praxis-course');await pickExport(s.app,path);const receipt=await call('exportCourse',c1.id,c1.revisionId);
   assert.equal(receipt.status,'exported');exported=await readFile(path);assert.equal(receipt.sha256,digest(exported));assert.equal(receipt.bytes,exported.length);
   await assert.rejects(call('exportCourse',c1.id,c1.revisionId));assert.deepEqual(await readFile(path),exported);
   const originalBlocks=(await call('getLesson',ref)).blocks;await s.close();
   fresh=await startContentSession({output:join(output,'fresh')});const c=callFor(fresh);
   assert.equal((await fresh.importBytes('actual-export',exported)).status,'imported');assert.equal((await fresh.importBytes('duplicate',exported)).status,'duplicate');
   const actual=await c('getLesson',ref);assertPublicLesson(actual);assert.equal(actual.progress.completed,false);assert.deepEqual(actual.blocks,originalBlocks);
   assert.equal((await submit(c,ref,f.lessons[0].tasks[0])).attempt.passed,true);
   assert.equal((await submit(c,ref,f.lessons[0].finalAssessment)).progress.completed,true);
   await fresh.restart();assert.equal((await c('getLesson',ref)).progress.completed,true);
   assert.equal((await c('getCourseCapabilities',c1.id)).origin,'imported');await assert.rejects(c('openRevisionDraft',c1.id,c1.revisionId,false));
   const fork=await c('openRevisionDraft',c1.id,c1.revisionId,true);assert.notEqual(fork.courseId,c1.id);assert.equal(fork.outline.author,c1.author);assert.equal(fork.outline.license,c1.license);
   assert.equal((await c('commitDraft',token(fork))).course.completedCount,0);
   assert.deepEqual(fresh.errors,[]);assert.deepEqual(fresh.requests,[]);await fresh.dispose();fresh=null;await s.restart();
 });
 await check('revision conflict preserves stale draft and historical progress; exact active search invalidation',async()=>{
   const first=await call('openRevisionDraft',c1.id,c1.revisionId),stale=await call('openRevisionDraft',c1.id,c1.revisionId);
   const l=await call('getDraftLesson',first.id,ref.lessonId);l.blocks[1].text=keywords.changed;
   d=await call('saveDraftLesson',token(first),l);c2=(await call('commitDraft',token(d))).course;
   assert.equal(c2.version,2);assert.notEqual(c2.revisionId,c1.revisionId);assert.equal(c2.completedCount,0);assert.deepEqual(await allAttempts(s.page,ref),history);
   assert.equal((await call('validateDraft',token(stale))).valid,false);await assert.rejects(call('commitDraft',token(stale)));assert.deepEqual(await call('getDraft',stale.id),stale);
   await call('discardDraft',token(stale));await assert.rejects(call('getDraft',stale.id));
   await call('rebuildSearch');assert.ok(!(await searchAll(call,{query:keywords.body,kind:'lesson'})).items.some(h=>h.locator.courseId===c1.id));
   const hits=await searchAll(call,{query:keywords.changed,kind:'lesson',language:'en'});assert.ok(hits.items.some(h=>h.locator.courseId===c1.id&&h.locator.revisionId===c2.revisionId&&h.locator.blockId===l.blocks[1].id));
   for(const query of [keywords.secret,keywords.feedback,keywords.draft])assert.deepEqual((await searchAll(call,{query})).items,[]);
   await assert.rejects(call('openRevisionDraft',c1.id,c1.revisionId,false));
   const changedRef={...ref,revisionId:c2.revisionId};
   await submit(call,changedRef,f.lessons[0].tasks[0]);await submit(call,changedRef,f.lessons[0].finalAssessment);
   const rev=await call('openRevisionDraft',c2.id,c2.revisionId),doc=await call('getDraftLesson',rev.id,ref.lessonId);doc.title='Retitled compatible lesson';doc.blocks.reverse();
   const saved=await call('saveDraftLesson',token(rev),doc);c3=(await call('commitDraft',token(saved))).course;
   assert.equal(c3.version,3);assert.equal(c3.completedCount,1,'explicit compatible mapping must retain completion');
   assert.equal((await call('getLesson',{...ref,revisionId:c3.revisionId})).progress.completed,true);
   const path=join(s.dir,'selected-revision.praxis-course');await pickExport(s.app,path);assert.equal((await call('exportCourse',c3.id,c3.revisionId)).status,'exported');
   await s.close();fresh=await startContentSession({output:join(output,'fresh-revision')});
   assert.equal((await fresh.importBytes('selected-revision',await readFile(path))).status,'imported');assert.equal((await callFor(fresh)('getCourse',c3.id)).version,3);assert.equal((await callFor(fresh)('getCourse',c3.id)).completedCount,0);await fresh.dispose();fresh=null;await s.restart();
 });
 await check('topics, concept versions, aliases and prerequisite cycles',async()=>{
   topic=await call('saveTopic',topicInput('Algorithms'));child=await call('saveTopic',topicInput('Search',topic.id));
   await assert.rejects(call('saveTopic',topicInput('Algorithms',child.id),{id:topic.id,version:topic.version}));
   await assert.rejects(call('deleteTopic',topic.id,topic.version));
   concept=await call('saveConcept',conceptInput('Invariant',[keywords.alias],[topic.id,child.id]));other=await call('saveConcept',conceptInput('Precondition',[],[child.id]));
   assert.ok((await call('listConcepts',0,10,topic.id)).items.some(x=>x.id===concept.id));
   await assert.rejects(call('saveConcept',conceptInput('Bad',[],['missing-topic'])));
   const prev=concept;concept=await call('saveConcept',{...conceptInput('Invariant',[keywords.alias],[topic.id,child.id]),explanation:'Edited explanation'},{id:prev.id,version:prev.version});
   await assert.rejects(call('saveConcept',conceptInput('Stale'),{id:prev.id,version:prev.version}));assert.deepEqual(await call('getConcept',concept.id),concept);
   relation=await call('addRelation',{fromId:concept.id,toId:other.id,kind:'requires',rationale:'QA prerequisite'});
   await assert.rejects(call('addRelation',{fromId:other.id,toId:concept.id,kind:'requires',rationale:''}));
   await call('addRelation',{fromId:other.id,toId:concept.id,kind:'related',rationale:''});
   link=await call('addConceptLink',concept.id,ref,'objective');assert.equal(link.missing,false);
   await assert.rejects(call('addConceptLink',concept.id,ref,'missing-objective'));
   assert.deepEqual((await call('listConceptLinks',concept.id)).items,[link]);
 });
 await check('literal exact alias, filters, index rebuild, reference collections without copies',async()=>{
   const hit=await searchAll(call,{query:keywords.alias.toUpperCase(),kind:'concept',language:'en'});assert.equal(hit.items[0].locator.conceptId,concept.id);assert.equal(hit.items[0].exact,true);
   assert.deepEqual((await searchAll(call,{query:keywords.alias,kind:'course'})).items,[]);
   assert.deepEqual((await searchAll(call,{query:keywords.alias,language:'it'})).items,[]);
   await call('searchContent',{query:'" OR * - ( )'});await assert.rejects(call('searchContent',{query:'x'.repeat(257)}));
   const files=await snapshot(s.state.paths.library);col=await call('saveCollection','QA review');
   resource={kind:'course',courseId:c1.id,revisionId:c1.revisionId};const cr={kind:'concept',conceptId:concept.id};
   for(const v of [resource,cr,cr])await call('setCollectionItem',col.id,v,true);
   await call('setFavorite',resource,true);await call('setFavorite',resource,true);
   assert.equal((await call('listCollectionItems',col.id)).items.length,2);assert.equal((await call('listFavorites')).items.length,1);
   assert.deepEqual(await snapshot(s.state.paths.library),files);assert.deepEqual((await call('rebuildSearch')).errors,[]);
   await s.restart();assert.deepEqual(await call('getConcept',concept.id),concept);assert.equal((await call('listCollectionItems',col.id)).items.length,2);
   assert.equal((await searchAll(call,{query:keywords.alias,kind:'concept'})).items[0].locator.conceptId,concept.id);
   await call('deleteConcept',concept.id,concept.version);assert.equal((await call('listRelations',other.id)).items.find(x=>x.id===relation.id).missing,true);
   assert.equal((await call('listConceptLinks',concept.id)).items[0].missing,true);
   assert.equal((await call('listCollectionItems',col.id)).items.find(x=>x.resource.kind==='concept').available,false);
   assert.deepEqual((await searchAll(call,{query:keywords.alias})).items,[]);
   assert.deepEqual(await allAttempts(s.page,ref),history);
 });
 await check('interrupted index recovery and unavailable authoritative archive are explicit',async()=>{
   const p=join(s.state.paths.database,'praxis.sqlite'),scope='course:'+c1.id;
   const files=await snapshot(s.state.paths.library),before=await allAttempts(s.page,ref);await s.close();
   const db=new DatabaseSync(p);let fileId;
   try{
     fileId=String(db.prepare('SELECT file_id FROM learning_revisions WHERE course_id=? AND revision_id=?').get(c1.id,c3.revisionId).file_id);
     // A durable dirty scope is the supported recovery state. Leave stale rows present;
     // the reader of the derived index must not expose stale data as complete.
     db.prepare('INSERT OR IGNORE INTO content_index_pending(scope) VALUES(?)').run(scope);
   }finally{db.close();}
   const path=join(s.state.paths.library,'praxis-courses',fileId+'.praxis-course'),moved=path+'.qa-displaced';
   await rename(path,moved);
   try{
     await s.restart();const hit=await call('searchContent',{query:keywords.changed,kind:'lesson'});
     assert.equal(hit.complete,false);assert.ok(!hit.items.some(x=>x.locator.courseId===c1.id),'pending stale course exposed');
     const rebuild=await call('rebuildSearch');assert.ok(rebuild.errors.length>0);
     assert.deepEqual(await allAttempts(s.page,ref),before);
   }finally{await s.close();await rename(moved,path);}
   await s.restart();assert.deepEqual((await call('rebuildSearch')).errors,[]);
   const recovered=await searchAll(call,{query:keywords.changed,kind:'lesson'});assert.equal(recovered.complete,true);assert.ok(recovered.items.some(x=>x.locator.courseId===c1.id&&x.locator.revisionId===c3.revisionId));
   assert.deepEqual(await snapshot(s.state.paths.library),files);assert.deepEqual(await allAttempts(s.page,ref),before);
 });
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_CONTENT_SERVICE_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length}));
}catch(e){report.errors.push(String(e));throw e;}
finally{if(fresh)await fresh.dispose();if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'service.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
