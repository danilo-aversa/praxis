// Independent mathematical reference, no imports from production model engine.
// Counts one inspected array element per comparison; duplicate policy selectable
// until the versioned registry specifies first or any matching element.
import assert from 'node:assert/strict';
export function searchReference(values,target,algorithm,{first=false}={}){
  assert.ok(Array.isArray(values)&&values.every(Number.isFinite)&&Number.isFinite(target));
  const visited=[];let index=-1;
  if(algorithm==='linear'){
    for(let i=0;i<values.length;i++){visited.push(i);if(values[i]===target){index=i;break;}}
  }else if(algorithm==='binary'){
    assert.ok(values.every((v,i)=>!i||values[i-1]<=v),'binary requires ascending input');
    let lo=0,hi=values.length-1;
    while(lo<=hi){
      const mid=lo+Math.floor((hi-lo)/2);visited.push(mid);
      if(values[mid]===target){index=mid;if(!first)break;hi=mid-1;}
      else if(values[mid]<target)lo=mid+1;else hi=mid-1;
    }
  }else throw Error('unknown search algorithm');
  return {index,visited,comparisons:visited.length,found:index!==-1};
}
export function sequenceReference(initial,capacity,kind,actions){
  assert.ok(Number.isInteger(capacity)&&capacity>0&&initial.length<=capacity);
  assert.ok(['stack','queue'].includes(kind));const items=[...initial],trace=[];
  for(const action of actions){
    let output=null,status='ok';
    if(action.kind==='insert'){if(items.length===capacity)status='full';else items.push(action.value);}
    else if(action.kind==='remove'){if(!items.length)status='empty';else output=kind==='stack'?items.pop():items.shift();}
    else if(action.kind==='peek'){if(!items.length)status='empty';else output=items[kind==='stack'?items.length-1:0];}
    else throw Error('unknown sequence operation');
    trace.push({items:[...items],output,status});
  }return trace;
}
// Independent recursive DFS and queue BFS, with caller-declared ordered neighbors.
// No invented edges, vertices, or traversal of disconnected components.
export function graphReference(nodes,edges,start,mode,{directed=false,sortNeighbors=false}={}){
  const adj=new Map(nodes.map(n=>[n,[]]));assert.equal(adj.size,nodes.length);assert.ok(adj.has(start));
  for(const [a,b] of edges){assert.ok(adj.has(a)&&adj.has(b));if(!adj.get(a).includes(b))adj.get(a).push(b);if(!directed&&!adj.get(b).includes(a))adj.get(b).push(a);}
  if(sortNeighbors)for(const ns of adj.values())ns.sort();
  const order=[],seen=new Set();
  if(mode==='bfs'){
    const queue=[start];seen.add(start);
    for(let i=0;i<queue.length;i++){const n=queue[i];order.push(n);for(const v of adj.get(n))if(!seen.has(v)){seen.add(v);queue.push(v);}}
  }else if(mode==='dfs'){
    const visit=n=>{if(seen.has(n))return;seen.add(n);order.push(n);for(const v of adj.get(n))visit(v);};visit(start);
  }else throw Error('unknown traversal');
  return order;
}
export function assertSearchResult(values,target,result){
  assert.equal(result.found,values.includes(target));assert.equal(result.comparisons,result.visited.length);
  assert.ok(result.visited.every(i=>Number.isInteger(i)&&i>=0&&i<values.length));
  if(result.found){assert.equal(values[result.index],target);assert.ok(result.visited.includes(result.index));}
  else assert.equal(result.index,-1);
}
