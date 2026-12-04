import { useState } from 'react';
import type { ReactNode } from 'react';
import { categories } from '../shared/desktop.ts';
import type { Category, StorageConfig } from '../shared/desktop.ts';
import { Actions, Button, Disclosure, PathDisplay, PathList, Select } from './ui/index.tsx';
export type Operation = 'load'|'choose'|'override'|'configure'|'inspect'|'preview'|'clean'|'retention'|'backup'|'relocate'|'cancel'|'learning-read'|'learning-write'|'learning-import'|'learning-anchor'|'learning-open'|'content-read'|'content-write'|'content-export'|'content-rebuild'|'progression-read'|'progression-write';
export type Failure = { operation: Operation; message: string };
export type Run = <T>(operation: Operation, action: () => Promise<T>) => Promise<T|undefined>;
export type Shared = { operation: Operation|null; run: Run };
const titleCase = (s: string) => s.charAt(0).toUpperCase()+s.slice(1);
export function LocationEditor({config,onChange,operation,run,rootLabel='Choose directory',rootActions}:Shared&{config:StorageConfig;onChange:(c:StorageConfig)=>void;rootLabel?:string;rootActions?:ReactNode}){
  const [category,setCategory]=useState<Category>('library');
  const busy=operation!==null;
  const chooseRoot=()=>void run('choose',async()=>{const selected=await window.praxis.chooseDirectory();if(selected!==null)onChange({...config,root:selected});});
  const chooseOverride=()=>void run('override',async()=>{const selected=await window.praxis.chooseDirectory();if(selected!==null)onChange({...config,overrides:{...config.overrides,[category]:selected}});});
  const removeOverride=()=>{const overrides={...config.overrides};delete overrides[category];onChange({...config,overrides});};
  return <div className="px-storage-editor">
    <PathDisplay>{config.root}</PathDisplay>
    <Actions><Button disabled={busy&&operation!=='choose'} busy={operation==='choose'} onClick={chooseRoot}>{rootLabel}</Button>{rootActions}</Actions>
    <Disclosure label="Custom category locations">
      <div className="px-storage-editor">
        <Select label="Storage category" value={category} disabled={busy} onChange={e=>setCategory(e.currentTarget.value as Category)} options={categories.map(c=>({value:c,label:titleCase(c)}))}/>
        <Actions><Button busy={operation==='override'} disabled={busy&&operation!=='override'} onClick={chooseOverride}>Choose override directory</Button>{config.overrides[category]&&<Button disabled={busy} onClick={removeOverride}>Use data root</Button>}</Actions>
        <p>Each override uses a dedicated Praxis subfolder.</p>
        {Object.keys(config.overrides).length>0&&<PathList paths={categories.filter(c=>config.overrides[c]!==undefined).map(c=>({label:titleCase(c),path:config.overrides[c]!}))}/>}
      </div>
    </Disclosure>
  </div>;
}

