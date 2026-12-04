import { useEffect } from 'react';
import type { Anchor, CourseSummary } from '../../shared/learning.ts';
import { Actions, Button, Content, EmptyState, LoadingState, Notice, PageHeading, Panel } from '../ui/index.tsx';
import type { LearningRun } from './operations.ts';
export type HomeSnapshot={resume:Anchor|null;first:CourseSummary|null};
export function LearningHome({data,onData,run,onLibrary,onResume,onReview,failure}:{data?:HomeSnapshot;onData:(value:HomeSnapshot)=>void;run:LearningRun;onLibrary:()=>void;onResume:(anchor:Anchor)=>void;onReview:()=>void;failure?:string}){
  const load=()=>void run('learning-read',async()=>{
    const page=await window.praxis.listCourses(0,1);
    const resume=await window.praxis.getResume();
    onData({first:page.items[0]??null,resume});
  });
  useEffect(()=>{if(!data)load();},[]);
  return <><PageHeading title="Home"/><Content>
    {!data?(failure?<><Notice kind="error">{failure}</Notice><Actions><Button onClick={load}>Retry</Button></Actions></>:<LoadingState>Loading library…</LoadingState>):
      data.resume?<Panel title="Continue studying"><p>{data.first?.id===data.resume.courseId?data.first.title:'Resume your last saved lesson.'}</p><Actions><Button variant="primary" onClick={()=>onResume(data.resume!)}>Continue studying</Button><Button onClick={onLibrary}>Open library</Button></Actions></Panel>:
      data.first?<Panel title="Your library"><p>{data.first.title}</p><Actions><Button variant="primary" onClick={onLibrary}>Open library</Button></Actions></Panel>:
      <EmptyState><Actions><Button variant="primary" onClick={onLibrary}>Open library</Button></Actions></EmptyState>}
    {data&&<Panel title="Review"><Actions><Button onClick={onReview}>Open review queue</Button></Actions></Panel>}
  </Content></>;
}
