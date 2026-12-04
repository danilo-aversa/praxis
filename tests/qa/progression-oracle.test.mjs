import test from 'node:test';
import assert from 'node:assert/strict';
import {levelAt,normalizedClass,assertGrantAccounting,candidate,intervalAfterSuccess} from './progression-oracle.mjs';
test('exact boundaries and safe arithmetic independent of production',()=>{
  const values=[[0,1,100],[99,1,1],[100,2,200],[299,2,1],[300,3,300],[599,3,1],[600,4,400]];
  for(const [xp,level,remaining] of values){const result=levelAt(xp);assert.equal(result.level,level);assert.equal(result.remaining,remaining);}
  const max=levelAt(Number.MAX_SAFE_INTEGER);assert.ok(max.remaining>0);assert.ok(max.floor<=Number.MAX_SAFE_INTEGER);
  for(const x of [-1,1.5,Infinity,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>levelAt(x));
});
test('classes count zero skill and do not multiply XP',()=>{
  assert.equal(normalizedClass([{id:'ts',xp:900,weight:40},{id:'debug',xp:600,weight:30},{id:'git',xp:300,weight:30}]),630);
  assert.equal(normalizedClass([{id:'ts',xp:100,weight:1},{id:'git',xp:0,weight:1}]),50);
  assert.equal(normalizedClass([{id:'a',xp:1,weight:1},{id:'b',xp:0,weight:2}]),0);
  assert.equal(normalizedClass([{id:'a',xp:Number.MAX_SAFE_INTEGER,weight:Number.MAX_SAFE_INTEGER}]),Number.MAX_SAFE_INTEGER);
  assert.throws(()=>normalizedClass([]));assert.throws(()=>normalizedClass([{id:'x',xp:1,weight:0}]));assert.throws(()=>normalizedClass([{id:'x',xp:1,weight:1},{id:'x',xp:1,weight:1}]));
});
test('ledger accounting rejects duplicate slots, over-allocation, and unsupported skill XP',()=>{
  const grant={key:'activity/one',xp:100,allocations:[{skillId:'a',xp:70},{skillId:'b',xp:29}]};
  const projection={totalXp:100,skills:[{id:'a',xp:70},{id:'b',xp:29},{id:'c',xp:0}]};
  assertGrantAccounting([grant],projection);
  assert.throws(()=>assertGrantAccounting([grant,grant],{...projection,totalXp:200}));
  assert.throws(()=>assertGrantAccounting([{...grant,allocations:[{skillId:'a',xp:101}]}],projection));
  assert.throws(()=>assertGrantAccounting([{...grant,allocations:[{skillId:'a',xp:35},{skillId:'a',xp:35}]}],projection));
  assert.throws(()=>assertGrantAccounting([grant],{...projection,totalXp:101}));
  assert.throws(()=>assertGrantAccounting([grant],{...projection,skills:[...projection.skills,{id:'invented',xp:1}]}));
});
test('provisional simulations, not calibration or product evidence',()=>{
  assert.equal(candidate.core+candidate.final,120);
  assert.equal(candidate.core+candidate.advanced+candidate.final+candidate.full,200);
  assert.equal(levelAt(5*200).level,5);
  assert.deepEqual([-1,0,1,2,3,4].map(intervalAfterSuccess),[1,3,7,14,30,30]);
});
