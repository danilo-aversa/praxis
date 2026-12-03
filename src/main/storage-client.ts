import { Worker } from 'node:worker_threads';
import type { StorageConfig,StorageOperation } from '../shared/desktop.ts';
export class StorageClient{
  private readonly worker:Worker;
  private active?:{id:number;operation:StorageOperation;cancel:Int32Array;resolve:(value:unknown)=>void;reject:(reason:Error)=>void};
  private sequence=0;
  private failure?:Error;
  constructor(url:URL,data:{file:string;databaseReady:string;config:StorageConfig;relocation:boolean}){
    this.worker=new Worker(url,{workerData:data});
    this.worker.on('message',(message:{id:number;result?:unknown;error?:string})=>{
      const active=this.active;if(!active||active.id!==message.id)return;
      this.active=undefined;
      if(message.error)active.reject(new Error(message.error));else active.resolve(message.result);
    });
    this.worker.on('error',error=>this.fail(error instanceof Error?error:new Error(String(error))));
    this.worker.on('exit',code=>this.fail(new Error('Storage worker exited: '+code)));
  }
  private fail(error:Error){this.failure=error;const active=this.active;this.active=undefined;active?.reject(error);}
  get operation(){return this.active?.operation??null;}
  cancel(){if(!this.active?.operation.cancellable)return false;Atomics.store(this.active.cancel,0,1);return true;}
  run<T>(kind:StorageOperation['kind']|'close',args:unknown[]=[],displayKind?:StorageOperation['kind']):Promise<T>{
    if(this.failure)return Promise.reject(this.failure);
    if(this.active)return Promise.reject(new Error('Storage operation already running.'));
    const id=++this.sequence,cancel=new Int32Array(new SharedArrayBuffer(4)),op=displayKind??(kind==='close'?'initialize':kind);
    return new Promise<T>((resolve,reject)=>{
      this.active={id,operation:{kind:op,startedAt:new Date().toISOString(),cancellable:op==='inspect'||op==='relocate'},cancel,resolve:value=>resolve(value as T),reject};
      try{this.worker.postMessage({id,kind,args,cancel:cancel.buffer});}catch(error){this.active=undefined;reject(error);}
    });
  }
  async close(){try{if(!this.failure)await this.run('close');}finally{await this.worker.terminate();}}
}
