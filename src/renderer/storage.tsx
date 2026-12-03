import { useState } from 'react';
import type { ReactNode } from 'react';
import { categories, disposableCategories } from '../shared/desktop.ts';
import type { DisposableCategory, StorageConfig, StorageStatus, StorageInspection, CleanupPreview, CleanupResult } from '../shared/desktop.ts';
import { Actions, AppearanceControls, Button, ConfirmDialog, Content, Disclosure, LoadingState, Notice, PageHeading, Panel, PathDisplay, PathList, Select, TextField } from './ui/index.tsx';

import { LocationEditor } from './storage-location.tsx';
import type { Failure, Operation, Shared } from './storage-location.tsx';
import type { usePersistentAppearance } from './ui/index.tsx';
const FailureNotice=({failure,kinds}:{failure:Failure|null;kinds:Operation[]})=>failure&&kinds.includes(failure.operation)?<Notice kind="error">{failure.message}</Notice>:null;
const titleCase = (s: string) => s.charAt(0).toUpperCase()+s.slice(1);
const day=86400000, mib=1024*1024;
const byteFormatter=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
const formatBytes=(n:number)=>{const units=['B','KiB','MiB','GiB','TiB'];let value=n,i=0;while(value>=1024&&i<units.length-1){value/=1024;i++;}return byteFormatter.format(value)+' '+units[i];};
const effectiveConfig=(s:StorageStatus):StorageConfig=>({root:s.root,overrides:{...s.overrides}});
type PreviewSummary={count:number;bytes:number;errors:string[];totals:{category:DisposableCategory;bytes:number}[]};
function summarizePreview(value:CleanupPreview):PreviewSummary {
  const totals=new Map<DisposableCategory,number>();
  for(const entry of value.entries)totals.set(entry.category,(totals.get(entry.category)??0)+entry.bytes);
  return {count:value.entries.length,bytes:value.bytes,errors:value.errors,totals:disposableCategories.filter(c=>totals.has(c)).map(category=>({category,bytes:totals.get(category)!}))};
}
const sameConfig=(a:StorageConfig,b:StorageConfig)=>a.root===b.root&&categories.every(c=>a.overrides[c]===b.overrides[c]);


function Errors({errors,label='Details'}:{errors:string[];label?:string}){
  if(!errors.length)return null;
  return <Disclosure label={label+' ('+errors.length+')'}><div className="px-storage-detail">{errors.map((error,i)=><p key={i}>{error}</p>)}</div></Disclosure>;
}

function Usage({inspection}:{inspection:StorageInspection}){
  const incomplete=inspection.categories.some(c=>c.errors.length>0);
  const bytes=inspection.categories.reduce((sum,c)=>sum+c.bytes,0);
  const owned=inspection.categories.reduce((sum,c)=>sum+c.ownedBytes,0);
  return <div className="px-storage-detail">
    <dl className="px-storage-summary"><div><dt>Measured storage</dt><dd>{incomplete?(bytes>0?'≥ '+formatBytes(bytes):'Unknown'):formatBytes(bytes)}</dd></div><div><dt>Registered disposable data</dt><dd>{incomplete?(owned>0?'≥ '+formatBytes(owned):'Unknown'):formatBytes(owned)}</dd></div></dl>
    {incomplete&&<Notice kind="error">Some locations could not be fully measured.</Notice>}
    <Disclosure label="Usage by category" defer><dl className="px-usage">{inspection.categories.map(c=><div key={c.category}><dt>{titleCase(c.category)}</dt><dd>{c.errors.length?(c.bytes>0?'≥ '+formatBytes(c.bytes):'Unknown'):formatBytes(c.bytes)}{c.errors.length>0&&<small>Incomplete</small>}</dd></div>)}</dl></Disclosure>
    <Errors errors={inspection.categories.flatMap(c=>c.errors.map(e=>titleCase(c.category)+': '+e))} label="Inspection errors"/>
  </div>;
}

function CleanupReceipt({receipt}:{receipt:CleanupResult}){
  return <div className="px-storage-detail"><Notice kind={receipt.errors.length?'error':'success'}>{receipt.errors.length?'Cleanup completed with errors.':'Cleanup completed.'} {receipt.removed} {receipt.removed===1?'file':'files'} removed · {formatBytes(receipt.reclaimedBytes)} reclaimed.</Notice><Errors errors={receipt.errors} label="Cleanup errors"/></div>;
}

type SettingsProps=Shared&{storage:StorageStatus;onStorage:(s:StorageStatus)=>void;failure:Failure|null;cancelInspection?:ReactNode};
function StorageSettings({storage,onStorage,operation,run,failure,cancelInspection}:SettingsProps){
  const [inspection,setInspection]=useState<StorageInspection|null>(null);
  const [draft,setDraft]=useState<StorageConfig|null>(null);
  const [confirmMove,setConfirmMove]=useState(false);
  const [preview,setPreview]=useState<PreviewSummary|null>(null);
  const [confirmClean,setConfirmClean]=useState(false);
  const [receipt,setReceipt]=useState<CleanupResult|null>(null);
  const [backup,setBackup]=useState<string|null>(null);
  const [category,setCategory]=useState<DisposableCategory>('cache');
  const [age,setAge]=useState('');
  const [size,setSize]=useState('');
  const [policyError,setPolicyError]=useState('');
  const [policySaved,setPolicySaved]=useState(false);
  const busy=operation!==null;
  const applyInspection=(next:StorageInspection,selected=category)=>{
    setInspection(next);
    const p=next.categories.find(c=>c.category===selected)?.policy;
    setAge(p?String(p.maxAgeMs/day):'');setSize(p?String(p.maxBytes/mib):'');
  };
  const inspect=()=>void run('inspect',async()=>{const next=await window.praxis.inspectStorage();applyInspection(next);setPolicySaved(false);});
  const selectCategory=(c:DisposableCategory)=>{setCategory(c);setPolicyError('');setPolicySaved(false);if(inspection)applyInspection(inspection,c);};
  const savePolicy=()=>{
    const maxAgeMs=Math.round(Number(age)*day),maxBytes=Math.round(Number(size)*mib);
    if(!age.trim()||!size.trim()||Number(age)<0||Number(size)<0||!Number.isSafeInteger(maxAgeMs)||!Number.isSafeInteger(maxBytes)){setPolicyError('Enter non-negative values within the supported range.');return;}
    setPolicyError('');setPolicySaved(false);setPreview(null);
    void run('retention',async()=>{applyInspection(await window.praxis.setRetention(category,{maxAgeMs,maxBytes}));setPolicySaved(true);});
  };
  const previewCleanup=()=>{setPreview(null);void run('preview',async()=>{const next=await window.praxis.previewCleanup();setPreview(summarizePreview(next));setConfirmClean(next.entries.length>0);});};
  const clean=()=>{setConfirmClean(false);void run('clean',async()=>{const result=await window.praxis.cleanStorage();setReceipt(result);setPreview(null);setInspection(null);setPolicySaved(false);});};
  const createBackup=()=>{setBackup(null);void run('backup',async()=>{setBackup(await window.praxis.backupDatabase());setInspection(null);});};
  const schedule=()=>{if(!draft)return;setConfirmMove(false);void run('relocate',async()=>{onStorage(await window.praxis.scheduleRelocation(draft));setDraft(null);});};
  return <>
    <Panel title="Data location">
      <PathDisplay>{storage.root}</PathDisplay>
      <Actions><Button disabled={busy||draft!==null} onClick={()=>setDraft(effectiveConfig(storage))}>Change data location</Button></Actions>
      {draft&&<div className="px-storage-editor"><p>Destination</p><LocationEditor config={draft} onChange={setDraft} operation={operation} run={run}/><Actions><Button disabled={busy} onClick={()=>setDraft(null)}>Cancel changes</Button><Button variant="primary" disabled={busy||sameConfig(draft,storage)} onClick={()=>setConfirmMove(true)}>Schedule relocation</Button></Actions></div>}
      <FailureNotice failure={failure} kinds={['choose','override','relocate']}/>
      <Disclosure label="Category locations" defer><PathList paths={categories.map(c=>({label:titleCase(c),path:storage.paths[c],overridden:Object.hasOwn(storage.overrides,c)}))}/></Disclosure>
    </Panel>
    <Panel title="Storage usage">
      <Actions><Button busy={operation==='inspect'} disabled={busy&&operation!=='inspect'} onClick={inspect}>{inspection?'Refresh usage':'Inspect storage'}</Button>{cancelInspection}</Actions>
      <FailureNotice failure={failure} kinds={['inspect']}/>{inspection&&<Usage inspection={inspection}/>}
    </Panel>
    <Panel title="Maintenance">
      <Actions><Button busy={operation==='preview'||operation==='clean'} disabled={busy&&operation!=='preview'&&operation!=='clean'} onClick={previewCleanup}>{operation==='clean'?'Cleaning…':'Preview cleanup'}</Button></Actions><FailureNotice failure={failure} kinds={['preview','clean','retention']}/>
      {preview&&!confirmClean&&preview.count===0&&<Notice kind={preview.errors.length?'error':'info'}>{preview.errors.length?'No eligible files found in the accessible locations.':'No eligible files to clean.'}</Notice>}
      {preview&&!confirmClean&&<Errors errors={preview.errors} label="Preview errors"/>}
      {receipt&&<CleanupReceipt receipt={receipt}/>}
      {!receipt&&inspection?.lastCleanup&&<Disclosure label="Last cleanup"><CleanupReceipt receipt={inspection.lastCleanup}/></Disclosure>}
      <Disclosure label="Retention policies">
        {!inspection?<Actions><Button busy={operation==='inspect'} disabled={busy&&operation!=='inspect'} onClick={inspect}>Load retention policies</Button></Actions>:<div className="px-storage-form">
          <Select label="Disposable category" value={category} disabled={busy} onChange={e=>selectCategory(e.currentTarget.value as DisposableCategory)} options={disposableCategories.map(c=>({value:c,label:titleCase(c)}))}/>
          <div className="px-fields"><TextField label="Maximum age (days)" type="number" min="0" step="any" value={age} disabled={busy} onChange={e=>{setAge(e.currentTarget.value);setPolicySaved(false);}}/><TextField label="Maximum size (MiB)" type="number" min="0" step="any" value={size} disabled={busy} onChange={e=>{setSize(e.currentTarget.value);setPolicySaved(false);}}/></div>
          {policyError&&<Notice kind="error">{policyError}</Notice>}{policySaved&&<Notice kind="success">Retention saved.</Notice>}
          <Actions><Button variant="primary" busy={operation==='retention'} disabled={busy&&operation!=='retention'} onClick={savePolicy}>Save retention</Button></Actions>
          <p>A zero age makes eligible files immediately due. Protected and unknown files are excluded.</p>
        </div>}
      </Disclosure>
    </Panel>
    <Panel title="Database backup">
      <Actions><Button busy={operation==='backup'} disabled={busy&&operation!=='backup'} onClick={createBackup}>Back up database</Button></Actions>
      <p>Database only, not a full library backup.</p><FailureNotice failure={failure} kinds={['backup']}/>
      {backup&&<><Notice kind="success">Database backup created.</Notice><PathDisplay>{backup}</PathDisplay></>}
    </Panel>
    <ConfirmDialog open={confirmClean} title="Clean eligible files?" confirmLabel="Clean files" onConfirm={clean} onDismiss={()=>setConfirmClean(false)}>
      {preview&&<div className="px-storage-detail"><p>{preview.count} {preview.count===1?'file':'files'} · approximately {formatBytes(preview.bytes)}</p><dl className="px-usage">{preview.totals.map(c=><div key={c.category}><dt>{titleCase(c.category)}</dt><dd>{formatBytes(c.bytes)}</dd></div>)}</dl><p>Eligibility is checked again when cleanup runs. Protected and unknown files are excluded.</p><Errors errors={preview.errors} label="Preview errors"/></div>}
    </ConfirmDialog>
    <ConfirmDialog open={confirmMove} title="Schedule relocation?" confirmLabel="Schedule" onConfirm={schedule} onDismiss={()=>setConfirmMove(false)}>
      {draft&&<div className="px-storage-detail"><PathDisplay>{draft.root}</PathDisplay>{categories.some(c=>draft.overrides[c]!==storage.overrides[c])&&<dl className="px-usage">{categories.filter(c=>draft.overrides[c]!==storage.overrides[c]).map(c=><div key={c}><dt>{titleCase(c)}</dt><dd>{draft.overrides[c]??'Use data root'}</dd></div>)}</dl>}<p>Praxis will copy and verify changed locations on the next launch. Original files are retained.</p></div>}
    </ConfirmDialog>
  </>;
}

// Route module is imported only on the first explicit Settings navigation.
export default function SettingsView({appearance,...props}:SettingsProps&{appearance:ReturnType<typeof usePersistentAppearance>}) {
  return <><PageHeading title="Settings" motif="grid"/><Content key="settings"><Panel title="Appearance"><AppearanceControls appearance={appearance} extended/>{appearance.saving&&<LoadingState>Saving appearance…</LoadingState>}{appearance.error&&<Notice kind="error">{appearance.error}</Notice>}</Panel><StorageSettings {...props}/></Content></>;
}
