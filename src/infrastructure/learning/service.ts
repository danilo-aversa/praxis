import type { DatabaseSync } from 'node:sqlite';
import { closeSync,copyFileSync,existsSync,fsyncSync,fstatSync,readSync,lstatSync,mkdirSync,openSync,renameSync,unlinkSync,constants } from 'node:fs';
import { join } from 'node:path';
import { createHash,randomUUID } from 'node:crypto';
import type { ExplorerScenarioSubmission,ScenarioObservation,ModelDefinition } from '../../shared/explorer.ts';
import type { Anchor,Attempt,CriterionResult,CourseDetails,CourseSummary,Evidence,ImportResult,Lesson,LessonProgress,LessonRef,Page,Submission,SubmissionResult } from '../../shared/learning.ts';
import { canonical } from '../storage/config.ts';
import type { Janitor } from '../storage/janitor.ts';
import { CourseZip,zipLimits } from './zip.ts';
import { id,insist,obj,publicLesson,readLesson,sha256,validatePackage } from './schema.ts';
import type { AuthoredActivity,AuthoredLesson,Manifest } from './schema.ts';

export type Revision={course_id:string;revision_id:string;version:number;digest:string;file_id:string;manifest:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function tx<T>(db:DatabaseSync,fn:()=>T):T{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
export function pagination(offset:unknown=0,limit:unknown=30):[number,number]{
  insist(typeof offset==='number'&&Number.isSafeInteger(offset)&&offset>=0&&offset<=1000000&&typeof limit==='number'&&Number.isSafeInteger(limit)&&limit>=1&&limit<=100,'Invalid page bounds');return [offset,limit];
}
export function ref(input:unknown):LessonRef{const o=obj(input,['courseId','revisionId','lessonId']);return {courseId:id(o.courseId),revisionId:id(o.revisionId),lessonId:id(o.lessonId)};}
function regular(path:string){const s=lstatSync(path);insist(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1,'Unsafe managed course file');return s;}
function digestFile(path:string,check:()=>void=()=>{}){const fd=openSync(path,'r');try{const initial=fstatSync(fd);insist(initial.isFile()&&initial.size<=zipLimits.archive,'Archive exceeds size bound');const hash=createHash('sha256'),buf=Buffer.alloc(64*1024);let done=0;while(done<initial.size){check();const n=readSync(fd,buf,0,Math.min(buf.length,initial.size-done),done);insist(n>0,'Archive truncated');hash.update(buf.subarray(0,n));done+=n;}insist(fstatSync(fd).size===initial.size,'Archive size changed');return hash.digest('hex');}finally{closeSync(fd);}}
function syncFile(path:string){const fd=openSync(path,'r+');try{fsyncSync(fd);}finally{closeSync(fd);}}
function syncDirectory(path:string){if(process.platform==='win32')return;const fd=openSync(path,'r');try{fsyncSync(fd);}finally{closeSync(fd);}}
import { ProgressionService } from '../progression/service.ts';
export class LearningService{
  readonly progression:ProgressionService;
  // One bounded validated block-ID index, not a parsed lesson/content cache.
  private lastAnchorIndex?:{fileId:string;lessonId:string;signature:string;blocks:Set<string>};
  constructor(private readonly db:DatabaseSync,private readonly library:string,private readonly janitor:Janitor,private readonly clock:()=>number=Date.now){this.progression=new ProgressionService(db,this,clock);}
  private directory(){canonical(this.library);const dir=join(this.library,'praxis-courses');canonical(dir);return dir;}
  private path(fileId:string,partial=false){insist(fileId.length===36&&uuid.test(fileId),'Invalid managed file identity');return join(this.directory(),fileId+'.praxis-course'+(partial?'.partial':''));}
  revision(courseId:unknown,revisionId?:unknown):Revision{
    const course=id(courseId);
    const row=(revisionId===undefined?this.db.prepare('SELECT r.* FROM learning_revisions r JOIN learning_courses c ON c.id=r.course_id AND c.active_revision=r.revision_id WHERE c.id=?').get(course):
      this.db.prepare('SELECT * FROM learning_revisions WHERE course_id=? AND revision_id=?').get(course,id(revisionId))) as Revision|undefined;
    insist(row,'Course revision not installed');return row;
  }
  private manifest(r:Revision):Manifest{return JSON.parse(r.manifest) as Manifest;}
  archiveSignature(r:Revision){const st=regular(this.path(r.file_id));return JSON.stringify([r.file_id,st.dev,st.ino,st.size,st.mtimeMs,st.ctimeMs]);}
  available(r:Revision){try{regular(this.path(r.file_id));return true;}catch{return false;}}
  verifiedArchive(course:unknown,revision:unknown,check:()=>void=()=>{}){const r=this.revision(course,revision);const path=this.path(r.file_id);regular(path);insist(digestFile(path,check)===r.digest,'Course archive digest mismatch');const zip=new CourseZip(path);try{const m=validatePackage(zip,check);insist(m.id===r.course_id&&m.revisionId===r.revision_id,'Revision identity mismatch');}finally{zip.close();}return {path,digest:r.digest};}
  private fileDigest(r:Revision){const path=this.path(r.file_id);const stat=regular(path);insist(stat.size<=zipLimits.archive,'Managed archive exceeds size limit');return digestFile(path);}
  authored(r:Revision,lessonId:string):AuthoredLesson{
    const entry=this.manifest(r).modules.flatMap(m=>m.lessons).find(l=>l.id===lessonId);
    insist(entry,'Lesson not installed');const file=this.path(r.file_id),before=regular(file);
    const signature=(st:ReturnType<typeof regular>)=>JSON.stringify([st.dev,st.ino,st.size,st.mtimeMs,st.ctimeMs]);
    const zip=new CourseZip(file);try{const l=readLesson(zip,entry),st=regular(file);insist(signature(before)===signature(st),'Managed course changed during lesson read');this.lastAnchorIndex={fileId:r.file_id,lessonId,signature:signature(st),blocks:new Set(l.blocks.map(b=>b.id))};return l;}finally{zip.close();}
  }
  private successes(r:LessonRef){return new Set(this.db.prepare(`WITH RECURSIVE compatible(revision_id) AS (SELECT ? UNION SELECT c.source_revision FROM content_compatible c JOIN compatible x ON c.revision_id=x.revision_id WHERE c.course_id=? AND c.lesson_id=?) SELECT DISTINCT a.activity_id FROM learning_attempts a JOIN compatible x ON x.revision_id=a.revision_id WHERE a.course_id=? AND a.lesson_id=? AND a.passed=1`).all(r.revisionId,r.courseId,r.lessonId,r.courseId,r.lessonId).map(x=>String(x.activity_id)));}
  private progress(r:LessonRef,l:{tasks:{id:string;kind:'core'|'advanced'}[];finalAssessment:{id:string}},passed=this.successes(r)):LessonProgress{
    const core=l.tasks.filter(t=>t.kind==='core'),advanced=l.tasks.filter(t=>t.kind==='advanced');
    const coreSucceeded=core.filter(t=>passed.has(t.id)).map(t=>t.id),advancedSucceeded=advanced.filter(t=>passed.has(t.id)).map(t=>t.id);
    const finalEligible=coreSucceeded.length===core.length,finalPassed=passed.has(l.finalAssessment.id),completed=finalEligible&&finalPassed;
    return {coreSucceeded,advancedSucceeded,finalEligible,finalPassed,completed,fullCompletion:completed&&advancedSucceeded.length===advanced.length};
  }
  private anchor(r:LessonRef):Anchor|null{
    const a=this.db.prepare('SELECT block_id,updated_at FROM learning_anchors WHERE course_id=? AND revision_id=? AND lesson_id=?').get(r.courseId,r.revisionId,r.lessonId);
    return a?{...r,blockId:String(a.block_id),updatedAt:String(a.updated_at)}:null;
  }
  private progressMap(r:Revision):Map<string,LessonProgress>{
    // One indexed query per listed course revision, no N+1 per lesson and no content reads.
    const all=JSON.parse(r.manifest) as Manifest&{progressDefinitions:Record<string,{tasks:{id:string;kind:'core'|'advanced'}[];finalAssessment:{id:string}}>};
    const passed=new Map<string,Set<string>>();
    for(const row of this.db.prepare('WITH RECURSIVE compatible(lesson_id,revision_id) AS (SELECT lesson_id,source_revision FROM content_compatible WHERE course_id=? AND revision_id=? UNION SELECT c.lesson_id,c.source_revision FROM content_compatible c JOIN compatible x ON c.revision_id=x.revision_id AND c.lesson_id=x.lesson_id WHERE c.course_id=?) SELECT DISTINCT a.lesson_id,a.activity_id FROM learning_attempts a WHERE a.course_id=? AND a.passed=1 AND (a.revision_id=? OR EXISTS(SELECT 1 FROM compatible x WHERE x.revision_id=a.revision_id AND x.lesson_id=a.lesson_id))').all(r.course_id,r.revision_id,r.course_id,r.course_id,r.revision_id)){
      const lid=String(row.lesson_id),set=passed.get(lid)??new Set<string>();set.add(String(row.activity_id));passed.set(lid,set);
    }
    const result=new Map<string,LessonProgress>();
    for(const [lessonId,d] of Object.entries(all.progressDefinitions))result.set(lessonId,this.progress({courseId:r.course_id,revisionId:r.revision_id,lessonId},d,passed.get(lessonId)??new Set()));
    return result;
  }
  private summary(r:Revision,progress=this.progressMap(r)):CourseSummary{
    const m=this.manifest(r),lessons=m.modules.flatMap(x=>x.lessons);
    const values=[...progress.values()];
    return {id:m.id,revisionId:m.revisionId,title:m.title,summary:m.summary,language:m.language,version:m.version,license:m.license,author:m.author,lessonCount:lessons.length,completedCount:values.filter(p=>p.completed).length,fullCompletionCount:values.filter(p=>p.fullCompletion).length,available:this.available(r)};
  }
  listCourses(offset?:unknown,limit?:unknown):Page<CourseSummary>{
    const [o,n]=pagination(offset,limit),rows=this.db.prepare('SELECT r.* FROM learning_courses c JOIN learning_revisions r ON r.course_id=c.id AND r.revision_id=c.active_revision ORDER BY c.id LIMIT ? OFFSET ?').all(n+1,o) as Revision[];
    return {items:rows.slice(0,n).map(r=>this.summary(r)),nextOffset:rows.length>n?o+n:null};
  }
  getCourse(courseId:unknown,revisionId?:unknown):CourseDetails{
    const r=this.revision(courseId,revisionId),m=this.manifest(r),progress=this.progressMap(r);
    return {...this.summary(r,progress),modules:m.modules.map(x=>({id:x.id,title:x.title,lessons:x.lessons.map(l=>({id:l.id,title:l.title,progress:progress.get(l.id)!}))})),
      revisions:this.db.prepare('SELECT revision_id AS revisionId,version FROM learning_revisions WHERE course_id=? ORDER BY version DESC').all(r.course_id) as {revisionId:string;version:number}[]};
  }
  getLesson(input:unknown):Lesson{
    const start=performance.now(),r=ref(input),revision=this.revision(r.courseId,r.revisionId),resolved=performance.now(),l=this.authored(revision,r.lessonId),read=performance.now();
    const result={...r,...publicLesson(l),progress:this.progress(r,l),anchor:this.anchor(r)};
    if(process.env.PRAXIS_READER_TRACE==='1')console.log('PRAXIS_READER_STAGE '+JSON.stringify({operation:'getLesson',resolveMs:resolved-start,archiveMs:read-resolved,projectionMs:performance.now()-read,totalMs:performance.now()-start}));
    return result;
  }
  saveAnchor(input:unknown,block:unknown):Anchor{
    const start=performance.now(),r=ref(input),blockId=id(block),revision=this.revision(r.courseId,r.revisionId),st=regular(this.path(revision.file_id));
    const signature=JSON.stringify([st.dev,st.ino,st.size,st.mtimeMs,st.ctimeMs]),cached=this.lastAnchorIndex;
    const hit=cached?.fileId===revision.file_id&&cached.lessonId===r.lessonId&&cached.signature===signature;
    insist(hit?cached.blocks.has(blockId):this.authored(revision,r.lessonId).blocks.some(b=>b.id===blockId),'Unknown reading anchor');
    const validated=performance.now();
    const previous=this.anchor(r),updatedAt=previous?.blockId===blockId?previous.updatedAt:new Date().toISOString();
    const resume=this.db.prepare('SELECT course_id,revision_id,lesson_id FROM learning_resume WHERE singleton=1').get();
    if(previous?.blockId===blockId&&resume?.course_id===r.courseId&&resume.revision_id===r.revisionId&&resume.lesson_id===r.lessonId){if(process.env.PRAXIS_READER_TRACE==='1')console.log('PRAXIS_READER_STAGE '+JSON.stringify({operation:'saveAnchor',indexHit:hit,noOp:true,validateMs:validated-start,totalMs:performance.now()-start}));return previous;}
    const result=tx(this.db,()=>{
      this.db.prepare('INSERT INTO learning_anchors VALUES(?,?,?,?,?) ON CONFLICT(course_id,revision_id,lesson_id) DO UPDATE SET block_id=excluded.block_id,updated_at=excluded.updated_at').run(r.courseId,r.revisionId,r.lessonId,blockId,updatedAt);
      this.db.prepare('INSERT INTO learning_resume VALUES(1,?,?,?) ON CONFLICT(singleton) DO UPDATE SET course_id=excluded.course_id,revision_id=excluded.revision_id,lesson_id=excluded.lesson_id').run(r.courseId,r.revisionId,r.lessonId);
      return {...r,blockId,updatedAt};
    });
    if(process.env.PRAXIS_READER_TRACE==='1')console.log('PRAXIS_READER_STAGE '+JSON.stringify({operation:'saveAnchor',indexHit:hit,noOp:false,validateMs:validated-start,durableMs:performance.now()-validated,totalMs:performance.now()-start}));return result;
  }
  getResume():Anchor|null{
    const a=this.db.prepare('SELECT course_id,revision_id,lesson_id FROM learning_resume WHERE singleton=1').get();
    return a?this.anchor({courseId:String(a.course_id),revisionId:String(a.revision_id),lessonId:String(a.lesson_id)}):null;
  }
  activateRevision(course:unknown,revision:unknown):CourseDetails{
    const r=this.revision(course,revision);insist(this.available(r)&&this.fileDigest(r)===r.digest,'Course content unavailable or corrupt');
    // Validate all required content before switching; no automatic equivalence.
    const zip=new CourseZip(this.path(r.file_id));try{const m=validatePackage(zip);insist(m.id===r.course_id&&m.revisionId===r.revision_id,'Revision identity mismatch');}finally{zip.close();}
    tx(this.db,()=>{this.db.prepare('UPDATE learning_courses SET active_revision=? WHERE id=?').run(r.revision_id,r.course_id);this.db.prepare('INSERT INTO content_index_pending(scope) VALUES(?) ON CONFLICT(scope) DO UPDATE SET error=NULL').run('course:'+r.course_id);});
    return this.getCourse(r.course_id);
  }
  listAttempts(input:unknown,offset?:unknown,limit?:unknown):Page<Attempt>{
    const r=ref(input),[o,n]=pagination(offset,limit),revision=this.revision(r.courseId,r.revisionId);
    insist(this.manifest(revision).modules.some(m=>m.lessons.some(l=>l.id===r.lessonId)),'Lesson not installed');
    const rows=this.db.prepare('SELECT result FROM learning_attempts WHERE course_id=? AND revision_id=? AND lesson_id=? ORDER BY rowid DESC LIMIT ? OFFSET ?').all(r.courseId,r.revisionId,r.lessonId,n+1,o);
    return {items:rows.slice(0,n).map(x=>JSON.parse(String(x.result)) as Attempt),nextOffset:rows.length>n?o+n:null};
  }
  submit(input:unknown,verified?:{request:ExplorerScenarioSubmission;observation:ScenarioObservation;correct:boolean}):SubmissionResult{
    const s=obj(input,['courseId','revisionId','lessonId','submissionId','activityId','answers']);
    const r=ref({courseId:s.courseId,revisionId:s.revisionId,lessonId:s.lessonId}),activityId=id(s.activityId);
    insist(typeof s.submissionId==='string'&&s.submissionId.length===36&&uuid.test(s.submissionId),'Invalid submission UUID');const submissionId=s.submissionId.toLowerCase();
    const revision=this.revision(r.courseId,r.revisionId),l=this.authored(revision,r.lessonId);
    const task=l.tasks.find(t=>t.id===activityId),practice=l.blocks.find(b=>b.type==='quiz'&&b.id===activityId);
    let kind:Attempt['kind'],activity:AuthoredActivity;
    if(task){kind=task.kind;activity=task;}
    else if(l.finalAssessment.id===activityId){kind='final';activity=l.finalAssessment;}
    else if(practice?.type==='quiz'){kind='practice';activity={id:activityId,title:'Practice',instructions:'Practice',questions:[practice.question],passPercent:100};}
    else throw Error('Unknown activity');
    insist(!!task?.scenario===!!verified,'Scenario task requires native Explorer submission');
    if(verified)insist(verified.observation.scenarioId===task?.scenario?.id&&verified.observation.blockId===task?.scenario?.blockId,'Scenario identity mismatch');
    const answers=obj(s.answers,activity.questions.map(q=>q.id));
    for(const q of activity.questions)insist(q.choices.some(c=>c.id===answers[q.id]),'Unknown or missing choice');
    const normalized:Submission={...r,submissionId,activityId,answers:Object.fromEntries(activity.questions.map(q=>[q.id,String(answers[q.id])]))};
    const payload=JSON.stringify(verified?{...normalized,explorer:verified.request}:normalized);
    this.progression.reconcileHistory();
    return tx(this.db,()=>{
      const existing=this.db.prepare('SELECT payload,result FROM learning_attempts WHERE id=?').get(submissionId);
      if(existing){
        insist(existing.payload===payload,'Submission ID conflict');
        return {attempt:JSON.parse(String(existing.result)) as Attempt,progress:this.progress(r,l),evidence:this.evidence(submissionId),replayed:true,progression:this.progression.receipt(submissionId)};
      }
      const prior=this.progress(r,l);
      if(kind==='final')insist(prior.finalEligible,'Core Tasks must succeed before Final Assessment');
      const criteria:CriterionResult[]=activity.questions.map(q=>{
        const selectedChoiceId=normalized.answers[q.id]!,correct=selectedChoiceId===q.correctChoiceId;
        return {questionId:q.id,objectiveId:q.objectiveId,selectedChoiceId,correct,earned:correct?q.weight:0,possible:q.weight,critical:q.critical,feedback:q.feedback};
      });
      if(verified&&task?.scenario){criteria.push({questionId:task.scenario.id,objectiveId:task.scenario.objectiveId,selectedChoiceId:String(verified.request.prediction),correct:verified.correct,earned:Number(verified.correct),possible:1,critical:true,feedback:verified.correct?'Qualifying native model observation recorded.':'The recorded observation does not meet the scenario and submitted answer.',modelObservation:verified.observation});}
      const earned=criteria.reduce((n,c)=>n+c.earned,0),possible=criteria.reduce((n,c)=>n+c.possible,0);
      const passed=earned*100>=possible*activity.passPercent&&criteria.every(c=>!c.critical||c.correct);
      const attempt:Attempt={...r,id:submissionId,activityId,kind,submittedAt:new Date(this.clock()).toISOString(),passed,earned,possible,percent:earned*100/possible,criteria,evaluatorVersion:1,assistance:kind==='practice'?'practice':'unverified'};
      this.db.prepare('INSERT INTO learning_attempts VALUES(?,?,?,?,?,?,?,?)').run(submissionId,r.courseId,r.revisionId,r.lessonId,activityId,Number(passed),payload,JSON.stringify(attempt));
      if(passed&&kind!=='practice')for(const c of criteria.filter(c=>c.correct)){
        const already=this.db.prepare(`WITH RECURSIVE compatible(revision_id) AS (SELECT ? UNION SELECT c.source_revision FROM content_compatible c JOIN compatible x ON c.revision_id=x.revision_id WHERE c.course_id=? AND c.lesson_id=?) SELECT 1 FROM learning_evidence e JOIN compatible x ON x.revision_id=e.revision_id WHERE e.course_id=? AND e.lesson_id=? AND e.activity_id=? AND e.question_id=? LIMIT 1`).get(r.revisionId,r.courseId,r.lessonId,r.courseId,r.lessonId,activityId,c.questionId);
        if(already)continue;
        const e:Evidence={id:randomUUID(),attemptId:submissionId,questionId:c.questionId,objectiveId:c.objectiveId,kind:'theory',assistance:'unverified',...(c.modelObservation?{modelObservation:c.modelObservation}:{})};
        this.db.prepare('INSERT OR IGNORE INTO learning_evidence VALUES(?,?,?,?,?,?,?,?)').run(e.id,e.attemptId,r.courseId,r.revisionId,r.lessonId,activityId,e.questionId,JSON.stringify(e));
      }
      const progress=this.progress(r,l),progression=this.progression.finalize(attempt,l,activity,progress,prior);
      return {attempt,progress,evidence:this.evidence(submissionId),replayed:false,progression};
    });
  }
  replayExplorer(request:ExplorerScenarioSubmission):SubmissionResult|undefined{
    const existing=this.db.prepare('SELECT payload,result FROM learning_attempts WHERE id=?').get(request.submissionId);
    if(!existing)return undefined;
    const payload=JSON.parse(String(existing.payload));insist(JSON.stringify(payload.explorer)===JSON.stringify(request),'Submission ID conflict');
    const attempt=JSON.parse(String(existing.result)) as Attempt,r=ref({courseId:attempt.courseId,revisionId:attempt.revisionId,lessonId:attempt.lessonId});
    const lesson=this.authored(this.revision(r.courseId,r.revisionId),r.lessonId);
    return {attempt,progress:this.progress(r,lesson),evidence:this.evidence(request.submissionId),replayed:true,progression:this.progression.receipt(request.submissionId)};
  }
  private evidence(attemptId:string):Evidence[]{return this.db.prepare('SELECT result FROM learning_evidence WHERE attempt_id=? ORDER BY question_id').all(attemptId).map(x=>JSON.parse(String(x.result)) as Evidence);}
  recoverImports(){
    for(const row of this.db.prepare('SELECT file_id FROM learning_imports').all()){
      const fileId=String(row.file_id);
      try{
        const installed=this.db.prepare('SELECT 1 FROM learning_revisions WHERE file_id=?').get(fileId);
        for(const partial of [true,false]){
          if(!partial&&installed)continue;
          const path=this.path(fileId,partial);
          try{regular(path);unlinkSync(path);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
        }
        this.db.prepare('DELETE FROM learning_imports WHERE file_id=?').run(fileId);
      }catch(e){console.warn('Course import recovery retained:',String(e));}
    }
  }
  async importCourse(source:string,check:()=>void=()=>{},interrupt?:()=>void,onInstall?:(manifest:Manifest)=>void):Promise<ImportResult>{
    try{
      const s=lstatSync(source);insist(s.isFile()&&!s.isSymbolicLink()&&s.size<=zipLimits.archive,'Unsupported source file or archive size');
      // Bounded source snapshot, owned staging file; never extract archive paths onto disk.
      const fd=openSync(source,'r');let bytes:Buffer;
      try{const before=fstatSync(fd);insist(before.isFile()&&before.size<=zipLimits.archive,'Archive too large');bytes=Buffer.alloc(before.size);let done=0;while(done<bytes.length){check();const n=readSync(fd,bytes,done,bytes.length-done,done);insist(n>0,'Source truncated during import');done+=n;}insist(fstatSync(fd).size===before.size,'Source changed during import');}finally{closeSync(fd);}
      check();
      return await this.janitor.withStaging(async staged=>{
        // Existing staging path is positively registered by Janitor; write via its owned path.
        const {writeFileSync}=await import('node:fs');writeFileSync(staged,bytes);
        const digest=sha256(bytes);const zip=new CourseZip(staged);
        let m:Manifest,progressDefinitions:Record<string,unknown>={};const models:{lessonId:string;blockId:string;definition:ModelDefinition}[]=[];
        try{
          m=validatePackage(zip,check,l=>{progressDefinitions[l.id]={tasks:l.tasks.map(t=>({id:t.id,kind:t.kind})),finalAssessment:{id:l.finalAssessment.id}};for(const b of l.blocks)if(b.type==='explorer'){insist(models.length<128,'Too many Explorer blocks in course');models.push({lessonId:l.id,blockId:b.id,definition:b.definition});}});
        }finally{zip.close();}
        const existing=this.db.prepare('SELECT * FROM learning_revisions WHERE course_id=? AND revision_id=?').get(m.id,m.revisionId) as Revision|undefined;
        if(existing){
          if(existing.digest!==digest)return {status:'conflict',diagnostics:['Same course/revision has different bytes. Existing revision preserved.']};
          insist(this.available(existing)&&this.fileDigest(existing)===existing.digest,'Existing identical revision is unavailable or corrupt; restore its managed file.');
          return {status:'duplicate',course:this.summary(existing),diagnostics:[]};
        }
        const latest=this.db.prepare('SELECT * FROM learning_revisions WHERE course_id=? ORDER BY version DESC LIMIT 1').get(m.id) as Revision|undefined;
        if(latest?(m.parentRevisionId!==latest.revision_id||m.version!==latest.version+1):false)return {status:'conflict',diagnostics:['Unsupported revision lineage; existing library preserved.']};
        const fileId=randomUUID(),dir=this.directory();mkdirSync(dir,{recursive:true});canonical(dir);
        const partial=this.path(fileId,true),final=this.path(fileId);
        insist(!existsSync(partial)&&!existsSync(final),'Managed file collision');
        this.db.prepare('INSERT INTO learning_imports VALUES(?)').run(fileId);
        try{
          check();copyFileSync(staged,partial,constants.COPYFILE_EXCL);syncFile(partial);
          insist(digestFile(partial,check)===digest,'Staged copy hash mismatch');
          check();renameSync(partial,final);syncDirectory(dir);
          // Optional internal test seam simulates crash after publication, before DB commit.
          interrupt?.();check();
          tx(this.db,()=>{
            this.db.prepare('INSERT INTO learning_revisions VALUES(?,?,?,?,?,?)').run(m.id,m.revisionId,m.version,digest,fileId,JSON.stringify({...m,progressDefinitions}));
            if(!latest)this.db.prepare('INSERT INTO learning_courses VALUES(?,?)').run(m.id,m.revisionId);
            if(!latest)this.db.prepare('INSERT INTO content_index_pending(scope) VALUES(?) ON CONFLICT(scope) DO UPDATE SET error=NULL').run('course:'+m.id);
            for(const model of models){const payload=JSON.stringify(model.definition);this.db.prepare('INSERT INTO explorer_catalog VALUES(?,?,?,?,?,?,?,?)').run(m.id,m.revisionId,model.lessonId,model.blockId,payload,sha256(payload),model.definition.title,(model.definition.title+' '+model.definition.description+' '+model.definition.config.type+' '+m.title).normalize('NFKC').toLowerCase());}
            onInstall?.(m);
            this.db.prepare('DELETE FROM learning_imports WHERE file_id=?').run(fileId);
          });
        }catch(e){if(!interrupt)this.recoverImports();throw e;}
        return {status:latest?'update-available':'imported',course:this.summary(this.revision(m.id,m.revisionId)),diagnostics:[]};
      });
    }catch(e){return {status:String(e).includes('Storage operation cancelled.')?'cancelled':'rejected',diagnostics:[String(e)]};}
  }
}
