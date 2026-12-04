import { createHash } from 'node:crypto';
import type { Activity,Block,Objective,Question,Task } from '../../shared/learning.ts';
import { blockTypes } from '../../shared/learning.ts';
import { definition,scenario,assertScenario } from '../explorer/models.ts';
import { CourseZip,parseJSON } from './zip.ts';
import type { AuthoredQuestion,AuthoredActivity,AuthoredTask,AuthoredBlock,AuthoredLesson } from '../../shared/content.ts';
export type { AuthoredQuestion,AuthoredActivity,AuthoredTask,AuthoredBlock,AuthoredLesson } from '../../shared/content.ts';
export interface LessonEntry {id:string;title:string;path:string;sha256:string}
export interface Manifest {schemaVersion:1|2;id:string;revisionId:string;version:number;parentRevisionId:string|null;title:string;summary:string;language:string;author:string;license:string;modules:{id:string;title:string;lessons:LessonEntry[]}[]}
export const sha256=(b:Uint8Array|string)=>createHash('sha256').update(b).digest('hex');
export function insist(ok:unknown,message:string):asserts ok {if(!ok)throw new Error(message);}
export function id(v:unknown):string {insist(typeof v==='string'&&v===v.trim()&&/^[a-z][a-z0-9-]{0,63}$/.test(v),'Invalid stable ID');return v;}
export function obj(v:unknown,keys:string[],optional:string[]=[]):Record<string,unknown>{
  insist(v!==null&&typeof v==='object'&&!Array.isArray(v),'Expected object');
  const o=v as Record<string,unknown>;
  insist(keys.every(k=>Object.hasOwn(o,k))&&Object.keys(o).every(k=>keys.includes(k)||optional.includes(k)),'Unexpected or missing fields');return o;
}
function str(v:unknown,max=4000):string {insist(typeof v==='string'&&v.trim().length>0&&v.length<=max&&!v.includes('\0'),'Invalid text');return v;}
function int(v:unknown,min:number,max:number):number {insist(typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max,'Invalid integer');return v;}
function bool(v:unknown):boolean {insist(typeof v==='boolean','Invalid boolean');return v;}
function list<T>(v:unknown,min:number,max:number,fn:(x:unknown)=>T):T[]{insist(Array.isArray(v)&&v.length>=min&&v.length<=max,'Invalid list length');return v.map(fn);}
function unique<T extends {id:string}>(xs:T[]):T[]{insist(new Set(xs.map(x=>x.id)).size===xs.length,'Duplicate stable ID');return xs;}
export function manifest(v:unknown):Manifest{
  const o=obj(v,['schemaVersion','id','revisionId','version','parentRevisionId','title','summary','language','author','license','modules']);
  insist(o.schemaVersion===1||o.schemaVersion===2,'Unsupported course schemaVersion');
  const modules=unique(list(o.modules,1,64,x=>{
    const m=obj(x,['id','title','lessons']);return {id:id(m.id),title:str(m.title,200),lessons:unique(list(m.lessons,1,200,y=>{
      const l=obj(y,['id','title','path','sha256']),lid=id(l.id);
      insist(l.path==='lessons/'+lid+'.json'&&typeof l.sha256==='string'&&/^[0-9a-f]{64}$/.test(l.sha256),'Invalid lesson locator/hash');return {id:lid,title:str(l.title,200),path:l.path,sha256:l.sha256};
    }))};
  }));
  const lessons=unique(modules.flatMap(m=>m.lessons));insist(lessons.length<=200,'Too many lessons');
  const version=int(o.version,1,1000000),parentRevisionId=o.parentRevisionId===null?null:id(o.parentRevisionId);
  insist((version===1)===(parentRevisionId===null)&&parentRevisionId!==o.revisionId,'Invalid revision lineage');
  const language=str(o.language,32);insist(/^[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*$/.test(language),'Invalid language');
  return {schemaVersion:o.schemaVersion,id:id(o.id),revisionId:id(o.revisionId),version,parentRevisionId,title:str(o.title,200),summary:str(o.summary),language,author:str(o.author,200),license:str(o.license,200),modules};
}
export function lesson(v:unknown,draft=false):AuthoredLesson{
  const text=(v:unknown,max=4000)=>draft&&v===''?'':str(v,max);
  const linkedId=(v:unknown)=>draft&&v===''?'':id(v);
  const items=<T>(v:unknown,min:number,max:number,fn:(x:unknown)=>T)=>list(v,draft?0:min,max,fn);
  const o=obj(v,['id','title','objectives','blocks','tasks','finalAssessment']);
  const objectives=unique(items(o.objectives,1,64,x=>{const q=obj(x,['id','text']);return {id:id(q.id),text:text(q.text)};}));
  const objectiveIds=new Set(objectives.map(x=>x.id)),questionIds=new Set<string>();
  const question=(v:unknown):AuthoredQuestion=>{
    const q=obj(v,['id','prompt','choices','objectiveId','weight','critical','correctChoiceId','feedback']);
    const qid=id(q.id),objectiveId=linkedId(q.objectiveId),correctChoiceId=linkedId(q.correctChoiceId);
    insist(!questionIds.has(qid)&&(draft||objectiveIds.has(objectiveId)),'Duplicate question or unknown objective');questionIds.add(qid);
    const choices=unique(items(q.choices,2,12,x=>{const c=obj(x,['id','text']);return {id:id(c.id),text:text(c.text)};}));
    insist(draft||choices.some(c=>c.id===correctChoiceId),'Unknown correct choice');
    return {id:qid,prompt:text(q.prompt),choices,objectiveId,weight:int(q.weight,1,100),critical:bool(q.critical),correctChoiceId,feedback:text(q.feedback)};
  };
  const activity=(v:unknown,task:boolean):AuthoredActivity|AuthoredTask=>{
    const a=obj(v,['id','title','instructions','questions','passPercent',...(task?['kind']:[])],task?['scenario']:[]);
    const sc=a.scenario===undefined?undefined:scenario(a.scenario);
    const base={id:id(a.id),title:text(a.title,200),instructions:text(a.instructions),questions:items(a.questions,sc?0:1,64,question),passPercent:int(a.passPercent,1,100)};
    if(!task)return base;
    insist(a.kind==='core'||a.kind==='advanced','Unsupported task kind');insist(!sc||base.questions.length===0&&base.passPercent===100,'Scenario tasks require no questions and 100% pass');return {...base,kind:a.kind,...(sc?{scenario:sc}:{})};
  };
  const blocks=unique(items(o.blocks,1,1000,(v):AuthoredBlock=>{
    const q=v as Record<string,unknown>;insist(q&&blockTypes.includes(q.type as never),'Unsupported mandatory block type');
    const bid=id(q.id);
    switch(q.type){
      case 'heading':{const a=obj(v,['id','type','text','level']);insist(a.level===2||a.level===3,'Invalid heading level');return {id:bid,type:'heading',text:text(a.text,200),level:a.level};}
      case 'text':{const a=obj(v,['id','type','text']);return {id:bid,type:'text',text:text(a.text,32000)};}
      case 'code':{const a=obj(v,['id','type','language','code']);return {id:bid,type:'code',language:text(a.language,32),code:text(a.code,32000)};}
      case 'diagram':{
        const a=obj(v,['id','type','description','nodes','edges']);
        const nodes=unique(items(a.nodes,1,24,x=>{const n=obj(x,['id','label']);return {id:id(n.id),label:text(n.label,200)};}));
        const ids=new Set(nodes.map(x=>x.id));
        const edges=items(a.edges,0,48,x=>{const e=obj(x,['from','to'],['label']),from=linkedId(e.from),to=linkedId(e.to);insist(draft||ids.has(from)&&ids.has(to),'Unknown diagram node');return {from,to,...(e.label===undefined?{}:{label:text(e.label,200)})};});
        return {id:bid,type:'diagram',description:text(a.description),nodes,edges};
      }
      case 'quiz':{const a=obj(v,['id','type','question']);return {id:bid,type:'quiz',question:question(a.question)};}
      case 'explorer':{const a=obj(v,['id','type','definition']);return {id:bid,type:'explorer',definition:definition(a.definition)};}
      default:throw Error('Unsupported mandatory block type');
    }
  }));
  insist(blocks.filter(b=>b.type==='explorer').length<=16,'Too many Explorer blocks in lesson');
  const tasks=unique(items(o.tasks,1,64,x=>activity(x,true) as AuthoredTask));
  insist(draft||tasks.some(t=>t.kind==='core'),'Missing Core Task');
  const finalAssessment=activity(o.finalAssessment,false);
  unique([...tasks,finalAssessment,...blocks.filter(b=>b.type==='quiz')]);
  for(const t of tasks)if(t.scenario){
    const sc=t.scenario;insist(!questionIds.has(sc.id),'Duplicate scenario criterion ID');questionIds.add(sc.id);
    const block=blocks.find(b=>b.id===sc.blockId);
    if(!draft){insist(objectiveIds.has(sc.objectiveId)&&block?.type==='explorer','Unknown scenario objective/model block');assertScenario(sc,block.definition);}
  }
  insist(draft||objectives.every(o=>finalAssessment.questions.some(q=>q.objectiveId===o.id)),'Final assessment does not cover every objective');
  return {id:id(o.id),title:text(o.title,200),objectives,blocks,tasks,finalAssessment};
}
export const hasExplorer=(l:AuthoredLesson)=>l.blocks.some(b=>b.type==='explorer')||l.tasks.some(t=>!!t.scenario);
export function readLesson(zip:CourseZip,entry:LessonEntry):AuthoredLesson{
  const bytes=zip.entry(entry.path);insist(sha256(bytes)===entry.sha256,'Lesson SHA-256 mismatch: '+entry.id);
  const result=lesson(parseJSON(bytes));insist(result.id===entry.id&&result.title===entry.title,'Lesson identity/title mismatch');return result;
}
export function validatePackage(zip:CourseZip,check:()=>void=()=>{},onLesson?:(lesson:AuthoredLesson)=>void):Manifest{
  const m=manifest(parseJSON(zip.entry('manifest.json'))),entries=m.modules.flatMap(x=>x.lessons);
  const expected=new Set(['manifest.json',...entries.map(x=>x.path)]);
  insist(zip.names().length===expected.size&&zip.names().every(n=>expected.has(n)),'Unexpected package entry');
  for(const entry of entries){check();const l=readLesson(zip,entry);insist(m.schemaVersion===2||!hasExplorer(l),'Explorer requires course schemaVersion 2');onLesson?.(l);}
  return m;
}
export function publicQuestion(q:AuthoredQuestion):Question{const {correctChoiceId,feedback,...safe}=q;return safe;}
export function publicActivity(a:AuthoredActivity):Activity{return {...a,questions:a.questions.map(publicQuestion)};}
export function publicLesson(l:AuthoredLesson){return {title:l.title,objectives:l.objectives,blocks:l.blocks.map(b=>b.type==='quiz'?{...b,question:publicQuestion(b.question)}:b),tasks:l.tasks.map(t=>({...publicActivity(t),kind:t.kind})),finalAssessment:publicActivity(l.finalAssessment)};}
