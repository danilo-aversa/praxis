import type { DatabaseSync } from 'node:sqlite';
import type { LearningPath,PathInput,PathResource } from '../../shared/progression.ts';
import type { CourseDetails } from '../../shared/learning.ts';
import { LearningService,tx,ref } from '../learning/service.ts';
import { id,obj,insist,text,expected,version,newId,pagination,page,array,distinct } from '../content/validation.ts';
type Row={id:string;version:number;payload:string};
function resource(v:unknown):PathResource{
  insist(v&&typeof v==='object','Invalid path resource');const kind=(v as {kind:unknown}).kind;
  if(kind==='lesson'){const a=obj(v,['kind','courseId','revisionId','lessonId']);return {kind,...ref({courseId:a.courseId,revisionId:a.revisionId,lessonId:a.lessonId})};}
  if(kind==='course'){const a=obj(v,['kind','courseId','revisionId']);return {kind,courseId:id(a.courseId),revisionId:id(a.revisionId)};}
  const a=obj(v,['kind','conceptId']);insist(kind==='concept','Unknown resource type');return {kind,conceptId:id(a.conceptId)};
}
export class PathService{
  constructor(private readonly db:DatabaseSync,private readonly learning:LearningService){}
  private row(v:unknown){const row=this.db.prepare('SELECT * FROM progression_paths WHERE id=?').get(id(v)) as Row|undefined;insist(row,'Learning path not found');return row;}
  private describe(r:PathResource,cache=new Map<string,CourseDetails|null>()){
    if(r.kind==='concept'){const row=this.db.prepare("SELECT json_extract(payload,'$.label') AS label FROM kb_concepts WHERE id=?").get(r.conceptId);return {label:row?String(row.label):r.conceptId,available:!!row,completed:false};}
    try{const key=r.courseId+'@'+r.revisionId;if(!cache.has(key)){try{cache.set(key,this.learning.getCourse(r.courseId,r.revisionId));}catch{cache.set(key,null);}}const c=cache.get(key);insist(c,'Course unavailable');
      if(r.kind==='course')return {label:c.title,available:c.available,completed:c.available&&c.lessonCount>0&&c.completedCount===c.lessonCount};
      const l=c.modules.flatMap(m=>m.lessons).find(l=>l.id===r.lessonId);
      return {label:l?.title??r.lessonId,available:c.available&&!!l,completed:c.available&&!!l?.progress.completed};
    }catch{return {label:r.courseId+' @ '+r.revisionId,available:false,completed:false};}
  }
  private read(row:Row):LearningPath{
    const input=JSON.parse(row.payload) as PathInput,skips=new Set(this.db.prepare('SELECT step_id FROM progression_path_skips WHERE path_id=?').all(row.id).map(r=>String(r.step_id)));
    const cache=new Map<string,CourseDetails|null>();
    const steps=input.steps.map(s=>({...s,...this.describe(s.resource,cache),skipped:skips.has(s.id),blockedBy:[] as string[]}));
    for(const s of steps)s.blockedBy=s.prerequisites.filter(p=>!steps.find(x=>x.id===p)?.completed);
    return {...input,id:row.id,version:row.version,steps};
  }
  getLearningPath(v:unknown){return this.read(this.row(v));}
  listLearningPaths(offset?:unknown,limit?:unknown){const [o,n]=pagination(offset,limit);return page((this.db.prepare('SELECT * FROM progression_paths ORDER BY id LIMIT ? OFFSET ?').all(n+1,o) as Row[]).map(r=>this.read(r)),o,n);}
  saveLearningPath(value:unknown,existing?:unknown){
    const a=obj(value,['title','goal','steps']),prev=existing===undefined?undefined:expected(existing),pid=prev?.id??newId('path');
    if(prev)insist(this.row(pid).version===prev.version,'Path version conflict');
    const steps=distinct(array(a.steps,64,v=>{const s=obj(v,['id','resource','optional','prerequisites']);insist(typeof s.optional==='boolean','Invalid optional flag');return {id:id(s.id),resource:resource(s.resource),optional:s.optional,prerequisites:distinct(array(s.prerequisites,64,id),x=>x)};}),s=>s.id);
    // Prerequisites may point to a later step after reorder, but cycles are invalid.
    const all=new Map(steps.map(s=>[s.id,s])),visiting=new Set<string>(),done=new Set<string>();
    const visit=(key:string)=>{insist(all.has(key),'Missing prerequisite step');insist(!visiting.has(key),'Path prerequisite cycle');if(done.has(key))return;visiting.add(key);for(const p of all.get(key)!.prerequisites)visit(p);visiting.delete(key);done.add(key);};
    for(const s of steps)visit(s.id);
    const old=prev?JSON.parse(this.row(pid).payload) as PathInput:null;
    for(const s of steps){const same=old?.steps.find(x=>x.id===s.id&&JSON.stringify(x.resource)===JSON.stringify(s.resource));insist(same||this.describe(s.resource).available,'New path resource unavailable');}
    const input:PathInput={title:text(a.title,200),goal:text(a.goal,2000,true),steps};
    return tx(this.db,()=>{
      this.db.prepare('INSERT INTO progression_paths VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,payload=excluded.payload').run(pid,prev?prev.version+1:1,JSON.stringify(input));
      for(const row of this.db.prepare('SELECT step_id FROM progression_path_skips WHERE path_id=?').all(pid)){
        const before=old?.steps.find(s=>s.id===row.step_id),after=steps.find(s=>s.id===row.step_id);
        if(!after?.optional||JSON.stringify(before?.resource)!==JSON.stringify(after.resource))this.db.prepare('DELETE FROM progression_path_skips WHERE path_id=? AND step_id=?').run(pid,row.step_id);
      }return this.read(this.row(pid));
    });
  }
  deleteLearningPath(v:unknown,ver:unknown){const p=this.row(v);insist(p.version===version(ver),'Path version conflict');this.db.prepare('DELETE FROM progression_paths WHERE id=?').run(p.id);}
  skipPathStep(path:unknown,step:unknown,skipped:unknown){
    const p=this.row(path),sid=id(step),input=JSON.parse(p.payload) as PathInput;insist(typeof skipped==='boolean','Invalid skip flag');insist(input.steps.some(s=>s.id===sid&&s.optional),'Only optional steps can be skipped');
    return tx(this.db,()=>{if(skipped)this.db.prepare('INSERT OR IGNORE INTO progression_path_skips VALUES(?,?)').run(p.id,sid);else this.db.prepare('DELETE FROM progression_path_skips WHERE path_id=? AND step_id=?').run(p.id,sid);return this.read(p);});
  }
}
