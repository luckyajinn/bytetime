// Exposes a small, fixed API to the game page. No Node access leaks into the renderer.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bytetimeHost', {
  readSave: () => ipcRenderer.invoke('save:read'),
  writeSave: (text) => ipcRenderer.invoke('save:write', text),
  writeSaveSync: (text) => ipcRenderer.sendSync('save:write-sync', text),
  deleteSave: () => ipcRenderer.invoke('save:delete'),
  quit: () => ipcRenderer.send('app:quit'),
  readPrefs: () => ipcRenderer.invoke('prefs:read'),
  writePrefs: (text) => ipcRenderer.invoke('prefs:write', text),
  applyDisplay: (display) => ipcRenderer.invoke('window:apply-display', display),
  onFullscreenChange: (fn) => ipcRenderer.on('window:fullscreen', (_e, on) => fn(on)),
  steamStatus: () => ipcRenderer.invoke('steam:status'),
  steamUnlock: (id) => ipcRenderer.invoke('steam:unlock', id),
  steamSync: (ids) => ipcRenderer.invoke('steam:sync', ids),
});
