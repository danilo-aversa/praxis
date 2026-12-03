import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { channels } from '../shared/desktop.ts';
import { initializeConfig, loadConfig, pathsFor, status } from '../infrastructure/storage/config.ts';

const here = dirname(fileURLToPath(import.meta.url));
const defaultRoot = process.platform === 'win32'
  ? join(process.env.LOCALAPPDATA ?? app.getPath('appData'), 'Praxis')
  : join(process.env.XDG_DATA_HOME ?? join(homedir(),'.local','share'),'praxis');
const bootstrap = process.env.PRAXIS_BOOTSTRAP_DIR ?? join(app.getPath('appData'),'Praxis-bootstrap');
const file = join(bootstrap,'storage.json');
let scratch: string | undefined;
async function start() {
  let config = loadConfig(file);
  let restartRequired = false;
  const paths = config ? pathsFor(config) : null;
  scratch = paths ? undefined : mkdtempSync(join(tmpdir(),'praxis-setup-'));
  const session = paths?.session ?? scratch!;
  const logs = paths?.logs ?? join(session,'logs');
  const crashes = paths?.crashes ?? join(session,'crashes');
  for (const path of [session,logs,crashes]) mkdirSync(path,{recursive:true});
  app.setPath('userData',session);
  app.setPath('sessionData',session);
  app.setPath('logs',logs);
  app.setPath('crashDumps',crashes);
  await app.whenReady();
  const window = new BrowserWindow({width:1100,height:760,webPreferences:{
    preload:resolve(here,'../preload/index.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true
  }});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',event=>event.preventDefault());
  const check = (event: Electron.IpcMainInvokeEvent) => {
    if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) throw new Error('Untrusted caller.');
  };
  ipcMain.handle(channels.storage,event=>{check(event);return status(config,defaultRoot,restartRequired);});
  ipcMain.handle(channels.choose,async event=>{
    check(event);const result = await dialog.showOpenDialog(window,{properties:['openDirectory','createDirectory']});
    return result.canceled ? null : result.filePaths[0] ?? null;
  });
  ipcMain.handle(channels.configure,(event,input:unknown)=>{
    check(event);config=initializeConfig(file,input);restartRequired=true;
    return status(config,defaultRoot,restartRequired);
  });
  await window.loadFile(resolve(here,'../renderer/index.html'));
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  void start().catch(error=>{console.error(error);app.exit(1);});
  app.on('window-all-closed',()=>app.quit());
  app.on('quit',()=>{if(scratch)try{rmSync(scratch,{recursive:true,force:true});}catch(error){console.warn(error);}});
}
