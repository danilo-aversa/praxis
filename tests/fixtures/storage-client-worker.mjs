import { parentPort,threadId } from 'node:worker_threads';
import { setTimeout as sleep } from 'node:timers/promises';
parentPort.on('message',async ({id,kind,args,cancel})=>{
  if(kind==='close'){await sleep(250);parentPort.postMessage({id,result:true});return;}
  if(args[0]==='crash')throw Error('fixture crash');
  if(args[0]==='delay')await sleep(100);
  if(Atomics.load(new Int32Array(cancel),0)){parentPort.postMessage({id,error:'cancelled'});return;}
  parentPort.postMessage({id,result:threadId});
});
