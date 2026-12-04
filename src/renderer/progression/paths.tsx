import { useCallback, useEffect, useRef, useState } from 'react';
import type { LearningPath, PathInput, PathResource, PathStep } from '../../shared/progression.ts';
import type { SearchHit, SearchQuery, SearchResult } from '../../shared/content.ts';
import type { Page } from '../../shared/learning.ts';
import { Actions, Button, ConfirmDialog, Disclosure, EmptyState, LoadingState, Notice, Panel, Select, Switch, TextArea, TextField } from '../ui/index.tsx';
import { resourceId, resourceLocator } from './presentation.tsx';
import type { ProfileRoute, ProgressionProps } from './profile.tsx';

type Guard=(flush:(()=>Promise<boolean>)|null)=>void;
type Editor={original?:LearningPath;input:PathInput;labels:Record<string,string>};
const originalInput=(path:LearningPath):PathInput=>({title:path.title,goal:path.goal,steps:path.steps.map(({id,resource,optional,prerequisites})=>({id,resource,optional,prerequisites:[...prerequisites]}))});
const editPath=(path?:LearningPath):Editor=>path?{original:path,input:originalInput(path),labels:Object.fromEntries(path.steps.map(s=>[s.id,s.label]))}:{input:{title:'',goal:'',steps:[]},labels:{}};
const hitResource=(hit:SearchHit):PathResource=>hit.locator.kind==='lesson'?{kind:'lesson',courseId:hit.locator.courseId,revisionId:hit.locator.revisionId,lessonId:hit.locator.lessonId}:hit.locator;

function ResourceFinder({run,operation,onAdd}:{onAdd:(resource:PathResource,label:string)=>void}&Pick<ProgressionProps,'run'|'operation'>){
  const [query,setQuery]=useState(''),[kind,setKind]=useState(''),[result,setResult]=useState<SearchResult>(),[submitted,setSubmitted]=useState<SearchQuery>(),[offset,setOffset]=useState(0);
  const busy=operation!==null;
  const load=(q:SearchQuery,o=0)=>void run('content-read',async()=>{const p=await window.praxis.searchContent({...q,offset:o,limit:20});setResult(p);setSubmitted(q);setOffset(o);});
  const search=()=>{if(query.trim())load({query:query.trim(),kind:kind?kind as SearchQuery['kind']:undefined});};
  // Keep the search page bounded and deduplicate block hits referring to one lesson.
  const seen=new Set<string>();const hits=result?.items.filter(h=>{const key=JSON.stringify(hitResource(h));if(seen.has(key))return false;seen.add(key);return true;});
  return <div className="px-progression-form"><TextField label="Find path resources" type="search" value={query} maxLength={200} disabled={busy} onChange={e=>setQuery(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Enter'&&!busy)search();}}/><Select label="Resource type" value={kind} disabled={busy} onChange={e=>setKind(e.currentTarget.value)} options={[{value:'',label:'All resources'},{value:'course',label:'Courses'},{value:'lesson',label:'Lessons'},{value:'concept',label:'Concepts'}]}/><Actions><Button disabled={busy||!query.trim()} onClick={search}>Search path resources</Button></Actions>
    {result&&<>{!result.complete&&<Notice>Search index is incomplete. Some resources may not appear.</Notice>}{hits?.length===0?<p>No matching resources.</p>:<ul className="px-progression-list">{hits?.map(h=><li key={JSON.stringify(hitResource(h))}><strong>{h.title}</strong><p className="px-progression-meta">{h.locator.kind}{!h.available?' · Unavailable':''}</p><Actions><Button disabled={busy||!h.available} onClick={()=>onAdd(hitResource(h),h.title)}>Add {h.title}</Button></Actions></li>)}</ul>}<Actions>{offset>0&&submitted&&<Button disabled={busy} onClick={()=>load(submitted,Math.max(0,offset-20))}>Previous resources</Button>}{result.nextOffset!==null&&submitted&&<Button disabled={busy} onClick={()=>load(submitted,result.nextOffset!)}>Next resources</Button>}</Actions></>}
  </div>;
}
function PathEditor({editor,run,operation,onSaved,onCancel,registerFlush}:{editor:Editor;onSaved:(path:LearningPath)=>void;onCancel:()=>void;registerFlush:Guard}&Pick<ProgressionProps,'run'|'operation'>){
  const [input,setInput]=useState(editor.input),[labels,setLabels]=useState(editor.labels),[confirm,setConfirm]=useState(false),[guardMessage,setGuardMessage]=useState('');
  const busy=operation!==null;
  const initial=useRef(JSON.stringify(editor.input)),dirty=useRef(false);
  dirty.current=JSON.stringify(input)!==initial.current;
  const guard=useCallback(async()=>{if(!dirty.current)return true;setGuardMessage('Save or discard this learning path before leaving.');return false;},[]);
  useEffect(()=>{registerFlush(guard);const unload=(e:BeforeUnloadEvent)=>{if(dirty.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',unload);return()=>{registerFlush(null);window.removeEventListener('beforeunload',unload);};},[guard,registerFlush]);
  const patch=(change:Partial<PathInput>)=>{setInput(p=>({...p,...change}));setGuardMessage('');};
  const replaceStep=(id:string,update:Partial<PathStep>)=>setInput(p=>({...p,steps:p.steps.map(s=>s.id===id?{...s,...update}:s)}));
  const move=(index:number,delta:number)=>setInput(p=>{const steps=[...p.steps],other=index+delta;if(other<0||other>=steps.length)return p;[steps[index],steps[other]]=[steps[other],steps[index]];return {...p,steps};});
  const remove=(id:string)=>setInput(p=>({...p,steps:p.steps.filter(s=>s.id!==id).map(s=>({...s,prerequisites:s.prerequisites.filter(v=>v!==id)}))}));
  const add=(resource:PathResource,label:string)=>{if(input.steps.length>=64){setGuardMessage('A learning path supports up to 64 resources.');return;}const id='step-'+crypto.randomUUID();setLabels(p=>({...p,[id]:label}));setInput(p=>({...p,steps:[...p.steps,{id,resource,optional:false,prerequisites:[]}]}));};
  const save=()=>void run('progression-write',async()=>{
    const path=await window.praxis.saveLearningPath({title:input.title.trim(),goal:input.goal.trim(),steps:input.steps},editor.original?{id:editor.original.id,version:editor.original.version}:undefined);
    dirty.current=false;onSaved(path);
  });
  const discard=()=>{dirty.current=false;setConfirm(false);onCancel();};
  const label=(step:PathStep)=>labels[step.id]??resourceId(step.resource);
  return <><Panel title={editor.original?'Edit learning path':'New learning path'}><div className="px-progression-form"><TextField label="Path title" value={input.title} disabled={busy} maxLength={200} onChange={e=>patch({title:e.currentTarget.value})}/><TextArea label="Learning goal" value={input.goal} disabled={busy} rows={3} maxLength={2000} onChange={e=>patch({goal:e.currentTarget.value})}/>
    <Actions><Button variant="primary" disabled={busy||!input.title.trim()} onClick={save}>Save learning path</Button><Button disabled={busy} onClick={()=>dirty.current?setConfirm(true):discard()}>Cancel editing</Button></Actions>{guardMessage&&<Notice>{guardMessage}</Notice>}
    <p className="px-progression-meta">An optional plan referring to existing resources, not a copy of their content. Prerequisites are advisory.</p></div></Panel>
    <Panel title="Ordered resources">{input.steps.length===0?<p>No resources added.</p>:<ol className="px-progression-list">{input.steps.map((step,i)=><li key={step.id} aria-label={'Step '+(i+1)+': '+label(step)}><div className="px-progression-row"><strong>{i+1}. {label(step)}</strong><span>{step.resource.kind}</span></div><p className="px-progression-identity">{resourceId(step.resource)}</p><Actions><Button disabled={busy||i===0} onClick={()=>move(i,-1)}>Move up</Button><Button disabled={busy||i===input.steps.length-1} onClick={()=>move(i,1)}>Move down</Button><Button variant="quiet" disabled={busy} onClick={()=>remove(step.id)}>Remove step</Button></Actions><Disclosure label="Step options"><div className="px-progression-stack"><Switch label="Optional resource" checked={step.optional} disabled={busy} onChange={v=>replaceStep(step.id,{optional:v})}/>
      {step.prerequisites.length>0&&<ul className="px-progression-list">{step.prerequisites.map(id=><li key={id}><span>Recommended before: {labels[id]??id}</span><Actions><Button variant="quiet" disabled={busy} onClick={()=>replaceStep(step.id,{prerequisites:step.prerequisites.filter(v=>v!==id)})}>Remove prerequisite</Button></Actions></li>)}</ul>}
      <Select label="Add prerequisite" value="" disabled={busy} options={[{value:'',label:'Choose earlier step'},...input.steps.slice(0,i).filter(s=>!step.prerequisites.includes(s.id)).map(s=>({value:s.id,label:label(s)}))]} onChange={e=>{const v=e.currentTarget.value;if(v)replaceStep(step.id,{prerequisites:[...step.prerequisites,v]});}}/></div></Disclosure></li>)}</ol>}</Panel>
    <Panel title="Add a resource"><ResourceFinder run={run} operation={operation} onAdd={add}/></Panel><ConfirmDialog open={confirm} title="Discard path edits?" confirmLabel="Discard edits" onDismiss={()=>setConfirm(false)} onConfirm={discard}>Unsaved changes to this plan will be lost. Learning resources and evidence will not be deleted.</ConfirmDialog></>;
}
export function PathsView({route,onRoute,run,operation,failure,onOpen,registerFlush}:{route:ProfileRoute;onRoute:(route:ProfileRoute)=>void;registerFlush:Guard}&ProgressionProps){
  const [page,setPage]=useState<Page<LearningPath>>(),[offset,setOffset]=useState(route.offset??0),[saved,setSaved]=useState<LearningPath>(),[editor,setEditor]=useState<Editor>(),[confirm,setConfirm]=useState(false),[notice,setNotice]=useState('');
  const busy=operation!==null;
  const load=async(o=0)=>{const p=await window.praxis.listLearningPaths(o,20);setPage(p);setOffset(o);};
  const refresh=(o=0)=>void run('progression-read',()=>load(o));
  const readPath=(id:string)=>void run('progression-read',async()=>setSaved(await window.praxis.getLearningPath(id)));
  useEffect(()=>{if(route.id)readPath(route.id);else refresh(route.offset??0);},[]);
  const current=saved?.id===route.id?saved:page?.items.find(p=>p.id===route.id);
  const back=()=>{setSaved(undefined);setNotice('');onRoute({section:'paths',offset});refresh(offset);};
  const open=(p:LearningPath)=>{setSaved(undefined);setNotice('');onRoute({section:'paths',id:p.id,offset});};
  const onSaved=(path:LearningPath)=>{setSaved(path);setEditor(undefined);setNotice('Learning path saved.');setPage(p=>p?{...p,items:p.items.some(v=>v.id===path.id)?p.items.map(v=>v.id===path.id?path:v):p.items}:p);onRoute({section:'paths',id:path.id,offset});};
  if(editor)return <PathEditor key={editor.original?.id??'new'} editor={editor} run={run} operation={operation} registerFlush={registerFlush} onSaved={onSaved} onCancel={()=>setEditor(undefined)}/>;
  if(current)return <><Actions><Button disabled={busy} onClick={back}>Back to learning paths</Button><Button disabled={busy} onClick={()=>setEditor(editPath(current))}>Edit learning path</Button><Button disabled={busy} variant="quiet" onClick={()=>setConfirm(true)}>Delete learning path</Button></Actions>{notice&&<Notice kind="success">{notice}</Notice>}
    <Panel title={current.title}><p>{current.goal||'No goal specified.'}</p><p className="px-progression-meta">Plan revision {current.version} · {current.steps.filter(s=>s.completed).length}/{current.steps.length} resources completed</p><p>Completion comes from learning records. Skipping an optional step does not demonstrate mastery.</p></Panel>
    <Panel title="Learning path resources">{current.steps.length===0?<EmptyState title="No resources in this path"/>:<ol className="px-progression-list">{current.steps.map((s,i)=><li key={s.id}><div className="px-progression-row"><strong>{i+1}. {s.label}</strong><span>{s.skipped?'Skipped':s.completed?'Completed':'Not completed'} · {s.optional?'Optional':'Required'}</span></div>
      {!s.available&&<Notice>Resource unavailable · {resourceId(s.resource)}</Notice>}{s.blockedBy.length>0&&<p>Recommended prerequisites not completed: {s.blockedBy.map(id=>current.steps.find(v=>v.id===id)?.label??id).join(', ')}. You can still open this resource.</p>}
      <Actions>{s.available&&<Button disabled={busy} onClick={()=>onOpen(resourceLocator(s.resource))}>Open {s.label}</Button>}{s.optional&&<Button disabled={busy} variant="quiet" onClick={()=>void run('progression-write',async()=>{const path=await window.praxis.skipPathStep(current.id,s.id,!s.skipped);setSaved(path);setNotice(s.skipped?'Optional resource restored.':'Optional resource skipped.');})}>{s.skipped?'Restore optional step':'Skip optional step'}</Button>}</Actions></li>)}</ol>}</Panel>
    <ConfirmDialog open={confirm} title="Delete learning path?" confirmLabel="Delete learning path" onDismiss={()=>setConfirm(false)} onConfirm={()=>{setConfirm(false);void run('progression-write',async()=>{await window.praxis.deleteLearningPath(current.id,current.version);setSaved(undefined);setNotice('Learning path deleted.');await load(0);onRoute({section:'paths',offset:0});});}}>Only the plan is removed. Courses, concepts and learning evidence remain.</ConfirmDialog></>;
  if(route.id&&!current)return <Panel title="Learning path"><Actions><Button disabled={busy} onClick={back}>Back to learning paths</Button>{failure&&<Button disabled={busy} onClick={()=>readPath(route.id!)}>Retry</Button>}</Actions>{!failure&&<LoadingState>Loading learning path…</LoadingState>}</Panel>;
  return <Panel title="Learning paths"><p>Set an optional learning goal and order courses, lessons or concepts. No plan is required to study.</p>{notice&&<Notice>{notice}</Notice>}<Actions><Button variant="primary" disabled={busy} onClick={()=>setEditor(editPath())}>New learning path</Button></Actions>
    {!page?failure?<Actions><Button disabled={busy} onClick={()=>refresh(offset)}>Retry</Button></Actions>:<LoadingState>Loading learning paths…</LoadingState>:page.items.length===0?<EmptyState title="No learning paths yet"/>:<ul className="px-progression-list">{page.items.map(p=><li key={p.id}><Button className="px-study-row" variant="quiet" disabled={busy} onClick={()=>open(p)}>{p.title}</Button><p>{p.goal||'No goal specified.'}</p><p className="px-progression-meta">{p.steps.filter(s=>s.completed).length}/{p.steps.length} resources completed</p></li>)}</ul>}{page&&<Actions>{offset>0&&<Button disabled={busy} onClick={()=>{onRoute({section:'paths',offset:Math.max(0,offset-20)});refresh(Math.max(0,offset-20));}}>Previous page</Button>}{page.nextOffset!==null&&<Button disabled={busy} onClick={()=>{onRoute({section:'paths',offset:page.nextOffset!});refresh(page.nextOffset!);}}>Next page</Button>}</Actions>}</Panel>;
}
