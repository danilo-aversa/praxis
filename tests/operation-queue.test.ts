import { expect,it } from 'vitest';
import { OperationQueue } from '../src/main/operation-queue.ts';
const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(r=>{resolve=r;});return {promise,resolve};};
it('serializes overlapping learning, storage and relocation with one owner',async()=>{
  const q=new OperationQueue(),gate=deferred(),started=deferred(),order:string[]=[];
  const learn=q.enqueue(async()=>{order.push('learning:start');started.resolve();await gate.promise;order.push('learning:end');return 'resume';});
  await started.promise;
  const inspect=q.enqueue(()=>{order.push('inspect');return 42;});
  let restart=false;
  const relocate=q.enqueue(()=>{order.push('relocate');restart=true;});
  const after=q.enqueue(()=>{if(restart)throw Error('restart required');return 'unexpected';});
  const rejection=expect(after).rejects.toThrow('restart required');
  expect(q.tryMaintenance(()=>{throw Error('must not run');})).toBeUndefined();
  expect(order).toEqual(['learning:start']);gate.resolve();
  expect(await learn).toBe('resume');expect(await inspect).toBe(42);await relocate;await rejection;
  expect(order).toEqual(['learning:start','learning:end','inspect','relocate']);
});
it('bounds admission, propagates real failures and keeps FIFO after failure',async()=>{
  const q=new OperationQueue(2),gate=deferred();
  const first=q.enqueue(async()=>{await gate.promise;throw Error('real failure');});
  const rejection=expect(first).rejects.toThrow('real failure');
  const second=q.enqueue(()=>17);
  await expect(q.enqueue(()=>0)).rejects.toThrow('queue is full');
  gate.resolve();await rejection;expect(await second).toBe(17);
});
it('stops queued work on quit and waits for active receipt without executing later jobs',async()=>{
  const q=new OperationQueue(),gate=deferred(),started=deferred();let ran=false;
  const first=q.enqueue(async()=>{started.resolve();await gate.promise;return true;});
  await started.promise;
  const queued=q.enqueue(()=>{ran=true;});
  const rejected=expect(queued).rejects.toThrow('closing');
  let done=false;const stopped=q.stop().then(()=>{done=true;});
  await rejected;expect(done).toBe(false);expect(ran).toBe(false);
  await expect(q.enqueue(()=>false)).rejects.toThrow('closing');expect(q.tryMaintenance(()=>false)).toBeUndefined();
  gate.resolve();expect(await first).toBe(true);await stopped;expect(done).toBe(true);expect(ran).toBe(false);
});
