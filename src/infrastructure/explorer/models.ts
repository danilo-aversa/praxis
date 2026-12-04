import type { ModelConfig,ModelDefinition,ModelAction,ModelFrame,ModelState,ModelTemplate,SearchLane,ScenarioDefinition,ModelMetric,ModelObservation } from '../../shared/explorer.ts';
import { insist,obj,id } from '../learning/schema.ts';
export const maxHistory=128;
export function integer(v:unknown,min=-1000000,max=1000000):number{insist(typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max,'Invalid bounded integer');return v===0?0:v;}
function label(v:unknown,max:number):string{insist(typeof v==='string'&&v.trim().length>0&&v.length<=max&&!v.includes('\0'),'Invalid model text');return v;}
function list<T>(v:unknown,min:number,max:number,fn:(v:unknown)=>T):T[]{insist(Array.isArray(v)&&v.length>=min&&v.length<=max,'Invalid model list');return Array.from(v,fn);}
export function config(v:unknown):ModelConfig{
 const kind=(v as {type?:unknown}|null)?.type;
 if(kind==='search-comparison'){const a=obj(v,['type','values','target']),values=list(a.values,0,64,x=>integer(x));insist(values.every((x,i)=>i===0||x>=values[i-1]!),'Binary search requires nondecreasing input');return {type:kind,values,target:integer(a.target)};}
 if(kind==='stack-queue'){const a=obj(v,['type','mode','capacity','values']),capacity=integer(a.capacity,1,32);insist(a.mode==='stack'||a.mode==='queue','Unsupported sequence mode');return {type:kind,mode:a.mode,capacity,values:list(a.values,0,capacity,x=>integer(x))};}
 if(kind==='graph-traversal'){const a=obj(v,['type','nodes','edges','start']),nodes=list(a.nodes,1,24,id),set=new Set(nodes),start=id(a.start);insist(nodes.length===set.size&&set.has(start),'Invalid graph nodes/start');
 const edges=list(a.edges,0,96,v=>{const e=obj(v,['from','to']),from=id(e.from),to=id(e.to);insist(set.has(from)&&set.has(to),'Unknown graph endpoint');return {from,to};});insist(new Set(edges.map(e=>e.from+'>'+e.to)).size===edges.length,'Duplicate directed edge');return {type:kind,nodes,edges,start};}
 throw Error('Unsupported model type');
}
export function definition(v:unknown):ModelDefinition{const a=obj(v,['schemaVersion','title','description','config']);insist(a.schemaVersion===1,'Unsupported model schema version');return {schemaVersion:1,title:label(a.title,200),description:label(a.description,4000),config:config(a.config)};}
export function action(v:unknown):ModelAction{const k=(v as {kind?:unknown}|null)?.kind;if(k==='insert'){const a=obj(v,['kind','value']);return {kind:k,value:integer(a.value)};}insist(k==='step'||k==='remove','Unsupported model action');obj(v,['kind']);return {kind:k};}
const metricMap={
 'search-comparison':['linear-comparisons','binary-comparisons','linear-index','binary-index'],
 'stack-queue':['size','removed'],
 'graph-traversal':['visited-count']
} as const satisfies Record<ModelConfig['type'],readonly ModelMetric[]>;
export function scenario(v:unknown):ScenarioDefinition{const a=obj(v,['id','blockId','objectiveId','metric','operator','value']);insist(Object.values(metricMap).flat().includes(a.metric as never),'Unsupported scenario metric');insist(a.operator==='eq'||a.operator==='lte'||a.operator==='gte','Unsupported scenario operator');return {id:id(a.id),blockId:id(a.blockId),objectiveId:id(a.objectiveId),metric:a.metric as ModelMetric,operator:a.operator,value:integer(a.value)};}
export const satisfies=(s:ScenarioDefinition,value:number)=>s.operator==='eq'?value===s.value:s.operator==='lte'?value<=s.value:value>=s.value;
export function assertScenario(s:ScenarioDefinition,d:ModelDefinition){
 insist((metricMap[d.config.type] as readonly string[]).includes(s.metric),'Scenario metric incompatible with model');
 const c=d.config;
 if(c.type==='stack-queue'){
   // Any reachable size and removed integer can be constructed within 128 actions.
   const [lo,hi]=s.metric==='size'?[0,c.capacity]:[-1000000,1000000];
   insist(s.operator==='eq'?s.value>=lo&&s.value<=hi:s.operator==='lte'?s.value>=lo:s.value<=hi,'Unreachable scenario predicate');
 }else{
   const actions:ModelAction[]=[];let f=frame(c,actions);while(f.canStep){actions.push({kind:'step'});f=frame(c,actions);}
   const value=f.observations.find(o=>o.metric===s.metric)?.value;
   insist(actions.length>0&&value!==undefined&&satisfies(s,value),'Scenario unreachable from authored configuration');
 }
}
const lane=(n:number):SearchLane=>({low:0,high:n-1,index:null,visited:[],comparisons:0,done:n===0,found:null});
function initial(c:ModelConfig):ModelState{
 switch(c.type){
 case 'search-comparison':return {type:c.type,linear:lane(c.values.length),binary:lane(c.values.length),done:c.values.length===0};
 case 'stack-queue':return {type:c.type,values:[...c.values],removed:null,operations:0,message:'ready',done:false};
 case 'graph-traversal':return {type:c.type,queue:[c.start],visited:[],current:null,edgeChecks:0,done:false};
 }
}
function searchStep(l:SearchLane,c:Extract<ModelConfig,{type:'search-comparison'}>,binary:boolean){
 if(l.done)return;
 const i=binary?Math.floor((l.low+l.high)/2):l.low,v=c.values[i]!;
 l.index=i;l.visited.push(i);l.comparisons++;
 if(binary){if(v>=c.target){if(v===c.target)l.found=i;l.high=i-1;}else l.low=i+1;}
 else if(v===c.target){l.found=i;l.done=true;}else l.low=i+1;
 if(l.low>l.high)l.done=true;
}
function apply(c:ModelConfig,s:ModelState,a:ModelAction){
 if(c.type==='search-comparison'&&s.type===c.type){insist(a.kind==='step'&&!s.done,'Search is finished or action unsupported');searchStep(s.linear,c,false);searchStep(s.binary,c,true);s.done=s.linear.done&&s.binary.done;return;}
 if(c.type==='stack-queue'&&s.type===c.type){insist(a.kind==='insert'||a.kind==='remove','Unsupported sequence action');
   if(a.kind==='insert'){if(s.values.length>=c.capacity){s.message='full';return;}s.values.push(a.value);s.operations++;s.message='inserted';}
   else{if(!s.values.length){s.message='empty';return;}s.removed=(c.mode==='stack'?s.values.pop():s.values.shift())!;s.operations++;s.message='removed';}return;}
 if(c.type==='graph-traversal'&&s.type===c.type){insist(a.kind==='step'&&!s.done,'Traversal is finished or action unsupported');const node=s.queue.shift()!;s.current=node;s.visited.push(node);
   for(const e of c.edges)if(e.from===node){s.edgeChecks++;if(!s.visited.includes(e.to)&&!s.queue.includes(e.to))s.queue.push(e.to);}s.done=!s.queue.length;return;}
 throw Error('Model state mismatch');
}
export function frame(c:ModelConfig,actions:ModelAction[]):ModelFrame{
 insist(actions.length<=maxHistory,'Model history limit reached; reset or rewind');const state=initial(c);
 for(const a of actions)apply(c,state,a);
 const observations:ModelObservation[]=[];const add=(metric:ModelMetric,value:number,unit:string)=>observations.push({metric,value,unit});
 let explanation:string;
 switch(state.type){
 case 'search-comparison':add('linear-comparisons',state.linear.comparisons,'probes');add('binary-comparisons',state.binary.comparisons,'probes');if(state.linear.done)add('linear-index',state.linear.found??-1,'index');if(state.binary.done)add('binary-index',state.binary.found??-1,'index');
   explanation=state.done?'Both searches finished. Indices are zero-based; -1 means absent.':'Linear checks the next index; binary narrows a sorted interval toward the first match.';break;
 case 'stack-queue':add('size',state.values.length,'items');if(state.removed!==null)add('removed',state.removed,'value');explanation=state.message==='full'?'Capacity reached; insertion leaves the sequence unchanged.':state.message==='empty'?'Empty sequence; removal leaves it unchanged.':state.message==='removed'?'Removed '+state.removed+'.':state.message==='inserted'?'Inserted at the tail.':'Insert or remove using the selected LIFO/FIFO mode.';break;
 case 'graph-traversal':add('visited-count',state.visited.length,'nodes');explanation=state.done?'All reachable nodes visited once.':state.current?'Visited '+state.current+'; queued unseen outgoing neighbors.':'Start node queued; advance one breadth-first visit.';break;
 }
 return {state,observations,explanation,step:actions.length,canStep:state.type!=='stack-queue'&&!state.done&&actions.length<maxHistory,canInsert:state.type==='stack-queue'&&actions.length<maxHistory,canRemove:state.type==='stack-queue'&&actions.length<maxHistory};
}
export function preview(v:unknown,actions:unknown=[]){return frame(definition(v).config,list(actions,0,maxHistory,action));}
export const templates:ModelTemplate[]=[
 {type:'search-comparison',title:'Linear and binary search',description:'Compare first-match search on the same sorted sequence.',assumptions:'Sorted integers; zero-based index, -1 absent; probes are modeled comparisons, not elapsed runtime.',metrics:[...metricMap['search-comparison']],defaultDefinition:{schemaVersion:1,title:'Search comparison',description:'Trace the first match in both algorithms.',config:{type:'search-comparison',values:[1,3,3,5,8,13,21],target:3}}},
 {type:'stack-queue',title:'Stack and queue',description:'Explore bounded LIFO and FIFO sequences.',assumptions:'Insert at tail; stack removes tail, queue removes head; no mutation at empty/full; count successful operations.',metrics:[...metricMap['stack-queue']],defaultDefinition:{schemaVersion:1,title:'Stack and queue',description:'Observe how removal order changes.',config:{type:'stack-queue',mode:'stack',capacity:6,values:[1,2,3]}}},
 {type:'graph-traversal',title:'Breadth-first graph traversal',description:'Observe directed reachability and FIFO frontier.',assumptions:'Directed graph; neighbors in declared edge order; visit each reachable node once; edge checks are modeled work.',metrics:[...metricMap['graph-traversal']],defaultDefinition:{schemaVersion:1,title:'Graph traversal',description:'Trace breadth-first traversal from a starting node.',config:{type:'graph-traversal',nodes:['a','b','c','d'],edges:[{from:'a',to:'b'},{from:'a',to:'c'},{from:'b',to:'d'},{from:'c',to:'d'}],start:'a'}}}
];
