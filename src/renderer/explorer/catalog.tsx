import { useEffect, useState } from 'react';
import type { ExplorerRef, ModelCatalogItem } from '../../shared/explorer.ts';
import type { Page } from '../../shared/learning.ts';
import type { SearchLocator } from '../../shared/content.ts';
import type { Run, Operation } from '../storage-location.tsx';
import { Actions, Button, Content, EmptyState, LoadingState, Notice, PageHeading, Panel, TextField } from '../ui/index.tsx';
import { DurableModel } from './model.tsx';
import './explorer.css';
type Props={selected?:ExplorerRef;onSelect:(ref?:ExplorerRef)=>void;onOpen:(locator:SearchLocator)=>void;run:Run;operation:Operation|null;failure?:string};
export default function ExplorerView({selected,onSelect,onOpen,run,operation,failure}:Props){
  const [query,setQuery]=useState(''),[submitted,setSubmitted]=useState(''),[page,setPage]=useState<Page<ModelCatalogItem>>(),[offset,setOffset]=useState(0);
  const busy=operation!==null;
  const load=(q:string,o=0)=>void run('content-read',async()=>{const result=await window.praxis.listExplorerModels(q,o,20);setPage(result);setSubmitted(q);setOffset(o);});
  useEffect(()=>{if(!selected)load('');},[]);
  const back=()=>{onSelect(undefined);if(!page)load(submitted,offset);window.scrollTo(0,0);};
  return <><PageHeading title="Explorer" eyebrow="INTERACTIVE LEARNING" motif="grid" description="Inspect deterministic models of computing behavior."/><Content stationary>
    {failure&&<Notice kind="error">{failure}</Notice>}
    {selected?<><Actions><Button disabled={busy} onClick={back}>Back to models</Button>{selected.kind==='lesson'&&<Button disabled={busy} onClick={()=>onOpen(selected)}>Open source lesson</Button>}</Actions><DurableModel key={JSON.stringify(selected)} modelRef={selected} disabled={busy}/></>:<Panel title="Model catalog"><p>Free exploration never records assessment evidence or XP. Personal demo templates and installed course models run locally.</p><div className="px-model-controls"><TextField label="Find models" type="search" value={query} maxLength={200} disabled={busy} onChange={e=>setQuery(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Enter'&&!busy)load(query.trim());}}/><Button disabled={busy} onClick={()=>load(query.trim())}>Search models</Button></div>
      {!page?(failure?<Actions><Button disabled={busy} onClick={()=>load(query.trim())}>Retry catalog</Button></Actions>:<LoadingState>Loading models…</LoadingState>):page.items.length===0?<EmptyState title="No matching models"/>:<ul className="px-model-catalog">{page.items.map(item=><li key={JSON.stringify(item.ref)}><strong>{item.title}</strong><p>{item.description}</p><p className="px-model-meta">{item.origin==='personal-demo'?'Personal demo':'Installed course'} · {item.author} · {item.license}</p>{!item.available&&<Notice>Model unavailable.</Notice>}<Actions><Button disabled={busy||!item.available} onClick={()=>{onSelect(item.ref);window.scrollTo(0,0);}}>Open {item.title}</Button>{item.ref.kind==='lesson'&&<Button disabled={busy} onClick={()=>{if(item.ref.kind==='lesson')onOpen(item.ref);}}>Open source lesson</Button>}</Actions></li>)}</ul>}
      {page&&<Actions>{offset>0&&<Button disabled={busy} onClick={()=>load(submitted,Math.max(0,offset-20))}>Previous models</Button>}{page.nextOffset!==null&&<Button disabled={busy} onClick={()=>load(submitted,page.nextOffset!)}>Next models</Button>}</Actions>}</Panel>}
  </Content></>;
}
