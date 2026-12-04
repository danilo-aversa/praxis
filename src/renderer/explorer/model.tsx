import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ExplorerCommand, ExplorerRef, ExplorerScenarioSubmission, ExplorerSession, ModelAction, ModelConfig, ModelDefinition, ModelFrame, ModelMetric, SearchLane } from '../../shared/explorer.ts';
import type { SubmissionResult, Task } from '../../shared/learning.ts';
import { Actions, Button, Disclosure, LoadingState, Notice, Select, TextField } from '../ui/index.tsx';
import { ReceiptSummary } from '../progression/presentation.tsx';
import { ConfigForm, integer } from './configuration.tsx';
import { Observations, Sequence, StateGraph } from './visuals.tsx';
import type { StateItem } from './visuals.tsx';
import { usePlayback } from './playback.ts';
import './explorer.css';

export const metricLabels:Record<ModelMetric,string>={'linear-comparisons':'Linear comparisons','binary-comparisons':'Binary comparisons','linear-index':'Linear result index','binary-index':'Binary result index',size:'Sequence size',removed:'Removed value','visited-count':'Visited nodes'};
const assumption:Record<ModelConfig['type'],string>={'search-comparison':'Both algorithms use the same sorted integer array. Linear and binary search return the first matching index; indices are zero-based.','stack-queue':'The sequence is capacity-bounded. Stack removes from the end (LIFO); queue removes from the front (FIFO).','graph-traversal':'Directed breadth-first traversal. Outgoing edges are considered in their declared order; already discovered nodes are not enqueued again.'};
const sequence=(values:readonly (string|number)[]):StateItem[]=>values.map((v,i)=>({id:String(i),label:String(v)}));
function Lane({label,values,lane,binary=false}:{label:string;values:number[];lane:SearchLane;binary?:boolean}){
  const visited=new Set(lane.visited);
  const items=sequence(values).map((item,i):StateItem=>({...item,state:lane.found===i?'found':lane.index===i?'current':visited.has(i)?'visited':binary&&(i<lane.low||i>lane.high)?'excluded':undefined,detail:binary&&!lane.done&&lane.found===i?'Match candidate; first match not established':undefined}));
  return <div className="px-model-section"><Sequence label={label} items={items} empty="Empty input"/><Observations items={[{label:'Comparisons',value:lane.comparisons},{label:'Result',value:lane.done?(lane.found===null?'Not found':'Index '+lane.found):'In progress'},...(binary?[{label:'Search interval',value:lane.low>lane.high?'Empty':lane.low+'–'+lane.high}]:[])]}/></div>;
}
function ModelStateView({config,frame}:{config:ModelConfig;frame:ModelFrame}){
  const state=frame.state;
  if(config.type==='search-comparison'&&state.type==='search-comparison')return <><Observations items={[{label:'Target',value:config.target},{label:'Input length',value:config.values.length}]}/><Lane label="Linear search" values={config.values} lane={state.linear}/><Lane label="Binary search" values={config.values} lane={state.binary} binary/></>;
  if(config.type==='stack-queue'&&state.type==='stack-queue'){
    const stack=config.mode==='stack';
    const items=sequence(state.values).map((item,i):StateItem=>({...item,detail:stack?(i===state.values.length-1?'Top':i===0?'Bottom':undefined):state.values.length===1?'Front / rear':i===0?'Front':i===state.values.length-1?'Rear':undefined}));
    return <><Sequence label={stack?'Stack (bottom → top)':'Queue (front → rear)'} items={items}/><Observations items={[{label:'Capacity',value:config.capacity},{label:'Size',value:state.values.length},{label:'Successful operations',value:state.operations},{label:'Last removed value',value:state.removed??'None'},{label:'State',value:state.message}]}/></>;
  }
  if(config.type==='graph-traversal'&&state.type==='graph-traversal'){
    const visited=new Set(state.visited),frontier=new Set(state.queue);
    return <><StateGraph label="Directed graph" nodes={config.nodes.map((id):StateItem=>({id,label:id,state:id===state.current?'current':visited.has(id)?'visited':frontier.has(id)?'frontier':undefined}))} edges={config.edges}/><Sequence label="Frontier queue" items={sequence(state.queue)}/><Sequence label="Visit order" items={sequence(state.visited)}/><Observations items={[{label:'Current node',value:state.current??'None'},{label:'Visited nodes',value:state.visited.length},{label:'Examined directed edges',value:state.edgeChecks},{label:'State',value:state.done?'Finished':'Ready to visit'}]}/></>;
  }
  return <Notice kind="error">Model state is incompatible with its configuration.</Notice>;
}
type WorkspaceProps={definition:ModelDefinition;config:ModelConfig;frame:ModelFrame;cursor:number;historyLength:number;maxHistory:number;busy:boolean;pending?:boolean;error?:string;preview?:boolean;onCommand:(command:ExplorerCommand)=>Promise<boolean>;scenario?:(locked:boolean)=>ReactNode};
export function ModelWorkspace({definition,config,frame,cursor,historyLength,maxHistory,busy,pending=false,error,preview=false,onCommand,scenario}:WorkspaceProps){
  const [insert,setInsert]=useState('0'),[inputError,setInputError]=useState('');
  const [inputRevision,setInputRevision]=useState(0),inputSection=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{if(inputRevision)inputSection.current?.querySelector('summary')?.focus();},[inputRevision]);
  const append=cursor<maxHistory;
  const playback=usePlayback({step:()=>onCommand({kind:'step'}),canStep:frame.canStep&&append});
  const locked=busy||playback.playing;
  const command=(action:ExplorerCommand)=>{setInputError('');void onCommand(action);};
  const add=()=>{try{command({kind:'insert',value:integer(insert,'Inserted value')});}catch(e){setInputError(String(e));}};
  return <div className="px-model" ref={playback.target} aria-label="Interactive model">
    <div className="px-model-readout"><h4>{definition.title}</h4>{definition.description&&<p>{definition.description}</p>}<p className="px-model-meta">Simplified deterministic model · operation counts are not runtime timings.</p>{preview&&<Notice>Draft preview · no session, attempt or XP is recorded.</Notice>}</div>
    <div className="px-model-section"><div ref={inputSection}><Disclosure key={inputRevision} label="Model inputs"><ConfigForm key={JSON.stringify(config)} value={config} busy={locked} onApply={async c=>{const ok=await onCommand({kind:'configure',config:c});if(ok)setInputRevision(v=>v+1);return ok;}}/></Disclosure></div>
      <Actions><Button disabled={locked||cursor===0} onClick={()=>command({kind:'back'})}>Back step</Button><Button disabled={locked||cursor>=historyLength} onClick={()=>command({kind:'forward'})}>Replay next</Button>{config.type!=='stack-queue'&&<><Button variant="primary" disabled={locked||!frame.canStep||!append} onClick={()=>command({kind:'step'})}>Step</Button>{playback.playing?<Button onClick={playback.pause}>Pause</Button>:<Button disabled={busy||!frame.canStep||!append} onClick={playback.play}>Run</Button>}<Select label="Playback speed" value={String(playback.speed)} options={[{value:'1200',label:'Slow'},{value:'600',label:'Normal'},{value:'200',label:'Fast'}]} disabled={busy} onChange={e=>playback.setSpeed(Number(e.currentTarget.value))}/></>}<Button disabled={locked} onClick={()=>command({kind:'reset'})}>Reset model</Button></Actions>
      {config.type==='stack-queue'&&<div className="px-model-controls"><TextField label="Insert value" type="number" step={1} min={-1000000} max={1000000} value={insert} disabled={locked} onChange={e=>setInsert(e.currentTarget.value)}/><Button variant="primary" disabled={locked||!frame.canInsert||!append} onClick={add}>{config.mode==='stack'?'Push':'Enqueue'}</Button><Button disabled={locked||!frame.canRemove||!append} onClick={()=>command({kind:'remove'})}>{config.mode==='stack'?'Pop':'Dequeue'}</Button></div>}
      {inputError&&<Notice kind="error">{inputError}</Notice>}{error&&<Notice kind="error">{error}</Notice>}
      <p className="px-model-meta">History position {cursor}/{historyLength} · limit {maxHistory} actions{cursor<historyLength?' · a new action replaces the later history':''} <span role="status" aria-label="Model operation status">{pending?' · Awaiting local confirmation — last confirmed state shown.':''}</span></p>
      {!append&&<Notice>History limit reached. Rewind or reset before adding actions.</Notice>}
    </div>
    <div className="px-model-section"><h4>Current observation</h4><p role="status" aria-live={playback.playing?'off':'polite'}>{frame.explanation}</p><ModelStateView config={config} frame={frame}/><Disclosure label="Model assumptions"><p>{assumption[config.type]}</p></Disclosure><Disclosure label="Model metrics (not runtime timings)"><Observations items={frame.observations.map(o=>({label:metricLabels[o.metric],value:o.value+' '+o.unit}))}/></Disclosure></div>
    {scenario&&<div className="px-model-section">{JSON.stringify(config)!==JSON.stringify(definition.config)&&<><Notice>Scenario assessment requires the original authored inputs. Restore them before submitting. Restoring resets the exploration history.</Notice><Actions><Button disabled={locked} onClick={()=>command({kind:'configure',config:definition.config})}>Restore authored inputs</Button></Actions></>}{scenario(locked)}</div>}
  </div>;
}
function ScenarioPanel({task,session,busy,onSubmit}:{task:Task;session:ExplorerSession;busy:boolean;onSubmit:(input:ExplorerScenarioSubmission)=>Promise<SubmissionResult|undefined>}){
  const [prediction,setPrediction]=useState(''),[error,setError]=useState(''),[pending,setPending]=useState(false),[result,setResult]=useState<SubmissionResult>();
  const request=useRef<{version:number;prediction:number;id:string}|undefined>(undefined);
  const resultRef=useRef<HTMLDivElement>(null);
  const scenario=task.scenario!;
  const submit=async()=>{
    if(busy||pending)return;
    setPending(true);setError('');
    try{
      const answer=integer(prediction,'Observed answer');
      if(!request.current||request.current.version!==session.version||request.current.prediction!==answer)request.current={version:session.version,prediction:answer,id:crypto.randomUUID()};
      const receipt=await onSubmit({sessionId:session.id,version:session.version,submissionId:request.current.id,activityId:task.id,prediction:answer});
      if(receipt){setResult(receipt);requestAnimationFrame(()=>resultRef.current?.focus());}
    }catch(e){setError(String(e));}finally{setPending(false);}
  };
  const criterion=result?.attempt.criteria.find(c=>c.modelObservation);
  const observed=criterion?.modelObservation;
  return <section className="px-model-form" aria-label="Explorer scenario"><h4>{task.title}</h4><p>{task.instructions}</p><p>Required observation: {metricLabels[scenario.metric]} {scenario.operator==='eq'?'=':scenario.operator==='lte'?'≤':'≥'} {scenario.value}.</p><p className="px-model-meta">Explicit observation/theory task · local, unverified assistance. Exploring, resetting and replaying alone never grant XP.</p>
    <TextField label="Observed answer" type="number" step={1} min={-1000000} max={1000000} value={prediction} disabled={busy||pending} onChange={e=>setPrediction(e.currentTarget.value)}/><Actions><Button variant="primary" busy={pending} disabled={busy||pending||!prediction.trim()} onClick={()=>void submit()}>Submit scenario</Button></Actions>{error&&<Notice kind="error">{error}</Notice>}
    {result&&<div className="px-model-form px-model-anchor" aria-label="Scenario result" ref={resultRef} tabIndex={-1}><Notice kind={result.attempt.passed?'success':'error'}>{result.attempt.passed?'Scenario passed':'Scenario not passed'} · {result.attempt.percent}%</Notice>{observed&&<Observations items={[{label:metricLabels[observed.metric],value:observed.observed??'Unavailable'},{label:'Submitted answer',value:observed.prediction},{label:'Predicate',value:observed.predicateSatisfied?'Satisfied':'Not satisfied'},{label:'Submitted session version',value:observed.sessionVersion},{label:'Recorded model actions',value:observed.steps}]}/>} {criterion&&<p>{criterion.feedback}</p>}<p className="px-model-meta">Recorded evidence: {result.evidence.length} · theory / observation, not practical code mastery.</p>{result.progression&&<ReceiptSummary receipt={result.progression} replayed={result.replayed}/>}</div>}
  </section>;
}
export function DurableModel({modelRef,task,onScenario,disabled=false}:{modelRef:ExplorerRef;task?:Task;onScenario?:(input:ExplorerScenarioSubmission)=>Promise<SubmissionResult|undefined>;disabled?:boolean}){
  const [session,setSession]=useState<ExplorerSession>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const current=useRef<ExplorerSession|undefined>(undefined),mounted=useRef(true),gate=useRef(false);
  const load=async()=>{if(gate.current)return;gate.current=true;setBusy(true);setError('');try{const next=await window.praxis.openExplorer(modelRef);if(mounted.current){current.current=next;setSession(next);}}catch(e){if(mounted.current)setError(String(e));}finally{gate.current=false;if(mounted.current)setBusy(false);}};
  useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;};},[]);
  const command=async(action:ExplorerCommand)=>{if(gate.current||disabled||!current.current?.available||current.current.status!=='ready')return false;gate.current=true;setBusy(true);setError('');const prev=current.current;
    try{const next=await window.praxis.commandExplorer(prev.id,prev.version,action);if(mounted.current){current.current=next;setSession(next);}return next.available&&next.status==='ready';}
    catch(e){if(mounted.current){setError(String(e));try{const actual=await window.praxis.getExplorerSession(prev.id);if(mounted.current){current.current=actual;setSession(actual);}}catch{}}return false;}
    finally{gate.current=false;if(mounted.current)setBusy(false);}
  };
  const submit=async(input:ExplorerScenarioSubmission)=>{if(gate.current||disabled||!onScenario)return undefined;gate.current=true;setBusy(true);setError('');try{return await onScenario(input);}catch(e){if(mounted.current)setError(String(e));return undefined;}finally{gate.current=false;if(mounted.current)setBusy(false);}};
  if(!session)return error?<div className="px-model"><Notice kind="error">Explorer unavailable: {error}</Notice><Actions><Button disabled={busy} onClick={()=>void load()}>Retry model</Button></Actions></div>:<LoadingState>Opening model…</LoadingState>;
  if(!session.available||session.status!=='ready')return <div className="px-model"><Notice kind="error">Model {session.status}. The previous session and evidence are retained; no transition or assessment is available.</Notice><Actions><Button disabled={busy} onClick={()=>void load()}>Retry model</Button></Actions></div>;
  return <ModelWorkspace definition={session.definition} config={session.config} frame={session.frame} cursor={session.cursor} historyLength={session.historyLength} maxHistory={session.maxHistory} busy={busy||disabled} pending={busy} error={error} onCommand={command} scenario={task&&onScenario?locked=><ScenarioPanel key={task.id} task={task} session={session} busy={locked} onSubmit={submit}/>:undefined}/>;
}
export function PreviewModel({definition}:{definition:ModelDefinition}){
  const [config,setConfig]=useState(definition.config),[actions,setActions]=useState<ModelAction[]>([]),[cursor,setCursor]=useState(0),[frame,setFrame]=useState<ModelFrame>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const alive=useRef(true),gate=useRef(false);
  const update=async(nextConfig:ModelConfig,nextActions:ModelAction[],nextCursor:number)=>{
    if(gate.current)return false;gate.current=true;setBusy(true);setError('');
    try{const next=await window.praxis.previewExplorer({...definition,config:nextConfig},nextActions.slice(0,nextCursor));if(alive.current){setConfig(nextConfig);setActions(nextActions);setCursor(nextCursor);setFrame(next);}return true;}
    catch(e){if(alive.current)setError(String(e));return false;}finally{gate.current=false;if(alive.current)setBusy(false);}
  };
  useEffect(()=>{alive.current=true;void update(definition.config,[],0);return()=>{alive.current=false;};},[]);
  const command=(action:ExplorerCommand)=>{
    if(action.kind==='configure')return update(action.config,[],0);
    if(action.kind==='reset')return update(config,[],0);
    if(action.kind==='back')return update(config,actions,Math.max(0,cursor-1));
    if(action.kind==='forward')return update(config,actions,Math.min(actions.length,cursor+1));
    if(cursor>=128)return Promise.resolve(false);
    return update(config,[...actions.slice(0,cursor),action],cursor+1);
  };
  return frame?<ModelWorkspace definition={definition} config={config} frame={frame} cursor={cursor} historyLength={actions.length} maxHistory={128} busy={busy} pending={busy} error={error} preview onCommand={command}/>:error?<div className="px-model"><Notice kind="error">Preview unavailable: {error}</Notice><Actions><Button disabled={busy} onClick={()=>void update(definition.config,[],0)}>Retry preview</Button></Actions></div>:<LoadingState>Validating model preview…</LoadingState>;
}
