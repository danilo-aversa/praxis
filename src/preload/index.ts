import { contextBridge, ipcRenderer } from 'electron';
import { channels } from '../shared/desktop.ts';
import type { DesktopAPI } from '../shared/desktop.ts';
const api: DesktopAPI = {
  getStorage:()=>ipcRenderer.invoke(channels.storage),
  chooseDirectory:()=>ipcRenderer.invoke(channels.choose),
  configureStorage:config=>ipcRenderer.invoke(channels.configure,config)
};
contextBridge.exposeInMainWorld('praxis',api);
