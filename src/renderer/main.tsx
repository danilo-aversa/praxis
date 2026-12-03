/// <reference types="vite/client" />
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { StorageStatus } from '../shared/desktop.ts';
import { Actions, AppFrame, AppearanceControls, Button, Content, EmptyState, Notice, PageHeading, Panel, PathDisplay, PathList, useAppearance } from './ui/index.tsx';
function App() {
  const appearance = useAppearance();
  const [storage, setStorage] = useState<StorageStatus>();
  const [root, setRoot] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [area, setArea] = useState<'home' | 'settings'>('home');
  async function load() {
    setError(''); setBusy(true);
    try {const s = await window.praxis.getStorage();setStorage(s);setRoot(s.root);}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  useEffect(() => {void load();}, []);
  async function choose() {
    setBusy(true);setError('');
    try {const selected=await window.praxis.chooseDirectory();if(selected !== null)setRoot(selected);}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function configure() {
    setBusy(true);setError('');
    try {setStorage(await window.praxis.configureStorage({root,overrides:{}}));}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  const ready=storage?.configured && !storage.restartRequired;
  return <AppFrame area={ready ? area : undefined} onNavigate={setArea}>
    {!storage ? <Content>{error ? <><Notice kind="error">{error}</Notice><Actions><Button onClick={load} disabled={busy}>Retry</Button></Actions></> : <Notice>Loading storage…</Notice>}</Content> :
    storage.restartRequired ? <Content><Notice kind="success">Storage saved. Close and reopen Praxis to use the selected location.</Notice></Content> :
    !storage.configured ? <><PageHeading eyebrow="FIRST RUN / STORAGE" title="Choose your data directory" description="Your courses, projects and learning data stay on this computer." motif="circuit"/><Content>
      <Panel title="Data location"><PathDisplay>{root}</PathDisplay><p>Choose a directory, or use the suggested location. Praxis validates the location when you confirm.</p>
      {error && <Notice kind="error">{error}</Notice>}<Actions><Button disabled={busy} onClick={choose}>Choose directory</Button><Button disabled={busy || !root} variant="primary" onClick={configure}>Use this directory</Button></Actions>{busy && <Notice>Working…</Notice>}</Panel>
    </Content></> : area === 'home' ? <><PageHeading title="Home" eyebrow="LOCAL WORKSPACE" description="Your personal computer science learning environment."/><Content><EmptyState><p>Your learning library is stored locally.</p></EmptyState></Content></> :
    <><PageHeading title="Settings" eyebrow="WORKSPACE / CONFIGURATION" motif="grid"/><Content><Panel title="Appearance"><AppearanceControls appearance={appearance}/><p>Theme changes apply immediately for this session.</p></Panel><Panel title="Data location"><PathDisplay>{storage.root}</PathDisplay><PathList paths={Object.entries(storage.paths).map(([label,path])=>({label,path,overridden:Object.hasOwn(storage.overrides,label)}))}/></Panel></Content></>}
  </AppFrame>;
}
const container = document.getElementById('root')!;
const renderer = createRoot(container);
if (import.meta.env.DEV && location.hash === '#gallery') {
  void import('./ui/gallery.tsx').then(({Gallery}) => renderer.render(<Gallery/>));
} else { renderer.render(<App/>); }
