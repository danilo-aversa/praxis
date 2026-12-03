import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { existsSync,mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { learningChannels } from '../shared/learning.ts';
import { channels } from '../shared/desktop.ts';
import type { StorageConfig,DisposableCategory,Retention,StorageInspection,CleanupPreview,CleanupResult,StorageOperation } from '../shared/desktop.ts';
import { initializeConfig,loadConfig,pathsFor,readConfig,status } from '../infrastructure/storage/config.ts';
import { cancelRelocation,readPlan,scheduleRelocation } from '../infrastructure/storage/relocation.ts';
import { createSetupSession,recoverSetupSession } from '../infrastructure/storage/setup-session.ts';
import { readAppearance,writeAppearance,defaultAppearance } from '../infrastructure/storage/appearance.ts';
import { StorageClient } from './storage-client.ts';

const here=dirname(fileURLToPath(import.meta.url));
const defaultRoot=process.platform==='win32'?join(process.env.LOCALAPPDATA??app.getPath('appData'),'Praxis'):join(process.env.XDG_DATA_HOME??join(homedir(),'.local','share'),'praxis');
const bootstrap=process.env.PRAXIS_BOOTSTRAP_DIR??join(app.getPath('appData'),'Praxis-bootstrap');
const file=join(bootstrap,'storage.json'),scratchPointer=join(bootstrap,'setup-session.json'),databaseReady=join(bootstrap,'database-initialized.json'),appearanceFile=join(bootstrap,'appearance.json');
let client:StorageClient|undefined,timer:ReturnType<typeof setInterval>|undefined;
let pending:Promise<unknown>|undefined,closing=false,closed=false;
function run<T>(kind:StorageOperation['kind'],args:unknown[]=[],displayKind?:StorageOperation['kind']):Promise<T>{
  if(!client)return Promise.reject(new Error('Storage service unavailable.'));
  if(closing)return Promise.reject(new Error('Praxis is closing.'));
  if(pending)return Promise.reject(new Error('Storage operation already running.'));
  const p=client.run<T>(kind,args,displayKind);pending=p;
  return p.finally(()=>{if(pending===p)pending=undefined;});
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
    ready=run<StorageConfig>('initialize',[],relocating?'relocate':'initialize').then(value=>{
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
  let learningTail:Promise<unknown>=Promise.resolve(),learningQueued=0;
  const learningRun=(kind:'learning-read'|'learning-write'|'import-course',args:unknown[])=>{
    if(learningQueued>=16||closing)return Promise.reject(Error('Learning service busy or closing.'));
    learningQueued++;
    const job=learningTail.then(async()=>{await service();if(pending)await pending.catch(()=>{});await service();return run(kind,args);});
    learningTail=job.catch(()=>{});return job.finally(()=>{learningQueued--;});
  };
  ipcMain.handle(learningChannels.import,async event=>{
    check(event);await service();const result=await dialog.showOpenDialog(window,{properties:['openFile'],filters:[{name:'Praxis course',extensions:['praxis-course']}]});
    if(result.canceled||!result.filePaths[0])return {status:'cancelled',diagnostics:[]};
    return learningRun('import-course',[result.filePaths[0]]);
  });
  for(const name of ['list','course','lesson','resume','attempts'] as const)ipcMain.handle(learningChannels[name],(event,...args:unknown[])=>{check(event);return learningRun('learning-read',[name,...args]);});
  for(const name of ['anchor','submit','activate'] as const)ipcMain.handle(learningChannels[name],(event,...args:unknown[])=>{check(event);return learningRun('learning-write',[name,...args]);});
  ipcMain.handle(channels.storage,async event=>{check(event);await ready;return getStatus();});
  ipcMain.handle(channels.appearance,event=>{check(event);try{return readAppearance(appearanceFile);}catch(error){console.warn('Appearance recovery:',error);return defaultAppearance;}});
  ipcMain.handle(channels.setAppearance,(event,patch:unknown)=>{check(event);return writeAppearance(appearanceFile,patch);});
  ipcMain.handle(channels.operation,event=>{check(event);return client?.operation??null;});
  ipcMain.handle(channels.cancelOperation,event=>{check(event);return client?.cancel()??false;});
  ipcMain.handle(channels.choose,async event=>{check(event);const result=await dialog.showOpenDialog(window,{properties:['openDirectory','createDirectory']});return result.canceled?null:result.filePaths[0]??null;});
  ipcMain.handle(channels.configure,async(event,input:unknown)=>{check(event);await ready;if(recoveryError)throw new Error('Resolve the storage recovery error before configuring.');config=initializeConfig(file,input);restartRequired=true;return getStatus();});
  ipcMain.handle(channels.inspect,async event=>{check(event);await service();return run<StorageInspection>('inspect');});
  ipcMain.handle(channels.preview,async event=>{check(event);await service();return run<CleanupPreview>('preview');});
  ipcMain.handle(channels.clean,async event=>{check(event);await service();return run<CleanupResult>('clean');});
  ipcMain.handle(channels.retention,async(event,category:DisposableCategory,policy:Retention)=>{check(event);await service();return run<StorageInspection>('retention',[category,policy]);});
  ipcMain.handle(channels.backup,async event=>{check(event);await service();return run<string>('backup');});
  ipcMain.handle(channels.relocate,async(event,input:unknown)=>{check(event);await service();if(!config||pending)throw new Error('Storage is busy or unavailable.');scheduleRelocation(file,config,input);restartRequired=true;return getStatus();});
  ipcMain.handle(channels.cancel,async event=>{check(event);await ready;if(pending)throw new Error('Storage operation still running.');cancelRelocation(file);restartRequired=!!recoveryError||relocating||(!client&&config!==null);return getStatus();});
  await window.loadFile(resolve(here,'../renderer/index.html'));
  const sweep=()=>{if(!client||restartRequired||recoveryError||pending||closing||learningQueued)return;
    let limit=128;try{if(readAppearance(appearanceFile).resourceSaver)limit=32;}catch{limit=32;}
    void run('clean',[limit]).catch(error=>console.warn('Storage sweep failed:',error));};
  // Give real UI startup and first interaction priority over optional maintenance.
  const first=setTimeout(sweep,30000);first.unref();timer=setInterval(sweep,60*60*1000);timer.unref();
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  void start().catch(error=>{console.error(error);app.exit(1);});
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',event=>{
    if(closed)return;
    event.preventDefault();if(closing)return;closing=true;if(timer)clearInterval(timer);
    client?.cancel();
    void (async()=>{try{await pending?.catch(()=>{});await client?.close();}catch(error){console.warn(error);}finally{closed=true;app.quit();}})();
  });
  app.on('quit',()=>{try{recoverSetupSession(scratchPointer);}catch(error){console.warn(error);}});
}
