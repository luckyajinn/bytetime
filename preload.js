// Exposes a small, fixed API to the game page. No Node access leaks into the renderer.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bytetimeHost', {
  readSave: (slot) => ipcRenderer.invoke('save:read', slot),
  writeSave: (slot, text) => ipcRenderer.invoke('save:write', slot, text),
  writeSaveSync: (slot, text) => ipcRenderer.sendSync('save:write-sync', slot, text),
  deleteSave: (slot) => ipcRenderer.invoke('save:delete', slot),
  listSaves: () => ipcRenderer.invoke('save:list'),
  exportFile: (text, name) => ipcRenderer.invoke('file:export', text, name),
  importFile: () => ipcRenderer.invoke('file:import'),
  quit: () => ipcRenderer.send('app:quit'),
  readPrefs: () => ipcRenderer.invoke('prefs:read'),
  writePrefs: (text) => ipcRenderer.invoke('prefs:write', text),
  applyDisplay: (display) => ipcRenderer.invoke('window:apply-display', display),
  onFullscreenChange: (fn) => ipcRenderer.on('window:fullscreen', (_e, on) => fn(on)),
  steamStatus: () => ipcRenderer.invoke('steam:status'),
  steamUnlock: (id) => ipcRenderer.invoke('steam:unlock', id),
  steamSync: (ids) => ipcRenderer.invoke('steam:sync', ids),
  steamLbUpload: (key, score) => ipcRenderer.invoke('steam:lb-upload', key, score),
  steamLbEntries: (key, scope) => ipcRenderer.invoke('steam:lb-entries', key, scope),
  log: (level, message) => ipcRenderer.send('log:write', level, message),
  appInfo: () => ipcRenderer.invoke('app:info'),
  openDataFolder: () => ipcRenderer.invoke('app:open-folder'),
  bugReport: () => ipcRenderer.invoke('app:report'),
});
