import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { CourseCapabilities,SearchLocator } from '../../shared/content.ts';
import type { EditorTarget } from '../content/editor.tsx';
import { DraftList } from '../content/draft-list.tsx';
import { ResourceOrganization, CollectionBrowser } from '../content/organization.tsx';
import type { CourseSummary, CourseDetails, ImportResult, LessonRef } from '../../shared/learning.ts';
import { Actions, Button, CompletionLabel, ConfirmDialog, Content, Disclosure, EmptyState, LoadingState, Notice, PageHeading, Panel, Select } from '../ui/index.tsx';
import type { LearningRun, LearningOperation } from './operations.ts';
import './learning.css';

const importMessages:Record<ImportResult['status'],string>={imported:'Course imported.',duplicate:'This course revision is already installed.',conflict:'Course conflicts with an installed revision.',rejected:'Course could not be imported.',cancelled:'Import cancelled.','update-available':'A new revision is installed and available to activate.'};
export default function LibraryView({run,operation,failure,onLesson,cancelImport,onEditor,onOpen,initialCourse,onReturn,onPaths,onExplorer}:{run:LearningRun;onEditor:(target:EditorTarget)=>void;onOpen:(r:SearchLocator)=>void;initialCourse?:{courseId:string;revisionId:string};onReturn?:()=>void;onPaths:()=>void;onExplorer:()=>void;operation:LearningOperation|null;failure?:string;cancelImport?:ReactNode;onLesson:(ref:LessonRef,course:CourseDetails)=>void}){
  const [items,setItems]=useState<CourseSummary[]>();
  const [next,setNext]=useState<number|null>(null);
  const [capabilities,setCapabilities]=useState<CourseCapabilities>();
  const [fork,setFork]=useState(false);
  const [organize,setOrganize]=useState(false);
  const [exportMessage,setExportMessage]=useState('');
  const [detail,setDetail]=useState<CourseDetails|null>(null);
  const [receipt,setReceipt]=useState<ImportResult|null>(null);
  const [revision,setRevision]=useState('');
  const [activate,setActivate]=useState(false);
  const busy=operation!==null;
  const refresh=async(offset=0)=>{
    const page=await window.praxis.listCourses(offset,30);
    setItems(prev=>offset===0?page.items:[...(prev??[]),...page.items]);setNext(page.nextOffset);
  };
  const load=()=>void run('learning-read',()=>refresh());
  useEffect(()=>{if(initialCourse)void run('content-read',async()=>{const d=await window.praxis.getCourse(initialCourse.courseId,initialCourse.revisionId);setDetail(d);setRevision(d.revisionId);});else load();},[]);
  const open=(course:CourseSummary)=>void run('learning-read',async()=>{
    setCapabilities(undefined);setOrganize(false);setExportMessage('');const d=await window.praxis.getCourse(course.id,course.revisionId);setDetail(d);setRevision(d.revisionId);window.scrollTo(0,0);
  });
  const importCourse=()=>void run('learning-import',async()=>{
    setReceipt(null);const result=await window.praxis.importCourse();setReceipt(result);
    if(result.status==='imported'||result.status==='duplicate'||result.status==='update-available')await refresh();
  });
  const back=()=>{setCapabilities(undefined);setOrganize(false);setDetail(null);setReceipt(null);load();window.scrollTo(0,0);};
  const activateRevision=()=>{if(!detail||revision===detail.revisionId)return;setActivate(false);void run('learning-write',async()=>{
    const updated=await window.praxis.activateRevision(detail.id,revision);setDetail(updated);setRevision(updated.revisionId);await refresh();
  });};
  if(detail)return <><PageHeading title={detail.title} description={detail.summary} motif="grid"/><Content stationary>
    <Actions><Button onClick={back} disabled={busy}>Back to library</Button>{onReturn&&<Button disabled={busy} onClick={onReturn}>Return to profile</Button>}</Actions>
    {failure&&<Notice kind="error">{failure}</Notice>}
    <Panel title="Authoring & export"><Actions>{!capabilities?<Button disabled={busy} onClick={()=>void run('content-read',async()=>setCapabilities(await window.praxis.getCourseCapabilities(detail.id)))}>Course actions</Button>:<>{capabilities.editable&&detail.revisionId===capabilities.latestRevisionId&&<Button disabled={busy} onClick={()=>onEditor({courseId:detail.id,revisionId:detail.revisionId})}>Edit course</Button>}{capabilities.forkable&&<Button disabled={busy} onClick={()=>setFork(true)}>Fork course</Button>}{capabilities.exportable&&<Button disabled={busy} onClick={()=>void run('content-export',async()=>{const r=await window.praxis.exportCourse(detail.id,detail.revisionId);setExportMessage(r.status==='exported'?'Exported: '+(r.path??'Selected file'):'Export cancelled.');})}>Export course</Button>}</>}</Actions>{capabilities&&<p>{capabilities.origin==='personal'?'Personal course':'Imported · read-only'}{detail.revisionId!==capabilities.latestRevisionId?' · Earlier revision':''}</p>}{exportMessage&&<Notice>{exportMessage}</Notice>}<ConfirmDialog open={fork} title="Fork this course?" confirmLabel="Fork course" onDismiss={()=>setFork(false)} onConfirm={()=>{setFork(false);onEditor({courseId:detail.id,revisionId:detail.revisionId,fork:true});}}>Create a separate editable course where its license permits adaptation. Existing course and learning history are preserved.</ConfirmDialog></Panel>
    <Panel title="Course overview"><p>{detail.author} · {detail.language} · {detail.license} · Version {detail.version}</p>
      <dl className="px-study-metrics"><div><dt>Completed</dt><dd>{detail.completedCount} / {detail.lessonCount}</dd></div><div><dt>Full Completion</dt><dd>{detail.fullCompletionCount} / {detail.lessonCount}</dd></div></dl>
      {detail.revisions.length>1&&<Disclosure label="Installed revisions"><div className="px-study-stack"><Select label="Course revision" value={revision} disabled={busy} options={detail.revisions.map(r=>({value:r.revisionId,label:'Version '+r.version+' · '+r.revisionId+(r.revisionId===detail.revisionId?' (active)':'')}))} onChange={e=>setRevision(e.currentTarget.value)}/><Actions><Button disabled={busy||revision===detail.revisionId} onClick={()=>setActivate(true)}>Activate revision</Button></Actions></div></Disclosure>}
      {!detail.available&&<Notice kind="error">This course revision is unavailable. Reconnect or restore its files.</Notice>}
    </Panel>
    <Panel title="Curriculum">{detail.modules.map(module=><section className="px-course-module" key={module.id}><h4>{module.title}</h4><ol className="px-study-list">{module.lessons.map(lesson=><li key={lesson.id}><Button className="px-study-row" variant="quiet" disabled={busy||!detail.available} onClick={()=>onLesson({courseId:detail.id,revisionId:detail.revisionId,lessonId:lesson.id},detail)}>{lesson.title}</Button><CompletionLabel completed={lesson.progress.completed} fullCompletion={lesson.progress.fullCompletion}/></li>)}</ol></section>)}</Panel>
    <Actions><Button variant="quiet" disabled={busy} onClick={()=>setOrganize(v=>!v)}>{organize?'Hide organization':'Organize course'}</Button></Actions>{organize&&<ResourceOrganization resource={{kind:'course',courseId:detail.id,revisionId:detail.revisionId}} run={run} operation={operation}/>}
    <ConfirmDialog open={activate} title="Activate course revision?" confirmLabel="Activate revision" onDismiss={()=>setActivate(false)} onConfirm={activateRevision}>Progress and attempts remain associated with their original revision. The selected revision has its own study state.</ConfirmDialog>
  </Content></>;
  return <><PageHeading title="Library" motif="grid"/><Content stationary>
    <Actions><Button variant="primary" busy={operation==='learning-import'} disabled={busy&&operation!=='learning-import'} onClick={importCourse}>Import course</Button>{cancelImport}<Button disabled={busy} onClick={onPaths}>Learning paths</Button><Button disabled={busy} onClick={onExplorer}>Open Explorer</Button>{onReturn&&<Button disabled={busy} onClick={onReturn}>Return to profile</Button>}</Actions>
    {failure&&<Notice kind="error">{failure}</Notice>}
    <DraftList run={run} operation={operation} failure={failure} onOpen={onEditor}/>
    <Disclosure label="Collections & favorites" defer><CollectionBrowser run={run} operation={operation} onOpen={onOpen}/></Disclosure>
    {receipt&&<div className="px-study-stack"><Notice kind={receipt.status==='imported'?'success':receipt.status==='rejected'||receipt.status==='conflict'?'error':'info'}>{importMessages[receipt.status]}{receipt.course?' '+receipt.course.title:''}</Notice>{receipt.diagnostics.length>0&&<Disclosure label="Import diagnostics"><ul>{receipt.diagnostics.map((d,i)=><li key={i}>{d}</li>)}</ul></Disclosure>}</div>}
    {!items?(failure?<Actions><Button onClick={load}>Retry</Button></Actions>:<LoadingState>Loading courses…</LoadingState>):items.length===0?<EmptyState/>:
      <Panel title="Installed courses"><ul className="px-course-list">{items.map(course=><li key={course.id}>
        <Button className="px-study-row" variant="quiet" disabled={busy} onClick={()=>open(course)}>{course.title}</Button>
        <p>{course.summary}</p><span className="px-study-meta">{course.completedCount}/{course.lessonCount} completed · Version {course.version}{!course.available?' · Unavailable':''}</span>
      </li>)}</ul>{next!==null&&<Actions><Button busy={operation==='learning-read'} disabled={busy&&operation!=='learning-read'} onClick={()=>void run('learning-read',()=>refresh(next))}>Load more courses</Button></Actions>}</Panel>}
  </Content></>;
}
