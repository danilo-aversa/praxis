import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuthoredLesson, CourseOutline, Draft, CommitReceipt, ValidationReceipt } from '../../shared/content.ts';
import { Actions, Button, ConfirmDialog, Content, EmptyState, LoadingState, Notice, PageHeading, Panel, Select, TextArea, TextField } from '../ui/index.tsx';
import { LessonEditor, move, newId, Reorder } from './lesson-editor.tsx';
import type { Run, Operation } from '../storage-location.tsx';
import './content.css';
export type EditorTarget={draftId?:string;lessonId?:string;courseId?:string;revisionId?:string;fork?:boolean};
type Props={target:EditorTarget;run:Run;operation:Operation|null;failure?:string;onBack:()=>void;onCommitted:(receipt:CommitReceipt)=>void;onKnowledge:(target:EditorTarget)=>void;registerFlush:(flush:(()=>Promise<boolean>)|null)=>void};
type Pending={outline?:CourseOutline;lesson?:AuthoredLesson};
export default function EditorView({target,run,operation,failure,onBack,onCommitted,registerFlush,onKnowledge}:Props){
  const [draft,setDraft]=useState<Draft>();
  const [outline,setOutline]=useState<CourseOutline>();
  const [lesson,setLesson]=useState<AuthoredLesson>();
  const [moduleId,setModuleId]=useState('');
  const [diagnostics,setDiagnostics]=useState<ValidationReceipt>();
  const [receipt,setReceipt]=useState<CommitReceipt>();
  const [discard,setDiscard]=useState(false);
  const [recovery,setRecovery]=useState<'reload'|'leave'|null>(null);
  const [publish,setPublish]=useState(false);
  const [message,setMessage]=useState('');
  const [dirty,setDirty]=useState(false);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [creation,setCreation]=useState({title:'',language:'en',author:'',license:''});
  const draftRef=useRef<Draft|undefined>(undefined),pending=useRef<Pending>({}),inflight=useRef<Promise<boolean>|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const mounted=useRef(true);
  const busy=operation!==null;
  const apply=(d:Draft)=>{draftRef.current=d;setDraft(d);setOutline(d.outline);setModuleId(d.outline.modules[0]?.id??'');setLesson(undefined);setDirty(false);pending.current={};setSaveError('');};
  const flush=useCallback(async():Promise<boolean>=>{
    clearTimeout(timer.current);
    if(inflight.current){const ok=await inflight.current;if(!ok)return false;}
    if(!draftRef.current||(!pending.current.outline&&!pending.current.lesson))return true;
    const job=async()=>{
      setSaving(true);setSaveError('');
      try{
        // Keep newer input in memory. Do not apply old receipts over newer local edits.
        while(pending.current.outline||pending.current.lesson){
          const batch=pending.current;pending.current={};
          try{
            let d=draftRef.current!;
            if(batch.outline){d=await window.praxis.saveDraftOutline({id:d.id,hash:d.hash},batch.outline);draftRef.current=d;setDraft(d);if(!pending.current.outline)setOutline(d.outline);delete batch.outline;}
            if(batch.lesson){d=await window.praxis.saveDraftLesson({id:d.id,hash:d.hash},batch.lesson);draftRef.current=d;setDraft(d);delete batch.lesson;}
          }catch(e){pending.current={...batch,...pending.current};throw e;}
        }
        if(mounted.current){setDirty(false);setMessage('Saved');}
        return true;
      }catch(e){if(mounted.current){setSaveError(String(e));setDirty(true);}return false;}
      finally{if(mounted.current)setSaving(false);}
    };
    const promise=job();inflight.current=promise;try{return await promise;}finally{if(inflight.current===promise)inflight.current=null;}
  },[]);
  const schedule=()=>{setDirty(true);setMessage('Unsaved changes');setDiagnostics(undefined);clearTimeout(timer.current);timer.current=setTimeout(()=>void flush(),700);};
  const changeOutline=(next:CourseOutline)=>{setOutline(next);pending.current.outline=next;schedule();};
  const changeLesson=(next:AuthoredLesson)=>{setLesson(next);pending.current.lesson=next;schedule();};
  const load=()=>void run('content-read',async()=>{
    const d=target.draftId?await window.praxis.getDraft(target.draftId):target.courseId&&target.revisionId?await window.praxis.openRevisionDraft(target.courseId,target.revisionId,target.fork):undefined;
    if(d){apply(d);if(target.lessonId&&d.outline.modules.some(m=>m.lessons.some(l=>l.id===target.lessonId)))setLesson(await window.praxis.getDraftLesson(d.id,target.lessonId));}
  });
  useEffect(()=>{mounted.current=true;if(target.draftId||target.courseId)load();registerFlush(flush);return()=>{mounted.current=false;clearTimeout(timer.current);registerFlush(null);};},[]);
  useEffect(()=>{const preventLoss=(event:BeforeUnloadEvent)=>{if(inflight.current||pending.current.outline||pending.current.lesson){event.preventDefault();event.returnValue=false;void flush();}};window.addEventListener('beforeunload',preventLoss);return()=>window.removeEventListener('beforeunload',preventLoss);},[flush]);
  const create=()=>void run('content-write',async()=>{const d=await window.praxis.createDraft(creation);apply(d);setMessage('Draft created');});
  const selectLesson=async(id:string)=>{if(!await flush()||!draftRef.current)return;await run('content-read',async()=>{const l=await window.praxis.getDraftLesson(draftRef.current!.id,id);setLesson(l);window.scrollTo(0,0);});};
  const back=async()=>{if(await flush())onBack();};
  const validate=async()=>{if(!await flush()||!draftRef.current)return;await run('content-read',async()=>{const d=draftRef.current!;setDiagnostics(await window.praxis.validateDraft({id:d.id,hash:d.hash}));});};
  const commit=async()=>{setPublish(false);if(!await flush()||!draftRef.current)return;await run('content-write',async()=>{const d=draftRef.current!;const valid=await window.praxis.validateDraft({id:d.id,hash:d.hash});setDiagnostics(valid);if(!valid.valid)return;const result=await window.praxis.commitDraft({id:d.id,hash:d.hash});draftRef.current=undefined;pending.current={};setReceipt(result);setDirty(false);});};
  const discardDraft=async()=>{setDiscard(false);clearTimeout(timer.current);if(inflight.current)await inflight.current;const d=draftRef.current;if(!d)return;const done=await run('content-write',async()=>{await window.praxis.discardDraft({id:d.id,hash:d.hash});return true;});if(done){draftRef.current=undefined;pending.current={};setDirty(false);onBack();}};
  const recover=async()=>{const action=recovery;setRecovery(null);clearTimeout(timer.current);if(inflight.current)await inflight.current;if(action==='leave'){pending.current={};setDirty(false);onBack();return;}const id=draftRef.current?.id;if(!id)return;await run('content-read',async()=>{const d=await window.praxis.getDraft(id);const oldLesson=lesson?.id;const next=oldLesson&&d.outline.modules.some(m=>m.lessons.some(l=>l.id===oldLesson))?await window.praxis.getDraftLesson(id,oldLesson):undefined;apply(d);setLesson(next);setMessage('Saved draft reopened.');});};
  const [exportMessage,setExportMessage]=useState('');
  const exportCommitted=()=>{if(!receipt)return;void run('content-export',async()=>{const result=await window.praxis.exportCourse(receipt.course.id,receipt.course.revisionId);setExportMessage(result.status==='exported'?'Exported: '+(result.path??'Selected file'):'Export cancelled.');});};
  if(receipt)return <><PageHeading title={receipt.course.title} eyebrow="Committed revision" focused/><Content focused stationary><Notice kind="success">Revision {receipt.course.version} committed.</Notice>{failure&&<Notice kind="error">{failure}</Notice>}{exportMessage&&<Notice>{exportMessage}</Notice>}<Actions><Button variant="primary" disabled={busy} onClick={()=>onCommitted(receipt)}>Open course</Button><Button disabled={busy} onClick={exportCommitted}>Export course</Button><Button disabled={busy} onClick={onBack}>Back to library</Button></Actions></Content></>;
  if(!draft||!outline)return <><PageHeading title="Course Editor" focused/><Content focused stationary>{failure&&<Notice kind="error">{failure}</Notice>}{target.draftId||target.courseId?<>{failure?<Actions><Button onClick={load} disabled={busy}>Retry</Button><Button onClick={onBack} disabled={busy}>Back to library</Button></Actions>:<LoadingState>Opening draft…</LoadingState>}</>:<Panel title="New course"><TextField label="Course title" value={creation.title} maxLength={200} onChange={e=>{const value=e.currentTarget.value;setCreation(v=>({...v,title:value}));}}/><TextField label="Language" value={creation.language} maxLength={32} onChange={e=>{const value=e.currentTarget.value;setCreation(v=>({...v,language:value}));}}/><TextField label="Author" value={creation.author} maxLength={200} onChange={e=>{const value=e.currentTarget.value;setCreation(v=>({...v,author:value}));}}/><TextField label="License" value={creation.license} maxLength={200} onChange={e=>{const value=e.currentTarget.value;setCreation(v=>({...v,license:value}));}}/><Actions><Button variant="primary" disabled={busy||!creation.title.trim()||!creation.author.trim()||!creation.license.trim()||!creation.language.trim()} onClick={create}>Create draft</Button><Button onClick={onBack} disabled={busy}>Cancel</Button></Actions></Panel>}</Content></>;
  const patch=(p:Partial<CourseOutline>)=>changeOutline({...outline,...p});
  const moduleIndex=outline.modules.findIndex(m=>m.id===moduleId),module=outline.modules[moduleIndex];
  const setModules=(modules:CourseOutline['modules'])=>patch({modules});
  const updateModule=(m:NonNullable<typeof module>)=>setModules(outline.modules.map(x=>x.id===m.id?m:x));
  const openNewLesson=async()=>{if(!module||!await flush()||!draftRef.current)return;const id=newId('lesson');const next={...outline,modules:outline.modules.map(m=>m.id===module.id?{...m,lessons:[...m.lessons,{id,title:'Untitled lesson'}]}:m)};changeOutline(next);if(await flush())void selectLesson(id);};
  return <><PageHeading title={outline.title||'Untitled course'} eyebrow="Course Editor" motif="grid"/><Content stationary>
    <div className="px-author-stack"><Actions><Button onClick={()=>void back()} disabled={busy||saving}>Back to library</Button><Button disabled={busy||saving} onClick={()=>void (async()=>{if(await flush())onKnowledge({draftId:draft.id,lessonId:lesson?.id});})()}>Knowledge Base</Button><Button onClick={()=>void flush()} disabled={!dirty||busy} busy={saving}>Save draft</Button><Button disabled={busy||saving} onClick={()=>void validate()}>Validate draft</Button><Button variant="primary" disabled={busy||saving} onClick={()=>setPublish(true)}>Commit revision</Button><Button variant="quiet" disabled={busy||saving} onClick={()=>setDiscard(true)}>Discard draft</Button></Actions><div role="status" className="px-author-status">{saving?'Saving…':dirty?'Unsaved changes':message||'Saved draft'}</div></div>
    {saveError&&<><Notice kind="error">Draft not saved: {saveError}. Your edits remain in this view.</Notice><Actions><Button disabled={busy||saving} onClick={()=>setRecovery('reload')}>Reopen saved draft</Button><Button disabled={busy||saving} variant="quiet" onClick={()=>setRecovery('leave')}>Leave without saving</Button></Actions></>}{failure&&<Notice kind="error">{failure}</Notice>}
    {diagnostics&&<Notice kind={diagnostics.valid?'success':'error'}>{diagnostics.valid?'Draft is valid.':<><strong>Draft is incomplete or invalid</strong><ul>{diagnostics.diagnostics.map((d,i)=><li key={i}>{d}</li>)}</ul></>}</Notice>}
    <fieldset className="px-author-fieldset" disabled={busy}>{lesson?<><Actions><Button disabled={busy||saving} onClick={()=>void (async()=>{if(await flush()){setOutline(draftRef.current!.outline);setLesson(undefined);window.scrollTo(0,0);}})()}>Course outline</Button></Actions><LessonEditor key={lesson.id} lesson={lesson} onChange={changeLesson}/></>:
    <><Panel title="Course details"><TextField label="Course title" value={outline.title} maxLength={200} onChange={e=>patch({title:e.currentTarget.value})}/><TextArea label="Summary" value={outline.summary} maxLength={4000} rows={3} onChange={e=>patch({summary:e.currentTarget.value})}/><div className="px-author-fields"><TextField label="Language" value={outline.language} maxLength={32} onChange={e=>patch({language:e.currentTarget.value})}/><TextField label="Author" value={outline.author} maxLength={200} onChange={e=>patch({author:e.currentTarget.value})}/><TextField label="License" value={outline.license} maxLength={200} onChange={e=>patch({license:e.currentTarget.value})}/></div></Panel>
    <Panel title="Curriculum"><div className="px-author-fields"><Select label="Module" value={moduleId} options={[{value:'',label:'Choose module'},...outline.modules.map((m,i)=>({value:m.id,label:(i+1)+'. '+m.title}))]} onChange={e=>setModuleId(e.currentTarget.value)}/><Button disabled={outline.modules.length>=64||busy} onClick={()=>{const id=newId('module');setModules([...outline.modules,{id,title:'Untitled module',lessons:[]}]);setModuleId(id);}}>Add module</Button></div>{module?<><TextField label="Module title" value={module.title} maxLength={200} onChange={e=>updateModule({...module,title:e.currentTarget.value})}/><Reorder label="module" index={moduleIndex} count={outline.modules.length} onMove={d=>setModules(move(outline.modules,moduleIndex,d))} onRemove={()=>{setModules(outline.modules.filter(x=>x.id!==module.id));setModuleId('');}}/><ul className="px-author-list">{module.lessons.map((l,i)=><li key={l.id}><div className="px-author-row"><TextField label={'Lesson '+(i+1)+' title'} value={l.title} maxLength={200} onChange={e=>updateModule({...module,lessons:module.lessons.map(x=>x.id===l.id?{...x,title:e.currentTarget.value}:x)})}/><Button disabled={busy||saving} onClick={()=>void selectLesson(l.id)}>Edit lesson</Button></div><Reorder label={'lesson '+(i+1)} index={i} count={module.lessons.length} onMove={d=>updateModule({...module,lessons:move(module.lessons,i,d)})} onRemove={()=>updateModule({...module,lessons:module.lessons.filter(x=>x.id!==l.id)})}/></li>)}</ul><Actions><Button disabled={busy||saving||outline.modules.reduce((n,m)=>n+m.lessons.length,0)>=200} onClick={()=>void openNewLesson()}>Add lesson</Button></Actions></>:<EmptyState title="No module selected"/>}</Panel></>}</fieldset>
    <ConfirmDialog open={recovery!==null} title={recovery==='reload'?'Reopen saved draft?':'Leave without saving?'} confirmLabel={recovery==='reload'?'Reopen saved draft':'Leave without saving'} onDismiss={()=>setRecovery(null)} onConfirm={()=>void recover()}>Only the last acknowledged durable version is retained. Unsaved changes in this view will be discarded.</ConfirmDialog>
    <ConfirmDialog open={publish} title="Commit a new revision?" confirmLabel="Commit revision" onDismiss={()=>setPublish(false)} onConfirm={()=>void commit()}>A valid draft becomes an immutable installed revision. Earlier revisions and learning history are preserved.</ConfirmDialog>
    <ConfirmDialog open={discard} title="Discard this draft?" confirmLabel="Discard draft" onDismiss={()=>setDiscard(false)} onConfirm={()=>void discardDraft()}>This permanently removes the working draft and its unsaved changes, not committed courses or study history.</ConfirmDialog>
  </Content></>;
}
