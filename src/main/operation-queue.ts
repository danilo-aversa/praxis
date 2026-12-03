// Main-process admission boundary for the single storage/learning worker.
// All accepted foreground jobs are FIFO. Maintenance never occupies a queued slot.
type Job={execute:()=>unknown;resolve:(value:unknown)=>void;reject:(error:unknown)=>void};
export class OperationQueue{
  private readonly waiting:Job[]=[];
  private active?:Promise<void>;
  private stopped=false;
  constructor(private readonly capacity=16){}
  get busy(){return !!this.active||this.waiting.length>0;}
  enqueue<T>(execute:()=>T|Promise<T>):Promise<T>{
    if(this.stopped)return Promise.reject(Error('Praxis is closing.'));
    if(this.waiting.length+Number(!!this.active)>=this.capacity)return Promise.reject(Error('Storage request queue is full.'));
    return new Promise<T>((resolve,reject)=>{
      this.waiting.push({execute,resolve:value=>resolve(value as T),reject});
      this.pump();
    });
  }
  tryMaintenance<T>(execute:()=>T|Promise<T>):Promise<T>|undefined{
    if(this.stopped||this.busy)return undefined;
    return this.enqueue(execute);
  }
  private pump(){
    if(this.stopped||this.active)return;
    const job=this.waiting.shift();if(!job)return;
    const finished=Promise.resolve().then(job.execute).then(
      value=>{job.resolve(value);},
      error=>{job.reject(error);}
    );
    this.active=finished;
    void finished.then(()=>{this.active=undefined;this.pump();});
  }
  // Reject jobs not yet started explicitly; wait for the real active receipt.
  // Caller cancels the active worker if its operation is cancellable.
  stop():Promise<void>{
    this.stopped=true;
    for(const job of this.waiting.splice(0))job.reject(Error('Praxis is closing.'));
    return this.active??Promise.resolve();
  }
}
