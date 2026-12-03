import { parentPort, workerData } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { StorageConfig,DisposableCategory,Retention } from '../shared/desktop.ts';
import { atomicJSON,pathsFor,loadConfig } from '../infrastructure/storage/config.ts';
import { databaseName,openDatabase,backupDatabase,recoverBackupJobs } from '../infrastructure/storage/database.ts';
import { Janitor } from '../infrastructure/storage/janitor.ts';
import { applyRelocation } from '../infrastructure/storage/relocation.ts';
const port=parentPort!;
const data=workerData as {file:string;databaseReady:string;config:StorageConfig;relocation:boolean};
let db:DatabaseSync|undefined,janitor:Janitor|undefined;
let paths:ReturnType<typeof pathsFor>|undefined;
let running=false;
function openConfigured(){
  loadConfig(data.file);
  paths=pathsFor(data.config);
  if(existsSync(data.databaseReady)&&!existsSync(join(paths.database,databaseName)))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
  db=openDatabase(paths.database);
  janitor=new Janitor(db,paths);
}

port.on('message',async (message:{id:number;kind:string;args:unknown[];cancel:SharedArrayBuffer})=>{
  const {id,kind,args}=message;
  if(running){port.postMessage({id,error:'Storage service busy.'});return;}
  running=true;
  const check=()=>{if(Atomics.load(new Int32Array(message.cancel),0))throw new Error('Storage operation cancelled.');};
  try{
    let result:unknown;
    if(kind==='initialize'){
      loadConfig(data.file);
      const old=pathsFor(data.config);
      if(existsSync(data.databaseReady)&&!existsSync(join(old.database,databaseName)))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
      if(data.relocation){result=applyRelocation(data.file,data.config,undefined,check);}
      else{
        openConfigured();
        if(!existsSync(data.databaseReady))atomicJSON(data.databaseReady,{initialized:true});
        for(const error of recoverBackupJobs(db!,paths!.backups))console.warn('Backup recovery:',error);
        janitor!.recoverAbandoned();result=data.config;
      }
    }else if(kind==='close'){db?.close();db=undefined;result=true;}
    else{
      check();
      // Startup recovery runs once per application launch, never on a routine wake.
      if(!db&&!data.relocation)openConfigured();
      if(!janitor||!db||!paths)throw new Error('Storage service is unavailable.');
      switch(kind){
        case 'inspect':result=janitor.inspect(check);break;
        case 'preview':result=janitor.preview();break;
        case 'clean':result=janitor.sweep(Date.now(),typeof args[0]==='number'?args[0]:Infinity);break;
        case 'retention':janitor.setRetention(args[0] as DisposableCategory,args[1] as Retention);result=janitor.inspect();break;
        case 'backup':result=await backupDatabase(db,paths.backups);break;
        default:throw new Error('Unknown storage operation.');
      }
    }
    port.postMessage({id,result});
  }catch(error){port.postMessage({id,error:String(error)});}
  finally{running=false;}
});
