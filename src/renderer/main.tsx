/// <reference types="vite/client" />
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { StorageStatus } from '../shared/desktop.ts';
import { Actions, AppFrame, AppearanceControls, Button, Content, Disclosure, EmptyState, LoadingState, Notice, PageHeading, Panel, PathDisplay, PathList, useAppearance } from './ui/index.tsx';
function App() {
  const appearance = useAppearance();
  const [storage, setStorage] = useState<StorageStatus>();
  const [root, setRoot] = useState('');
  const [error, setError] = useState('');
  const [operation, setOperation] = useState<'load'|'choose'|'configure'|null>(null);
  const busy = operation !== null;
  const [area, setArea] = useState<'home' | 'settings'>('home');
  async function load() {
    setError(''); setOperation('load');
    try {const s = await window.praxis.getStorage();setStorage(s);setRoot(s.root);}
    catch(e){setError(String(e));}finally{setOperation(null);}
  }
  useEffect(() => {void load();}, []);
  async function choose() {
    setOperation('choose');setError('');
    try {const selected=await window.praxis.chooseDirectory();if(selected !== null)setRoot(selected);}
    catch(e){setError(String(e));}finally{setOperation(null);}
  }
  async function configure() {
    setOperation('configure');setError('');
    try {setStorage(await window.praxis.configureStorage({root,overrides:{}}));}
    catch(e){setError(String(e));}finally{setOperation(null);}
  }
  const ready=storage?.configured && !storage.restartRequired;
  return <AppFrame area={ready ? area : undefined} onNavigate={setArea}>
    {!storage ? <Content>{error ? <><Notice kind="error">{error}</Notice><Actions><Button onClick={load} disabled={busy}>Retry</Button></Actions></> : <LoadingState>Loading storage…</LoadingState>}</Content> :
    storage.restartRequired ? <Content><Notice kind="success">Storage saved. Close and reopen Praxis to use the selected location.</Notice></Content> :
    !storage.configured ? <><PageHeading title="Choose your data directory" description="Courses and projects are stored on this computer." motif="circuit" focused/><Content focused>
      <Panel title={root === storage.defaultRoot ? "Recommended location" : "Selected location"}><PathDisplay>{root}</PathDisplay>
      {error && <Notice kind="error">{error}</Notice>}<Actions><Button disabled={busy} onClick={choose}>Choose directory</Button><Button disabled={!root || operation === 'choose'} busy={operation === 'configure'} variant="primary" onClick={configure}>Use this directory</Button></Actions>{operation === 'configure' && <span role="status">Saving location…</span>}</Panel>
    </Content></> : area === 'home' ? <><PageHeading title="Home"/><Content key="home"><EmptyState>{null}</EmptyState></Content></> :
    <><PageHeading title="Settings" motif="grid"/><Content key="settings"><Panel title="Appearance"><AppearanceControls appearance={appearance}/><p>Session only.</p></Panel><Panel title="Data location"><PathDisplay>{storage.root}</PathDisplay><Disclosure label="Category locations"><PathList paths={Object.entries(storage.paths).map(([label,path])=>({label:label.charAt(0).toUpperCase()+label.slice(1),path,overridden:Object.hasOwn(storage.overrides,label)}))}/></Disclosure></Panel></Content></>}
  </AppFrame>;
}
const container = document.getElementById('root')!;
const renderer = createRoot(container);
renderer.render(<App/>);
