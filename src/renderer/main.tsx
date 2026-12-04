/// <reference types="vite/client" />
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { categories } from '../shared/desktop.ts';
import type { CommitReceipt, SearchLocator } from '../shared/content.ts';
import type { ExplorerRef } from '../shared/explorer.ts';
import type { ProfileRoute } from './progression/profile.tsx';
import type { NavigationArea } from './ui/index.tsx';
import type { EditorTarget } from './content/editor.tsx';
import type { Anchor, CourseDetails, LessonRef } from '../shared/learning.ts';
import type { StorageStatus, StorageConfig, StorageOperation } from '../shared/desktop.ts';
import { Actions, AppFrame, Button, Content, EmptyState, LoadingState, Notice, PageHeading, Panel, PathDisplay, PathList, usePersistentAppearance } from './ui/index.tsx';
import type { HomeSnapshot } from './learning/home.tsx';
import { LearningHome } from './learning/home.tsx';
import { LocationEditor } from './storage-location.tsx';
import type { Failure, Operation, Run } from './storage-location.tsx';

const SettingsView=lazy(()=>import('./storage.tsx'));
const LibraryView=lazy(()=>import('./learning/library.tsx'));
const EditorView=lazy(()=>import('./content/editor.tsx'));
const KnowledgeView=lazy(()=>import('./content/knowledge.tsx'));
const SearchView=lazy(()=>import('./content/search.tsx'));
const ExplorerView=lazy(()=>import('./explorer/catalog.tsx'));
const ProfileView=lazy(()=>import('./progression/profile.tsx'));
type Area=NavigationArea;
type ReaderComponent=typeof import('./learning/reader.tsx').default;
class SettingsBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<Content><Notice kind="error">This view could not load. Return to Home or reopen Praxis.</Notice></Content>:this.props.children;}
}

function App() {
  const appearance=usePersistentAppearance();
  const [activeStorage,setActiveStorage]=useState<StorageOperation|null>(null);
  const [cancelRequested,setCancelRequested]=useState(false);
  const [cancelError,setCancelError]=useState('');
  const [configuredThisSession,setConfiguredThisSession]=useState(false);
  const [storage,setStorage]=useState<StorageStatus>();
  const [draft,setDraft]=useState<StorageConfig>({root:'',overrides:{}});
  const [failure,setFailure]=useState<Failure|null>(null);
  const [operation,setOperation]=useState<Operation|null>(null);
  const gate=useRef(false);
  const [area,setArea]=useState<Area>('home');
  const [explorerSelection,setExplorerSelection]=useState<ExplorerRef>();
  const [profileRoute,setProfileRoute]=useState<ProfileRoute>({section:'overview'});
  const [routeSequence,setRouteSequence]=useState(0);
  const [editor,setEditor]=useState<EditorTarget|null>(null);
  const [courseTarget,setCourseTarget]=useState<{courseId:string;revisionId:string}>();
  const [conceptTarget,setConceptTarget]=useState<string>();
  const [returnTarget,setReturnTarget]=useState<{area:Area;lesson?:LessonRef;anchor?:Anchor;editor?:EditorTarget;conceptId?:string;profile?:ProfileRoute;previousProfile?:ProfileRoute;explorer?:ExplorerRef}>();
  const [homeSnapshot,setHomeSnapshot]=useState<HomeSnapshot>();
  const [target,setTarget]=useState<LessonRef|null>(null);
  const [ReaderView,setReaderView]=useState<ReaderComponent>();
  const [readerModuleError,setReaderModuleError]=useState('');
  const loadReaderModule=()=>{setReaderModuleError('');void import('./learning/reader.tsx').then(module=>setReaderView(()=>module.default),error=>setReaderModuleError(String(error)));};
  const [resume,setResume]=useState<Anchor>();
  const [curriculum,setCurriculum]=useState<CourseDetails>();
  const flushReader=useRef<(()=>Promise<boolean>)|null>(null);
  const registerFlush=useCallback((flush:(()=>Promise<boolean>)|null)=>{flushReader.current=flush;},[]);
  const openLesson=(ref:LessonRef,anchor?:Anchor,course?:CourseDetails)=>{setCurriculum(course);setFailure(null);setResume(anchor);setTarget({courseId:ref.courseId,revisionId:ref.revisionId,lessonId:ref.lessonId});setArea('library');if(!ReaderView)loadReaderModule();};
  const canLeave=async()=>!gate.current&&(!flushReader.current||await flushReader.current());
  const reset=()=>{setFailure(null);setTarget(null);setResume(undefined);setCurriculum(undefined);setEditor(null);setCourseTarget(undefined);setConceptTarget(undefined);};
  const navigate=async(next:Area)=>{if(!await canLeave())return;reset();setReturnTarget(undefined);setRouteSequence(v=>v+1);setArea(next);if(next==='profile')setProfileRoute({section:'overview'});if(next==='explorer')setExplorerSelection(undefined);window.scrollTo(0,0);};
  const navigateProfile=async(next:ProfileRoute,preserveStudy=false)=>{
    if(!await canLeave())return;
    if(area==='profile'){setProfileRoute(next);window.scrollTo(0,0);return;}
    if(preserveStudy&&target){
      try{const saved=await window.praxis.getResume();setReturnTarget({area:'library',lesson:target,anchor:saved&&saved.courseId===target.courseId&&saved.revisionId===target.revisionId&&saved.lessonId===target.lessonId?saved:undefined});}
      catch(e){setFailure({operation:'learning-read',message:String(e)});return;}
    }else setReturnTarget(undefined);
    reset();setProfileRoute(next);setArea('profile');window.scrollTo(0,0);
  };
  const openEditor=async(next:EditorTarget)=>{if(!await canLeave())return;reset();setEditor(next);setArea('library');window.scrollTo(0,0);};
  const committed=(r:CommitReceipt)=>{reset();setCourseTarget({courseId:r.course.id,revisionId:r.course.revisionId});setArea('library');window.scrollTo(0,0);};
  const openLocator=async(locator:SearchLocator,sourceConceptId?:string)=>{if(!await canLeave())return;
    if(area==='explorer')setReturnTarget({area:'explorer',explorer:explorerSelection});
    else if(area==='profile')setReturnTarget({area:'profile',profile:profileRoute});
    else if(area==='knowledge')setReturnTarget({area:'knowledge',conceptId:sourceConceptId??conceptTarget,previousProfile:returnTarget?.area==='profile'?returnTarget.profile:returnTarget?.previousProfile});
    reset();
    if(locator.kind==='concept'){setArea('knowledge');setConceptTarget(locator.conceptId);}
    else if(locator.kind==='course'){setArea('library');setCourseTarget({courseId:locator.courseId,revisionId:locator.revisionId});}
    else {const ref={courseId:locator.courseId,revisionId:locator.revisionId,lessonId:locator.lessonId};openLesson(ref,locator.blockId?{...ref,blockId:locator.blockId,updatedAt:''}:undefined);}
    window.scrollTo(0,0);
  };
  const openKnowledge=async(next?:EditorTarget)=>{if(!await canLeave())return;let anchor:Anchor|undefined;const ref=target;if(ref){try{const saved=await window.praxis.getResume();if(saved&&saved.courseId===ref.courseId&&saved.revisionId===ref.revisionId&&saved.lessonId===ref.lessonId)anchor=saved;}catch(e){setFailure({operation:'content-read',message:String(e)});return;}}setReturnTarget({area,profile:area==='profile'?profileRoute:undefined,lesson:ref??undefined,anchor,editor:next??editor??undefined,previousProfile:returnTarget?.area==='profile'?returnTarget.profile:returnTarget?.previousProfile});reset();setArea('knowledge');window.scrollTo(0,0);};
  const returnFromReference=async()=>{if(!returnTarget||!await canLeave())return;const r=returnTarget;reset();setReturnTarget(r.previousProfile?{area:'profile',profile:r.previousProfile}:undefined);setArea(r.area);if(r.profile)setProfileRoute(r.profile);if(r.area==='explorer')setExplorerSelection(r.explorer);setConceptTarget(r.conceptId);if(r.editor)setEditor(r.editor);else if(r.lesson)openLesson(r.lesson,r.anchor);window.scrollTo(0,0);};
  const busy=operation!==null;
  const run:Run=useCallback(async(kind,action)=>{
    if(gate.current)return undefined;
    gate.current=true;setOperation(kind);setFailure(null);
    try{const result=await action();if(kind==='learning-write'||kind==='learning-import'||kind==='learning-anchor'||kind==='learning-open'||kind==='content-write'||kind==='progression-write')setHomeSnapshot(undefined);return result;}catch(e){setFailure({operation:kind,message:String(e)});return undefined;}
    finally{gate.current=false;setOperation(null);}
  },[]);
  const load=()=>void run('load',async()=>{const s=await window.praxis.getStorage();setStorage(s);setDraft({root:s.root,overrides:{...s.overrides}});});
  useEffect(()=>{load();},[]);
  useEffect(()=>{
    setActiveStorage(null);setCancelRequested(false);setCancelError('');
    if(operation!=='load'&&operation!=='inspect'&&operation!=='learning-import'&&operation!=='content-export'&&operation!=='content-rebuild')return;
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    // Short, healthy startup needs no status IPC. Never overlap requests;
    // a slow status read must finish before the next one is scheduled.
    const poll=async()=>{
      try{
        const next=await window.praxis.getStorageOperation();
        if(active)setActiveStorage(prev=>prev?.kind===next?.kind&&prev?.startedAt===next?.startedAt&&prev?.cancellable===next?.cancellable?prev:next);
      }catch{/* the actual service request owns its error receipt */}
      finally{if(active)timer=setTimeout(poll,250);}
    };
    timer=setTimeout(poll,250);
    return ()=>{active=false;clearTimeout(timer);};
  },[operation]);
  const cancelOperation=async()=>{
    if(cancelRequested)return;
    setCancelRequested(true);setCancelError('');
    try{if(!await window.praxis.cancelStorageOperation())setCancelRequested(false);}
    catch(e){setCancelError(String(e));setCancelRequested(false);}
  };
  const cancelAction=activeStorage?.cancellable?<><Button busy={cancelRequested} onClick={()=>void cancelOperation()}>Cancel operation</Button>{cancelError&&<Notice kind="error">{cancelError}</Notice>}</>:null;
  const configure=()=>void run('configure',async()=>{setStorage(await window.praxis.configureStorage(draft));setConfiguredThisSession(true);});
  const cancel=()=>void run('cancel',async()=>{setStorage(await window.praxis.cancelRelocation());});
  const ready=!!storage?.configured&&!storage.restartRequired&&!storage.recoveryError;
  const errorNotice=failure?<Notice kind="error">{failure.message}</Notice>:null;
  return <AppFrame area={ready&&appearance.loaded?area:undefined} onNavigate={next=>void navigate(next)} navigationDisabled={busy}>
    {!appearance.loaded?<Content><LoadingState>Loading appearance…</LoadingState></Content>:!storage?<Content>{failure?<>{errorNotice}<Actions><Button onClick={load} busy={operation==='load'}>Retry</Button></Actions></>:<><LoadingState>{activeStorage?.kind==='relocate'?'Relocating and verifying data…':'Loading storage…'}</LoadingState>{cancelAction&&<Actions>{cancelAction}</Actions>}</>}</Content>:
    storage.recoveryError?<><PageHeading title="Storage unavailable" motif="circuit" focused/><Content focused><Panel>{storage.configured&&<PathDisplay>{storage.root}</PathDisplay>}<Notice kind="error">{storage.recoveryError}</Notice><p>Reconnect the configured location or restore the missing data, then reopen Praxis.</p>{storage.pendingRelocation&&<Actions><Button busy={operation==='cancel'} disabled={busy&&operation!=='cancel'} onClick={cancel}>Cancel relocation</Button></Actions>}{errorNotice}</Panel></Content></>:
    storage.pendingRelocation?<><PageHeading title="Relocation scheduled" motif="circuit" focused/><Content focused><Panel title="Destination"><PathDisplay>{storage.pendingRelocation.root}</PathDisplay>{categories.some(c=>storage.overrides[c]!==storage.pendingRelocation!.overrides[c])&&<PathList paths={categories.filter(c=>storage.overrides[c]!==storage.pendingRelocation!.overrides[c]).map(c=>({label:c.charAt(0).toUpperCase()+c.slice(1),path:storage.pendingRelocation!.overrides[c]??'Use data root'}))}/>}<p>Close and reopen Praxis to copy and verify the data. Original files are retained.</p><Actions><Button busy={operation==='cancel'} disabled={busy&&operation!=='cancel'} onClick={cancel}>Cancel relocation</Button></Actions>{errorNotice}</Panel></Content></>:
    storage.restartRequired?<Content><Notice kind="success">{configuredThisSession?'Storage saved. Close and reopen Praxis to use the selected location.':'Relocation verified. Close and reopen Praxis to use the new session location.'}</Notice></Content>:
    !storage.configured?<><PageHeading title="Choose your data directory" description="Courses and projects are stored on this computer." motif="circuit" focused/><Content focused><Panel title={draft.root===storage.defaultRoot?'Recommended location':'Selected location'}><LocationEditor config={draft} onChange={setDraft} operation={operation} run={run} rootActions={<Button variant="primary" disabled={!draft.root||(busy&&operation!=='configure')} busy={operation==='configure'} onClick={configure}>Use this directory</Button>}/>{errorNotice}</Panel></Content></>:
    area==='home'?<LearningHome data={homeSnapshot} onData={setHomeSnapshot} run={run} onLibrary={()=>void navigate('library')} onResume={anchor=>openLesson(anchor,anchor)} onReview={()=>void navigateProfile({section:'review'})} failure={failure?.message}/>:area==='explorer'?<SettingsBoundary key={'explorer-'+routeSequence}><Suspense fallback={<Content><LoadingState>Loading Explorer…</LoadingState></Content>}><ExplorerView selected={explorerSelection} onSelect={setExplorerSelection} onOpen={locator=>void openLocator(locator)} run={run} operation={operation} failure={failure?.message}/></Suspense></SettingsBoundary>:area==='profile'?<SettingsBoundary key={'profile-'+routeSequence}><Suspense fallback={<Content><LoadingState>Loading profile…</LoadingState></Content>}><ProfileView route={profileRoute} onRoute={next=>{setProfileRoute(next);window.scrollTo(0,0);}} onNavigate={next=>void navigateProfile(next)} run={run} operation={operation} failure={failure?.message} onOpen={locator=>void openLocator(locator)} onLibrary={()=>void navigate('library')} onKnowledge={()=>void openKnowledge()} onReturn={returnTarget?.lesson?()=>void returnFromReference():undefined} registerFlush={registerFlush}/></Suspense></SettingsBoundary>:area==='knowledge'?<SettingsBoundary key={'knowledge-'+(conceptTarget??'')+'-'+routeSequence}><Suspense fallback={<Content><LoadingState>Loading knowledge…</LoadingState></Content>}><KnowledgeView initialId={conceptTarget} run={run} operation={operation} failure={failure?.message} onOpen={(locator,source)=>void openLocator(locator,source)} onReturn={returnTarget?()=>void returnFromReference():undefined} returnLabel={returnTarget?.area==='profile'?'Return to profile':undefined} registerFlush={registerFlush}/></Suspense></SettingsBoundary>:area==='search'?<SettingsBoundary key={"search-"+routeSequence}><Suspense fallback={<Content><LoadingState>Loading search…</LoadingState></Content>}><SearchView run={run} operation={operation} failure={failure?.message} onOpen={locator=>void openLocator(locator)}/></Suspense></SettingsBoundary>:area==='library'&&editor?<SettingsBoundary key={'editor-'+(editor.draftId??editor.courseId??'new')}><Suspense fallback={<Content><LoadingState>Loading editor…</LoadingState></Content>}><EditorView target={editor} run={run} operation={operation} failure={failure?.message} onBack={()=>void navigate('library')} onCommitted={committed} registerFlush={registerFlush} onKnowledge={t=>void openKnowledge(t)}/></Suspense></SettingsBoundary>:area==='library'?<SettingsBoundary key={target?'reader':'library-'+(courseTarget?.courseId??'')+'-'+routeSequence}><Suspense fallback={<Content><LoadingState>{target?'Loading Reader…':'Loading Library…'}</LoadingState></Content>}>{target?(ReaderView?<ReaderView key={target.courseId+'/'+target.revisionId+'/'+target.lessonId} target={target} initialAnchor={resume} curriculum={curriculum} run={run} operation={operation} failure={failure?.message} onLesson={(ref,course)=>openLesson(ref,undefined,course)} onBack={()=>{if(returnTarget?.area==='knowledge'||returnTarget?.area==='profile'||returnTarget?.area==='explorer'){void returnFromReference();return;}setFailure(null);setTarget(null);setResume(undefined);setCurriculum(undefined);window.scrollTo(0,0);}} onKnowledge={()=>void openKnowledge()} onProfile={()=>void navigateProfile({section:'overview'},true)} onReview={()=>void navigateProfile({section:'review'},true)} backLabel={returnTarget?.area==='profile'?'Return to profile':returnTarget?.area==='explorer'?'Return to Explorer':undefined} registerFlush={registerFlush}/>:<Content stationary>{readerModuleError?<><Notice kind="error">Reader could not load: {readerModuleError}</Notice><Actions><Button onClick={loadReaderModule}>Retry</Button><Button onClick={()=>void (returnTarget?.area==='profile'?returnFromReference():navigate('library'))}>{returnTarget?.area==='profile'?'Return to profile':'Back to library'}</Button></Actions></>:<LoadingState>Loading Reader…</LoadingState>}</Content>):<LibraryView onExplorer={()=>void navigate('explorer')} onReturn={returnTarget?.area==='profile'?()=>void returnFromReference():undefined} onPaths={()=>void navigateProfile({section:'paths'})} initialCourse={courseTarget} onEditor={t=>void openEditor(t)} onOpen={locator=>void openLocator(locator)} cancelImport={operation==='learning-import'?cancelAction:null} run={run} operation={operation} failure={failure?.message} onLesson={(ref,course)=>openLesson(ref,undefined,course)}/>}</Suspense></SettingsBoundary>:
    <SettingsBoundary key="settings"><Suspense fallback={<Content><LoadingState>Loading settings…</LoadingState></Content>}><SettingsView appearance={appearance} storage={storage} onStorage={setStorage} operation={operation} run={run} failure={failure} cancelInspection={operation==='inspect'?cancelAction:null}/></Suspense></SettingsBoundary>}
  </AppFrame>;
}
createRoot(document.getElementById('root')!).render(<App/>);
