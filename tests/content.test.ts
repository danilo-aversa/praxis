import { afterEach,expect,it } from 'vitest';
import { mkdtempSync,rmSync,readFileSync,writeFileSync,unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { initializeConfig,pathsFor } from '../src/infrastructure/storage/config.ts';
import { openDatabase } from '../src/infrastructure/storage/database.ts';
import { Janitor } from '../src/infrastructure/storage/janitor.ts';
import { LearningService } from '../src/infrastructure/learning/service.ts';
import { AuthoringService } from '../src/infrastructure/content/authoring.ts';
import { KnowledgeService } from '../src/infrastructure/content/knowledge.ts';
import { SearchService } from '../src/infrastructure/content/search.ts';
import { CollectionsService } from '../src/infrastructure/content/collections.ts';
import type { AuthoredLesson,Draft,ConceptInput } from '../src/shared/content.ts';
const dirs:string[]=[],dbs:DatabaseSync[]=[];
const setup=()=>{
  const root=mkdtempSync(join(tmpdir(),'praxis-content-'));dirs.push(root);
  const paths=pathsFor(initializeConfig(join(root,'bootstrap','storage.json'),{root:join(root,'data'),overrides:{}}));
  const open=()=>{const db=openDatabase(paths.database);dbs.push(db);const janitor=new Janitor(db,paths),learning=new LearningService(db,paths.library,janitor);return {db,learning,author:new AuthoringService(db,learning,janitor),kb:new KnowledgeService(db,learning),search:new SearchService(db,learning),collections:new CollectionsService(db,learning)};};
  return {root,paths,open,...open()};
};
afterEach(()=>{for(const db of dbs.splice(0))try{db.close();}catch{};for(const dir of dirs.splice(0))rmSync(dir,{recursive:true,force:true});});
const token=(d:Draft)=>({id:d.id,hash:d.hash});
const docs=['linear','binary'].map(id=>JSON.parse(readFileSync(new URL('../fixtures/iteration-a/lessons/'+id+'.json',import.meta.url),'utf8')) as AuthoredLesson);
function make(author:AuthoringService){
  let d=author.createDraft({title:'Algorithm fundamentals',language:'en',author:'Praxis test',license:'CC0-1.0'});
  d=author.saveDraftOutline(token(d),{...d.outline,summary:'Searching arrays',modules:[{id:'search',title:'Searching',lessons:docs.map(l=>({id:l.id,title:l.title}))}]});
  for(const l of docs)d=author.saveDraftLesson(token(d),l);
  return d;
}
const ci=(label:string,aliases:string[]=[]):ConceptInput=>({label,aliases,definition:'A searchable definition of '+label,explanation:'Expanded explanation of '+label,topicIds:[],language:'en'});
it('creates an incomplete draft, rejects stale saves and invalid commit, recovers real structured course and exports exact bytes',async()=>{
  // This integration case creates two real profiles, closes/reopens SQLite,
  // performs durable archive publication and two exports, then imports/forks.
  // Its harness deadline is not a PD-15 interaction budget.
  const timings:Record<string,number>={};let phaseStarted=performance.now();
  const phase=(name:string)=>{const end=performance.now();timings[name]=end-phaseStarted;phaseStarted=end;};
  try{
    const f=setup();let d=f.author.createDraft({title:'Start here',language:'en',author:'Praxis test',license:'CC0-1.0'});
    expect(f.author.validateDraft(token(d)).valid).toBe(false);await expect(f.author.commitDraft(token(d))).rejects.toThrow();
    phase('initialize-and-invalid-draft');
    const old=token(d);d=f.author.saveDraftOutline(old,{...d.outline,summary:'From scratch',modules:[{id:'search',title:'Search',lessons:docs.map(l=>({id:l.id,title:l.title}))}]});
    expect(f.author.getDraftLesson(d.id,'linear').blocks).toEqual([]);
    expect(()=>f.author.saveDraftOutline(old,d.outline)).toThrow('Draft changed');
    expect(f.learning.listCourses().items).toEqual([]);
    for(const l of docs)d=f.author.saveDraftLesson(token(d),l);
    phase('save-outline-and-lessons');
    f.db.close();const again=f.open();expect(again.author.getDraft(d.id)).toEqual(d);
    expect(again.author.validateDraft(token(d)).valid).toBe(true);
    phase('reopen-and-validate');
    const committed=await again.author.commitDraft(token(d)),c=committed.course;
    expect(c.lessonCount).toBe(2);expect(again.author.listDrafts().items).toEqual([]);
    expect(again.author.getCourseCapabilities(c.id)).toMatchObject({origin:'personal',editable:true});
    const ref={courseId:c.id,revisionId:c.revisionId,lessonId:'linear'};
    expect(JSON.stringify(again.learning.getLesson(ref))).not.toContain('correctChoiceId');
    phase('commit-and-read');
    const dest=join(f.root,'course.praxis-course'),another=join(f.root,'second.praxis-course');
    expect(again.author.exportCourse(c.id,c.revisionId,dest).status).toBe('exported');
    again.author.exportCourse(c.id,c.revisionId,another);expect(readFileSync(dest)).toEqual(readFileSync(another));
    expect(()=>again.author.exportCourse(c.id,c.revisionId,dest)).toThrow('exists');
    phase('exports-and-collision');
    const fresh=setup();expect((await fresh.learning.importCourse(dest)).status).toBe('imported');expect((await fresh.learning.importCourse(another)).status).toBe('duplicate');
    expect(fresh.author.getCourseCapabilities(c.id).origin).toBe('imported');expect(()=>fresh.author.openRevisionDraft(c.id,c.revisionId)).toThrow('personal');
    phase('fresh-profile-and-import');
    const fork=fresh.author.openRevisionDraft(c.id,c.revisionId,true);expect(fork.courseId).not.toBe(c.id);expect(fork.outline.summary).toContain(c.id);
    expect(()=>fresh.author.saveDraftOutline(token(fork),{...fork.outline,license:'MIT'})).toThrow('attribution/license');
    phase('fork-and-attribution');
  }finally{console.log('PRAXIS_AUTHORING_INTEGRATION_PHASES '+JSON.stringify({platform:process.platform,phasesMs:timings,elapsedMs:Object.values(timings).reduce((a,b)=>a+b,0),unfinishedPhaseMs:performance.now()-phaseStarted}));}
},15000);
it('preserves identical lesson success through reorder, keeps old history, rejects stale base and conservatively reviews changed assessment',async()=>{
  const f=setup(),d=make(f.author),first=(await f.author.commitDraft(token(d))).course;
  const r={courseId:first.id,revisionId:first.revisionId,lessonId:'linear'};
  const submit=(activityId:string,answers:Record<string,string>,ref=r)=>f.learning.submit({...ref,activityId,answers,submissionId:randomUUID()});
  expect(submit('trace-task',{'core-trace':'choice-2'}).attempt.passed).toBe(true);
  submit('cost-task',{'core-cost':'choice-3'});submit('final',{f1:'choice-2',f2:'choice-1',f3:'choice-3',f4:'choice-2',f5:'choice-2'});
  expect(f.learning.getLesson(r).progress.completed).toBe(true);
  const anchor=f.learning.saveAnchor(r,'code');
  let revise=f.author.openRevisionDraft(first.id,first.revisionId);const stale=f.author.openRevisionDraft(first.id,first.revisionId);
  const doc=f.author.getDraftLesson(revise.id,'linear');revise=f.author.saveDraftLesson(token(revise),{...doc,title:'Linear search revised',blocks:[...doc.blocks].reverse()});
  const second=(await f.author.commitDraft(token(revise))).course,r2={...r,revisionId:second.revisionId};
  expect(second.completedCount).toBe(1);expect(f.learning.getLesson(r2).progress.completed).toBe(true);
  expect(f.learning.getResume()).toEqual({...anchor,revisionId:second.revisionId});expect(f.learning.getLesson(r).anchor).toEqual(anchor);
  expect(submit('trace-task',{'core-trace':'choice-2'},r2).evidence).toEqual([]);
  expect(f.learning.listAttempts(r).items).toHaveLength(3);expect(f.author.validateDraft(token(stale)).valid).toBe(false);await expect(f.author.commitDraft(token(stale))).rejects.toThrow('base revision conflict');
  let change=f.author.openRevisionDraft(first.id,second.revisionId);const changed=f.author.getDraftLesson(change.id,'linear');changed.finalAssessment.questions[0]!.correctChoiceId='choice-1';
  change=f.author.saveDraftLesson(token(change),changed);
  const third=(await f.author.commitDraft(token(change))).course;expect(third.completedCount).toBe(0);
  expect(f.learning.getLesson(r2).progress.completed).toBe(true);
  const exported=join(f.root,'latest.praxis-course');f.author.exportCourse(third.id,third.revisionId,exported);
  const fresh=setup();expect((await fresh.learning.importCourse(exported)).status).toBe('imported');expect(fresh.learning.getCourse(third.id).version).toBe(3);expect(fresh.learning.getCourse(third.id).completedCount).toBe(0);
});
it('validates topic hierarchy, concept versioning and typed prerequisites; retains missing links and collections',async()=>{
  const f=setup();const a=f.kb.saveTopic({label:'Algorithms',description:'',parentId:null}),b=f.kb.saveTopic({label:'Search',description:'',parentId:a.id});
  expect(()=>f.kb.saveTopic({...a,parentId:b.id},{id:a.id,version:a.version})).toThrow(); // exact input contract rejects extra fields
  expect(()=>f.kb.saveTopic({label:a.label,description:a.description,parentId:b.id},{id:a.id,version:a.version})).toThrow('cycle');
  const x=f.kb.saveConcept({...ci('Binary search',['bisection']),topicIds:[a.id,b.id]}),y=f.kb.saveConcept(ci('Sorted array'));
  expect(f.kb.listConcepts(0,10,a.id).items.map(c=>c.id)).toEqual([x.id]);expect(()=>f.kb.deleteTopic(a.id,a.version)).toThrow('referenced');
  const rel=f.kb.addRelation({fromId:x.id,toId:y.id,kind:'requires',rationale:'Sorted input'});
  expect(()=>f.kb.addRelation({fromId:y.id,toId:x.id,kind:'requires',rationale:''})).toThrow('cycle');
  expect(f.kb.addRelation({fromId:y.id,toId:x.id,kind:'related',rationale:''}).missing).toBe(false);
  const d=make(f.author),c=(await f.author.commitDraft(token(d))).course,target={courseId:c.id,revisionId:c.revisionId,lessonId:'linear'};
  const link=f.kb.addConceptLink(x.id,target,'trace');expect(link.missing).toBe(false);
  expect(()=>f.kb.addConceptLink(x.id,target,'nonexistent')).toThrow('objective');
  const col=f.collections.saveCollection('Study'),col2=f.collections.saveCollection('Reference'),resource={kind:'concept' as const,conceptId:y.id};
  f.collections.setCollectionItem(col.id,resource,true);f.collections.setCollectionItem(col.id,resource,true);f.collections.setCollectionItem(col2.id,resource,true);f.collections.setFavorite(resource,true);
  expect(f.collections.listCollectionItems(col.id).items).toHaveLength(1);
  const y2=f.kb.saveConcept(ci('Sorted sequence'),{id:y.id,version:y.version});expect(()=>f.kb.deleteConcept(y.id,y.version)).toThrow('version conflict');
  f.kb.deleteConcept(y2.id,y2.version);expect(f.kb.listRelations(x.id).items.find(r=>r.id===rel.id)?.missing).toBe(true);
  expect(f.collections.listFavorites().items[0]?.available).toBe(false);expect(f.collections.listCollectionItems(col2.id).items[0]?.available).toBe(false);
  f.collections.deleteCollection(col.id,col.version);expect(f.collections.listCollections().items).toHaveLength(1);
  f.db.close();const again=f.open();expect(again.kb.listConceptLinks(x.id).items[0]).toEqual(link);
});
it('indexes only committed readable content, ranks alias/identifier, updates and rebuilds without hidden answers or stale hits',async()=>{
  const f=setup();let d=make(f.author);let doc=f.author.getDraftLesson(d.id,'linear');doc.blocks.push({id:'identifier',type:'code',language:'typescript',code:'const result = Array.prototype.find;'});doc.finalAssessment.questions[0]!.feedback='HIDDEN-CANARY-ALPHA';
  d=f.author.saveDraftLesson(token(d),doc);expect(f.search.search({query:'Array.prototype.find'}).items).toEqual([]);
  const c=(await f.author.commitDraft(token(d))).course;
  const x=f.kb.saveConcept(ci('Linear search',['Sequential lookup']));
  expect(f.search.search({query:'Sequential lookup'}).items[0]).toMatchObject({exact:true,locator:{kind:'concept',conceptId:x.id}});
  expect(f.search.search({query:'Array.prototype.find'}).items[0]).toMatchObject({exact:true,locator:{kind:'lesson',courseId:c.id,revisionId:c.revisionId,blockId:'identifier'}});
  expect(f.search.search({query:'HIDDEN-CANARY-ALPHA'}).items).toEqual([]);
  expect(f.search.search({query:'" OR *'}).items).toEqual(f.search.search({query:'or'}).items);
  const renamed=f.kb.saveConcept(ci('Renamed concept',['different alias']),{id:x.id,version:x.version});
  expect(f.search.search({query:'Sequential lookup'}).items).toEqual([]);expect(f.search.search({query:'different alias'}).items[0]?.exact).toBe(true);
  f.kb.deleteConcept(renamed.id,renamed.version);expect(f.search.search({query:'different alias'}).items).toEqual([]);
  expect(f.search.rebuild().errors).toEqual([]);expect(f.search.search({query:'search',limit:1}).nextOffset).toBe(1);
  const path=f.learning.verifiedArchive(c.id,c.revisionId).path;unlinkSync(path);
  expect(f.search.search({query:'Array.prototype.find'}).items[0]?.available).toBe(false);
  expect(f.search.rebuild().errors.length).toBeGreaterThan(0);expect(f.search.search({query:'Array.prototype.find'}).complete).toBe(false);
  const good=f.kb.saveConcept(ci('Index survives broken scope',['healthy-alias']));expect(f.search.search({query:'healthy-alias'}).items[0]?.locator).toEqual({kind:'concept',conceptId:good.id});
});
it('keeps bounded page and exact alias performance on a synthetic 500-concept library',()=>{
  const f=setup(),seedStart=performance.now();for(let i=0;i<500;i++)f.kb.saveConcept(ci('Algorithm topic '+i,['Identifier-'+i]));
  const seedMs=performance.now()-seedStart;
  const start=performance.now(),rebuild=f.search.rebuild(),rebuildMs=performance.now()-start;
  expect(rebuild).toMatchObject({indexed:500,errors:[]});
  const times:number[]=[];for(let i=0;i<20;i++){const t=performance.now();const result=f.search.search({query:'Identifier-'+(100+i),kind:'concept',limit:10});times.push(performance.now()-t);expect(result.items[0]?.exact).toBe(true);}
  expect(f.kb.listConcepts(0,20).nextOffset).toBe(20);expect(f.search.search({query:'Algorithm',limit:20}).nextOffset).toBe(20);
  console.log('PRAXIS_CONTENT_INDEX_PROFILE '+JSON.stringify({platform:process.platform,concepts:500,seedMs,rebuildMs,exactP95Ms:times.sort((a,b)=>a-b)[18],samples:20}));
},30000);

it('reuses scope-local index writers without leaking partial rows or stale results on rollback',async()=>{
  const f=setup(),d=make(f.author),c=(await f.author.commitDraft(token(d))).course,scope='course:'+c.id;
  expect(f.search.refresh(scope)).toBeNull();
  const snapshot=()=>({
    docs:f.db.prepare('SELECT scope,locator FROM content_search_docs WHERE scope=? ORDER BY locator').all(scope),
    fts:f.db.prepare('SELECT locator,title,language,identifiers,body FROM content_fts WHERE scope=? ORDER BY locator').all(scope),
    exact:f.db.prepare('SELECT term,locator,scope FROM content_exact WHERE scope=? ORDER BY term,locator').all(scope)
  });
  const expected=snapshot();expect(expected.docs.length).toBeGreaterThan(5);
  f.db.prepare('INSERT INTO content_index_pending(scope) VALUES(?) ON CONFLICT(scope) DO UPDATE SET error=NULL').run(scope);
  // Interrupt after earlier writes in the same scope. The previous index must
  // be restored atomically and dirty rows remain hidden until a successful rebuild.
  f.db.exec(`CREATE TRIGGER reject_scope_writer BEFORE INSERT ON content_search_docs
    WHEN json_extract(NEW.locator,'$.blockId')='code'
    BEGIN SELECT RAISE(ABORT,'Injected index scope rollback'); END;`);
  expect(f.search.refresh(scope)).toContain('Injected index scope rollback');
  expect(snapshot()).toEqual(expected);
  expect(f.db.prepare('SELECT error FROM content_index_pending WHERE scope=?').get(scope)?.error).toContain('Injected index scope rollback');
  expect(f.search.search({query:c.title}).items.filter(x=>x.locator.kind!=='concept'&&x.locator.courseId===c.id)).toEqual([]);
  f.db.exec('DROP TRIGGER reject_scope_writer');
  f.db.prepare('UPDATE content_index_pending SET error=NULL WHERE scope=?').run(scope);
  expect(f.search.refresh(scope)).toBeNull();expect(snapshot()).toEqual(expected);
  expect(f.db.prepare('SELECT 1 FROM content_index_pending WHERE scope=?').get(scope)).toBeUndefined();
  // A separate scope must bind its own identifiers and retain correct aliases.
  const concept=f.kb.saveConcept(ci('Independent index writer',['Unique index alias']));
  expect(f.search.search({query:'Unique index alias'}).items[0]).toMatchObject({exact:true,locator:{kind:'concept',conceptId:concept.id}});
  expect(snapshot()).toEqual(expected);
  expect(f.db.prepare('PRAGMA integrity_check').get()?.integrity_check).toBe('ok');
},15000);
