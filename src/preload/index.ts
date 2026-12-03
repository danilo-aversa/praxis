import { contextBridge, ipcRenderer } from 'electron';
import { channels } from '../shared/desktop.ts';
import type { DesktopAPI } from '../shared/desktop.ts';
const api:DesktopAPI={
  getAppearance:()=>ipcRenderer.invoke(channels.appearance),
  setAppearance:patch=>ipcRenderer.invoke(channels.setAppearance,patch),
  getStorageOperation:()=>ipcRenderer.invoke(channels.operation),
  cancelStorageOperation:()=>ipcRenderer.invoke(channels.cancelOperation),
  getStorage:()=>ipcRenderer.invoke(channels.storage),
  chooseDirectory:()=>ipcRenderer.invoke(channels.choose),
  configureStorage:config=>ipcRenderer.invoke(channels.configure,config),
  inspectStorage:()=>ipcRenderer.invoke(channels.inspect),
  previewCleanup:()=>ipcRenderer.invoke(channels.preview),
  cleanStorage:()=>ipcRenderer.invoke(channels.clean),
  setRetention:(category,policy)=>ipcRenderer.invoke(channels.retention,category,policy),
  scheduleRelocation:config=>ipcRenderer.invoke(channels.relocate,config),
  cancelRelocation:()=>ipcRenderer.invoke(channels.cancel),
  backupDatabase:()=>ipcRenderer.invoke(channels.backup)
};
contextBridge.exposeInMainWorld('praxis',api);
