import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { channels } from '../shared/desktop.ts';
import type { StorageConfig, DisposableCategory, Retention } from '../shared/desktop.ts';
import { atomicJSON, initializeConfig, loadConfig, pathsFor, readConfig, status } from '../infrastructure/storage/config.ts';
import { openDatabase, backupDatabase, databaseName, recoverBackupJobs } from '../infrastructure/storage/database.ts';
import { Janitor } from '../infrastructure/storage/janitor.ts';
import { applyRelocation, cancelRelocation, readPlan, scheduleRelocation } from '../infrastructure/storage/relocation.ts';
import { createSetupSession, recoverSetupSession } from '../infrastructure/storage/setup-session.ts';

const here = dirname(fileURLToPath(import.meta.url));
const defaultRoot = process.platform === 'win32'
  ? join(process.env.LOCALAPPDATA ?? app.getPath('appData'), 'Praxis')
  : join(process.env.XDG_DATA_HOME ?? join(homedir(),'.local','share'),'praxis');
const bootstrap = process.env.PRAXIS_BOOTSTRAP_DIR ?? join(app.getPath('appData'),'Praxis-bootstrap');
const file = join(bootstrap,'storage.json'), scratchPointer=join(bootstrap,'setup-session.json');
const databaseReady=join(bootstrap,'database-initialized.json');
let db:DatabaseSync|undefined,janitor:Janitor|undefined,timer:ReturnType<typeof setInterval>|undefined;
let backupInFlight:Promise<string>|undefined;
async function start() {
  let config:StorageConfig|null=null;
  let recoveryError:string|undefined, restartRequired=false;
  try{
    recoverSetupSession(scratchPointer);
    config=readConfig(file);
    if(config){
      loadConfig(file);
      if(existsSync(databaseReady)&&!existsSync(join(pathsFor(config).database,databaseName)))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
      config=applyRelocation(file,config);
    }
  }catch(error){recoveryError=String(error);}
  let paths=config&&!recoveryError?pathsFor(config):null;
  if(paths){
    try{
      if(existsSync(databaseReady)&&!existsSync(join(paths.database,databaseName)))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
      db=openDatabase(paths.database);
      if(!existsSync(databaseReady))atomicJSON(databaseReady,{initialized:true});
      for(const error of recoverBackupJobs(db,paths.backups))console.warn('Backup recovery:',error);
      janitor=new Janitor(db,paths);janitor.recoverAbandoned();
    }
    catch(error){db?.close();db=undefined;janitor=undefined;recoveryError=String(error);paths=null;}
  }
  const session=paths?.session??createSetupSession(scratchPointer);
  const logs=paths?.logs??join(session,'logs'),crashes=paths?.crashes??join(session,'crashes');
  for(const path of [session,logs,crashes])mkdirSync(path,{recursive:true});
  app.setPath('userData',session);
  app.setPath('sessionData',session);
  app.setPath('logs',logs);
  app.setPath('crashDumps',crashes);
  await app.whenReady();
  const window=new BrowserWindow({width:1100,height:760,webPreferences:{
    preload:resolve(here,'../preload/index.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true
  }});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',event=>event.preventDefault());
  const check=(event:Electron.IpcMainInvokeEvent)=>{
    if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame)throw new Error('Untrusted caller.');
  };
  const getStatus=()=>{
    let pendingRelocation:StorageConfig|undefined;
    try{pendingRelocation=readPlan(file)?.to;}catch(error){recoveryError=String(error);}
    return {...status(config,defaultRoot,restartRequired),recoveryError,pendingRelocation};
  };
  const service=()=>{if(!janitor||recoveryError||restartRequired)throw new Error('Storage services are unavailable until Praxis restarts with a valid configuration.');return janitor;};
  ipcMain.handle(channels.storage,event=>{check(event);return getStatus();});
  ipcMain.handle(channels.choose,async event=>{
    check(event);const result=await dialog.showOpenDialog(window,{properties:['openDirectory','createDirectory']});
    return result.canceled?null:result.filePaths[0]??null;
  });
  ipcMain.handle(channels.configure,(event,input:unknown)=>{
    check(event);
    if(recoveryError)throw new Error('Resolve the storage recovery error before configuring.');
    config=initializeConfig(file,input);restartRequired=true;return getStatus();
  });
  ipcMain.handle(channels.inspect,event=>{check(event);return service().inspect();});
  ipcMain.handle(channels.preview,event=>{check(event);return service().preview();});
  ipcMain.handle(channels.clean,event=>{check(event);return service().sweep();});
  ipcMain.handle(channels.retention,(event,category:DisposableCategory,policy:Retention)=>{
    check(event);const storage=service();storage.setRetention(category,policy);return storage.inspect();
  });
  ipcMain.handle(channels.relocate,(event,input:unknown)=>{
    check(event);service();
    if(!config||backupInFlight)throw new Error('Storage is busy or unavailable.');
    scheduleRelocation(file,config,input);restartRequired=true;return getStatus();
  });
  ipcMain.handle(channels.cancel,event=>{
    check(event);cancelRelocation(file);
    restartRequired=!!recoveryError||(!janitor&&config!==null);return getStatus();
  });
  ipcMain.handle(channels.backup,async event=>{
    check(event);service();if(!db||!paths||backupInFlight)throw new Error('Backup is unavailable or already running.');
    backupInFlight=backupDatabase(db,paths.backups);
    try{return await backupInFlight;}finally{backupInFlight=undefined;}
  });
  await window.loadFile(resolve(here,'../renderer/index.html'));
  const sweep=()=>{if(!janitor||restartRequired||recoveryError||backupInFlight)return;try{janitor.sweep(Date.now(),128);}catch(error){console.warn('Storage sweep failed:',error);}};
  setImmediate(sweep);timer=setInterval(sweep,60*60*1000);timer.unref();
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  void start().catch(error=>{console.error(error);app.exit(1);});
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',event=>{
    if(backupInFlight){event.preventDefault();void backupInFlight.catch(()=>{}).finally(()=>app.quit());return;}
    if(timer)clearInterval(timer);
    if(db){db.close();db=undefined;}
  });
  app.on('quit',()=>{try{recoverSetupSession(scratchPointer);}catch(error){console.warn(error);}});
}
