import { appendFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { explorerMethods,explorerChannel } from '../shared/explorer.ts';
import { progressionMethods,progressionChannel } from '../shared/progression.ts';
import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { existsSync,mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contentMethods,contentChannel } from '../shared/content.ts';
import { learningChannels } from '../shared/learning.ts';
import { channels } from '../shared/desktop.ts';
import type { StorageConfig,DisposableCategory,Retention,StorageInspection,CleanupPreview,CleanupResult,StorageOperation } from '../shared/desktop.ts';
import { initializeConfig,loadConfig,pathsFor,readConfig,status } from '../infrastructure/storage/config.ts';
import { cancelRelocation,readPlan,scheduleRelocation } from '../infrastructure/storage/relocation.ts';
import { createSetupSession,recoverSetupSession } from '../infrastructure/storage/setup-session.ts';
import { readAppearance,writeAppearance,defaultAppearance } from '../infrastructure/storage/appearance.ts';
import { StorageClient } from './storage-client.ts';
import { OperationQueue } from './operation-queue.ts';

const here=dirname(fileURLToPath(import.meta.url));
const defaultRoot=process.platform==='win32'?join(process.env.LOCALAPPDATA??app.getPath('appData'),'Praxis'):join(process.env.XDG_DATA_HOME??join(homedir(),'.local','share'),'praxis');
const bootstrap=process.env.PRAXIS_BOOTSTRAP_DIR??join(app.getPath('appData'),'Praxis-bootstrap');
const file=join(bootstrap,'storage.json'),scratchPointer=join(bootstrap,'setup-session.json'),databaseReady=join(bootstrap,'database-initialized.json'),appearanceFile=join(bootstrap,'appearance.json');
let client:StorageClient|undefined,timer:ReturnType<typeof setInterval>|undefined,firstSweep:ReturnType<typeof setTimeout>|undefined;
const operations=new OperationQueue(16);
let closing=false,closed=false;
function run<T>(kind:StorageOperation['kind'],args:unknown[]=[],displayKind?:StorageOperation['kind']):Promise<T>{
  if(!client)return Promise.reject(new Error('Storage service unavailable.'));
  if(closing)return Promise.reject(new Error('Praxis is closing.'));
  return client.run<T>(kind,args,displayKind);
}
async function start(){
  let config:StorageConfig|null=null,recoveryError:string|undefined,restartRequired=false;
  let relocating=false,paths:ReturnType<typeof pathsFor>|null=null;
  try{
    recoverSetupSession(scratchPointer);config=readConfig(file);
    if(config){loadConfig(file);const resolved=pathsFor(config);
      if(existsSync(databaseReady)&&!existsSync(join(resolved.database,'praxis.sqlite')))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
      relocating=!!readPlan(file);if(!relocating)paths=resolved;}
  }catch(error){recoveryError=String(error);}
  // Relocation uses an isolated setup session until verified copy commits. The
  // next launch opens the new Electron session before ready, never mid-flight.
  const session=paths?.session??createSetupSession(scratchPointer);
  const logs=paths?.logs??join(session,'logs'),crashes=paths?.crashes??join(session,'crashes');
  for(const path of [session,logs,crashes])mkdirSync(path,{recursive:true});
  app.setPath('userData',session);app.setPath('sessionData',session);app.setPath('logs',logs);app.setPath('crashDumps',crashes);
  let ready:Promise<void>=Promise.resolve();
  if(config&&!recoveryError){
    client=new StorageClient(new URL('./storage-worker.mjs',import.meta.url),{file,databaseReady,config,relocation:relocating});
    ready=operations.enqueue(()=>run<StorageConfig>('initialize',[],relocating?'relocate':'initialize')).then(value=>{
      config=value;if(relocating)restartRequired=true;
    }).catch(error=>{recoveryError=String(error);});
  }
  await app.whenReady();
  const window=new BrowserWindow({width:1100,height:760,webPreferences:{preload:resolve(here,'../preload/index.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',event=>event.preventDefault());
  const check=(event:Electron.IpcMainInvokeEvent)=>{if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame)throw new Error('Untrusted caller.');};
  const getStatus=()=>{
    let pendingRelocation:StorageConfig|undefined;
    try{pendingRelocation=readPlan(file)?.to;}catch(error){recoveryError=String(error);}
    return {...status(config,defaultRoot,restartRequired),recoveryError,pendingRelocation};
  };
  const service=async()=>{await ready;if(!client||recoveryError||restartRequired)throw new Error('Storage services are unavailable until Praxis restarts with a valid configuration.');};
  // Validate readiness when the job actually starts, not just at admission:
  // a preceding relocation can require a restart while this request waits.
  const foreground=<T>(kind:StorageOperation['kind'],args:unknown[]=[])=>{
    const tracked=process.env.PRAXIS_D_LATENCY_TRACE==='1'&&!!process.env.PRAXIS_BOOTSTRAP_DIR&&(kind==='import-course'||kind==='explorer-write'&&args[0]==='commandExplorer');
    const admitted=performance.now();
    return operations.enqueue(async()=>{
      const started=performance.now();
      try{await service();return await run<T>(kind,args);}
      finally{if(tracked)appendFileSync(join(bootstrap,'d-main-trace.jsonl'),JSON.stringify({kind,command:kind==='explorer-write'?(args[3] as {kind?:string})?.kind:undefined,admitted,started,finished:performance.now(),queueMs:started-admitted})+'\n');}
    });
  };
  ipcMain.handle(learningChannels.import,async event=>{
    check(event);await service();const result=await dialog.showOpenDialog(window,{properties:['openFile'],filters:[{name:'Praxis course',extensions:['praxis-course']}]});
    if(result.canceled||!result.filePaths[0])return {status:'cancelled',diagnostics:[]};
    return foreground('import-course',[result.filePaths[0]]);
  });
  for(const name of ['list','course','lesson','resume','attempts'] as const)ipcMain.handle(learningChannels[name],(event,...args:unknown[])=>{check(event);return foreground('learning-read',[name,...args]);});
  for(const name of ['anchor','submit','activate'] as const)ipcMain.handle(learningChannels[name],(event,...args:unknown[])=>{check(event);return foreground('learning-write',[name,...args]);});
  ipcMain.handle(contentChannel('exportCourse'),async(event,course:unknown,revision:unknown)=>{
    check(event);await service();
    const result=await dialog.showSaveDialog(window,{defaultPath:'course.praxis-course',filters:[{name:'Praxis course',extensions:['praxis-course']}]});
    if(result.canceled||!result.filePath)return {status:'cancelled'};
    return foreground('export-course',[course,revision,result.filePath]);
  });
  const reads=new Set(['getCourseCapabilities','listDrafts','getDraft','getDraftLesson','validateDraft','listTopics','listConcepts','getConcept','listRelations','listConceptLinks','searchContent','listCollections','listCollectionItems','listFavorites']);
  for(const method of contentMethods){
    if(method==='exportCourse')continue;
    ipcMain.handle(contentChannel(method),(event,...args:unknown[])=>{
      check(event);
      return method==='rebuildSearch'?foreground('index-rebuild'):foreground(reads.has(method)?'content-read':'content-write',[method,...args]);
    });
  }
  const progressionReads=new Set(['getProfile','listGrants','listLearningEvidence','listReviews','getLearningPath','listLearningPaths']);
  for(const method of progressionMethods)ipcMain.handle(progressionChannel(method),(event,...args:unknown[])=>{
    check(event);return foreground(progressionReads.has(method)?'progression-read':'progression-write',[method,...args]);
  });
  ipcMain.handle(channels.storage,async event=>{check(event);await ready;return getStatus();});
  ipcMain.handle(channels.appearance,event=>{check(event);try{return readAppearance(appearanceFile);}catch(error){console.warn('Appearance recovery:',error);return defaultAppearance;}});
  ipcMain.handle(channels.setAppearance,(event,patch:unknown)=>{check(event);return writeAppearance(appearanceFile,patch);});
  ipcMain.handle(channels.operation,event=>{check(event);return client?.operation??null;});
  ipcMain.handle(channels.cancelOperation,event=>{check(event);return client?.cancel()??false;});
  ipcMain.handle(channels.choose,async event=>{check(event);const result=await dialog.showOpenDialog(window,{properties:['openDirectory','createDirectory']});return result.canceled?null:result.filePaths[0]??null;});
  ipcMain.handle(channels.configure,async(event,input:unknown)=>{check(event);return operations.enqueue(async()=>{await ready;if(recoveryError)throw new Error('Resolve the storage recovery error before configuring.');config=initializeConfig(file,input);restartRequired=true;return getStatus();});});
  const explorerReads=new Set(['listModelTemplates','listExplorerModels','previewExplorer','getExplorerSession']);
  for(const method of explorerMethods)ipcMain.handle(explorerChannel(method),(event,...args:unknown[])=>{
    check(event);return foreground(explorerReads.has(method)?'explorer-read':'explorer-write',[method,...args]);
  });
  ipcMain.handle(channels.inspect,async event=>{check(event);return foreground<StorageInspection>('inspect');});
  ipcMain.handle(channels.preview,async event=>{check(event);return foreground<CleanupPreview>('preview');});
  ipcMain.handle(channels.clean,async event=>{check(event);return foreground<CleanupResult>('clean');});
  ipcMain.handle(channels.retention,async(event,category:DisposableCategory,policy:Retention)=>{check(event);return foreground<StorageInspection>('retention',[category,policy]);});
  ipcMain.handle(channels.backup,async event=>{check(event);return foreground<string>('backup');});
  ipcMain.handle(channels.relocate,async(event,input:unknown)=>{check(event);return operations.enqueue(async()=>{await service();if(!config)throw new Error('Storage is unavailable.');scheduleRelocation(file,config,input);restartRequired=true;return getStatus();});});
  ipcMain.handle(channels.cancel,async event=>{check(event);return operations.enqueue(async()=>{await ready;cancelRelocation(file);restartRequired=!!recoveryError||relocating||(!client&&config!==null);return getStatus();});});
  await window.loadFile(resolve(here,'../renderer/index.html'));
  const sweep=()=>{if(!client||restartRequired||recoveryError||closing||operations.busy)return;
    let limit=128;try{if(readAppearance(appearanceFile).resourceSaver)limit=32;}catch{limit=32;}
    void operations.tryMaintenance(async()=>{await service();return run('clean',[limit]);})?.catch(error=>console.warn('Storage sweep failed:',error));};
  // Give real UI startup and first interaction priority over optional maintenance.
  firstSweep=setTimeout(sweep,30000);firstSweep.unref();timer=setInterval(sweep,60*60*1000);timer.unref();
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  void start().catch(error=>{console.error(error);app.exit(1);});
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',event=>{
    if(closed)return;
    event.preventDefault();if(closing)return;closing=true;if(timer)clearInterval(timer);if(firstSweep)clearTimeout(firstSweep);
    const active=operations.stop();client?.cancel();
    void (async()=>{try{await active;await client?.close();}catch(error){console.warn(error);}finally{closed=true;app.quit();}})();
  });
  app.on('quit',()=>{try{recoverSetupSession(scratchPointer);}catch(error){console.warn(error);}});
}
