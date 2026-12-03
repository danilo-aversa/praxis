import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { StorageStatus, StorageConfig } from '../shared/desktop.ts';
import { Actions, AppFrame, AppearanceControls, Button, Content, EmptyState, LoadingState, Notice, PageHeading, Panel, PathDisplay, useAppearance } from './ui/index.tsx';
import { LocationEditor, StorageSettings } from './storage.tsx';
import type { Operation, Run } from './storage.tsx';

function App() {
  const appearance=useAppearance();
  const [storage,setStorage]=useState<StorageStatus>();
  const [draft,setDraft]=useState<StorageConfig>({root:'',overrides:{}});
  const [error,setError]=useState('');
  const [operation,setOperation]=useState<Operation|null>(null);
  const gate=useRef(false);
  const [area,setArea]=useState<'home'|'settings'>('home');
  const busy=operation!==null;
  const run:Run=async(kind,action)=>{
    if(gate.current)return undefined;
    gate.current=true;setOperation(kind);setError('');
    try{return await action();}catch(e){setError(String(e));return undefined;}
    finally{gate.current=false;setOperation(null);}
  };
  const load=()=>void run('load',async()=>{const s=await window.praxis.getStorage();setStorage(s);setDraft({root:s.root,overrides:{...s.overrides}});});
  useEffect(()=>{load();},[]);
  const configure=()=>void run('configure',async()=>{setStorage(await window.praxis.configureStorage(draft));});
  const cancel=()=>void run('cancel',async()=>{setStorage(await window.praxis.cancelRelocation());});
  const ready=!!storage?.configured&&!storage.restartRequired&&!storage.recoveryError;
  const errorNotice=error?<Notice kind="error">{error}</Notice>:null;
  return <AppFrame area={ready?area:undefined} onNavigate={next=>{setError('');setArea(next);}} navigationDisabled={busy}>
    {!storage?<Content>{error?<>{errorNotice}<Actions><Button onClick={load} busy={operation==='load'}>Retry</Button></Actions></>:<LoadingState>Loading storage…</LoadingState>}</Content>:
    storage.recoveryError?<><PageHeading title="Storage unavailable" motif="circuit" focused/><Content focused><Panel>{storage.configured&&<PathDisplay>{storage.root}</PathDisplay>}<Notice kind="error">{storage.recoveryError}</Notice><p>Reconnect the configured location or restore the missing data, then reopen Praxis.</p>{storage.pendingRelocation&&<Actions><Button busy={operation==='cancel'} disabled={busy&&operation!=='cancel'} onClick={cancel}>Cancel relocation</Button></Actions>}{errorNotice}</Panel></Content></>:
    storage.pendingRelocation?<><PageHeading title="Relocation scheduled" motif="circuit" focused/><Content focused><Panel title="Destination"><PathDisplay>{storage.pendingRelocation.root}</PathDisplay><p>Close and reopen Praxis to copy and verify the data. Original files are retained.</p><Actions><Button busy={operation==='cancel'} disabled={busy&&operation!=='cancel'} onClick={cancel}>Cancel relocation</Button></Actions>{errorNotice}</Panel></Content></>:
    storage.restartRequired?<Content><Notice kind="success">Storage saved. Close and reopen Praxis to use the selected location.</Notice></Content>:
    !storage.configured?<><PageHeading title="Choose your data directory" description="Courses and projects are stored on this computer." motif="circuit" focused/><Content focused><Panel title={draft.root===storage.defaultRoot?'Recommended location':'Selected location'}><LocationEditor config={draft} onChange={setDraft} operation={operation} run={run}/>{errorNotice}<Actions><Button variant="primary" disabled={!draft.root||(busy&&operation!=='configure')} busy={operation==='configure'} onClick={configure}>Use this directory</Button></Actions></Panel></Content></>:
    area==='home'?<><PageHeading title="Home"/><Content key="home"><EmptyState/></Content></>:
    <><PageHeading title="Settings" motif="grid"/><Content key="settings"><Panel title="Appearance"><AppearanceControls appearance={appearance}/><p>Session only.</p></Panel>{errorNotice}<StorageSettings storage={storage} onStorage={setStorage} operation={operation} run={run}/></Content></>}
  </AppFrame>;
}
createRoot(document.getElementById('root')!).render(<App/>);
