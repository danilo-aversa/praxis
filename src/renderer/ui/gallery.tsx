import { useState } from 'react';
import { Actions, AppFrame, AppearanceControls, Button, ConfirmDialog, Content, Disclosure, EmptyState, LoadingState, Notice, PageHeading, Panel, PathDisplay, PathList, Select, TextField, TextArea, useAppearance } from './index.tsx';
type Profile='normal'|'long'|'many'|'empty'|'extreme'|'localized';
const profiles:Profile[]=['normal','long','many','empty','extreme','localized'];
export function Gallery() {
  const appearance=useAppearance();
  const [profile,setProfile]=useState<Profile>('normal');
  const [message,setMessage]=useState('Ready');
  const [name,setName]=useState('');
  const [submitted,setSubmitted]=useState(false);
  const [dialog,setDialog]=useState(false);
  const [pending,setPending]=useState(false);
  const long=profile==='long';
  const extreme=profile==='extreme';
  const localized=profile==='localized';
  const identifier='VeryLongTechnicalIdentifierWithoutAnyWhitespace'.repeat(12);
  const localizedText='Arbeitsbereich für verteilte Computersysteme und asynchrone Kommunikation — 日本語の学習資料 — العربية';
  const label=extreme?identifier:localized?localizedText:long?'Create a new distributed computer systems learning workspace':'Create workspace';
  const paths=Array.from({length:extreme?500:profile==='many'?50:3},(_,i)=>({label:extreme&&i===0?identifier:'Category '+(i+1),path:extreme?(i===0?'/example/'+identifier:'/example/data/category-'+i):localized?'/資料/Progetti/überblick/مرحبا/'+i:long?('/example/long-folder-name/'.repeat(12)+i):'/example/data/category-'+i,overridden:i%3===0}));
  return <AppFrame><PageHeading eyebrow="DEVELOPMENT / CATALOG" title="Component Studio" motif="grid"/><Content>
    <Panel title="Preview"><AppearanceControls appearance={appearance} extended><Select label="Content profile" value={profile} onChange={e=>setProfile(e.currentTarget.value as Profile)}>{profiles.map(p=><option key={p}>{p}</option>)}</Select></AppearanceControls></Panel>
    <Panel title="Commands"><div className="px-catalog-cases">
      <div className="px-catalog-case"><span>Primary</span><Button variant="primary" onClick={()=>setMessage('Primary command')}>{label}</Button></div>
      <div className="px-catalog-case"><span>Secondary</span><Button onClick={()=>setMessage('Secondary command')}>Configure</Button></div>
      <div className="px-catalog-case"><span>Quiet</span><Button variant="quiet" onClick={()=>setMessage('Quiet command')}>Cancel</Button></div>
      <div className="px-catalog-case"><span>Disabled</span><Button disabled>Unavailable</Button></div>
      <div className="px-catalog-case"><span>Busy</span><Button busy variant="primary" onClick={()=>setMessage('Unexpected command')}>Saving</Button></div>
    </div><Notice>{message}</Notice></Panel>
    <Panel title="Fields"><div className="px-catalog-form"><TextField label={extreme?identifier:localized?localizedText:long?'Name of the learning workspace to be created':'Workspace name'} value={name} onChange={e=>setName(e.currentTarget.value)} error={submitted&&!name.trim()?(extreme?'Invalid value: '+identifier:'Enter a workspace name.'):undefined} maxLength={120}/><TextArea label="Lesson text" defaultValue={long?label.repeat(8):'Describe the concept in your own words.'} rows={3}/><TextField label="Read-only reference" value="PRAXIS-001" readOnly/><Actions><Button variant="primary" onClick={()=>{setSubmitted(true);if(name.trim())setMessage('Name accepted');}}>Validate name</Button></Actions></div></Panel>
    <Panel title="Feedback"><Actions><Button busy={pending} onClick={()=>setPending(true)}>Preview operation</Button><Button onClick={()=>setPending(false)}>Reset operation</Button></Actions><Notice kind="error">{extreme?'Cannot open '+identifier:localized?localizedText:'This directory is not writable.'}</Notice><Notice kind="success">Configuration saved.</Notice><LoadingState>Loading…</LoadingState><Actions><Button onClick={()=>setDialog(true)}>Open confirmation</Button></Actions></Panel>
    <Panel title="Data display">{profile==='empty'?<EmptyState title="No categories"/>:<><PathDisplay>{extreme?'/example/'+identifier:localized?'/資料/Progetti/überblick/مرحبا':long?'/example/very-long-path/'.repeat(12):'/example/data'}</PathDisplay><Disclosure label="Category locations" defer><PathList paths={paths}/></Disclosure></>}</Panel>
    <ConfirmDialog open={dialog} title="Apply changes?" onDismiss={()=>setDialog(false)} onConfirm={()=>{setDialog(false);setMessage('Confirmed');}}>{extreme?<><p>Review the following information before confirming.</p>{Array.from({length:12},(_,i)=><p key={i}>{i+1}. {identifier}</p>)}</>:'The selected changes will be applied to this preview.'}</ConfirmDialog>
  </Content></AppFrame>;
}
