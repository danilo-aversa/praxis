import { useEffect, useRef, useState } from 'react';
import type { ReviewItem, ReviewResult, ReviewSession } from '../../shared/progression.ts';
import type { Page } from '../../shared/learning.ts';
import { Actions, Button, ChoiceGroup, EmptyState, LoadingState, Notice, Panel, Select } from '../ui/index.tsx';
import { lessonLocator, ReceiptSummary, utcDate } from './presentation.tsx';
import type { ProgressionProps } from './profile.tsx';

export function ReviewView({run,operation,failure,onOpen,onEvidence,onKnowledge}:{onEvidence:()=>void;onKnowledge:()=>void}&ProgressionProps){
  const [page,setPage]=useState<Page<ReviewItem>>();
  const [offset,setOffset]=useState(0),[dueOnly,setDueOnly]=useState(true);
  const [session,setSession]=useState<ReviewSession>();
  const [answer,setAnswer]=useState<string>();
  const [result,setResult]=useState<ReviewResult>();
  const [reschedule,setReschedule]=useState<string>();
  const [days,setDays]=useState('1'),[message,setMessage]=useState('');
  const pending=useRef(false),resultNode=useRef<HTMLDivElement>(null);
  const busy=operation!==null;
  const refresh=async(o=0,due=dueOnly)=>{const p=await window.praxis.listReviews(o,20,due);setPage(p);setOffset(o);setDueOnly(due);};
  const load=(o=0,due=dueOnly)=>void run('progression-read',()=>refresh(o,due));
  useEffect(()=>{load(0,true);},[]);
  const start=(id:string)=>void run('progression-write',async()=>{
    const s=await window.praxis.startReview(id);
    setSession(s);setAnswer(undefined);setResult(undefined);setMessage('');setReschedule(undefined);
  });
  const submit=async()=>{
    if(!session||!answer||pending.current||busy||result)return;
    pending.current=true;
    try{
      const receipt=await run('progression-write',()=>window.praxis.submitReview(session.id,answer));
      if(receipt){setResult(receipt);requestAnimationFrame(()=>resultNode.current?.focus());}
    }finally{pending.current=false;}
  };
  const postpone=(item:ReviewItem,n:number)=>void run('progression-write',async()=>{
    const saved=await window.praxis.rescheduleReview(item.id,n);
    setMessage('Review rescheduled to '+utcDate(saved.dueAt)+'. No XP awarded.');
    setReschedule(undefined);setSession(undefined);setAnswer(undefined);setResult(undefined);
    await refresh(0,dueOnly);
  });
  const back=()=>{setSession(undefined);setAnswer(undefined);setResult(undefined);setReschedule(undefined);load(0,dueOnly);};
  if(session)return <><Actions><Button disabled={busy} onClick={back}>{result?'Back to review queue':'Leave review'}</Button></Actions>
    <Panel title={result?'Review result':'Retrieval session'}><p>{session.item.label}</p><p className="px-progression-meta">{session.freshVariant?'Fresh question variant':'Reused question · No unused distinct variant available'} · Local, unverified assistance</p>
      {!result?<div className="px-progression-stack"><ChoiceGroup label={session.question.prompt} choices={session.question.choices.map(c=>({id:c.id,label:c.text}))} value={answer} onChange={setAnswer} disabled={busy}/><Actions><Button variant="primary" disabled={!answer||busy} onClick={()=>void submit()}>Submit review</Button></Actions><p className="px-progression-meta">Leaving before submission does not record an answer or award experience.</p></div>:
      <div className="px-progression-stack" ref={resultNode} tabIndex={-1} aria-label="Review result"><Notice kind={result.correct?'success':'error'}>{result.correct?'Correct retrieval':'Incorrect retrieval'}</Notice><p>{result.feedback}</p><dl className="px-study-metrics"><div><dt>Next review</dt><dd>{utcDate(result.item.dueAt)}</dd></div><div><dt>Schedule stage</dt><dd>{result.item.stage}</dd></div></dl><p>{result.evidence?'Recorded '+result.evidence.kind+' evidence · assistance unverified.':'No new evidence recorded for this result.'}</p>{!result.correct&&<p>Weak objective: {result.item.label}</p>}<ReceiptSummary receipt={result.progression} replayed={result.replayed}/><Actions><Button disabled={busy} onClick={()=>onOpen(lessonLocator(result.item))}>Open source lesson</Button><Button disabled={busy} onClick={onEvidence}>Evidence history</Button><Button disabled={busy} onClick={onKnowledge}>Consult knowledge base</Button></Actions></div>}
    </Panel></>;
  return <><Panel title="Review queue"><p>Recall previously assessed objectives. Review is optional and does not lock study. Scheduling and reward eligibility are determined by the local service.</p><Actions><Button variant={dueOnly?'primary':'secondary'} aria-pressed={dueOnly} disabled={busy} onClick={()=>load(0,true)}>Due reviews</Button><Button variant={!dueOnly?'primary':'secondary'} aria-pressed={!dueOnly} disabled={busy} onClick={()=>load(0,false)}>All scheduled reviews</Button><Button disabled={busy} onClick={onEvidence}>Evidence history</Button><Button disabled={busy} onClick={onKnowledge}>Consult knowledge base</Button></Actions>{message&&<Notice>{message}</Notice>}
      {!page?(failure?<Actions><Button disabled={busy} onClick={()=>load(offset)}>Retry</Button></Actions>:<LoadingState>Loading reviews…</LoadingState>):page.items.length===0?<EmptyState title={dueOnly?'No reviews due':'No reviews scheduled'}><p>Complete learning activities to build your review schedule.</p></EmptyState>:<ul className="px-progression-list">{page.items.map(item=><li key={item.id}>
        <div className="px-progression-row"><strong>{item.label}</strong><span>{item.reason==='weak'?'Weak objective':'Retention review'}</span></div>
        <p className="px-progression-meta">Due {utcDate(item.dueAt)} · Stage {item.stage} · Cycle {item.cycle}{item.lastResult?' · Last result: '+item.lastResult:''}</p>{!item.available&&<Notice>Review resource unavailable. Restore its content to start retrieval.</Notice>}
        <Actions>{dueOnly&&item.available&&<Button variant="primary" disabled={busy} onClick={()=>start(item.id)}>Start review</Button>}{item.available&&<Button disabled={busy} onClick={()=>onOpen(lessonLocator(item))}>Open source lesson</Button>}<Button disabled={busy} variant="quiet" onClick={()=>{setReschedule(item.id);setDays('1');}}>Reschedule review</Button>{dueOnly&&<Button disabled={busy} variant="quiet" onClick={()=>postpone(item,1)}>Skip for today</Button>}</Actions>
        {reschedule===item.id&&<div className="px-progression-stack"><Select label="Reschedule in days" value={days} options={Array.from({length:30},(_,i)=>({value:String(i+1),label:(i+1)+(i===0?' day':' days')}))} disabled={busy} onChange={e=>setDays(e.currentTarget.value)}/><Actions><Button disabled={busy} onClick={()=>postpone(item,Number(days))}>Confirm reschedule</Button><Button disabled={busy} variant="quiet" onClick={()=>setReschedule(undefined)}>Cancel</Button></Actions></div>}
      </li>)}</ul>}
      {page&&<Actions>{offset>0&&<Button disabled={busy} onClick={()=>load(Math.max(0,offset-20))}>Previous page</Button>}{page.nextOffset!==null&&<Button disabled={busy} onClick={()=>load(page.nextOffset!)}>Next page</Button>}</Actions>}
    </Panel></>;
}
