import type { DatabaseSync } from 'node:sqlite';
import { copyFileSync,constants,existsSync,fsyncSync,openSync,closeSync,unlinkSync,writeFileSync,lstatSync,readFileSync } from 'node:fs';
import { dirname,resolve } from 'node:path';
import type { AuthoredLesson,CourseOutline,Draft,DraftSummary,ValidationReceipt,CommitReceipt,CourseCapabilities,ExportReceipt } from '../../shared/content.ts';
import { LearningService,tx } from '../learning/service.ts';
import { lesson,manifest,sha256,hasExplorer } from '../learning/schema.ts';
import type { Manifest } from '../learning/schema.ts';
import { CourseZip,zipLimits } from '../learning/zip.ts';
import { canonical } from '../storage/config.ts';
import type { Janitor } from '../storage/janitor.ts';
import { encodeArchive } from './archive.ts';
import { array,distinct,id,insist,obj,text,lang,newId,now,pagination,page } from './validation.ts';

type DraftRow={id:string;course_id:string;base_revision:string|null;version:number;hash:string;updated:string;outline:string;fork_source:string|null};
const forkLicenses=new Set(['CC0-1.0','CC-BY-4.0','CC-BY-SA-4.0','MIT','GPL-3.0-only']);
const exportLicenses=forkLicenses;
const outlineFrom=(value:unknown):CourseOutline=>{
  const o=obj(value,['title','summary','language','author','license','modules']);
  const modules=distinct(array(o.modules,64,m=>{
    const a=obj(m,['id','title','lessons']);return {id:id(a.id),title:text(a.title,200,true),lessons:array(a.lessons,200,l=>{const b=obj(l,['id','title']);return {id:id(b.id),title:text(b.title,200,true)};})};
  }),m=>m.id);
  const lessons=distinct(modules.flatMap(m=>m.lessons),l=>l.id);insist(lessons.length<=200,'Too many lessons');
  return {title:text(o.title,200,true),summary:text(o.summary,4000,true),language:lang(o.language),author:text(o.author,200,true),license:text(o.license,200,true),modules};
};
const skeleton=(l:{id:string;title:string}):AuthoredLesson=>({...l,objectives:[],blocks:[],tasks:[],finalAssessment:{id:'final',title:'Final Assessment',instructions:'',passPercent:80,questions:[]}});
export class AuthoringService{
  constructor(private readonly db:DatabaseSync,private readonly learning:LearningService,private readonly janitor:Janitor){}
  private row(value:unknown):DraftRow{const r=this.db.prepare('SELECT * FROM content_drafts WHERE id=?').get(id(value)) as DraftRow|undefined;insist(r,'Draft not found');return r;}
  private summary(r:DraftRow):DraftSummary{return {id:r.id,courseId:r.course_id,baseRevisionId:r.base_revision,title:(JSON.parse(r.outline) as CourseOutline).title,version:r.version,hash:r.hash,updatedAt:r.updated};}
  private current(r:DraftRow):Draft{return {...this.summary(r),outline:JSON.parse(r.outline) as CourseOutline};}
  private token(value:unknown){const t=obj(value,['id','hash']),r=this.row(t.id);insist(t.hash===r.hash,'Draft changed: reopen the current saved version');return r;}
  private touch(r:DraftRow,outline:string){const v=r.version+1,hash=sha256(r.hash+':'+v+':'+newId('save'));this.db.prepare('UPDATE content_drafts SET version=?,hash=?,updated=?,outline=? WHERE id=?').run(v,hash,now(),outline,r.id);return this.current(this.row(r.id));}
  private latest(courseId:string){return this.db.prepare('SELECT revision_id,version FROM learning_revisions WHERE course_id=? ORDER BY version DESC LIMIT 1').get(courseId);}
  private requireBase(r:DraftRow){const latest=this.latest(r.course_id);insist((latest?.revision_id??null)===r.base_revision,'Draft base revision conflict; preserve draft and reopen latest revision');}
  private insert(courseId:string,base:string|null,outline:CourseOutline,lessons:Iterable<AuthoredLesson>,forkSource:string|null){
    const did=newId('draft'),hash=sha256(did),serialized=JSON.stringify(outline);
    this.db.prepare('INSERT INTO content_drafts VALUES(?,?,?,?,?,?,?,?)').run(did,courseId,base,1,hash,now(),serialized,forkSource);
    const insert=this.db.prepare('INSERT INTO content_draft_lessons VALUES(?,?,?)');
    for(const l of lessons)insert.run(did,l.id,JSON.stringify(l));
    return this.current(this.row(did));
  }
  getCourseCapabilities(course:unknown):CourseCapabilities{
    const c=id(course),r=this.learning.revision(c),m=JSON.parse(r.manifest) as Manifest,owned=!!this.db.prepare('SELECT 1 FROM content_owned WHERE course_id=?').get(c);
    return {origin:owned?'personal':'imported',editable:owned,forkable:forkLicenses.has(m.license),exportable:owned||exportLicenses.has(m.license),latestRevisionId:String(this.latest(c)!.revision_id)};
  }
  createDraft(input:unknown):Draft{
    const o=obj(input,['title','language','author','license']);
    const outline=outlineFrom({...o,summary:'',modules:[]});
    insist(outline.title.trim()&&outline.author.trim()&&outline.license.trim(),'Title, author and license required');
    return tx(this.db,()=>this.insert(newId('course'),null,outline,[],null));
  }
  openRevisionDraft(course:unknown,revision:unknown,fork:unknown=false):Draft{
    insist(typeof fork==='boolean','Invalid fork flag');
    const c=id(course),rid=id(revision),r=this.learning.revision(c,rid),m=JSON.parse(r.manifest) as Manifest;
    const cap=this.getCourseCapabilities(c);
    if(fork)insist(forkLicenses.has(m.license),'License does not permit this fork');
    else insist(cap.editable&&cap.latestRevisionId===rid,'Only latest personal revision can be edited; use a permitted fork');
    const archive=this.learning.verifiedArchive(c,rid),zip=new CourseZip(archive.path);
    try{
      const outline:CourseOutline={title:m.title,summary:m.summary,language:m.language,author:m.author,license:m.license,modules:m.modules.map(x=>({id:x.id,title:x.title,lessons:x.lessons.map(l=>({id:l.id,title:l.title}))}))};
      const inherited=this.db.prepare('SELECT fork_source FROM content_owned WHERE course_id=?').get(c)?.fork_source;
      const provenance=fork?JSON.stringify({courseId:c,revisionId:rid,author:m.author,license:m.license}):inherited?String(inherited):null;
      if(fork){const suffix='\n\nAdapted from '+c+' @ '+rid+' by '+m.author+' ('+m.license+').';outline.summary=outline.summary.slice(0,4000-suffix.length)+suffix;}
      const docs=function*(){for(const l of m.modules.flatMap(x=>x.lessons))yield lesson(JSON.parse(zip.entry(l.path).toString('utf8')));};
      return tx(this.db,()=>this.insert(fork?newId('course'):c,fork?null:rid,outline,docs(),provenance));
    }finally{zip.close();}
  }
  listDrafts(offset?:unknown,limit?:unknown){const [o,n]=pagination(offset,limit);return page((this.db.prepare('SELECT * FROM content_drafts ORDER BY updated DESC,id LIMIT ? OFFSET ?').all(n+1,o) as DraftRow[]).map(r=>this.summary(r)),o,n);}
  getDraft(draft:unknown){return this.current(this.row(draft));}
  getDraftLesson(draft:unknown,lid:unknown):AuthoredLesson{
    const r=this.row(draft),l=this.db.prepare('SELECT payload FROM content_draft_lessons WHERE draft_id=? AND lesson_id=?').get(r.id,id(lid));insist(l,'Draft lesson not found');return JSON.parse(String(l.payload)) as AuthoredLesson;
  }
  saveDraftOutline(token:unknown,value:unknown):Draft{
    const r=this.token(token),outline=outlineFrom(value);
    if(r.fork_source){
      const p=JSON.parse(r.fork_source) as {author:string;license:string;courseId:string;revisionId:string};
      insist(outline.license===p.license&&outline.author===p.author,'Fork attribution/license must be retained');
      const suffix='Adapted from '+p.courseId+' @ '+p.revisionId+' by '+p.author+' ('+p.license+').';
      if(!outline.summary.includes(suffix))outline.summary=outline.summary.slice(0,4000-suffix.length-2)+'\n\n'+suffix;
    }
    const ids=new Set(outline.modules.flatMap(m=>m.lessons.map(l=>l.id)));
    return tx(this.db,()=>{
      const existing=this.db.prepare("SELECT lesson_id,json_extract(payload,'$.title') AS title FROM content_draft_lessons WHERE draft_id=?").all(r.id);
      const existingById=new Map(existing.map(row=>[String(row.lesson_id),String(row.title)]));
      for(const row of existing)if(!ids.has(String(row.lesson_id)))this.db.prepare('DELETE FROM content_draft_lessons WHERE draft_id=? AND lesson_id=?').run(r.id,row.lesson_id);
      for(const l of outline.modules.flatMap(m=>m.lessons)){
        if(!existingById.has(l.id))this.db.prepare('INSERT INTO content_draft_lessons VALUES(?,?,?)').run(r.id,l.id,JSON.stringify(skeleton(l)));
        else if(existingById.get(l.id)!==l.title)this.db.prepare("UPDATE content_draft_lessons SET payload=json_set(payload,'$.title',?) WHERE draft_id=? AND lesson_id=?").run(l.title,r.id,l.id);
      }
      return this.touch(r,JSON.stringify(outline));
    });
  }
  saveDraftLesson(token:unknown,value:unknown):Draft{
    const r=this.token(token),doc=lesson(value,true),outline=JSON.parse(r.outline) as CourseOutline;
    const l=outline.modules.flatMap(m=>m.lessons).find(x=>x.id===doc.id);insist(l,'Lesson is not in draft outline');l.title=doc.title;
    const payload=JSON.stringify(doc);insist(Buffer.byteLength(payload)<=zipLimits.entry,'Draft lesson size limit');
    return tx(this.db,()=>{
      const other=Number(this.db.prepare('SELECT coalesce(sum(length(CAST(payload AS BLOB))),0) AS bytes FROM content_draft_lessons WHERE draft_id=? AND lesson_id<>?').get(r.id,doc.id)?.bytes);
      insist(other+Buffer.byteLength(payload)<=zipLimits.expanded,'Draft size limit');
      this.db.prepare('UPDATE content_draft_lessons SET payload=? WHERE draft_id=? AND lesson_id=?').run(payload,r.id,doc.id);
      return this.touch(r,JSON.stringify(outline));
    });
  }
  discardDraft(token:unknown){const r=this.token(token);this.db.prepare('DELETE FROM content_drafts WHERE id=?').run(r.id);}
  private prepare(r:DraftRow,check:()=>void){
    this.requireBase(r);
    const outline=JSON.parse(r.outline) as CourseOutline,latest=this.latest(r.course_id),version=latest?Number(latest.version)+1:1;
    const revisionId='r'+version+'-'+r.hash.slice(0,16),entries:{name:string;bytes:Buffer}[]=[];let total=0,modelContent=false,modelCount=0;
    const modules=outline.modules.map(m=>({id:m.id,title:m.title,lessons:m.lessons.map(l=>{
      check();const doc=lesson(this.getDraftLesson(r.id,l.id)),bytes=Buffer.from(JSON.stringify(doc)),path='lessons/'+l.id+'.json';
      modelContent ||= hasExplorer(doc);modelCount+=doc.blocks.filter(b=>b.type==='explorer').length;insist(modelCount<=128,'Too many Explorer blocks in course');insist(doc.title===l.title,'Outline/lesson title mismatch');total+=bytes.length;insist(total<=zipLimits.expanded&&bytes.length<=zipLimits.entry,'Draft exceeds package size');
      entries.push({name:path,bytes});return {...l,path,sha256:sha256(bytes)};
    })}));
    const m=manifest({...outline,modules,schemaVersion:modelContent?2:1,id:r.course_id,revisionId,version,parentRevisionId:r.base_revision});
    return {m,bytes:encodeArchive([{name:'manifest.json',bytes:Buffer.from(JSON.stringify(m))},...entries])};
  }
  validateDraft(token:unknown,check:()=>void=()=>{}):ValidationReceipt{
    const r=this.token(token);
    try{this.prepare(r,check);return {valid:true,hash:r.hash,diagnostics:[]};}
    catch(e){return {valid:false,hash:r.hash,diagnostics:[String(e)]};}
  }
  private equivalent(l:AuthoredLesson){return sha256(JSON.stringify({...l,title:'',blocks:[...l.blocks].sort((a,b)=>a.id.localeCompare(b.id))}));}
  async commitDraft(token:unknown,check:()=>void=()=>{}):Promise<CommitReceipt>{
    const r=this.token(token),{m,bytes}=this.prepare(r,check);
    // Explicit, narrow equivalence: only lesson title and block ordering may differ.
    // No answer, objective, block payload, activity or criterion changes are inferred compatible.
    const compatible:string[]=[];
    if(r.base_revision){
      const base=this.learning.revision(r.course_id,r.base_revision),old=JSON.parse(base.manifest) as Manifest;
      const oldIds=new Set(old.modules.flatMap(x=>x.lessons.map(l=>l.id)));
      for(const entry of m.modules.flatMap(x=>x.lessons)){
        check();if(oldIds.has(entry.id)&&this.equivalent(this.learning.authored(base,entry.id))===this.equivalent(this.getDraftLesson(r.id,entry.id)))compatible.push(entry.id);
      }
    }
    const receipt=await this.janitor.withStaging(async staged=>{
      writeFileSync(staged,bytes);
      return this.learning.importCourse(staged,check,undefined,installed=>{
        insist(installed.id===m.id&&installed.revisionId===m.revisionId,'Commit identity mismatch');
        this.token(token);
        this.db.prepare('INSERT OR IGNORE INTO content_owned VALUES(?,?)').run(r.course_id,r.fork_source);
        this.db.prepare('UPDATE learning_courses SET active_revision=? WHERE id=?').run(m.revisionId,m.id);
        this.db.prepare('INSERT INTO content_index_pending(scope) VALUES(?) ON CONFLICT(scope) DO UPDATE SET error=NULL').run('course:'+m.id);
        for(const lid of compatible){
          this.db.prepare('INSERT INTO content_compatible VALUES(?,?,?,?)').run(m.id,m.revisionId,lid,r.base_revision!);
          this.db.prepare('INSERT INTO learning_anchors SELECT course_id,?,lesson_id,block_id,updated_at FROM learning_anchors WHERE course_id=? AND revision_id=? AND lesson_id=?').run(m.revisionId,m.id,r.base_revision!,lid);
          this.db.prepare('UPDATE learning_resume SET revision_id=? WHERE course_id=? AND revision_id=? AND lesson_id=?').run(m.revisionId,m.id,r.base_revision!,lid);
        }
        this.db.prepare('DELETE FROM content_drafts WHERE id=?').run(r.id);
      });
    });
    insist(receipt.status==='imported'||receipt.status==='update-available',receipt.diagnostics.join('; ')||'Draft commit failed');
    return {course:this.learning.getCourse(m.id),draftId:r.id};
  }
  exportCourse(course:unknown,revision:unknown,destination:string,check:()=>void=()=>{}):ExportReceipt{
    const c=id(course),rid=id(revision),r=this.learning.revision(c,rid),m=JSON.parse(r.manifest) as Manifest;
    const owned=!!this.db.prepare('SELECT 1 FROM content_owned WHERE course_id=?').get(c);
    insist(owned||exportLicenses.has(m.license),'Export rights not established');
    const {path,digest}=this.learning.verifiedArchive(c,rid,check),target=resolve(destination);
    insist(target.endsWith('.praxis-course'),'Use .praxis-course extension');canonical(dirname(target));
    insist(!existsSync(target),'Export destination exists; choose a new filename');
    check();copyFileSync(path,target,constants.COPYFILE_EXCL);
    try{
      const fd=openSync(target,'r+');try{fsyncSync(fd);}finally{closeSync(fd);}
      // Exact archive bytes verified with a bounded read, no reserialization.
      const bytes=lstatSync(target).size;insist(bytes<=zipLimits.archive,'Export exceeds limit');
      insist(sha256(readFileSync(target))===digest,'Export digest mismatch');
      return {status:'exported',path:target,sha256:digest,bytes};
    }catch(error){try{unlinkSync(target);}catch{};throw error;}
  }
}
