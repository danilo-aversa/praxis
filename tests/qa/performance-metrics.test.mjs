import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summary,normalizedIdle,measureReady} from './performance-metrics.mjs';
test('nearest-rank summary, finite samples and no synthetic empty measurement',()=>{
 assert.deepEqual(summary([]),{n:0});
 assert.deepEqual(summary([4,1,3,2]),{n:4,p50:2,p95:4,max:4,mean:2.5});
 assert.equal(summary(Array.from({length:20},(_,i)=>i+1)).p95,19);
 for(const bad of [NaN,Infinity,-1])assert.throws(()=>summary([bad]),/invalid duration/);
});
test('idle CPU is normalized by elapsed time and logical CPU count, not process count',()=>{
 const before={t:1000,rows:[{pid:1,identity:'a',cpuSeconds:2}]};
 const after={t:61000,rows:[{pid:1,identity:'a',cpuSeconds:3.2}],source:'fixture'};
 const value=normalizedIdle(before,after,4);
 assert.ok(Math.abs(value.meanPercentOfMachine-0.5)<1e-8);
 assert.equal(value.logicalCpus,4);
 assert.match(normalizedIdle(before,{...after,rows:[{pid:1,identity:'reused',cpuSeconds:3.2}]},4).unavailable,/process set changed/);
 assert.match(normalizedIdle(before,{...after,rows:[]},4).unavailable,/process set changed/);
 assert.match(normalizedIdle(before,{...after,rows:[{pid:1,identity:'a',cpuSeconds:1}]},4).unavailable,/invalid/);
 assert.equal(normalizedIdle({unavailable:'fixture unsupported'},after,4).unavailable,'fixture unsupported');
});
test('measurement waits for actual readiness and propagates errors',async()=>{
 const order=[];
 const ms=await measureReady(async()=>{order.push('action');},async()=>{order.push('ready');});
 assert.deepEqual(order,['action','ready']);assert.ok(ms>=0);
 await assert.rejects(measureReady(async()=>{},async()=>{throw Error('not ready');}),/not ready/);
});
