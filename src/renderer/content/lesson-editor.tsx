import { useState } from 'react';
import type { Activity, Block, BlockType, Objective, Question, Task } from '../../shared/learning.ts';
import { Actions, Button, ConfirmDialog, Disclosure, Panel, Select, Switch, TextArea, TextField } from '../ui/index.tsx';
import { ActivityForm, SemanticBlock } from '../learning/reader.tsx';
import './content.css';
export type EditableQuestion=Question&{correctChoiceId:string;feedback:string};
export type EditableActivity=Omit<Activity,'questions'>&{questions:EditableQuestion[]};
export type EditableTask=EditableActivity&Pick<Task,'kind'>;
export type EditableBlock=Exclude<Block,{type:'quiz'}>|{id:string;type:'quiz';question:EditableQuestion};
export type EditableLesson={id:string;title:string;objectives:Objective[];blocks:EditableBlock[];tasks:EditableTask[];finalAssessment:EditableActivity};
export const newId=(prefix:string)=>prefix+'-'+crypto.randomUUID();
export function move<T>(items:readonly T[],index:number,direction:-1|1):T[]{
  const next=index+direction;if(next<0||next>=items.length)return [...items];
  const copy=[...items];[copy[index],copy[next]]=[copy[next],copy[index]];return copy;
}
export function question(objectiveId:string):EditableQuestion{
  const a={id:newId('choice'),text:''},b={id:newId('choice'),text:''};
  return {id:newId('question'),prompt:'',choices:[a,b],correctChoiceId:a.id,objectiveId,weight:1,critical:false,feedback:''};
}
export function activity(objectiveId:string,title:string):EditableActivity{
  return {id:newId('activity'),title,instructions:'',questions:[question(objectiveId)],passPercent:80};
}
export function newLesson():EditableLesson{
  const objective={id:newId('objective'),text:''};
  return {id:newId('lesson'),title:'Untitled lesson',objectives:[objective],blocks:[{id:newId('block'),type:'text',text:''}],tasks:[{...activity(objective.id,'Core Task'),kind:'core'}],finalAssessment:activity(objective.id,'Final Assessment')};
}
function makeBlock(type:BlockType,objectiveId:string):EditableBlock{
  const id=newId('block');
  switch(type){
    case 'heading':return {id,type,text:'',level:2};
    case 'text':return {id,type,text:''};
    case 'code':return {id,type,language:'text',code:''};
    case 'diagram':return {id,type,description:'',nodes:[{id:newId('node'),label:''}],edges:[]};
    case 'quiz':return {id,type,question:question(objectiveId)};
  }
}
function replace<T>(items:readonly T[],index:number,next:T):T[]{return items.map((item,i)=>i===index?next:item);}
export function Reorder({index,count,onMove,onRemove,label}:{index:number;count:number;onMove:(d:-1|1)=>void;onRemove?:()=>void;label:string}){
  const [confirm,setConfirm]=useState(false);
  return <><Actions><Button variant="quiet" aria-label={'Move '+label+' up'} disabled={index===0} onClick={()=>onMove(-1)}>Up</Button><Button variant="quiet" aria-label={'Move '+label+' down'} disabled={index===count-1} onClick={()=>onMove(1)}>Down</Button>{onRemove&&<Button variant="quiet" aria-label={'Remove '+label} onClick={()=>setConfirm(true)}>Remove</Button>}</Actions><ConfirmDialog open={confirm} title={'Remove '+label+'?'} confirmLabel="Remove" onConfirm={()=>{setConfirm(false);onRemove?.();}} onDismiss={()=>setConfirm(false)}>This removes the item from the working draft, not from a committed revision.</ConfirmDialog></>;
}
function QuestionEditor({value,onChange,objectives}:{value:EditableQuestion;onChange:(q:EditableQuestion)=>void;objectives:Objective[]}){
  const patch=(p:Partial<EditableQuestion>)=>onChange({...value,...p});
  return <div className="px-author-stack">
    <TextArea label="Question" value={value.prompt} rows={2} maxLength={4000} onChange={e=>patch({prompt:e.currentTarget.value})}/>
    <div className="px-author-fields"><Select label="Learning objective" value={value.objectiveId} options={[{value:'',label:'Choose an objective'},...objectives.map((o,i)=>({value:o.id,label:o.text||'Objective '+(i+1)}))]} onChange={e=>patch({objectiveId:e.currentTarget.value})}/><TextField label="Weight" type="number" min={1} max={100} value={value.weight} onChange={e=>patch({weight:Number(e.currentTarget.value)})}/><Switch label="Essential criterion" checked={value.critical} onChange={critical=>patch({critical})}/></div>
    {value.choices.map((choice,i)=><div className="px-author-row" key={choice.id}><TextField label={'Choice '+(i+1)} value={choice.text} maxLength={4000} onChange={e=>patch({choices:replace(value.choices,i,{...choice,text:e.currentTarget.value})})}/>{value.choices.length>2&&<Button variant="quiet" aria-label={'Remove choice '+(i+1)} onClick={()=>patch({choices:value.choices.filter(c=>c.id!==choice.id),correctChoiceId:value.correctChoiceId===choice.id?'':value.correctChoiceId})}>Remove</Button>}</div>)}
    <Actions><Button disabled={value.choices.length>=12} onClick={()=>patch({choices:[...value.choices,{id:newId('choice'),text:''}]})}>Add choice</Button></Actions>
    <Select label="Correct choice" value={value.correctChoiceId} options={[{value:'',label:'Choose the correct choice'},...value.choices.map((c,i)=>({value:c.id,label:'Choice '+(i+1)+(c.text?' — '+c.text.slice(0,100):'')}))]} onChange={e=>patch({correctChoiceId:e.currentTarget.value})}/>
    <TextArea label="Feedback" rows={2} value={value.feedback} maxLength={4000} onChange={e=>patch({feedback:e.currentTarget.value})}/>
  </div>;
}
function ActivityEditor({value,onChange,objectives}:{value:EditableActivity;onChange:(a:EditableActivity)=>void;objectives:Objective[]}){
  const patch=(p:Partial<EditableActivity>)=>onChange({...value,...p});
  return <div className="px-author-stack">
    <TextField label="Activity title" value={value.title} maxLength={200} onChange={e=>patch({title:e.currentTarget.value})}/>
    <TextArea label="Instructions" value={value.instructions} rows={2} maxLength={4000} onChange={e=>patch({instructions:e.currentTarget.value})}/>
    <TextField label="Pass percentage" type="number" min={1} max={100} value={value.passPercent} onChange={e=>patch({passPercent:Number(e.currentTarget.value)})}/>
    {value.questions.map((q,i)=><Disclosure key={q.id} label={'Question '+(i+1)+(q.prompt?' — '+q.prompt.slice(0,65):'')} defer><div className="px-author-stack"><QuestionEditor value={q} objectives={objectives} onChange={next=>patch({questions:replace(value.questions,i,next)})}/><Reorder label={'question '+(i+1)} index={i} count={value.questions.length} onMove={d=>patch({questions:move(value.questions,i,d)})} onRemove={value.questions.length>1?()=>patch({questions:value.questions.filter(x=>x.id!==q.id)}):undefined}/></div></Disclosure>)}
    <Actions><Button disabled={value.questions.length>=64||!objectives.length} onClick={()=>patch({questions:[...value.questions,question(objectives[0].id)]})}>Add question</Button></Actions>
  </div>;
}
function BlockEditor({block,onChange,objectives}:{block:EditableBlock;onChange:(b:EditableBlock)=>void;objectives:Objective[]}){
  if(block.type==='heading')return <div className="px-author-stack"><TextField label="Heading" value={block.text} maxLength={200} onChange={e=>onChange({...block,text:e.currentTarget.value})}/><Select label="Heading level" value={String(block.level)} options={[{value:'2',label:'Section'},{value:'3',label:'Subsection'}]} onChange={e=>onChange({...block,level:Number(e.currentTarget.value) as 2|3})}/></div>;
  if(block.type==='text')return <TextArea label="Text" rows={5} value={block.text} maxLength={32000} onChange={e=>onChange({...block,text:e.currentTarget.value})}/>;
  if(block.type==='code')return <div className="px-author-stack"><TextField label="Language" maxLength={32} value={block.language} onChange={e=>onChange({...block,language:e.currentTarget.value})}/><TextArea label="Code" rows={6} value={block.code} maxLength={32000} onChange={e=>onChange({...block,code:e.currentTarget.value})}/></div>;
  if(block.type==='quiz')return <QuestionEditor value={block.question} objectives={objectives} onChange={question=>onChange({...block,question})}/>;
  const options=block.nodes.map((n,i)=>({value:n.id,label:n.label||'Node '+(i+1)}));
  return <div className="px-author-stack">
    <TextArea label="Diagram description" rows={2} value={block.description} maxLength={4000} onChange={e=>onChange({...block,description:e.currentTarget.value})}/>
    {block.nodes.map((n,i)=><div className="px-author-row" key={n.id}><TextField label={'Node '+(i+1)} value={n.label} maxLength={200} onChange={e=>onChange({...block,nodes:replace(block.nodes,i,{...n,label:e.currentTarget.value})})}/><Button variant="quiet" disabled={block.nodes.length===1} aria-label={'Remove node '+(i+1)} onClick={()=>onChange({...block,nodes:block.nodes.filter(x=>x.id!==n.id),edges:block.edges.filter(x=>x.from!==n.id&&x.to!==n.id)})}>Remove</Button></div>)}
    <Actions><Button disabled={block.nodes.length>=24} onClick={()=>onChange({...block,nodes:[...block.nodes,{id:newId('node'),label:''}]})}>Add node</Button></Actions>
    {block.edges.map((edge,i)=><div className="px-author-stack" key={i}><div className="px-author-fields"><Select label={'Edge '+(i+1)+' from'} options={options} value={edge.from} onChange={e=>onChange({...block,edges:replace(block.edges,i,{...edge,from:e.currentTarget.value})})}/><Select label={'Edge '+(i+1)+' to'} options={options} value={edge.to} onChange={e=>onChange({...block,edges:replace(block.edges,i,{...edge,to:e.currentTarget.value})})}/></div><TextField label="Relation label" value={edge.label??''} maxLength={200} onChange={e=>{const label=e.currentTarget.value;const {label:old,...rest}=edge;onChange({...block,edges:replace(block.edges,i,label?{...rest,label}:rest)});}}/><Actions><Button variant="quiet" onClick={()=>onChange({...block,edges:block.edges.filter((_,j)=>i!==j)})}>Remove edge</Button></Actions></div>)}
    <Actions><Button disabled={block.edges.length>=48||!block.nodes.length} onClick={()=>onChange({...block,edges:[...block.edges,{from:block.nodes[0].id,to:block.nodes.at(-1)!.id}]})}>Add edge</Button></Actions>
  </div>;
}
export function LessonEditor({lesson,onChange}:{lesson:EditableLesson;onChange:(l:EditableLesson)=>void}){
  const [tab,setTab]=useState<'content'|'assessment'|'preview'>('content');
  const [selected,setSelected]=useState(lesson.blocks[0]?.id??'');
  const [blockType,setBlockType]=useState<BlockType>('text');
  const patch=(p:Partial<EditableLesson>)=>onChange({...lesson,...p});
  const index=lesson.blocks.findIndex(b=>b.id===selected),block=lesson.blocks[index];
  const noop=async()=>undefined;
  return <div className="px-author-stack">
    <Actions>{(['content','assessment','preview'] as const).map(t=><Button key={t} variant={t===tab?'primary':'quiet'} aria-pressed={t===tab} onClick={()=>setTab(t)}>{t==='content'?'Lesson content':t==='assessment'?'Tasks & assessment':'Preview lesson'}</Button>)}</Actions>
    {tab==='preview'?<><p className="px-study-meta">Draft preview · responses are not recorded or graded.</p><Panel title={lesson.title}><ul className="px-objectives">{lesson.objectives.map(o=><li key={o.id}>{o.text}</li>)}</ul></Panel><article aria-label="Lesson preview" className="px-study-document">{lesson.blocks.map(b=><section className="px-study-block" key={b.id}><SemanticBlock block={b} busy={false} onSubmit={noop} preview/></section>)}</article><Panel title="Core Tasks">{lesson.tasks.filter(t=>t.kind==='core').map(t=><ActivityForm key={t.id} kind="core" activity={t} busy={false} onSubmit={noop} preview/>)}</Panel>{lesson.tasks.some(t=>t.kind==='advanced')&&<Panel title="Advanced Tasks">{lesson.tasks.filter(t=>t.kind==='advanced').map(t=><ActivityForm key={t.id} kind="advanced" activity={t} busy={false} onSubmit={noop} preview/>)}</Panel>}<Panel title="Final Assessment"><ActivityForm activity={lesson.finalAssessment} kind="final" busy={false} onSubmit={noop} preview/></Panel></>:
    tab==='content'?<><Panel title="Lesson details"><TextField label="Lesson title" maxLength={200} value={lesson.title} onChange={e=>patch({title:e.currentTarget.value})}/>{lesson.objectives.map((o,i)=><div key={o.id} className="px-author-row"><TextArea label={'Objective '+(i+1)} rows={2} maxLength={4000} value={o.text} onChange={e=>patch({objectives:replace(lesson.objectives,i,{...o,text:e.currentTarget.value})})}/><Button variant="quiet" disabled={lesson.objectives.length<=1} onClick={()=>patch({objectives:lesson.objectives.filter(x=>x.id!==o.id)})}>Remove objective</Button></div>)}<Actions><Button disabled={lesson.objectives.length>=64} onClick={()=>patch({objectives:[...lesson.objectives,{id:newId('objective'),text:''}]})}>Add objective</Button></Actions></Panel>
    <Panel title="Blocks"><div className="px-author-fields"><Select label="Block" value={selected} options={[{value:'',label:'Choose block'},...lesson.blocks.map((b,i)=>({value:b.id,label:(i+1)+'. '+b.type}))]} onChange={e=>setSelected(e.currentTarget.value)}/><Select label="Block type" value={blockType} options={['text','heading','code','diagram','quiz'].map(t=>({value:t,label:t}))} onChange={e=>setBlockType(e.currentTarget.value as BlockType)}/><Button disabled={lesson.blocks.length>=1000} onClick={()=>{const b=makeBlock(blockType,lesson.objectives[0]?.id??'');patch({blocks:[...lesson.blocks,b]});setSelected(b.id);}}>Add block</Button></div>{block&&<><BlockEditor key={block.id} block={block} objectives={lesson.objectives} onChange={b=>patch({blocks:replace(lesson.blocks,index,b)})}/><Reorder index={index} count={lesson.blocks.length} label="block" onMove={d=>patch({blocks:move(lesson.blocks,index,d)})} onRemove={lesson.blocks.length>1?()=>{const blocks=lesson.blocks.filter(b=>b.id!==selected);patch({blocks});setSelected(blocks[Math.max(0,index-1)]?.id??'');}:undefined}/></>}</Panel></>:
    <><Panel title="Tasks">{lesson.tasks.map((t,i)=><Disclosure key={t.id} label={(t.kind==='core'?'Core · ':'Advanced · ')+(t.title||'Untitled task')} defer><div className="px-author-stack"><Select label="Task type" value={t.kind} options={[{value:'core',label:'Core'},{value:'advanced',label:'Advanced'}]} onChange={e=>patch({tasks:replace(lesson.tasks,i,{...t,kind:e.currentTarget.value as EditableTask['kind']})})}/><ActivityEditor value={t} objectives={lesson.objectives} onChange={a=>patch({tasks:replace(lesson.tasks,i,{...a,kind:t.kind})})}/><Reorder index={i} count={lesson.tasks.length} label="task" onMove={d=>patch({tasks:move(lesson.tasks,i,d)})} onRemove={lesson.tasks.length>1?()=>patch({tasks:lesson.tasks.filter(x=>x.id!==t.id)}):undefined}/></div></Disclosure>)}<Actions><Button disabled={lesson.tasks.length>=64} onClick={()=>patch({tasks:[...lesson.tasks,{...activity(lesson.objectives[0]?.id??'','Advanced Task'),kind:'advanced'}]})}>Add task</Button></Actions></Panel><Panel title="Final Assessment"><ActivityEditor value={lesson.finalAssessment} objectives={lesson.objectives} onChange={finalAssessment=>patch({finalAssessment})}/></Panel></>}
  </div>;
}
