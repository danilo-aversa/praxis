import { useState } from 'react';
import { Actions, AppFrame, AppearanceControls, Button, Content, Disclosure, EmptyState, Notice, PageHeading, Panel, PathDisplay, PathList, useAppearance } from './index.tsx';
export function Gallery() {
  const appearance=useAppearance();
  const [area,setArea]=useState<'home'|'settings'>('home');
  const [message,setMessage]=useState('Ready');
  return <AppFrame area={area} onNavigate={setArea}><PageHeading eyebrow="DEVELOPMENT / CATALOG" title="Technical Atlas" description="Actual library components and states" motif={area==='home'?'dots':'grid'}/><Content>
    <Panel title="Appearance"><AppearanceControls appearance={appearance}/></Panel>
    <Panel title="Commands"><Actions><Button variant="primary" onClick={()=>setMessage('Primary command')}>Primary action</Button><Button onClick={()=>setMessage('Secondary command')}>Secondary</Button><Button variant="quiet" onClick={()=>setMessage('Quiet command')}>Quiet</Button><Button disabled>Unavailable</Button></Actions><Notice>{message}</Notice><Notice kind="error">Example: this directory is not writable.</Notice><Notice kind="success">Example: configuration saved.</Notice></Panel>
    <Panel title="Paths"><PathDisplay>{'/example/a-very-long-path/'.repeat(8)}</PathDisplay><Disclosure label="Category locations"><PathList paths={[{label:'Library',path:'/example/library'},{label:'Cache',path:'/example/override',overridden:true}]}/></Disclosure></Panel>
    <EmptyState><p>Development-only example.</p></EmptyState>
  </Content></AppFrame>;
}
