import {test,expect} from 'vitest';
import {mkdtempSync,writeFileSync,rmSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {initializeConfig,pathsFor} from '../../src/infrastructure/storage/config.ts';
import {openDatabase} from '../../src/infrastructure/storage/database.ts';
import {Janitor} from '../../src/infrastructure/storage/janitor.ts';
import {LearningService} from '../../src/infrastructure/learning/service.ts';
import {level,allocate,classXp,rewardSlot,objectiveKey} from '../../src/infrastructure/progression/policy.ts';
import type {AuthoredLesson,AuthoredQuestion} from '../../src/infrastructure/learning/schema.ts';
import type {Question} from '../../src/shared/learning.ts';
const req=createRequire(import.meta.url);
const {courseFixture}=req('./learning-fixture.mjs') as {courseFixture:(options:{courseId:string;mutateLesson:(ls:AuthoredLesson[])=>void})=>{archive:Buffer;lessons:AuthoredLesson[]}};
const DAY=86400000;
test('independent exact policy boundaries, weighted remainder, normalization and overflow',()=>{
  const values=[[0,1,100],[99,1,1],[100,2,200],[299,2,1],[300,3,300],[599,3,1],[600,4,400]];
  for(const [xp,want,remaining] of values){const result=level(xp!);expect(result.level).toBe(want);expect(result.remaining).toBe(remaining);expect(result.nextThreshold).toBe(xp!+remaining!);}
  for(const xp of [-1,0.5,Infinity,Number.MAX_SAFE_INTEGER+1,Number.MAX_SAFE_INTEGER])expect(()=>level(xp)).toThrow();
  expect(allocate(100,{algorithms:70,reasoning:30})).toEqual({allocations:[{skillId:'algorithms',xp:70},{skillId:'reasoning',xp:30}],unallocated:0});
  expect(allocate(20,{a:1,b:1,c:1})).toEqual({allocations:[{skillId:'a',xp:7},{skillId:'b',xp:7},{skillId:'c',xp:6}],unallocated:0});
  expect(allocate(1,{b:1,a:1})).toEqual({allocations:[{skillId:'a',xp:1}],unallocated:0});
  expect(allocate(10,{})).toEqual({allocations:[],unallocated:10});
  for(const w of [0,-1,1.5,Infinity])expect(()=>allocate(20,{a:w})).toThrow();
  expect(classXp([{xp:900,weight:40},{xp:600,weight:30},{xp:300,weight:30}])).toBe(630);
  expect(classXp([{xp:100,weight:1},{xp:0,weight:1}])).toBe(50);
  expect(classXp([{xp:Number.MAX_SAFE_INTEGER,weight:Number.MAX_SAFE_INTEGER}])).toBe(Number.MAX_SAFE_INTEGER);
  expect(()=>classXp([])).toThrow();expect(()=>classXp([{xp:0,weight:0}])).toThrow();
  const a=objectiveKey('Trace A'),b=objectiveKey('Trace B');
  expect(objectiveKey('  TRACE   a  ')).toBe(a);
  expect(rewardSlot('core',[a,b])).toBe(rewardSlot('core',[b,a,a]));
  expect(rewardSlot('core',[a])).not.toBe(rewardSlot('core',[b]));
  expect(rewardSlot('core',[a])).not.toBe(rewardSlot('final',[a]));
  expect(rewardSlot('review',[a],1)).not.toBe(rewardSlot('review',[a],2));
});
test('real SQLite/service with injected clock: due boundary, fresh fallback, failure, reschedule, 5-slot cap and ten-review unlock',async()=>{
  const root=mkdtempSync(join(tmpdir(),'praxis-qa-clock-'));
  const paths=pathsFor(initializeConfig(join(root,'bootstrap','storage.json'),{root:join(root,'data'),overrides:{}}));
  let db=openDatabase(paths.database),now=Date.UTC(2026,0,1,12);
  let learning=new LearningService(db,paths.library,new Janitor(db,paths),()=>now);
  const reopen=()=>{db.close();db=openDatabase(paths.database);learning=new LearningService(db,paths.library,new Janitor(db,paths),()=>now);};
  const svc=()=>learning.progression;
  try{
    const fixture=courseFixture({courseId:'qa-clock',mutateLesson:ls=>{
      ls[0]!.objectives[0]!.text='Trace a linear search and determine the first matching index.';
      ls[1]!.objectives[0]!.text='Explain logarithmic reduction and termination.';
    }});
    const archive=join(root,'qa-clock.praxis-course');writeFileSync(archive,fixture.archive);
    expect((await learning.importCourse(archive)).status).toBe('imported');
    for(const l of fixture.lessons){const a=l.tasks[0]!;const out=learning.submit({courseId:'qa-clock',revisionId:'r1',lessonId:l.id,activityId:a.id,submissionId:randomUUID(),answers:Object.fromEntries(a.questions.map(q=>[q.id,q.correctChoiceId]))});expect(out.attempt.passed).toBe(true);}
    expect(svc().getProfile().level.xp).toBe(40);
    const rows=svc().listReviews(0,100,false).items;expect(rows.length).toBe(2);
    const first=rows.find(x=>x.lessonId===fixture.lessons[0]!.id)!,second=rows.find(x=>x.lessonId===fixture.lessons[1]!.id)!;
    const findQuestion=(lesson:AuthoredLesson,q:Question):AuthoredQuestion=>{
      const all=[...lesson.tasks.flatMap(a=>a.questions),...lesson.finalAssessment.questions,...lesson.blocks.flatMap(b=>b.type==='quiz'?[b.question]:[])];
      const found=all.find(x=>x.id===q.id&&x.prompt===q.prompt);expect(found).toBeDefined();return found!;
    };
    now=Date.parse(first.dueAt)-1;expect(()=>svc().startReview(first.id)).toThrow();
    now++;expect(svc().listReviews(0,100,true).items.map(x=>x.id)).toContain(first.id);
    let s=svc().startReview(first.id);expect(s.freshVariant).toBe(true);expect(JSON.stringify(s.question)).not.toContain('correctChoiceId');expect(s.assistance).toBe('unverified');
    const q=findQuestion(fixture.lessons[0]!,s.question),wrong=q.choices.find(x=>x.id!==q.correctChoiceId)!.id;
    const bad=svc().submitReview(s.id,wrong);expect(bad.correct).toBe(false);expect(bad.evidence?.correct).toBe(false);expect(bad.item.stage).toBe(0);expect(Date.parse(bad.item.dueAt)).toBe(now+DAY);expect(svc().getProfile().level.xp).toBe(40);
    expect(svc().submitReview(s.id,wrong).replayed).toBe(true);expect(()=>svc().submitReview(s.id,q.correctChoiceId)).toThrow();
    now=Date.parse(bad.item.dueAt);s=svc().startReview(first.id);
    const deferred=svc().rescheduleReview(first.id,2);expect(Date.parse(deferred.dueAt)).toBe(now+2*DAY);
    expect(()=>svc().submitReview(s.id,findQuestion(fixture.lessons[0]!,s.question).correctChoiceId)).toThrow();
    expect(()=>svc().startReview(first.id)).toThrow();
    let next=deferred,seenFallback=false;
    for(let i=0;i<8;i++){
      now=Date.parse(next.dueAt)-1;expect(()=>svc().startReview(first.id)).toThrow();now++;
      const xp=svc().getProfile().level.xp;const started=svc().startReview(first.id);
      if(!started.freshVariant)seenFallback=true;
      const correct=findQuestion(fixture.lessons[0]!,started.question).correctChoiceId;
      reopen();expect(svc().startReview(first.id)).toEqual(started);
      const result=svc().submitReview(started.id,correct);
      expect(result.correct).toBe(true);expect(result.evidence?.kind).toBe('retention');expect(result.evidence?.observedAt).toBe(new Date(now).toISOString());
      expect(result.evidence?.freshVariant).toBe(started.freshVariant);expect(result.progression.grants.length).toBe(i<5?1:0);
      expect(svc().getProfile().level.xp).toBe(xp+(i<5?10:0));
      expect(Date.parse(result.item.dueAt)).toBe(now+[1,3,7,14,30][Math.min(i+1,4)]!*DAY);
      expect(svc().submitReview(started.id,correct).replayed).toBe(true);expect(svc().getProfile().level.xp).toBe(xp+(i<5?10:0));
      expect(svc().getProfile().skills.every(x=>x.objectives.every(o=>!['demonstrated','consolidated'].includes(o.status)&&o.applicationCount===0))).toBe(true);
      next=result.item;
    }
    expect(seenFallback).toBe(true);expect(svc().getProfile().level.xp).toBe(90);
    // Second objective earns its own five slots, not a reset of the first.
    let other=second;
    for(let i=0;i<5;i++){
      now=Math.max(now,Date.parse(other.dueAt));const started=svc().startReview(second.id);
      const result=svc().submitReview(started.id,findQuestion(fixture.lessons[1]!,started.question).correctChoiceId);
      expect(result.progression.grants.length).toBe(1);other=result.item;
    }
    const p=svc().getProfile();expect(p.level.xp).toBe(140);expect(p.achievements.filter(a=>a.id==='ten-retrievals'&&a.unlockedAt)).toHaveLength(1);
    expect(p.achievements.filter(a=>a.id==='first-retrieval'&&a.unlockedAt)).toHaveLength(1);
    const ledger=svc().listGrants(0,100).items;expect(ledger.filter(g=>g.kind==='review')).toHaveLength(10);
    expect(new Set(ledger.map(g=>g.slot)).size).toBe(ledger.length);
    // A missing archive is not an invented review. No session/grant from it.
    const rev=learning.revision('qa-clock','r1'),file=join(paths.library,'praxis-courses',rev.file_id+'.praxis-course'),missing=file+'.qa-missing';
    renameSync(file,missing);
    try{now=Math.max(now,Date.parse(next.dueAt),Date.parse(other.dueAt));expect(svc().listReviews(0,100,true).items.every(x=>!x.available)).toBe(true);expect(()=>svc().startReview(first.id)).toThrow();expect(svc().getProfile().level.xp).toBe(140);}finally{renameSync(missing,file);}
    reopen();expect(svc().getProfile().level.xp).toBe(140);expect(svc().listGrants(0,100).items).toEqual(ledger);expect(db.prepare('PRAGMA integrity_check').get()?.integrity_check).toBe('ok');
  }finally{db.close();rmSync(root,{recursive:true,force:true});}
},30000);
