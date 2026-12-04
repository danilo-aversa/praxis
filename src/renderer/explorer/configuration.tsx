import { useState } from 'react';
import type { ModelConfig } from '../../shared/explorer.ts';
import { Actions, Button, Notice, Select, TextArea, TextField } from '../ui/index.tsx';
import './explorer.css';

export function integer(text:string,label:string,min=-1000000,max=1000000){
  if(!/^[+-]?\d+$/.test(text.trim()))throw Error(label+' must be an integer.');
  const value=Number(text);
  if(!Number.isSafeInteger(value)||value<min||value>max)throw Error(label+' must be between '+min+' and '+max+'.');
  return value;
}
const numbers=(text:string,max:number)=>{const values=text.trim()?text.trim().split(/[\s,]+/).map((v,i)=>integer(v,'Value '+(i+1))):[];if(values.length>max)throw Error('At most '+max+' values.');return values;};
const nodeIds=(text:string)=>text.trim()?text.trim().split(/[\s,]+/):[];
export function ConfigForm({value,onApply,busy=false,label='Apply inputs (reset history)'}:{value:ModelConfig;onApply:(config:ModelConfig)=>Promise<boolean>;busy?:boolean;label?:string}){
  const [values,setValues]=useState(value.type==='graph-traversal'?'':value.values.join(', '));
  const [target,setTarget]=useState(value.type==='search-comparison'?String(value.target):'0');
  const [mode,setMode]=useState<'stack'|'queue'>(value.type==='stack-queue'?value.mode:'stack');
  const [capacity,setCapacity]=useState(value.type==='stack-queue'?String(value.capacity):'8');
  const [nodes,setNodes]=useState(value.type==='graph-traversal'?value.nodes.join(', '):'');
  const [edges,setEdges]=useState(value.type==='graph-traversal'?value.edges.map(e=>e.from+' -> '+e.to).join('\n'):'');
  const [start,setStart]=useState(value.type==='graph-traversal'?value.start:'');
  const [error,setError]=useState(''),[pending,setPending]=useState(false);
  const apply=async()=>{
    if(pending||busy)return;
    setError('');setPending(true);
    try{
      let config:ModelConfig;
      if(value.type==='search-comparison')config={type:value.type,values:numbers(values,64),target:integer(target,'Target')};
      else if(value.type==='stack-queue')config={type:value.type,mode,capacity:integer(capacity,'Capacity',1,32),values:numbers(values,32)};
      else {
        const ids=nodeIds(nodes);
        if(ids.length<1||ids.length>24)throw Error('Enter 1 to 24 node IDs.');
        if(new Set(ids).size!==ids.length)throw Error('Node IDs must be unique.');
        const links=edges.trim()?edges.trim().split(/\r?\n/).map((line,i)=>{const pair=line.split('->').map(s=>s.trim());if(pair.length!==2||!pair[0]||!pair[1])throw Error('Edge '+(i+1)+': use from -> to.');return {from:pair[0],to:pair[1]};}):[];
        if(links.length>96)throw Error('At most 96 directed edges.');
        config={type:value.type,nodes:ids,edges:links,start:start.trim()};
      }
      await onApply(config);
    }catch(e){setError(String(e));}finally{setPending(false);}
  };
  return <div className="px-model-form">
    {value.type==='search-comparison'?<><TextArea label="Sorted integer values" rows={3} value={values} maxLength={1024} disabled={busy||pending} hint="Up to 64 values, separated by commas or spaces. Leave empty for an empty array." onChange={e=>setValues(e.currentTarget.value)}/><TextField label="Target" type="number" step={1} min={-1000000} max={1000000} value={target} disabled={busy||pending} onChange={e=>setTarget(e.currentTarget.value)}/></>:value.type==='stack-queue'?<><Select label="Sequence mode" value={mode} disabled={busy||pending} options={[{value:'stack',label:'Stack (LIFO)'},{value:'queue',label:'Queue (FIFO)'}]} onChange={e=>setMode(e.currentTarget.value as 'stack'|'queue')}/><TextField label="Capacity" type="number" step={1} min={1} max={32} value={capacity} disabled={busy||pending} onChange={e=>setCapacity(e.currentTarget.value)}/><TextArea label="Initial values" rows={3} maxLength={512} value={values} disabled={busy||pending} onChange={e=>setValues(e.currentTarget.value)}/></>:<><TextArea label="Node IDs" rows={2} maxLength={2048} value={nodes} disabled={busy||pending} hint="Unique IDs separated by commas or spaces." onChange={e=>setNodes(e.currentTarget.value)}/><TextArea label="Directed edges" rows={4} maxLength={8192} value={edges} disabled={busy||pending} hint="One from -> to pair per line, in traversal order." onChange={e=>setEdges(e.currentTarget.value)}/><TextField label="Start node" maxLength={128} value={start} disabled={busy||pending} onChange={e=>setStart(e.currentTarget.value)}/></>}
    {error&&<Notice kind="error">{error}</Notice>}
    <Actions><Button variant="primary" busy={pending} disabled={busy||pending} onClick={()=>void apply()}>{label}</Button></Actions>
  </div>;
}
