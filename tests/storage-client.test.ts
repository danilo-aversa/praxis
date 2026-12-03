import { afterEach,expect,it } from 'vitest';
import { setTimeout as sleep } from 'node:timers/promises';
import { StorageClient,STORAGE_IDLE_MS } from '../src/main/storage-client.ts';
const clients:StorageClient[]=[];
const make=()=>{
  const client=new StorageClient(new URL('./fixtures/storage-client-worker.mjs',import.meta.url),{file:'unused',databaseReady:'unused',config:{root:'unused',overrides:{}},relocation:false});
  clients.push(client);return client;
};
afterEach(async()=>{for(const c of clients.splice(0))await c.close().catch(()=>{});});
it('releases the real thread when idle and wakes exactly one new worker',async()=>{
  const c=make();
  expect(c.resident).toBe(false);
  const a=await c.run<number>('initialize');
  expect(c.resident).toBe(true);
  expect(await c.run<number>('inspect')).toBe(a);
  await sleep(STORAGE_IDLE_MS+650);
  expect(c.resident).toBe(false);
  expect(await c.run<number>('inspect')).not.toBe(a);
},10000);
it('serializes a request arriving during graceful shutdown and cancels waiting inspection',async()=>{
  const c=make(),a=await c.run<number>('initialize');
  await sleep(STORAGE_IDLE_MS+50);
  const next=c.run<number>('inspect',['delay']);
  expect(c.operation?.kind).toBe('inspect');
  await expect(c.run('backup')).rejects.toThrow('already running');
  expect(c.cancel()).toBe(true);
  await expect(next).rejects.toThrow('cancelled');
  expect(await c.run<number>('inspect')).not.toBe(a);
},10000);
it('does not silently restart a failed worker',async()=>{
  const c=make();await c.run('initialize');
  await expect(c.run('inspect',['crash'])).rejects.toThrow('fixture crash');
  await expect(c.run('inspect')).rejects.toThrow('fixture crash');
},10000);
