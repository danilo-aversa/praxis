import { useState } from 'react';
import type { SearchHit,SearchLocator,SearchQuery,SearchResult } from '../../shared/content.ts';
import { Actions, Button, Content, EmptyState, Notice, PageHeading, Panel, Select, TextField } from '../ui/index.tsx';
import type { Run,Operation } from '../storage-location.tsx';
import '../learning/learning.css';
import './content.css';
export type OpenLocator=(locator:SearchLocator)=>void;
export default function SearchView({run,operation,failure,onOpen}:{run:Run;operation:Operation|null;failure?:string;onOpen:OpenLocator}){
  const [query,setQuery]=useState(''),[kind,setKind]=useState(''),[language,setLanguage]=useState('');
  const [result,setResult]=useState<SearchResult>(),[submitted,setSubmitted]=useState<SearchQuery>(),[elapsed,setElapsed]=useState(0);
  const [rebuild,setRebuild]=useState<string>();
  const busy=operation!==null;
  const search=(q:SearchQuery,offset=0)=>void run('content-read',async()=>{
    const start=performance.now();const page=await window.praxis.searchContent({...q,offset,limit:30});
    setElapsed(performance.now()-start);setSubmitted(q);setResult(prev=>({...page,items:offset?[...(prev?.items??[]),...page.items]:page.items}));
  });
  const dispatch=()=>{if(query.trim())search({query:query.trim(),kind:kind?kind as SearchQuery['kind']:undefined,language:language.trim()||undefined});};
  const keyOf=(h:SearchHit)=>JSON.stringify(h.locator);
  return <><PageHeading title="Search" motif="grid"/><Content stationary>
    <Panel><div className="px-author-stack"><TextField label="Search local content" type="search" maxLength={200} value={query} onChange={e=>setQuery(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Enter'&&!busy)dispatch();}}/><div className="px-author-fields"><Select label="Content type" value={kind} options={[{value:'',label:'All content'},{value:'course',label:'Courses'},{value:'lesson',label:'Lessons'},{value:'concept',label:'Concepts'}]} onChange={e=>setKind(e.currentTarget.value)}/><TextField label="Language (optional)" value={language} maxLength={32} onChange={e=>setLanguage(e.currentTarget.value)}/><Button variant="primary" disabled={!query.trim()||busy} onClick={dispatch}>Search</Button></div></div></Panel>
    {failure&&<Notice kind="error">{failure}</Notice>}{rebuild&&<Notice>{rebuild}</Notice>}
    {result&&!result.complete&&<Notice>Search index is incomplete. Some content may not appear.</Notice>}
    {result?<Panel title={submitted?'Results for “'+submitted.query+'”':'Results'}><p role="status" className="px-author-status">{result.items.length} shown · {Math.round(elapsed)} ms service response</p>{result.items.length===0?<EmptyState title="No matching content"/>:<ul className="px-author-list">{result.items.map(h=><li key={keyOf(h)}><Button variant="quiet" className="px-study-row" disabled={busy||!h.available} onClick={()=>onOpen(h.locator)}>{h.title}</Button><span className="px-author-status">{h.locator.kind} · {h.language}{h.exact?' · Exact match':''}{!h.available?' · Unavailable':''}</span><p>{h.snippet}</p></li>)}</ul>}{result.nextOffset!==null&&submitted&&<Actions><Button disabled={busy} onClick={()=>search(submitted,result.nextOffset!)}>Load more results</Button></Actions>}</Panel>:<EmptyState title="Search your library and knowledge base"/>}
    <Panel><Actions><Button disabled={busy} onClick={()=>void run('content-rebuild',async()=>{const r=await window.praxis.rebuildSearch();setRebuild(r.indexed+' indexed'+(r.errors.length?' · '+r.errors.join('; '):''));if(submitted){const page=await window.praxis.searchContent({...submitted,offset:0,limit:30});setResult(page);}})}>Rebuild search index</Button></Actions></Panel>
  </Content></>;
}
