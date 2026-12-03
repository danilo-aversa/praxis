import { useState } from 'react';
import type { DraftSummary } from '../../shared/content.ts';
import { Actions, Button, LoadingState, Panel } from '../ui/index.tsx';
import type { Run,Operation } from '../storage-location.tsx';
import type { EditorTarget } from './editor.tsx';
import './content.css';
export function DraftList({run,operation,failure,onOpen}:{run:Run;operation:Operation|null;failure?:string;onOpen:(target:EditorTarget)=>void}){
  const [items,setItems]=useState<DraftSummary[]>(),[next,setNext]=useState<number|null>(null);
  const load=(offset=0)=>void run('content-read',async()=>{const page=await window.praxis.listDrafts(offset,30);setItems(v=>offset===0?page.items:[...(v??[]),...page.items]);setNext(page.nextOffset);});

  return <Panel title="Course drafts"><Actions><Button variant="primary" disabled={operation!==null} onClick={()=>onOpen({})}>New course</Button></Actions>{!items?<Actions><Button onClick={()=>load()} disabled={operation!==null}>Browse drafts</Button></Actions>:items.length===0?<p>No saved drafts.</p>:<ul className="px-author-list">{items.map(d=><li key={d.id}><Button variant="quiet" disabled={operation!==null} onClick={()=>onOpen({draftId:d.id})}>{d.title||'Untitled course'}</Button><span className="px-author-status">Version {d.version} · {new Date(d.updatedAt).toLocaleString()}</span></li>)}</ul>}{next!==null&&<Actions><Button disabled={operation!==null} onClick={()=>load(next)}>Load more drafts</Button></Actions>}</Panel>;
}
