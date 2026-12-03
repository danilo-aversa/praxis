import { parentPort, workerData } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { StorageConfig,DisposableCategory,Retention } from '../shared/desktop.ts';
import { atomicJSON,pathsFor,loadConfig } from '../infrastructure/storage/config.ts';
import { databaseName,openDatabase,backupDatabase,recoverBackupJobs } from '../infrastructure/storage/database.ts';
import { Janitor } from '../infrastructure/storage/janitor.ts';
import { applyRelocation } from '../infrastructure/storage/relocation.ts';
import { LearningService } from '../infrastructure/learning/service.ts';
const port=parentPort!;
const data=workerData as {file:string;databaseReady:string;config:StorageConfig;relocation:boolean};
let db:DatabaseSync|undefined,janitor:Janitor|undefined;
let paths:ReturnType<typeof pathsFor>|undefined;
let running=false;
let learning:LearningService|undefined;
function openConfigured(){
  loadConfig(data.file);
  paths=pathsFor(data.config);
  if(existsSync(data.databaseReady)&&!existsSync(join(paths.database,databaseName)))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
  db=openDatabase(paths.database);
  janitor=new Janitor(db,paths);learning=new LearningService(db,paths.library,janitor);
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
        janitor!.recoverAbandoned();learning!.recoverImports();result=data.config;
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
        case 'import-course':result=await learning!.importCourse(String(args[0]),check);break;
        case 'learning-read':{
          switch(args[0]){
            case 'list':result=learning!.listCourses(args[1],args[2]);break;
            case 'course':result=learning!.getCourse(args[1],args[2]);break;
            case 'lesson':result=learning!.getLesson(args[1]);break;
            case 'resume':result=learning!.getResume();break;
            case 'attempts':result=learning!.listAttempts(args[1],args[2],args[3]);break;
            default:throw Error('Unknown learning read');
          }break;
        }
        case 'learning-write':{
          switch(args[0]){
            case 'anchor':result=learning!.saveAnchor(args[1],args[2]);break;
            case 'submit':result=learning!.submit(args[1]);break;
            case 'activate':result=learning!.activateRevision(args[1],args[2]);break;
            default:throw Error('Unknown learning write');
          }break;
        }
        default:throw new Error('Unknown storage operation.');
      }
    }
    port.postMessage({id,result});
  }catch(error){if(kind==='import-course'&&String(error).includes('Storage operation cancelled.'))port.postMessage({id,result:{status:'cancelled',diagnostics:[String(error)]}});else port.postMessage({id,error:String(error)});}
  finally{running=false;}
});
