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
  boostApps: () => ipcRenderer.invoke('boost:apps'),
  pickExe: () => ipcRenderer.invoke('boost:pickExe'),
  potatoModes: () => ipcRenderer.invoke('potato:modes'),
  unityScan: () => ipcRenderer.invoke('potato:unityScan'),
  unitySet: (key, name, mode) => ipcRenderer.invoke('potato:unitySet', { key, name, mode }),
  mapToggle: () => ipcRenderer.invoke('map:toggle'),
  mapReload: () => ipcRenderer.invoke('map:reload'),
  diagSystem: () => ipcRenderer.invoke('diag:system'),
  diagLive: (opts) => ipcRenderer.invoke('diag:live', opts),
  onDiagProgress: (cb) => ipcRenderer.on('diag:progress', (_e, p) => cb(p)),
  onBoost: (cb) => ipcRenderer.on('boost:status', (_e, s) => cb(s)),
  onState: (cb) => ipcRenderer.on('state:changed', (_e, s) => cb(s)),
  onOverlayConfig: (cb) => ipcRenderer.on('overlay:config', (_e, c) => cb(c)),
  onOverlayVisible: (cb) => ipcRenderer.on('overlay:visible', (_e, v) => cb(v)),
  onOverlayWipeFrame: (cb) => ipcRenderer.on('overlay:wipeFrame', (_e, f) => cb(f))
});
