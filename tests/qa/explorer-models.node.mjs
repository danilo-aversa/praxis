// Run against the actual TypeScript registry; reference imports no production code.
import test from 'node:test';
import assert from 'node:assert/strict';
import {preview,definition,scenario,assertScenario,templates} from '../../src/infrastructure/explorer/models.ts';
import {searchReference,sequenceReference,graphReference} from './explorer-oracle.mjs';
const model=config=>({schemaVersion:1,title:'Independent QA',description:'Original deterministic test.',config});
const steps=n=>Array.from({length:n},()=>({kind:'step'}));
test('registered native search matches independent oracle for exhaustive small domains',()=>{
 for(let n=0;n<=32;n++){const values=Array.from({length:n},(_,i)=>Math.floor(i/3)-5);for(let target=-7;target<=9;target++){
   const config={type:'search-comparison',values,target},l=searchReference(values,target,'linear'),b=searchReference(values,target,'binary',{first:true});
   const actions=steps(Math.max(l.comparisons,b.comparisons)),f=preview(model(config),actions);
   assert.equal(f.state.done,true);for(const [a,e] of [[f.state.linear,l],[f.state.binary,b]]){assert.equal(a.found,e.found?e.index:null);assert.deepEqual(a.visited,e.visited);assert.equal(a.comparisons,e.comparisons);assert.equal(a.done,true);}
   assert.deepEqual(preview(model(config),actions),f);
 }}
});
test('native directed BFS matches ordered independent oracle and exact edge count',()=>{
 const nodes=['a','b','c','d','e','f'],edges=[['a','c'],['a','b'],['c','d'],['b','d'],['d','a'],['d','e']];
 for(const start of nodes){
  const c={type:'graph-traversal',nodes,edges:edges.map(([from,to])=>({from,to})),start},order=graphReference(nodes,edges,start,'bfs',{directed:true});
  for(let n=0;n<=order.length;n++){const f=preview(model(c),steps(n));assert.deepEqual(f.state.visited,order.slice(0,n));assert.equal(f.state.edgeChecks,edges.filter(([a])=>order.slice(0,n).includes(a)).length);assert.equal(f.state.done,n===order.length);assert.equal(new Set([...f.state.queue,...f.state.visited]).size,f.state.queue.length+n);}
 }
});
test('native stack/queue state, successful mutation counts, full and empty are exact',()=>{
 const actions=[{kind:'remove'},{kind:'insert',value:1},{kind:'insert',value:2},{kind:'insert',value:3},{kind:'remove'},{kind:'insert',value:4},{kind:'remove'},{kind:'remove'},{kind:'remove'}];
 for(const mode of ['stack','queue']){
  const c={type:'stack-queue',mode,capacity:2,values:[]},ref=sequenceReference([],2,mode,actions);let ops=0,last=null;
  for(let n=1;n<=actions.length;n++){const e=ref[n-1],s=preview(model(c),actions.slice(0,n)).state;if(e.status==='ok'){ops++;if(actions[n-1].kind==='remove')last=e.output;}assert.deepEqual(s.values,e.items);assert.equal(s.operations,ops);assert.equal(s.removed,last);assert.equal(s.message,e.status==='ok'?(actions[n-1].kind==='insert'?'inserted':'removed'):e.status);}
 }
});
test('native registry rejects invalid types, ranges, actions and scenario predicates',()=>{
 const c={type:'search-comparison',values:[1,3,3,7],target:3},d=model(c);
 assert.equal(templates.length,3);for(const t of templates)assert.equal(definition(t.defaultDefinition).config.type,t.type);
 for(const bad of [{...c,values:[3,1]},{...c,values:[NaN]},{...c,target:Infinity},{...c,target:1000001},{...c,values:Array(65).fill(1)},{...c,target:0.5},{...c,script:'throw 1'},{type:'script',code:'throw 1'},{type:'stack-queue',mode:'stack',capacity:33,values:[]},{type:'graph-traversal',nodes:['a'],edges:[{from:'a',to:'b'}],start:'a'}])assert.throws(()=>preview(model(bad),[]));
 assert.throws(()=>preview({...d,schemaVersion:2},[]));assert.throws(()=>preview(d,[{kind:'insert',value:1}]));assert.throws(()=>preview(d,[{kind:'step',code:'throw 1'}]));assert.throws(()=>preview(d,steps(129)));
 const s={id:'scenario',blockId:'block',objectiveId:'objective',metric:'binary-index',operator:'eq',value:1};
 assert.doesNotThrow(()=>assertScenario(scenario(s),definition(d)));
 for(const bad of [{...s,metric:'visited-count'},{...s,value:2},{...s,operator:'eval'},{...s,value:NaN}])assert.throws(()=>assertScenario(scenario(bad),definition(d)));
});
