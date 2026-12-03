'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lumora', {
  getState: () => ipcRenderer.invoke('state:get'),
  set: (patch) => ipcRenderer.invoke('settings:set', patch),
  minimize: () => ipcRenderer.invoke('win:minimize'),
  close: () => ipcRenderer.invoke('win:close'),
  open: (url) => ipcRenderer.invoke('shell:open', url),
  refreshDisplays: () => ipcRenderer.invoke('displays:refresh'),
  analyze: (display, goal) => ipcRenderer.invoke('screen:analyze', { display, goal }),
  onState: (cb) => ipcRenderer.on('state:changed', (_e, s) => cb(s)),
  onOverlayConfig: (cb) => ipcRenderer.on('overlay:config', (_e, c) => cb(c)),
  onOverlayVisible: (cb) => ipcRenderer.on('overlay:visible', (_e, v) => cb(v))
});
