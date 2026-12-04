import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import type { ExplorerRef,ModelCatalogItem,ModelDefinition,ModelConfig,ModelAction,ExplorerSession,ExplorerScenarioSubmission,ScenarioObservation } from '../../shared/explorer.ts';
import { obj,id,insist,sha256 } from '../learning/schema.ts';
import { LearningService,ref,pagination,tx } from '../learning/service.ts';
import { page,version } from '../content/validation.ts';
import { action,config,definition,frame,integer,maxHistory,preview,satisfies,templates } from './models.ts';
type Saved={ref:ExplorerRef;definition:ModelDefinition;config:ModelConfig;history:ModelAction[];cursor:number};
type Row={id:string;ref_key:string;version:number;digest:string;payload:string;updated:string};
type CatalogRow={course_id:string;revision_id:string;lesson_id:string;block_id:string;definition:string;digest:string;title:string;search_text:string};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function sessionId(v:unknown){insist(typeof v==='string'&&uuid.test(v),'Invalid Explorer UUID');return v.toLowerCase();}
function reference(v:unknown):ExplorerRef{
 if((v as {kind?:unknown}|null)?.kind==='template'){const a=obj(v,['kind','modelType']),t=templates.find(t=>t.type===a.modelType);insist(t,'Unsupported model template');return {kind:'template',modelType:t.type};}
 const a=obj(v,['kind','courseId','revisionId','lessonId','blockId']);insist(a.kind==='lesson','Invalid Explorer reference');return {kind:'lesson',...ref({courseId:a.courseId,revisionId:a.revisionId,lessonId:a.lessonId}),blockId:id(a.blockId)};
}
const key=(r:ExplorerRef)=>JSON.stringify(r);
const digest=(d:ModelDefinition)=>sha256(JSON.stringify(d));
export class ExplorerService{
 private validated?:{key:string;signature:string;digest:string};
 constructor(private readonly db:DatabaseSync,private readonly learning:LearningService,private readonly clock:()=>number=Date.now){}
 listModelTemplates(){return templates;}
 previewExplorer(d:unknown,a?:unknown){return preview(d,a);}
 private row(v:unknown){const row=this.db.prepare('SELECT * FROM explorer_sessions WHERE id=?').get(sessionId(v)) as Row|undefined;insist(row,'Explorer session not found');return row;}
 private catalog(r:Extract<ExplorerRef,{kind:'lesson'}>){return this.db.prepare('SELECT * FROM explorer_catalog WHERE course_id=? AND revision_id=? AND lesson_id=? AND block_id=?').get(r.courseId,r.revisionId,r.lessonId,r.blockId) as CatalogRow|undefined;}
 private resolve(r:ExplorerRef,verify=false):{definition:ModelDefinition;digest:string}|null{
  if(r.kind==='template'){const t=templates.find(t=>t.type===r.modelType);return t?{definition:t.defaultDefinition,digest:digest(t.defaultDefinition)}:null;}
  const entry=this.catalog(r);if(!entry)return null;
  try{
   const revision=this.learning.revision(r.courseId,r.revisionId),signature=this.learning.archiveSignature(revision);
   const d=definition(JSON.parse(entry.definition));insist(digest(d)===entry.digest,'Model catalog integrity mismatch');
   if(verify||this.validated?.key!==key(r)||this.validated.signature!==signature||this.validated.digest!==entry.digest){const b=this.learning.authored(revision,r.lessonId).blocks.find(b=>b.id===r.blockId);insist(b?.type==='explorer'&&digest(b.definition)===entry.digest&&signature===this.learning.archiveSignature(revision),'Model definition no longer matches source');this.validated={key:key(r),signature,digest:entry.digest};}
   return {definition:d,digest:entry.digest};
  }catch{return null;}
 }
 listExplorerModels(query:unknown='',offset?:unknown,limit?:unknown){
  insist(typeof query==='string'&&query.length<=200&&!query.includes('\0'),'Invalid Explorer search');
  const q=query.normalize('NFKC').trim().toLowerCase(),[o,n]=pagination(offset,limit);
  const local:ModelCatalogItem[]=templates.filter(t=>(t.title+' '+t.description+' '+t.type).toLowerCase().includes(q)).map(t=>({ref:{kind:'template',modelType:t.type},title:t.title,description:t.description,modelType:t.type,available:true,origin:'personal-demo',author:'Praxis',license:'CC0-1.0'}));
  const result=local.slice(o,o+n+1);
  if(result.length<n+1){
   const rows=this.db.prepare(`SELECT e.*,r.manifest FROM explorer_catalog e JOIN learning_courses c ON c.id=e.course_id AND c.active_revision=e.revision_id JOIN learning_revisions r ON r.course_id=e.course_id AND r.revision_id=e.revision_id WHERE instr(e.search_text,?)>0 OR ?='' ORDER BY e.title,e.course_id,e.lesson_id,e.block_id LIMIT ? OFFSET ?`).all(q,q,n+1-result.length,Math.max(0,o-local.length));
   for(const row of rows){const r:ExplorerRef={kind:'lesson',courseId:String(row.course_id),revisionId:String(row.revision_id),lessonId:String(row.lesson_id),blockId:String(row.block_id)},d=definition(JSON.parse(String(row.definition))),m=JSON.parse(String(row.manifest));
    result.push({ref:r,title:d.title,description:d.description,modelType:d.config.type,available:this.learning.available(this.learning.revision(r.courseId,r.revisionId)),origin:'course',author:m.author,license:m.license});}
  }
  return page(result,o,n);
 }
 private saved(row:Row):Saved{
  try{
   const a=obj(JSON.parse(row.payload),['ref','definition','config','history','cursor']),r=reference(a.ref),d=definition(a.definition),c=config(a.config);
   insist(key(r)===row.ref_key&&digest(d)===row.digest&&c.type===d.config.type,'Session identity mismatch');
   insist(Array.isArray(a.history)&&a.history.length<=maxHistory,'Session history limit');const history=Array.from(a.history,action),cursor=integer(a.cursor,0,history.length);
   return {ref:r,definition:d,config:c,history,cursor};
  }catch{throw Error('Incompatible Explorer session data; saved history retained.');}
 }
 private project(row:Row,verify=false):ExplorerSession{
  const s=this.saved(row),resolved=this.resolve(s.ref,verify),status=resolved?(resolved.digest===row.digest?'ready':'incompatible'):'unavailable';
  return {id:row.id,version:row.version,ref:s.ref,definition:s.definition,config:s.config,frame:frame(s.config,s.history.slice(0,s.cursor)),cursor:s.cursor,historyLength:s.history.length,maxHistory,available:status==='ready',status,updatedAt:row.updated};
 }
 getExplorerSession(v:unknown){return this.project(this.row(v),true);}
 openExplorer(v:unknown){
  const r=reference(v),refKey=key(r),old=this.db.prepare('SELECT * FROM explorer_sessions WHERE ref_key=?').get(refKey) as Row|undefined;
  if(old)return this.project(old,true);
  const resolved=this.resolve(r,true);insist(resolved,'Explorer source unavailable or unsupported');
  let s:Saved={ref:r,definition:resolved.definition,config:resolved.definition.config,history:[],cursor:0};
  if(r.kind==='lesson'){
   const compatible=this.db.prepare(`WITH RECURSIVE compatible(revision_id) AS (SELECT source_revision FROM content_compatible WHERE course_id=? AND revision_id=? AND lesson_id=? UNION SELECT c.source_revision FROM content_compatible c JOIN compatible x ON x.revision_id=c.revision_id WHERE c.course_id=? AND c.lesson_id=?) SELECT revision_id FROM compatible`).all(r.courseId,r.revisionId,r.lessonId,r.courseId,r.lessonId);
   for(const x of compatible){const prev=this.db.prepare('SELECT * FROM explorer_sessions WHERE ref_key=? AND digest=?').get(key({...r,revisionId:String(x.revision_id)}),resolved.digest) as Row|undefined;if(prev){const prior=this.saved(prev);s={...s,config:prior.config,history:prior.history,cursor:prior.cursor};break;}}
  }
  const sid=randomUUID(),row:Row={id:sid,ref_key:refKey,version:1,digest:resolved.digest,payload:JSON.stringify(s),updated:new Date(this.clock()).toISOString()};
  this.db.prepare('INSERT INTO explorer_sessions VALUES(?,?,?,?,?,?)').run(row.id,row.ref_key,row.version,row.digest,row.payload,row.updated);return this.project(row);
 }
 commandExplorer(v:unknown,ver:unknown,cmd:unknown){
  const row=this.row(v);insist(row.version===version(ver),'Explorer session version conflict');
  const s=this.saved(row),resolved=this.resolve(s.ref);insist(resolved&&resolved.digest===row.digest,'Explorer source unavailable or incompatible');
  const kind=(cmd as {kind?:unknown}|null)?.kind;
  if(kind==='configure'){const a=obj(cmd,['kind','config']),c=config(a.config);insist(c.type===s.definition.config.type,'Model type cannot change within a session');s.config=c;s.history=[];s.cursor=0;}
  else if(kind==='reset'){obj(cmd,['kind']);s.history=[];s.cursor=0;}
  else if(kind==='back'||kind==='forward'){obj(cmd,['kind']);insist(kind==='back'?s.cursor>0:s.cursor<s.history.length,'History boundary');s.cursor+=kind==='back'?-1:1;}
  else {const a=action(cmd),next=[...s.history.slice(0,s.cursor),a];frame(s.config,next);s.history=next;s.cursor=next.length;}
  const updated:Row={...row,version:row.version+1,payload:JSON.stringify(s),updated:new Date(this.clock()).toISOString()};
  return tx(this.db,()=>{this.db.prepare('UPDATE explorer_sessions SET version=?,payload=?,updated=? WHERE id=? AND version=?').run(updated.version,updated.payload,updated.updated,row.id,row.version);return this.project(updated);});
 }
 submitExplorerScenario(v:unknown){
  const a=obj(v,['sessionId','version','submissionId','activityId','prediction']),request:ExplorerScenarioSubmission={sessionId:sessionId(a.sessionId),version:version(a.version),submissionId:sessionId(a.submissionId),activityId:id(a.activityId),prediction:integer(a.prediction)};
  const replay=this.learning.replayExplorer(request);if(replay)return replay;
  const row=this.row(request.sessionId);insist(row.version===request.version,'Explorer session version conflict');
  const s=this.saved(row),r=s.ref;insist(r.kind==='lesson','Free template exploration cannot satisfy tasks');
  const resolved=this.resolve(r,true);insist(resolved&&resolved.digest===row.digest,'Explorer source unavailable or incompatible');
  const lr={courseId:r.courseId,revisionId:r.revisionId,lessonId:r.lessonId},lesson=this.learning.authored(this.learning.revision(r.courseId,r.revisionId),r.lessonId),task=lesson.tasks.find(t=>t.id===request.activityId),sc=task?.scenario;
  insist(sc&&sc.blockId===r.blockId,'Scenario task does not reference this model');
  const model=frame(s.config,s.history.slice(0,s.cursor)),observed=model.observations.find(o=>o.metric===sc.metric)?.value??null;
  const complete=model.state.type==='stack-queue'?model.state.operations>0&&(sc.metric==='removed'?model.state.message==='removed':model.state.message==='inserted'||model.state.message==='removed'):model.state.done&&model.step>0;
  const sameConfig=JSON.stringify(s.config)===JSON.stringify(resolved.definition.config);
  const predicateSatisfied=sameConfig&&complete&&observed!==null&&satisfies(sc,observed);
  const observation:ScenarioObservation={modelType:s.config.type,schemaVersion:1,blockId:r.blockId,scenarioId:sc.id,metric:sc.metric,observed,prediction:request.prediction,predicateSatisfied,sessionId:row.id,sessionVersion:row.version,steps:model.step,definitionDigest:row.digest,traceDigest:sha256(JSON.stringify([s.config,s.history.slice(0,s.cursor)]))};
  return this.learning.submit({...lr,submissionId:request.submissionId,activityId:request.activityId,answers:{}},{request,observation,correct:predicateSatisfied&&request.prediction===observed});
 }
}
