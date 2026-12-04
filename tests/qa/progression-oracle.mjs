// Independent PD-06 provisional policy oracle. Not imported by production.
import assert from 'node:assert/strict';
const integer=(n,label)=>{assert.ok(Number.isSafeInteger(n)&&n>=0,label+' must be a nonnegative safe integer');return BigInt(n);};
const threshold=l=>50n*l*(l-1n);
export function levelAt(xp){
  const n=integer(xp,'xp');let low=1n,high=2n;
  while(threshold(high)<=n)high*=2n;
  while(high-low>1n){const mid=(low+high)/2n;if(threshold(mid)<=n)low=mid;else high=mid;}
  return {level:Number(low),floor:Number(threshold(low)),remaining:Number(threshold(low+1n)-n)};
}
export function normalizedClass(members){
  assert.ok(members.length>0,'empty class');let weighted=0n,weights=0n;const seen=new Set();
  for(const {id,xp,weight} of members){
    assert.ok(typeof id==='string'&&id&&!seen.has(id),'invalid or duplicate skill');seen.add(id);
    const w=integer(weight,'weight');assert.ok(w>0n,'zero weight');
    weighted+=integer(xp,'skill xp')*w;weights+=w;
  }
  return Number(weighted/weights);
}
export function assertGrantAccounting(grants,{totalXp,skills}){
  let total=0n;const bySkill=new Map(),keys=new Set();
  for(const {key,xp,allocations} of grants){
    assert.ok(typeof key==='string'&&key&&!keys.has(key),'duplicate reward slot');keys.add(key);
    const amount=integer(xp,'grant xp');let allocated=0n;const seen=new Set();
    for(const {skillId,xp:value} of allocations){
      assert.ok(typeof skillId==='string'&&skillId&&!seen.has(skillId),'duplicate allocation');seen.add(skillId);
      const n=integer(value,'allocation xp');allocated+=n;bySkill.set(skillId,(bySkill.get(skillId)??0n)+n);
    }
    assert.ok(allocated<=amount,'overallocated grant');total+=amount;
  }
  assert.equal(total,integer(totalXp,'profile xp'),'profile != immutable ledger total');
  const actual=new Map();
  for(const {id,xp} of skills){assert.ok(!actual.has(id),'duplicate skill projection');actual.set(id,integer(xp,'skill xp'));}
  for(const [id,n] of bySkill)assert.equal(actual.get(id),n,'skill missing or misallocated: '+id);
  for(const [id,n] of actual)assert.equal(n,bySkill.get(id)??0n,'skill not justified by grants: '+id);
}
export const candidate={core:20,advanced:30,final:100,full:50,review:10,intervalDays:[1,3,7,14,30]};
export function intervalAfterSuccess(previousIndex){assert.ok(Number.isInteger(previousIndex)&&previousIndex>=-1&&previousIndex<candidate.intervalDays.length);return candidate.intervalDays[Math.min(previousIndex+1,candidate.intervalDays.length-1)];}
