import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ExplorerScenarioSubmission, ScenarioDefinition } from '../../shared/explorer.ts';
import type { Activity, Anchor, Attempt, Block, CourseDetails, Lesson, LessonProgress, LessonRef, Question, Submission, SubmissionResult, Task } from '../../shared/learning.ts';
import { Actions, Button, ChoiceGroup, CodeExample, CompletionLabel, Content, Disclosure, LoadingState, Notice, PageHeading, Panel, Select } from '../ui/index.tsx';
import { ReceiptSummary } from '../progression/presentation.tsx';
import { Diagram } from './diagram.tsx';
import type { LearningRun, LearningOperation } from './operations.ts';
import './learning.css';

const DurableModel=lazy(()=>import('../explorer/model.tsx').then(m=>({default:m.DurableModel})));
const PreviewModel=lazy(()=>import('../explorer/model.tsx').then(m=>({default:m.PreviewModel})));
type ExplorerBlock=Extract<Block,{type:'explorer'}>;

type ActivityProps={preview?:boolean;activity:Activity&{scenario?:ScenarioDefinition};onScenarioStart?:()=>void;kind:'core'|'advanced'|'final'|'practice';succeeded?:boolean;eligible?:boolean;busy:boolean;onSubmit:(activityId:string,answers:Record<string,string>,submissionId:string)=>Promise<SubmissionResult|undefined>};
const answerKey=(answers:Record<string,string>)=>JSON.stringify(Object.entries(answers).sort(([a],[b])=>a.localeCompare(b)));
function AttemptResult({attempt,questions}:{attempt:Attempt;questions?:Question[]}){
  return <div className="px-study-stack">
    <Notice kind={attempt.passed?'success':'error'}>{attempt.passed?'Passed':'Not passed'} · {Math.round(attempt.percent*10)/10}% ({attempt.earned}/{attempt.possible})</Notice>
    <ul className="px-result-list">{attempt.criteria.map(c=><li key={c.questionId}><strong>{c.correct?'Correct':'Incorrect'}{c.critical?' · Essential':''}</strong>{questions&&<p>{questions.find(q=>q.id===c.questionId)?.prompt??c.questionId}</p>}<p>{c.feedback}</p>{c.modelObservation&&<p>Model observation: {c.modelObservation.metric} · {c.modelObservation.observed??'Unavailable'} · submitted {c.modelObservation.prediction} · {c.modelObservation.steps} actions · {c.modelObservation.predicateSatisfied?'predicate satisfied':'predicate not satisfied'}</p>}<span className="px-study-meta">{c.earned}/{c.possible} points</span></li>)}</ul>
  </div>;
}
export function ActivityForm({activity,kind,succeeded,eligible=true,busy,onSubmit,onScenarioStart,preview=false}:ActivityProps){
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [result,setResult]=useState<SubmissionResult>();
  const [pending,setPending]=useState(false);
  const [expanded,setExpanded]=useState(kind==='practice');
  const submission=useRef<{id:string;key:string}|undefined>(undefined);
  const resultRef=useRef<HTMLDivElement>(null);
  const complete=activity.questions.every(q=>Object.hasOwn(answers,q.id));
  const submit=async()=>{
    if(preview||!complete||pending||busy||!eligible)return;
    const key=answerKey(answers);
    if(!submission.current||submission.current.key!==key)submission.current={id:crypto.randomUUID(),key};
    setPending(true);
    try{const receipt=await onSubmit(activity.id,answers,submission.current.id);if(receipt){setResult(receipt);requestAnimationFrame(()=>resultRef.current?.focus());}}
    finally{setPending(false);}
  };
  const retry=()=>{setResult(undefined);setAnswers({});submission.current=undefined;};
  if(activity.scenario)return <section className="px-study-activity" aria-label={activity.title}><div className="px-study-task-heading"><h4>{activity.title}</h4><span className="px-study-meta">{succeeded?'Succeeded':'Available'} · Explorer observation</span></div>{activity.instructions&&<p>{activity.instructions}</p>}{preview?<p className="px-study-meta">Scenario preview is ungraded. Open the model block to explore.</p>:<Actions><Button disabled={busy||!onScenarioStart} onClick={onScenarioStart}>{succeeded?'Revisit scenario':'Start scenario'}</Button></Actions>}</section>;
  return <section className="px-study-activity" aria-label={activity.title}>
    {kind!=='practice'&&<div className="px-study-task-heading"><h4>{activity.title}</h4><span className="px-study-meta">{succeeded?'Succeeded':!eligible?'Locked':'Available'}</span></div>}
    {activity.instructions&&<p>{activity.instructions}</p>}
    {kind!=='practice'&&<p className="px-study-meta">Pass: {activity.passPercent}%{activity.questions.some(q=>q.critical)?' and all essential criteria':''}. No timer. Local, unverified assistance.</p>}
    {!eligible?<Notice>Complete all Core Tasks to unlock the Final Assessment.</Notice>:<>
      {kind!=='practice'&&!expanded&&!result?<Actions><Button variant={kind==='final'?'primary':'secondary'} disabled={busy} onClick={()=>setExpanded(true)}>{kind==='final'?'Start Final Assessment':succeeded?'Practice again':'Start task'}</Button></Actions>:
      <>
        {result?<div className="px-study-stack" ref={resultRef} tabIndex={-1} aria-label="Attempt result"><AttemptResult attempt={result.attempt} questions={activity.questions}/>{result.evidence.length>0&&<p className="px-study-meta">Recorded evidence: {result.evidence.length} criteria · local, unverified assistance</p>}{kind!=='practice'&&result.progression&&<ReceiptSummary receipt={result.progression} replayed={result.replayed}/>}<Actions><Button disabled={busy} onClick={retry}>Retry</Button></Actions></div>:
        <div className="px-study-stack">{activity.questions.map(q=><div key={q.id} className="px-study-question">{q.critical&&<p className="px-study-meta">Essential criterion</p>}<ChoiceGroup label={q.prompt} choices={q.choices.map(c=>({id:c.id,label:c.text}))} value={answers[q.id]} disabled={busy||pending} onChange={value=>setAnswers(prev=>({...prev,[q.id]:value}))}/></div>)}<Actions><Button variant="primary" disabled={preview||!complete||(busy&&!pending)} busy={pending} onClick={()=>void submit()}>{kind==='practice'?'Check answer':'Submit answers'}</Button></Actions></div>}
      </>}
    </>}
  </section>;
}
function PreviewBlock({block}:{block:ExplorerBlock}){
  const [open,setOpen]=useState(false);
  return <div className="px-study-stack"><h4>{block.definition.title}</h4>{block.definition.description&&<p>{block.definition.description}</p>}<Actions><Button onClick={()=>setOpen(v=>!v)}>{open?'Close model preview':'Open model preview'}</Button></Actions>{open&&<Suspense fallback={<LoadingState>Loading model preview…</LoadingState>}><PreviewModel key={JSON.stringify(block.definition)} definition={block.definition}/></Suspense>}</div>;
}
function InlineExplorer({block,lesson,expanded,busy,onExpand,onReturn,task,onScenario,onEndScenario}:{block:ExplorerBlock;lesson:LessonRef;expanded:boolean;busy:boolean;onExpand:()=>void;onReturn:()=>void;task?:Task;onScenario:(input:ExplorerScenarioSubmission)=>Promise<SubmissionResult|undefined>;onEndScenario:()=>void}){
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(expanded)setOpen(true);},[expanded]);
  return <section aria-label={'Explorer model '+block.definition.title} className="px-study-stack">{!open&&!expanded&&<><h4>{block.definition.title}</h4><p>{block.definition.description}</p></>}
    <Actions>{expanded?<Button disabled={busy} onClick={onReturn}>Return to lesson</Button>:<><Button disabled={busy} onClick={()=>setOpen(v=>!v)}>{open?'Close model':'Open model'}</Button><Button disabled={busy} onClick={onExpand}>Expand model</Button></>}{task&&<Button disabled={busy} variant="quiet" onClick={onEndScenario}>Close scenario</Button>}</Actions>
    {(open||expanded)&&<Suspense fallback={<LoadingState>Loading Explorer model…</LoadingState>}><DurableModel modelRef={{kind:'lesson',...lesson,blockId:block.id}} task={task} onScenario={onScenario} disabled={busy}/></Suspense>}
  </section>;
}
type Submit=(activityId:string,answers:Record<string,string>,submissionId:string)=>Promise<SubmissionResult|undefined>;
export function SemanticBlock({block,onSubmit,busy,preview=false}:{block:Block;onSubmit:Submit;busy:boolean;preview?:boolean}){
  switch(block.type){
    case 'heading':return block.level===2?<h3>{block.text}</h3>:<h4>{block.text}</h4>;
    case 'text':return <p className="px-study-text">{block.text}</p>;
    case 'code':return <CodeExample language={block.language} code={block.code}/>;
    case 'diagram':return <Diagram nodes={block.nodes} edges={block.edges} description={block.description}/>;
    case 'explorer':return preview?<PreviewBlock block={block}/>:<Notice>Open the model from its committed lesson.</Notice>;
    case 'quiz':return <ActivityForm key={block.id} kind="practice" activity={{id:block.id,title:'Self-check',instructions:'',questions:[block.question],passPercent:100}} busy={busy} onSubmit={onSubmit} preview={preview}/>;
    default:{const unknown:never=block;return <Notice kind="error">Unsupported lesson block: {String((unknown as Block).type)}</Notice>;}
  }
}
function StudyDocument({lesson,course,operation,run,failure,onLesson,onBack,onKnowledge,onProfile,onReview,backLabel,registerFlush,initialAnchor,savedBlockId}:{lesson:Lesson;course:CourseDetails;operation:LearningOperation|null;run:LearningRun;failure?:string;onLesson:(ref:LessonRef,course:CourseDetails)=>void;onBack:()=>void;onKnowledge:()=>void;onProfile:()=>void;onReview:()=>void;backLabel?:string;registerFlush:(flush:(()=>Promise<boolean>)|null)=>void;initialAnchor?:Anchor;savedBlockId:string}){
  const [progress,setProgress]=useState(lesson.progress);
  const [history,setHistory]=useState<Attempt[]>();
  const [historyNext,setHistoryNext]=useState<number|null>(null);
  const [historyOpen,setHistoryOpen]=useState(false);
  const [outline,setOutline]=useState('');
  const [focusMode,setFocusMode]=useState(false);
  const [expandedModel,setExpandedModel]=useState<string>();
  const [activeScenario,setActiveScenario]=useState<string>();
  const returnBlock=useRef<string|undefined>(undefined);
  const busy=operation!==null;
  const blocks=lesson.blocks;
  const ordered=course.modules.flatMap(m=>m.lessons);
  const lessonIndex=ordered.findIndex(l=>l.id===lesson.lessonId);
  const ref:LessonRef={courseId:lesson.courseId,revisionId:lesson.revisionId,lessonId:lesson.lessonId};
  const anchorNodes=useRef(new Map<string,HTMLElement>());
  const lastSaved=useRef(savedBlockId);
  const pendingAnchor=useRef(initialAnchor?.blockId??lesson.anchor?.blockId??blocks[0]?.id??'');
  const explicitJump=useRef(false);
  const saving=useRef(false);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const mounted=useRef(true);
  const busyRef=useRef(busy);
  busyRef.current=busy;
  const flush=useCallback(async()=>{
    clearTimeout(timer.current);
    const blockId=pendingAnchor.current;
    if(!blockId||blockId===lastSaved.current)return true;
    if(saving.current||busyRef.current)return false;
    saving.current=true;
    try{const receipt=await run('learning-anchor',()=>window.praxis.saveAnchor(ref,blockId));if(receipt){lastSaved.current=receipt.blockId;return true;}return false;}
    finally{saving.current=false;}
  },[run,lesson.courseId,lesson.revisionId,lesson.lessonId]);
  useEffect(()=>{mounted.current=true;registerFlush(flush);return()=>{mounted.current=false;clearTimeout(timer.current);registerFlush(null);};},[flush,registerFlush]);
  const jump=(id:string,focus=false)=>{
    const node=anchorNodes.current.get(id);if(!node)return;
    explicitJump.current=true;node.scrollIntoView({block:'start',behavior:'instant'});if(focus)node.focus({preventScroll:true});
    pendingAnchor.current=id;setOutline(id);
  };
  useLayoutEffect(()=>{
    const id=initialAnchor?.blockId??lesson.anchor?.blockId??blocks[0]?.id;
    if(id&&anchorNodes.current.has(id)){if(initialAnchor||lesson.anchor)jump(id);else {pendingAnchor.current=id;setOutline(id);window.scrollTo(0,0);}}
    else{window.scrollTo(0,0);pendingAnchor.current=blocks[0]?.id??'';}
  },[]);
  useLayoutEffect(()=>{const id=expandedModel??returnBlock.current;if(id){jump(id,true);returnBlock.current=undefined;}},[expandedModel]);
  const expandModel=async(id:string,taskId?:string)=>{
    if(!blocks.some(b=>b.id===id&&b.type==='explorer'))return;
    pendingAnchor.current=id;setOutline(id);
    if(await flush()){setActiveScenario(taskId);setExpandedModel(id);}
  };
  const returnToLesson=()=>{returnBlock.current=expandedModel;setExpandedModel(undefined);};
  useEffect(()=>{
    // Debounce real scroll events; no persistent observer/polling while idle.
    const saveVisible=()=>{
      if(!mounted.current||expandedModel)return;
      if(explicitJump.current){explicitJump.current=false;return;}
      const threshold=window.innerHeight*.32;
      let chosen=blocks[0]?.id??'';
      // Authored order is also DOM order; binary-search the current anchor.
      let lo=0,hi=blocks.length-1;
      while(lo<=hi){const mid=(lo+hi)>>1;const node=anchorNodes.current.get(blocks[mid].id);
        if(node&&node.getBoundingClientRect().top<=threshold){chosen=blocks[mid].id;lo=mid+1;}else hi=mid-1;}
      if(chosen){pendingAnchor.current=chosen;setOutline(chosen);}
      void flush();
    };
    const scroll=()=>{clearTimeout(timer.current);timer.current=setTimeout(saveVisible,650);};
    window.addEventListener('scroll',scroll,{passive:true});
    return()=>{window.removeEventListener('scroll',scroll);clearTimeout(timer.current);};
  },[flush,blocks,expandedModel]);
  const submit:Submit=async(activityId,answers,submissionId)=>{
    clearTimeout(timer.current);
    return run('learning-write',async()=>{
      const payload:Submission={...ref,activityId,answers,submissionId};
      const receipt=await window.praxis.submitActivity(payload);
      setProgress(receipt.progress);
      if(historyOpen){setHistoryOpen(false);setHistory(undefined);setHistoryNext(null);}
      return receipt;
    });
  };
  const submitScenario=async(input:ExplorerScenarioSubmission)=>{
    clearTimeout(timer.current);
    return run('learning-write',async()=>{
      const receipt=await window.praxis.submitExplorerScenario(input);
      setProgress(receipt.progress);if(historyOpen){setHistoryOpen(false);setHistory(undefined);setHistoryNext(null);}
      return receipt;
    });
  };
  const loadHistory=(offset=0)=>void run('learning-read',async()=>{
    const page=await window.praxis.listAttempts(ref,offset,20);setHistory(prev=>offset===0?page.items:[...(prev??[]),...page.items]);setHistoryNext(page.nextOffset);setHistoryOpen(true);
  });
  const changeLesson=async(id:string)=>{if(id===lesson.lessonId)return;if(await flush())onLesson({...ref,lessonId:id},course);};
  const core=lesson.tasks.filter(t=>t.kind==='core'),advanced=lesson.tasks.filter(t=>t.kind==='advanced');
  const allOutline=blocks.map((b,i)=>({value:b.id,label:(i+1)+'. '+(b.type==='heading'?b.text:b.type==='code'?'Code · '+b.language:b.type==='diagram'?'Diagram · '+b.description:b.type==='quiz'?'Self-check · '+b.question.prompt:b.type==='explorer'?'Explorer · '+b.definition.title:b.text).slice(0,120)}));
  const selected=allOutline.some(o=>o.value===outline)?outline:allOutline[0]?.value??'';
  return <><PageHeading title={lesson.title} eyebrow={course.title} motif="dots" focused/><Content focused={!expandedModel} stationary>
    {!expandedModel&&<Actions><Button disabled={busy} onClick={()=>void (async()=>{if(await flush())onBack();})()}>{backLabel??'Back to library'}</Button><Button disabled={busy||lessonIndex<=0} onClick={()=>void changeLesson(ordered[lessonIndex-1].id)}>Previous lesson</Button><Button disabled={busy||lessonIndex<0||lessonIndex>=ordered.length-1} onClick={()=>void changeLesson(ordered[lessonIndex+1].id)}>Next lesson</Button><Button variant="quiet" aria-pressed={focusMode} onClick={()=>setFocusMode(v=>!v)}>{focusMode?'Show study controls':'Focus reading'}</Button><Button variant="quiet" disabled={busy} onClick={onKnowledge}>Consult knowledge</Button></Actions>}
    {failure&&<div className="px-study-stack"><Notice kind="error">{failure}</Notice></div>}
    {!focusMode&&!expandedModel&&<Panel title="Overview"><div className="px-study-task-heading"><CompletionLabel completed={progress.completed} fullCompletion={progress.fullCompletion}/><span className="px-study-meta">Lesson {lessonIndex+1} of {ordered.length}</span></div><ul className="px-objectives">{lesson.objectives.map(o=><li key={o.id}>{o.text}</li>)}</ul>
      <dl className="px-study-metrics"><div><dt>Core Tasks</dt><dd>{progress.coreSucceeded.length}/{core.length}</dd></div>{advanced.length>0&&<div><dt>Advanced Tasks</dt><dd>{progress.advancedSucceeded.length}/{advanced.length}</dd></div>}</dl>
      <div className="px-study-stack"><Select label="Lesson" value={lesson.lessonId} disabled={busy} options={ordered.map(l=>({value:l.id,label:l.title}))} onChange={e=>void changeLesson(e.currentTarget.value)}/>{allOutline.length>0&&<Select label="Reading outline" value={selected} disabled={busy} options={allOutline} onChange={e=>{jump(e.currentTarget.value,true);void flush();}}/>}</div>
    </Panel>}
    <article aria-label="Lesson content" className="px-study-document">{blocks.map(block=><section className="px-study-block" hidden={!!expandedModel&&expandedModel!==block.id} data-block-id={block.id} key={block.id} ref={node=>{if(node)anchorNodes.current.set(block.id,node);else anchorNodes.current.delete(block.id);}} tabIndex={-1}>{block.type==='explorer'?<InlineExplorer block={block} lesson={ref} expanded={expandedModel===block.id} busy={busy} onExpand={()=>void expandModel(block.id)} onReturn={returnToLesson} task={lesson.tasks.find(t=>t.id===activeScenario&&t.scenario?.blockId===block.id)} onScenario={submitScenario} onEndScenario={()=>setActiveScenario(undefined)}/>:<SemanticBlock block={block} onSubmit={submit} busy={busy}/>}</section>)}</article>
    <div className="px-study-stack" hidden={focusMode||!!expandedModel}><Panel title="Core Tasks">{core.map(t=><ActivityForm key={t.id} kind="core" activity={t} succeeded={progress.coreSucceeded.includes(t.id)} busy={busy} onSubmit={submit} onScenarioStart={t.scenario?()=>void expandModel(t.scenario!.blockId,t.id):undefined}/>)}</Panel>
    {advanced.length>0&&<Panel title="Advanced Tasks">{advanced.map(t=><ActivityForm key={t.id} kind="advanced" activity={t} succeeded={progress.advancedSucceeded.includes(t.id)} busy={busy} onSubmit={submit} onScenarioStart={t.scenario?()=>void expandModel(t.scenario!.blockId,t.id):undefined}/>)}</Panel>}
    <Panel title="Final Assessment"><ActivityForm kind="final" activity={lesson.finalAssessment} succeeded={progress.finalPassed} eligible={progress.finalEligible} busy={busy} onSubmit={submit}/></Panel>
    <Panel title="Results"><CompletionLabel completed={progress.completed} fullCompletion={progress.fullCompletion}/>{progress.completed?<p>{progress.fullCompletion?'All required and advanced objectives are satisfied.':'Required objectives satisfied. Optional advanced tasks remain.'}</p>:<p>{progress.finalEligible?'Pass the Final Assessment to complete the lesson.':'Complete the Core Tasks before the Final Assessment.'}</p>}
      <Actions><Button disabled={busy} onClick={onProfile}>View profile</Button><Button disabled={busy} onClick={onReview}>Open review queue</Button><Button disabled={busy} onClick={()=>historyOpen?setHistoryOpen(false):loadHistory()}>{historyOpen?'Hide attempt history':'Attempt history'}</Button></Actions>
      {historyOpen&&<div className="px-study-stack">{!history?<LoadingState>Loading attempts…</LoadingState>:history.length===0?<p>No attempts yet.</p>:history.map(a=><Disclosure key={a.id} label={(a.kind==='final'?'Final Assessment':a.kind==='practice'?'Self-check':a.kind==='core'?'Core Task':'Advanced Task')+' · '+(a.passed?'Passed':'Not passed')+' · '+Math.round(a.percent*10)/10+'% · '+new Date(a.submittedAt).toLocaleString()} defer><AttemptResult attempt={a}/></Disclosure>)}{historyNext!==null&&<Actions><Button disabled={busy} onClick={()=>loadHistory(historyNext)}>Load more attempts</Button></Actions>}</div>}
    </Panel></div>
  </Content></>;
}
export default function ReaderView({target,initialAnchor,curriculum,run,operation,failure,onLesson,onBack,onKnowledge,onProfile,onReview,backLabel,registerFlush}:{target:LessonRef;initialAnchor?:Anchor;curriculum?:CourseDetails;run:LearningRun;operation:LearningOperation|null;failure?:string;onLesson:(ref:LessonRef,course:CourseDetails)=>void;onBack:()=>void;onKnowledge:()=>void;onProfile:()=>void;onReview:()=>void;backLabel?:string;registerFlush:(flush:(()=>Promise<boolean>)|null)=>void}){
  const [data,setData]=useState<{lesson:Lesson;course:CourseDetails;savedBlockId:string}>();
  const load=()=>void run('learning-open',async()=>{
    setData(undefined);
    const lesson=await window.praxis.getLesson(target);
    const course=curriculum?.id===target.courseId&&curriculum.revisionId===target.revisionId?curriculum:await window.praxis.getCourse(target.courseId,target.revisionId);
    // One foreground operation: the view becomes actionable after the real resume receipt.
    const blockId=initialAnchor?.blockId??lesson.anchor?.blockId??lesson.blocks[0]?.id;
    const savedBlockId=blockId?(await window.praxis.saveAnchor(target,blockId)).blockId:'';
    setData({lesson,course,savedBlockId});
  });
  useEffect(()=>{load();},[]);
  if(!data)return <><PageHeading title="Reader" focused/><Content focused stationary>{failure?<><Notice kind="error">{failure}</Notice><Actions><Button onClick={load}>Retry</Button><Button onClick={onBack}>{backLabel??'Back to library'}</Button></Actions></>:<LoadingState>Loading lesson…</LoadingState>}</Content></>;
  return <StudyDocument {...data} initialAnchor={initialAnchor} run={run} operation={operation} failure={failure} onLesson={onLesson} onBack={onBack} onKnowledge={onKnowledge} onProfile={onProfile} onReview={onReview} backLabel={backLabel} registerFlush={registerFlush}/>;
}
