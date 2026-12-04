import test from 'node:test';
import assert from 'node:assert/strict';
import {searchReference,sequenceReference,graphReference,assertSearchResult} from './explorer-oracle.mjs';
test('reference search known comparisons and absent/empty boundaries',()=>{
  const values=[1,3,5,7,9,11,13];
  assert.deepEqual(searchReference(values,11,'linear'),{index:5,visited:[0,1,2,3,4,5],comparisons:6,found:true});
  assert.deepEqual(searchReference(values,11,'binary'),{index:5,visited:[3,5],comparisons:2,found:true});
  for(const algorithm of ['linear','binary']){
    assert.deepEqual(searchReference([],1,algorithm),{index:-1,visited:[],comparisons:0,found:false});
    assertSearchResult(values,6,searchReference(values,6,algorithm));
  }
  assert.throws(()=>searchReference([2,1],1,'binary'));assert.throws(()=>searchReference([NaN],1,'linear'));assert.throws(()=>searchReference([],Infinity,'binary'));
});
test('exhaustive small sorted domains and duplicate conventions',()=>{
  for(let n=0;n<=32;n++){const a=Array.from({length:n},(_,i)=>Math.floor(i/3)-5);for(let t=-7;t<=9;t++){
    const l=searchReference(a,t,'linear'),b=searchReference(a,t,'binary'),f=searchReference(a,t,'binary',{first:true});
    for(const result of [l,b,f])assertSearchResult(a,t,result);
    assert.equal(f.index,a.indexOf(t));assert.equal(l.index,f.index);
    assert.ok(b.comparisons<=Math.ceil(Math.log2(n+1)));assert.ok(f.comparisons<=Math.ceil(Math.log2(n+1)));
  }}
});
test('bounded LIFO and FIFO, overflow and underflow preserve sequence',()=>{
  const actions=[{kind:'remove'},{kind:'insert',value:1},{kind:'insert',value:2},{kind:'insert',value:3},{kind:'peek'},{kind:'remove'},{kind:'remove'},{kind:'remove'}];
  for(const kind of ['stack','queue']){
    const t=sequenceReference([],2,kind,actions);assert.equal(t[0].status,'empty');assert.deepEqual(t[3],{items:[1,2],output:null,status:'full'});
    assert.equal(t[4].output,kind==='stack'?2:1);assert.deepEqual(t[4].items,[1,2]);
    assert.equal(t[5].output,kind==='stack'?2:1);assert.equal(t[6].output,kind==='stack'?1:2);assert.deepEqual(t[7],{items:[],output:null,status:'empty'});
    assert.deepEqual(t,sequenceReference([],2,kind,actions));
  }
});
test('graph BFS/DFS visit cycle once, deterministic ties and disconnected nodes',()=>{
  const n=['A','B','C','D','E','F'],e=[['A','B'],['A','C'],['B','D'],['D','A'],['C','E']];
  assert.deepEqual(graphReference(n,e,'A','bfs'),['A','B','C','D','E']);
  assert.deepEqual(graphReference(n,e,'A','dfs'),['A','B','D','C','E']);
  assert.deepEqual(graphReference(n,e,'F','bfs'),['F']);
  assert.deepEqual(graphReference(['A','B'],[['B','A']],'A','dfs',{directed:true}),['A']);
  assert.throws(()=>graphReference(n,[['A','missing']],'A','bfs'));
});
