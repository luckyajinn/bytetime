// Exposes a small, fixed API to the game page. No Node access leaks into the renderer.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bytetimeHost', {
  readSave: () => ipcRenderer.invoke('save:read'),
  writeSave: (text) => ipcRenderer.invoke('save:write', text),
  writeSaveSync: (text) => ipcRenderer.sendSync('save:write-sync', text),
  deleteSave: () => ipcRenderer.invoke('save:delete'),
  quit: () => ipcRenderer.send('app:quit'),
  toggleFullscreen: () => ipcRenderer.send('app:toggle-fullscreen'),
});
