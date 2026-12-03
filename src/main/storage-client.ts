import { Worker } from 'node:worker_threads';
import type { StorageConfig,StorageOperation } from '../shared/desktop.ts';

type Slot={worker:Worker;stopping:boolean;shutdown?:{id:number;resolve:()=>void;reject:(error:Error)=>void}};
type Active={id:number;operation:StorageOperation;cancel:Int32Array;resolve:(value:unknown)=>void;reject:(error:Error)=>void};
export const STORAGE_IDLE_MS=2000;
export class StorageClient{
  private slot?:Slot;
  private active?:Active;
  private retiring?:Promise<void>;
  private idle?:ReturnType<typeof setTimeout>;
  private sequence=0;
  private failure?:Error;
  private closing=false;
  constructor(private readonly url:URL,private readonly data:{file:string;databaseReady:string;config:StorageConfig;relocation:boolean}){}
  private spawn():Slot{
    const slot:Slot={worker:new Worker(this.url,{workerData:this.data}),stopping:false};
    this.slot=slot;
    slot.worker.on('message',(message:{id:number;result?:unknown;error?:string})=>{
      if(this.slot!==slot)return;
      if(slot.shutdown?.id===message.id){
        const shutdown=slot.shutdown;slot.shutdown=undefined;
        if(message.error)shutdown.reject(new Error(message.error));else shutdown.resolve();
        return;
      }
      const active=this.active;if(!active||active.id!==message.id)return;
      this.active=undefined;
      if(message.error)active.reject(new Error(message.error));else active.resolve(message.result);
      this.armIdle();
    });
    slot.worker.on('error',error=>this.fail(slot,error instanceof Error?error:new Error(String(error))));
    slot.worker.on('exit',code=>{
      if(this.slot!==slot)return;
      if(slot.shutdown||!slot.stopping)this.fail(slot,new Error('Storage worker exited: '+code));
    });
    return slot;
  }
  private fail(slot:Slot,error:Error){
    if(this.slot!==slot)return;
    this.failure=error;slot.shutdown?.reject(error);slot.shutdown=undefined;
    const active=this.active;this.active=undefined;active?.reject(error);
  }
  private clearIdle(){if(this.idle){clearTimeout(this.idle);this.idle=undefined;}}
  private armIdle(){
    this.clearIdle();
    if(this.closing||this.active||this.failure)return;
    this.idle=setTimeout(()=>{this.idle=undefined;void this.retire().catch(error=>console.warn('Storage worker idle close:',error));},STORAGE_IDLE_MS);
    this.idle.unref();
  }
  private retire():Promise<void>{
    this.clearIdle();
    if(this.retiring)return this.retiring;
    const slot=this.slot;if(!slot)return Promise.resolve();
    if(this.active)return Promise.reject(new Error('Cannot retire active storage worker.'));
    slot.stopping=true;
    const job=(async()=>{
      try{
        if(!this.failure)await new Promise<void>((resolve,reject)=>{
          const id=++this.sequence;slot.shutdown={id,resolve,reject};
          slot.worker.postMessage({id,kind:'close',args:[],cancel:new SharedArrayBuffer(4)});
        });
      }catch(error){this.failure=error instanceof Error?error:new Error(String(error));throw error;}
      finally{await slot.worker.terminate();if(this.slot===slot)this.slot=undefined;}
    })();
    this.retiring=job.finally(()=>{this.retiring=undefined;});
    return this.retiring;
  }
  get operation(){return this.active?.operation??null;}
  get resident(){return !!this.slot;}
  cancel(){if(!this.active?.operation.cancellable)return false;Atomics.store(this.active.cancel,0,1);return true;}
  run<T>(kind:StorageOperation['kind'],args:unknown[]=[],displayKind?:StorageOperation['kind']):Promise<T>{
    if(this.failure)return Promise.reject(this.failure);
    if(this.closing)return Promise.reject(new Error('Storage client closing.'));
    if(this.active)return Promise.reject(new Error('Storage operation already running.'));
    this.clearIdle();
    const id=++this.sequence,cancel=new Int32Array(new SharedArrayBuffer(4)),op=displayKind??kind;
    return new Promise<T>((resolve,reject)=>{
      const active:Active={id,operation:{kind:op,startedAt:new Date().toISOString(),cancellable:op==='inspect'||op==='relocate'||op==='import-course'||op==='index-rebuild'||op==='export-course'},cancel,resolve:value=>resolve(value as T),reject};
      this.active=active;
      // A request arriving during graceful shutdown waits for the old DB owner to exit.
      void (async()=>{
        try{
          await this.retiring;
          if(this.failure)throw this.failure;
          const slot=this.slot??this.spawn();
          slot.worker.postMessage({id,kind,args,cancel:cancel.buffer});
        }catch(error){
          if(this.active===active)this.active=undefined;
          reject(error instanceof Error?error:new Error(String(error)));
          this.armIdle();
        }
      })();
    });
  }
  async close(){
    this.closing=true;this.clearIdle();
    if(this.active)throw new Error('Cannot close active storage client.');
    await this.retire();
  }
}
