import { contextBridge, ipcRenderer } from 'electron';
import { learningChannels } from '../shared/learning.ts';
import { channels } from '../shared/desktop.ts';
import type { DesktopAPI } from '../shared/desktop.ts';
const api:DesktopAPI={
  importCourse:()=>ipcRenderer.invoke(learningChannels.import),
  listCourses:(offset,limit)=>ipcRenderer.invoke(learningChannels.list,offset,limit),
  getCourse:(course,revision)=>ipcRenderer.invoke(learningChannels.course,course,revision),
  getLesson:ref=>ipcRenderer.invoke(learningChannels.lesson,ref),
  saveAnchor:(ref,block)=>ipcRenderer.invoke(learningChannels.anchor,ref,block),
  getResume:()=>ipcRenderer.invoke(learningChannels.resume),
  submitActivity:input=>ipcRenderer.invoke(learningChannels.submit,input),
  listAttempts:(ref,offset,limit)=>ipcRenderer.invoke(learningChannels.attempts,ref,offset,limit),
  activateRevision:(course,revision)=>ipcRenderer.invoke(learningChannels.activate,course,revision),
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
