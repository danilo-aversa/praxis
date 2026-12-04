import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import type { Attempt,LessonRef,LessonProgress } from '../../shared/learning.ts';
import type { XPGrant,RewardKind,ProgressReceipt,Achievement,Profile,LearningEvidence,ReviewItem,ReviewSession,ReviewResult,SkillProgress,ClassProgress } from '../../shared/progression.ts';
import type { AuthoredLesson,AuthoredActivity,AuthoredQuestion } from '../learning/schema.ts';
import { insist,sha256,publicQuestion } from '../learning/schema.ts';
import { LearningService,tx,pagination } from '../learning/service.ts';
import { page } from '../content/validation.ts';
import { policy,level,allocate,classXp,objectiveKey,objectiveKeys,rewardSlot,weightsFor,skills,classes,demoObjectives,dayMs,normalize } from './policy.ts';

type ReviewRow={id:string;course_id:string;revision_id:string;lesson_id:string;objective_id:string;label:string;due:number;stage:number;cycle:number;reason:'weak'|'retention';last_result:'correct'|'incorrect'|null};
type Frozen={session:ReviewSession;key:AuthoredQuestion};
const definitions=[
  {id:'first-final',label:'First assessment',description:'Pass a Final Assessment.',tier:'bronze',hidden:false},
  {id:'full-lesson',label:'Full completion',description:'Complete a lesson with all advanced tasks.',tier:'silver',hidden:false},
  {id:'perfect-final',label:'Exact result',description:'Pass a Final Assessment without errors.',tier:'silver',hidden:true},
  {id:'first-retrieval',label:'Delayed retrieval',description:'Correctly answer a due review.',tier:'bronze',hidden:false},
  {id:'ten-retrievals',label:'Retrieval milestone',description:'Complete ten qualifying due reviews.',tier:'gold',hidden:false}
] as const;
const iso=(t:number)=>new Date(t).toISOString();
const asRef=(row:{course_id:string;revision_id:string;lesson_id:string}):LessonRef=>({courseId:row.course_id,revisionId:row.revision_id,lessonId:row.lesson_id});
const variant=(q:AuthoredQuestion)=>sha256(normalize(q.prompt));
const activities=(l:AuthoredLesson):AuthoredActivity[]=>[...l.tasks,l.finalAssessment,...l.blocks.flatMap(b=>b.type==='quiz'?[{id:b.id,title:'Practice',instructions:'Practice',passPercent:100,questions:[b.question]}]:[])];
export class ProgressionService{
  constructor(private readonly db:DatabaseSync,private readonly learning:LearningService,private readonly clock:()=>number=Date.now){}
  private total(id:string){return Number(this.db.prepare('SELECT xp FROM progression_totals WHERE id=?').get(id)?.xp??0);}
  private increment(id:string,xp:number){const total=this.total(id)+xp;level(total);this.db.prepare('INSERT INTO progression_totals VALUES(?,?) ON CONFLICT(id) DO UPDATE SET xp=excluded.xp').run(id,total);}
  private pending(){return Number(this.db.prepare('SELECT count(*) AS n FROM progression_history').get()?.n??0);}
  // Historical successful attempts reserve slots but never mint retrospective XP.
  // Read only a bounded batch of lesson identities, using verified lesson data.
  reconcileHistory(limit=32,retry=false){
    if(retry&&!this.db.prepare('SELECT 1 FROM progression_history WHERE error=0 LIMIT 1').get())this.db.exec('UPDATE progression_history SET error=0');
    let processed=0;const cutoff=Number(this.db.prepare('SELECT cutoff FROM progression_history_info WHERE singleton=1').get()?.cutoff??0);
    for(const row of this.db.prepare('SELECT * FROM progression_history WHERE error=0 ORDER BY course_id,revision_id,lesson_id LIMIT ?').all(limit)){
      const r=asRef(row as unknown as ReviewRow);let l:AuthoredLesson;
      try{l=this.learning.authored(this.learning.revision(r.courseId,r.revisionId),r.lessonId);}catch{this.db.prepare('UPDATE progression_history SET error=1 WHERE course_id=? AND revision_id=? AND lesson_id=?').run(r.courseId,r.revisionId,r.lessonId);continue;}
      tx(this.db,()=>{
        const passed=this.db.prepare('WITH RECURSIVE compatible(revision_id) AS (SELECT ? UNION SELECT c.source_revision FROM content_compatible c JOIN compatible x ON c.revision_id=x.revision_id WHERE c.course_id=? AND c.lesson_id=?) SELECT a.activity_id,min(a.rowid) AS first FROM learning_attempts a JOIN compatible x ON x.revision_id=a.revision_id WHERE a.course_id=? AND a.lesson_id=? AND a.passed=1 AND a.rowid<=? GROUP BY a.activity_id').all(r.revisionId,r.courseId,r.lessonId,r.courseId,r.lessonId,cutoff);
        const ids=new Set(passed.map(a=>String(a.activity_id)));
        const attempted=new Set(this.db.prepare('SELECT DISTINCT activity_id FROM learning_attempts WHERE course_id=? AND revision_id=? AND lesson_id=? AND rowid<=?').all(r.courseId,r.revisionId,r.lessonId,cutoff).map(a=>String(a.activity_id)));
        const reserve=(kind:RewardKind,keys:string[])=>{this.db.prepare('INSERT OR IGNORE INTO progression_reserved VALUES(?)').run(rewardSlot(kind,keys));for(const key of keys)this.db.prepare('INSERT OR IGNORE INTO progression_claims VALUES(?,?)').run(kind,key);};
        for(const a of l.tasks)if(ids.has(a.id))reserve(a.kind,objectiveKeys(l,a));
        if(ids.has(l.finalAssessment.id))reserve('final',objectiveKeys(l,l.finalAssessment));
        if(l.tasks.some(t=>t.kind==='advanced')&&ids.has(l.finalAssessment.id)&&l.tasks.every(t=>ids.has(t.id)))reserve('full',objectiveKeys(l));
        // Existing evidence is not fabricated: use only recorded positive criterion rows.
        for(const row of this.db.prepare('SELECT e.id,e.result,a.result AS attempt FROM learning_evidence e JOIN learning_attempts a ON a.id=e.attempt_id WHERE e.course_id=? AND e.revision_id=? AND e.lesson_id=? AND a.rowid<=?').all(r.courseId,r.revisionId,r.lessonId,cutoff)){
          const e=JSON.parse(String(row.result)) as {objectiveId:string;questionId:string;attemptId:string},a=JSON.parse(String(row.attempt)) as Attempt;
          const o=l.objectives.find(x=>x.id===e.objectiveId);if(!o)continue;
          this.observe(objectiveKey(o.text),{...r,id:String(row.id),attemptId:e.attemptId,objectiveId:o.id,questionId:e.questionId,kind:'theory',assistance:'unverified',observedAt:a.submittedAt,correct:true});
          this.schedule(r,o,Date.parse(a.submittedAt),false);
        }
        for(const a of activities(l))if(attempted.has(a.id))for(const q of a.questions){const o=l.objectives.find(x=>x.id===q.objectiveId);if(o)this.db.prepare('INSERT OR IGNORE INTO progression_review_seen VALUES(?,?)').run(objectiveKey(o.text),variant(q));}
        this.db.prepare('DELETE FROM progression_history WHERE course_id=? AND revision_id=? AND lesson_id=?').run(r.courseId,r.revisionId,r.lessonId);
      });processed++;
    }
    if(!this.pending()&&this.db.prepare('SELECT 1 FROM progression_deferred LIMIT 1').get())this.flushDeferred(32);
    return processed;
  }
  private flushDeferred(limit:number){
    tx(this.db,()=>{for(const row of this.db.prepare('SELECT slot,payload FROM progression_deferred ORDER BY rowid LIMIT ?').all(limit)){
      const g=JSON.parse(String(row.payload)) as {kind:RewardKind;keys:string[];r:LessonRef;attemptId:string;at:string;cycle:number;policyVersion:1};
      insist(g.policyVersion===policy.version,'Deferred reward policy unavailable');
      this.db.prepare('DELETE FROM progression_deferred WHERE slot=?').run(row.slot);
      this.grant(g.kind,g.keys,g.r,g.attemptId,g.at,g.cycle,true);
    }});
  }
  private grant(kind:RewardKind,keys:string[],r:LessonRef,attemptId:string,at:string,cycle=0,fromDeferred=false):XPGrant|null{
    if(!keys.length)return null;
    const slot=rewardSlot(kind,keys,cycle);
    if(this.db.prepare('SELECT 1 FROM progression_reserved WHERE slot=? UNION ALL SELECT 1 FROM progression_grants WHERE slot=?').get(slot,slot))return null;
    if(kind!=='review'&&keys.some(key=>this.db.prepare('SELECT 1 FROM progression_claims WHERE kind=? AND objective_key=?').get(kind,key)))return null;
    if(kind==='review'&&Number(this.db.prepare('SELECT count(*) AS n FROM progression_review_rewards WHERE review_id=?').get(keys[0]!)?.n)>=policy.maxReviewSlots)return null;
    if(this.pending()||(!fromDeferred&&this.db.prepare('SELECT 1 FROM progression_deferred LIMIT 1').get())){
      this.db.prepare('INSERT OR IGNORE INTO progression_deferred VALUES(?,?,?)').run(slot,JSON.stringify({kind,keys,r,attemptId,at,cycle,policyVersion:policy.version}),kind==='review'?keys[0]!:null);return null;
    }
    const xp=policy.rewards[kind],{allocations,unallocated}=allocate(xp,weightsFor(keys));
    const g:XPGrant={id:randomUUID(),slot,kind,xp,allocations,unallocated,policyVersion:1,source:r,attemptId,createdAt:at};
    this.db.prepare('INSERT INTO progression_grants VALUES(?,?,?,?,?,?,?)').run(slot,g.id,attemptId,kind,xp,at,JSON.stringify(g));
    if(kind==='review')this.db.prepare('INSERT INTO progression_review_rewards VALUES(?,?)').run(keys[0]!,slot);
    else for(const key of keys)this.db.prepare('INSERT INTO progression_claims VALUES(?,?)').run(kind,key);
    this.increment('profile',xp);this.increment('unallocated',unallocated);
    for(const a of allocations){this.db.prepare('INSERT INTO progression_allocations VALUES(?,?,?)').run(slot,a.skillId,a.xp);this.increment(a.skillId,a.xp);}
    return g;
  }
  private achievements():Achievement[]{
    const unlocked=new Map(this.db.prepare('SELECT * FROM progression_unlocks').all().map(r=>[String(r.id),r]));
    return definitions.filter(d=>!d.hidden||unlocked.has(d.id)).map(d=>({...d,unlockedAt:unlocked.has(d.id)?String(unlocked.get(d.id)!.created):null,sourceId:unlocked.has(d.id)?String(unlocked.get(d.id)!.source_id):null}));
  }
  private unlock(id:string,source:string,at:string){this.db.prepare('INSERT OR IGNORE INTO progression_unlocks VALUES(?,?,?)').run(id,at,source);}
  receipt(attemptId:string):ProgressReceipt{
    return {grants:this.db.prepare('SELECT payload FROM progression_grants WHERE attempt_id=? ORDER BY rowid').all(attemptId).map(r=>JSON.parse(String(r.payload)) as XPGrant),achievements:this.achievements().filter(a=>a.sourceId===attemptId),level:level(this.total('profile'))};
  }
  private observe(key:string,e:LearningEvidence){
    const inserted=this.db.prepare('INSERT OR IGNORE INTO progression_observations VALUES(?,?,?,?)').run(e.id,key,e.kind,JSON.stringify(e));
    if(inserted.changes&&e.correct)this.db.prepare('INSERT INTO progression_objective_totals VALUES(?,?,?) ON CONFLICT(objective_key) DO UPDATE SET theory=theory+excluded.theory,retention=retention+excluded.retention').run(key,Number(e.kind==='theory'),Number(e.kind==='retention'));
  }
  private schedule(r:LessonRef,o:{id:string;text:string},now:number,weak:boolean){
    const key=objectiveKey(o.text),due=now+dayMs;
    this.db.prepare(`INSERT INTO progression_reviews VALUES(?,?,?,?,?,?,?,0,1,?,NULL)
      ON CONFLICT(id) DO UPDATE SET course_id=excluded.course_id,revision_id=excluded.revision_id,lesson_id=excluded.lesson_id,objective_id=excluded.objective_id,label=excluded.label,
      due=CASE WHEN excluded.reason='weak' THEN min(due,excluded.due) ELSE due END,
      reason=CASE WHEN excluded.reason='weak' THEN 'weak' ELSE reason END`).run(key,r.courseId,r.revisionId,r.lessonId,o.id,o.text,due,weak?'weak':'retention');
  }
  // Called inside the same transaction that writes attempt and original evidence.
  finalize(a:Attempt,l:AuthoredLesson,activity:AuthoredActivity,progress:LessonProgress,prior:LessonProgress):ProgressReceipt{
    const r:LessonRef={courseId:a.courseId,revisionId:a.revisionId,lessonId:a.lessonId},at=a.submittedAt,now=Date.parse(at);
    for(const q of activity.questions){const o=l.objectives.find(o=>o.id===q.objectiveId);if(o)this.db.prepare('INSERT OR IGNORE INTO progression_review_seen VALUES(?,?)').run(objectiveKey(o.text),variant(q));}
    if(a.kind==='practice')return this.receipt(a.id);
    for(const c of a.criteria){
      const o=l.objectives.find(o=>o.id===c.objectiveId);if(!o)continue;
      const key=objectiveKey(o.text);
      // Scenario observations use the same objective evidence, but do not pretend to be a question.
      if(activities(l).some(a=>a.questions.some(q=>q.objectiveId===o.id)))this.schedule(r,o,now,!c.correct||!a.passed);
      if(a.passed&&c.correct){
        // Reference only existing first-evidence records, not synthetic repeated successes.
        const row=this.db.prepare('SELECT id FROM learning_evidence WHERE attempt_id=? AND question_id=?').get(a.id,c.questionId);
        if(row)this.observe(key,{...r,id:String(row.id),attemptId:a.id,objectiveId:o.id,questionId:c.questionId,kind:'theory',assistance:'unverified',observedAt:at,correct:true,...(c.modelObservation?{modelObservation:c.modelObservation}:{})});
      }
    }
    const first=a.kind==='core'?!prior.coreSucceeded.includes(a.activityId):a.kind==='advanced'?!prior.advancedSucceeded.includes(a.activityId):!prior.finalPassed;
    if(a.passed&&a.kind==='final'){this.unlock('first-final',a.id,at);if(a.earned===a.possible)this.unlock('perfect-final',a.id,at);}
    if(a.passed&&first){
      this.grant(a.kind,objectiveKeys(l,activity),r,a.id,at);
      if(progress.fullCompletion&&!prior.fullCompletion&&l.tasks.some(t=>t.kind==='advanced')){this.grant('full',objectiveKeys(l),r,a.id,at);this.unlock('full-lesson',a.id,at);}
    }
    return this.receipt(a.id);
  }
  getProfile():Profile{
    const skillRows:SkillProgress[]=skills.map(s=>{
      const objectives=demoObjectives.filter(o=>(s.objectiveIds as readonly string[]).includes(o.id)).map(o=>{
        const key=objectiveKey(o.text);
        const counts=this.db.prepare('SELECT theory,retention FROM progression_objective_totals WHERE objective_key=?').get(key);
        const theoryCount=Number(counts?.theory??0),retentionCount=Number(counts?.retention??0);
        return {id:o.id,label:o.label,status:theoryCount||retentionCount?'developing' as const:'unverified' as const,theoryCount,retentionCount,applicationCount:0,assistance:'unverified' as const,reviewRecommended:!!this.db.prepare('SELECT 1 FROM progression_reviews WHERE id=? AND due<=?').get(key,this.clock())};
      });
      return {id:s.id,label:s.label,description:s.description,kind:s.kind,scope:'personal-demo',revision:1,level:level(this.total(s.id)),objectives,covered:objectives.filter(o=>o.status!=='unverified').length,total:objectives.length};
    });
    const classRows:ClassProgress[]=classes.map(c=>{
      const members=c.members.map(m=>{const s=skillRows.find(x=>x.id===m.skillId)!;return {...m,label:s.label,level:s.level,covered:s.covered,total:s.total};});
      return {id:c.id,label:c.label,description:c.description,scope:'personal-demo',revision:1,level:level(classXp(members.map(m=>({xp:m.level.xp,weight:m.weight})))),members,covered:members.filter(m=>m.core&&m.total>0&&m.covered===m.total).length,total:members.filter(m=>m.core).length};
    });
    return {level:level(this.total('profile')),policy,skills:skillRows,classes:classRows,achievements:this.achievements(),dueCount:Number(this.db.prepare('SELECT count(*) AS n FROM progression_reviews WHERE due<=?').get(this.clock())?.n),grantCount:Number(this.db.prepare('SELECT count(*) AS n FROM progression_grants').get()?.n),historicalAttempts:Number(this.db.prepare('SELECT attempts FROM progression_history_info WHERE singleton=1').get()?.attempts),historicalPending:this.pending(),deferredRewards:Number(this.db.prepare('SELECT count(*) AS n FROM progression_deferred').get()?.n),unallocated:this.total('unallocated')};
  }
  listGrants(offset?:unknown,limit?:unknown){const [o,n]=pagination(offset,limit);return page(this.db.prepare('SELECT payload FROM progression_grants ORDER BY rowid DESC LIMIT ? OFFSET ?').all(n+1,o).map(r=>JSON.parse(String(r.payload)) as XPGrant),o,n);}
  listLearningEvidence(offset?:unknown,limit?:unknown){
    const [o,n]=pagination(offset,limit),count=Number(this.db.prepare("SELECT count(*) AS n FROM progression_observations WHERE kind='retention'").get()?.n??0);
    const items:LearningEvidence[]=this.db.prepare("SELECT payload FROM progression_observations WHERE kind='retention' ORDER BY rowid DESC LIMIT ? OFFSET ?").all(n+1,o).map(row=>JSON.parse(String(row.payload)) as LearningEvidence);
    if(items.length<n+1){
      for(const row of this.db.prepare("SELECT e.*,json_extract(a.result,'$.submittedAt') AS observed FROM learning_evidence e JOIN learning_attempts a ON a.id=e.attempt_id ORDER BY e.rowid DESC LIMIT ? OFFSET ?").all(n+1-items.length,Math.max(0,o-count))){
        const e=JSON.parse(String(row.result));
        items.push({...asRef(row as unknown as ReviewRow),id:e.id,attemptId:e.attemptId,objectiveId:e.objectiveId,questionId:e.questionId,kind:'theory',assistance:'unverified',observedAt:String(row.observed),correct:true,...(e.modelObservation?{modelObservation:e.modelObservation}:{})});
      }
    }
    return page(items,o,n);
  }
  rebuildProgression(){
    this.reconcileHistory(32,true);
    tx(this.db,()=>{
      this.db.exec('DELETE FROM progression_totals; INSERT INTO progression_totals SELECT skill_id,sum(xp) FROM progression_allocations GROUP BY skill_id; INSERT INTO progression_totals SELECT \'profile\',coalesce(sum(xp),0) FROM progression_grants; INSERT INTO progression_totals SELECT \'unallocated\',coalesce(sum(xp),0)-(SELECT coalesce(sum(xp),0) FROM progression_allocations) FROM progression_grants;');
      this.db.exec("DELETE FROM progression_objective_totals; INSERT INTO progression_objective_totals SELECT objective_key,count(*) FILTER(WHERE kind='theory'),count(*) FILTER(WHERE kind='retention') FROM progression_observations WHERE json_extract(payload,'$.correct')=1 GROUP BY objective_key;");
      for(const row of this.db.prepare('SELECT xp FROM progression_totals').all())level(Number(row.xp));
    });return this.getProfile();
  }
  private reviewRow(id:unknown){insist(typeof id==='string'&&/^[a-f0-9]{64}$/.test(id),'Invalid review identity');const row=this.db.prepare('SELECT * FROM progression_reviews WHERE id=?').get(id) as ReviewRow|undefined;insist(row,'Review not found');return row;}
  private item(row:ReviewRow):ReviewItem{
    let available=false;try{available=this.learning.available(this.learning.revision(row.course_id,row.revision_id));}catch{}
    return {...asRef(row),id:row.id,objectiveId:row.objective_id,label:row.label,dueAt:iso(row.due),stage:row.stage,cycle:row.cycle,reason:row.reason,lastResult:row.last_result,available};
  }
  listReviews(offset?:unknown,limit?:unknown,dueOnly:unknown=true){const [o,n]=pagination(offset,limit);insist(typeof dueOnly==='boolean','Invalid due filter');const rows=(dueOnly?this.db.prepare('SELECT * FROM progression_reviews WHERE due<=? ORDER BY due,id LIMIT ? OFFSET ?').all(this.clock(),n+1,o):this.db.prepare('SELECT * FROM progression_reviews ORDER BY due,id LIMIT ? OFFSET ?').all(n+1,o)) as ReviewRow[];return page(rows.map(r=>this.item(r)),o,n);}
  startReview(id:unknown):ReviewSession{
    const row=this.reviewRow(id),now=this.clock();insist(row.due<=now,'Review is not due');
    const old=this.db.prepare('SELECT payload FROM progression_sessions WHERE review_id=? AND cycle=?').get(row.id,row.cycle);if(old)return (JSON.parse(String(old.payload)) as Frozen).session;
    const l=this.learning.authored(this.learning.revision(row.course_id,row.revision_id),row.lesson_id),qs=activities(l).flatMap(a=>a.questions).filter(q=>q.objectiveId===row.objective_id);
    insist(qs.length>0,'No review variant available');
    const fresh=!this.pending()?qs.find(q=>!this.db.prepare('SELECT 1 FROM progression_review_seen WHERE review_id=? AND variant=?').get(row.id,variant(q))):undefined;
    const q=fresh??qs[(row.cycle-1)%qs.length]!;
    const session:ReviewSession={id:randomUUID(),item:this.item(row),question:publicQuestion(q),freshVariant:!!fresh,assistance:'unverified',startedAt:iso(now)};
    return tx(this.db,()=>{this.db.prepare('INSERT INTO progression_sessions VALUES(?,?,?,?,?,NULL,NULL)').run(session.id,row.id,row.cycle,now,JSON.stringify({session,key:q} satisfies Frozen));this.db.prepare('INSERT OR IGNORE INTO progression_review_seen VALUES(?,?)').run(row.id,variant(q));return session;});
  }
  submitReview(sessionId:unknown,choiceId:unknown):ReviewResult{
    this.reconcileHistory();
    insist(typeof sessionId==='string'&&sessionId.length===36,'Invalid session identity');
    return tx(this.db,()=>{
      const record=this.db.prepare('SELECT * FROM progression_sessions WHERE id=?').get(sessionId);insist(record,'Review session not found');
      if(record.result){insist(choiceId===record.choice_id,'Review submission conflict');return {...JSON.parse(String(record.result)) as ReviewResult,progression:this.receipt(sessionId),replayed:true};}
      const {session,key:q}=JSON.parse(String(record.payload)) as Frozen,row=this.reviewRow(record.review_id),now=this.clock();
      insist(row.cycle===record.cycle&&row.due<=now&&now>=Number(record.started),'Review session is no longer due');
      insist(typeof choiceId==='string'&&q.choices.some(c=>c.id===choiceId),'Unknown choice');
      const correct=q.correctChoiceId===choiceId,r:LessonRef={courseId:session.item.courseId,revisionId:session.item.revisionId,lessonId:session.item.lessonId},at=iso(now),stage=correct?Math.min(row.stage+1,policy.reviewIntervalsDays.length-1):0;
      const evidenceId=randomUUID();
      // Never include review scheduling metadata or authored answer keys in the evidence record.
      const e:LearningEvidence={...r,id:evidenceId,attemptId:session.id,objectiveId:q.objectiveId,questionId:q.id,kind:'retention',assistance:'unverified',observedAt:at,correct,freshVariant:session.freshVariant};
      this.observe(row.id,e);this.db.prepare('INSERT OR IGNORE INTO progression_review_seen VALUES(?,?)').run(row.id,variant(q));
      if(correct){
        // Review reward limit is by objective, irrespective of resets/failures.
        const used=Number(this.db.prepare("SELECT count(*) AS n FROM progression_review_rewards WHERE review_id=?").get(row.id)?.n??0);
        const deferred=Number(this.db.prepare('SELECT count(*) AS n FROM progression_deferred WHERE review_key=?').get(row.id)?.n??0);
        if(used+deferred<policy.maxReviewSlots)this.grant('review',[row.id],r,session.id,at,row.cycle);
        this.unlock('first-retrieval',session.id,at);
        if(Number(this.db.prepare('SELECT coalesce(sum(retention),0) AS n FROM progression_objective_totals').get()?.n)>=10)this.unlock('ten-retrievals',session.id,at);
      }
      this.db.prepare('UPDATE progression_reviews SET due=?,stage=?,cycle=cycle+1,reason=?,last_result=? WHERE id=?').run(now+policy.reviewIntervalsDays[stage]!*dayMs,stage,correct?'retention':'weak',correct?'correct':'incorrect',row.id);
      const result:ReviewResult={sessionId:session.id,correct,feedback:q.feedback,item:this.item(this.reviewRow(row.id)),evidence:e,progression:this.receipt(session.id),replayed:false};
      this.db.prepare('UPDATE progression_sessions SET result=?,choice_id=? WHERE id=?').run(JSON.stringify(result),choiceId,session.id);return result;
    });
  }
  rescheduleReview(id:unknown,days:unknown){
    insist(typeof days==='number'&&Number.isInteger(days)&&days>=1&&days<=30,'Reschedule must be 1–30 days');
    return tx(this.db,()=>{const r=this.reviewRow(id);this.db.prepare('DELETE FROM progression_sessions WHERE review_id=? AND cycle=? AND result IS NULL').run(r.id,r.cycle);this.db.prepare('UPDATE progression_reviews SET due=? WHERE id=?').run(Math.max(r.due,this.clock()+days*dayMs),r.id);return this.item(this.reviewRow(r.id));});
  }
}
