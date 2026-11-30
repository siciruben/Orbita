'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const subscribe = (channel, callback) => {
  const fn = (_e, payload) => callback(payload);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};
const pick = (w) => ({ id: String(w.id), name: String(w.name || 'Workspace'), url: String(w.url || '') });

contextBridge.exposeInMainWorld('hub', {
  platform: process.platform,
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data) => ipcRenderer.send('data:save', data),
  exportData: (data) => ipcRenderer.invoke('data:export', data),
  importData: () => ipcRenderer.invoke('data:import'),
  getMeta: () => ipcRenderer.invoke('app:meta'),
  getState: () => ipcRenderer.invoke('ws:state'),
  openWorkspace: (w) => ipcRenderer.send('ws:open', pick(w)),
  closeWorkspace: (id) => ipcRenderer.send('ws:close', String(id)),
  reloadWorkspace: (id) => ipcRenderer.send('ws:reload', String(id)),
  focusWorkspace: (id) => ipcRenderer.send('ws:focus', String(id)),
  clearSession: (id) => ipcRenderer.invoke('ws:clear-session', String(id)),
  quit: () => ipcRenderer.send('app:quit'),
  onEvent: (cb) => subscribe('ws:event', cb),
  onCommand: (cb) => subscribe('ui:command', cb)
});
