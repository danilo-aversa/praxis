// Temporary functional entry; CHAT 02 owns the final renderer.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { StorageStatus } from '../shared/desktop.ts';
function App() {
  const [storage,setStorage]=useState<StorageStatus>();
  const [root,setRoot]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{window.praxis.getStorage().then(s=>{setStorage(s);setRoot(s.root);}).catch(e=>setError(String(e)));},[]);
  async function configure() {
    setBusy(true);setError('');
    try {setStorage(await window.praxis.configureStorage({root,overrides:{}}));}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  return <main><h1>Praxis</h1><p>Understand. Experiment. Build.</p>
    {error && <p role="alert">{error}</p>}
    {!storage ? <p>Loading storage…</p> : !storage.configured ?
      <section><h2>Choose your data directory</h2><p>{root}</p>
      <button disabled={busy} onClick={async()=>{try{const selected=await window.praxis.chooseDirectory();if(selected)setRoot(selected);}catch(e){setError(String(e));}}}>Choose directory</button>
      <button disabled={busy} onClick={configure}>Use this directory</button></section>
      : storage.restartRequired ? <p>Storage saved. Close and reopen Praxis to use the selected location.</p>
      : <section><h2>Your library is empty</h2><p>Data location: {storage.root}</p></section>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
