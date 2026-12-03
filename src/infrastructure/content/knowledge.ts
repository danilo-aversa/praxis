import type { DatabaseSync } from 'node:sqlite';
import type { Topic,Concept,TopicInput,ConceptInput,Relation,RelationKind,ConceptLink } from '../../shared/content.ts';
import { LearningService,tx,ref } from '../learning/service.ts';
import { array,distinct,id,insist,obj,text,lang,newId,now,pagination,page,expected,version,normalized } from './validation.ts';
type ConceptRow={id:string;version:number;updated:string;payload:string};
type TopicRow={id:string;version:number;updated:string;label:string;description:string;parent_id:string|null};
const kinds:RelationKind[]=['requires','related','part-of','specializes','contrasts','recommended-before'];
export class KnowledgeService{
  constructor(private readonly db:DatabaseSync,private readonly learning:LearningService){}
  private topicRow(v:unknown){const row=this.db.prepare('SELECT * FROM kb_topics WHERE id=?').get(id(v)) as TopicRow|undefined;insist(row,'Topic not found');return row;}
  private topic(r:TopicRow):Topic{return {id:r.id,version:r.version,updatedAt:r.updated,label:r.label,description:r.description,parentId:r.parent_id};}
  private concept(r:ConceptRow):Concept{return {...JSON.parse(r.payload) as ConceptInput,id:r.id,version:r.version,updatedAt:r.updated};}
  getConcept(v:unknown):Concept{const row=this.db.prepare('SELECT * FROM kb_concepts WHERE id=?').get(id(v)) as ConceptRow|undefined;insist(row,'Concept not found');return this.concept(row);}
  private exists(v:string){return !!this.db.prepare('SELECT 1 FROM kb_concepts WHERE id=?').get(v);}
  listTopics(offset?:unknown,limit?:unknown){const [o,n]=pagination(offset,limit);return page((this.db.prepare('SELECT * FROM kb_topics ORDER BY label COLLATE NOCASE,id LIMIT ? OFFSET ?').all(n+1,o) as TopicRow[]).map(r=>this.topic(r)),o,n);}
  saveTopic(input:unknown,existing?:unknown):Topic{
    const a=obj(input,['label','description','parentId']),prev=existing===undefined?undefined:expected(existing);
    const tid=prev?.id??newId('topic'),v=prev?prev.version+1:1,updatedAt=now();
    if(prev)insist(this.topicRow(tid).version===prev.version,'Topic version conflict');
    const parentId=a.parentId===null?null:id(a.parentId),label=text(a.label,200),description=text(a.description,4000,true);
    if(parentId){
      this.topicRow(parentId);
      const cycle=this.db.prepare(`WITH RECURSIVE ancestors(id) AS (SELECT ? UNION SELECT t.parent_id FROM kb_topics t JOIN ancestors a ON t.id=a.id WHERE t.parent_id IS NOT NULL) SELECT 1 FROM ancestors WHERE id=?`).get(parentId,tid);
      insist(!cycle,'Topic parent cycle');
    }
    const result:Topic={id:tid,version:v,updatedAt,label,description,parentId};
    this.db.prepare('INSERT INTO kb_topics VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,updated=excluded.updated,label=excluded.label,description=excluded.description,parent_id=excluded.parent_id').run(tid,v,updatedAt,label,description,parentId);
    return result;
  }
  deleteTopic(tid:unknown,v:unknown){const t=this.topicRow(tid);insist(t.version===version(v),'Topic version conflict');insist(!this.db.prepare('SELECT 1 FROM kb_topics WHERE parent_id=?').get(t.id)&&!this.db.prepare('SELECT 1 FROM kb_memberships WHERE topic_id=?').get(t.id),'Topic still referenced');this.db.prepare('DELETE FROM kb_topics WHERE id=?').run(t.id);}
  listConcepts(offset?:unknown,limit?:unknown,topic?:unknown){
    const [o,n]=pagination(offset,limit);
    const rows=(topic===undefined?this.db.prepare('SELECT * FROM kb_concepts ORDER BY json_extract(payload,\'$.label\') COLLATE NOCASE,id LIMIT ? OFFSET ?').all(n+1,o):this.db.prepare('SELECT c.* FROM kb_concepts c JOIN kb_memberships m ON m.concept_id=c.id WHERE m.topic_id=? ORDER BY json_extract(c.payload,\'$.label\') COLLATE NOCASE,c.id LIMIT ? OFFSET ?').all(id(topic),n+1,o)) as ConceptRow[];
    return page(rows.map(r=>this.concept(r)),o,n);
  }
  saveConcept(input:unknown,existing?:unknown):Concept{
    const a=obj(input,['label','aliases','definition','explanation','topicIds','language']),prev=existing===undefined?undefined:expected(existing);
    const cid=prev?.id??newId('concept'),v=prev?prev.version+1:1,updatedAt=now();
    if(prev)insist(this.getConcept(cid).version===prev.version,'Concept version conflict');
    const value:ConceptInput={label:text(a.label,200),aliases:distinct(array(a.aliases,32,x=>text(x,200)),normalized),definition:text(a.definition,4000),explanation:text(a.explanation,32000,true),topicIds:distinct(array(a.topicIds,32,id),x=>x),language:lang(a.language)};
    for(const tid of value.topicIds)this.topicRow(tid);
    return tx(this.db,()=>{
      this.db.prepare('INSERT INTO kb_concepts VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,updated=excluded.updated,payload=excluded.payload').run(cid,v,updatedAt,JSON.stringify(value));
      this.db.prepare('DELETE FROM kb_memberships WHERE concept_id=?').run(cid);
      for(const tid of value.topicIds)this.db.prepare('INSERT INTO kb_memberships VALUES(?,?)').run(cid,tid);
      this.db.prepare('INSERT INTO content_index_pending(scope) VALUES(?) ON CONFLICT(scope) DO UPDATE SET error=NULL').run('concept:'+cid);
      return {...value,id:cid,version:v,updatedAt};
    });
  }
  deleteConcept(cid:unknown,v:unknown){
    const c=this.getConcept(cid);insist(c.version===version(v),'Concept version conflict');
    tx(this.db,()=>{this.db.prepare('DELETE FROM kb_concepts WHERE id=?').run(c.id);this.db.prepare('INSERT INTO content_index_pending(scope) VALUES(?) ON CONFLICT(scope) DO UPDATE SET error=NULL').run('concept:'+c.id);});
  }
  private relation(row:Record<string,unknown>):Relation{
    const fromId=String(row.from_id),toId=String(row.to_id);
    return {id:String(row.id),fromId,toId,kind:row.kind as RelationKind,rationale:String(row.rationale),missing:!this.exists(fromId)||!this.exists(toId)};
  }
  listRelations(concept:unknown,offset?:unknown,limit?:unknown){
    const cid=id(concept),[o,n]=pagination(offset,limit);
    return page(this.db.prepare('SELECT * FROM kb_relations WHERE from_id=? OR to_id=? ORDER BY id LIMIT ? OFFSET ?').all(cid,cid,n+1,o).map(r=>this.relation(r)),o,n);
  }
  addRelation(input:unknown):Relation{
    const a=obj(input,['fromId','toId','kind','rationale']),fromId=id(a.fromId),toId=id(a.toId),kind=a.kind as RelationKind,rationale=text(a.rationale,4000,true);
    insist(kinds.includes(kind)&&fromId!==toId,'Invalid relation');insist(this.exists(fromId)&&this.exists(toId),'Relation endpoint missing');
    const existing=this.db.prepare('SELECT * FROM kb_relations WHERE from_id=? AND to_id=? AND kind=?').get(fromId,toId,kind);if(existing)return this.relation(existing);
    if(kind==='requires')insist(!this.db.prepare(`WITH RECURSIVE reachable(id) AS (SELECT ? UNION SELECT r.to_id FROM kb_relations r JOIN reachable x ON r.from_id=x.id WHERE r.kind='requires') SELECT 1 FROM reachable WHERE id=?`).get(toId,fromId),'Hard prerequisite cycle');
    const rid=newId('relation');this.db.prepare('INSERT INTO kb_relations VALUES(?,?,?,?,?)').run(rid,fromId,toId,kind,rationale);return {id:rid,fromId,toId,kind,rationale,missing:false};
  }
  deleteRelation(v:unknown){this.db.prepare('DELETE FROM kb_relations WHERE id=?').run(id(v));}
  private link(row:Record<string,unknown>):ConceptLink{
    const target={courseId:String(row.course_id),revisionId:String(row.revision_id),lessonId:String(row.lesson_id)},conceptId=String(row.concept_id),objectiveId=String(row.objective_id)||null;
    let missing=!this.exists(conceptId);
    try{const c=this.learning.getCourse(target.courseId,target.revisionId);missing||=!c.available||!c.modules.some(m=>m.lessons.some(l=>l.id===target.lessonId));}catch{missing=true;}
    return {id:String(row.id),conceptId,target,objectiveId,missing};
  }
  listConceptLinks(cid:unknown,offset?:unknown,limit?:unknown){const [o,n]=pagination(offset,limit);return page(this.db.prepare('SELECT * FROM kb_links WHERE concept_id=? ORDER BY id LIMIT ? OFFSET ?').all(id(cid),n+1,o).map(r=>this.link(r)),o,n);}
  addConceptLink(cid:unknown,input:unknown,objective:unknown):ConceptLink{
    const conceptId=id(cid),target=ref(input),objectiveId=objective===null?null:id(objective);
    insist(this.exists(conceptId),'Concept not found');const l=this.learning.getLesson(target);insist(objectiveId===null||l.objectives.some(o=>o.id===objectiveId),'Unknown objective');
    const old=this.db.prepare('SELECT * FROM kb_links WHERE concept_id=? AND course_id=? AND revision_id=? AND lesson_id=? AND objective_id=?').get(conceptId,target.courseId,target.revisionId,target.lessonId,objectiveId??'');
    if(old)return this.link(old);
    const lid=newId('link');this.db.prepare('INSERT INTO kb_links VALUES(?,?,?,?,?,?)').run(lid,conceptId,target.courseId,target.revisionId,target.lessonId,objectiveId??'');
    return {id:lid,conceptId,target,objectiveId,missing:false};
  }
  deleteConceptLink(v:unknown){this.db.prepare('DELETE FROM kb_links WHERE id=?').run(id(v));}
}
