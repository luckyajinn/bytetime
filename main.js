// ByteTime Electron main process.
// Owns the game window and the save files. The renderer never touches the disk directly.

const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

app.setName('ByteTime');
// Tests point this at a temp folder so they never touch real saves.
if (process.env.BYTETIME_USER_DATA) app.setPath('userData', process.env.BYTETIME_USER_DATA);

const BACKUP_COUNT = 3;
const BACKUP_INTERVAL_MS = 5 * 60 * 1000;

function saveDir() {
  // On Windows this is %APPDATA%/ByteTime/saves, which Steam Auto-Cloud can sync.
  return path.join(app.getPath('userData'), 'saves');
}

function savePath(n) {
  return path.join(saveDir(), n ? `save.bak${n}.json` : 'save.json');
}

let lastBackupAt = 0;

function rotateBackups() {
  for (let i = BACKUP_COUNT; i >= 1; i--) {
    const from = i === 1 ? savePath(0) : savePath(i - 1);
    if (fs.existsSync(from)) fs.copyFileSync(from, savePath(i));
  }
}

function writeSave(text) {
  if (typeof text !== 'string' || text.length === 0 || text.length > 5_000_000) {
    throw new Error('Invalid save data');
  }
  JSON.parse(text); // refuse to write anything that is not valid JSON
  fs.mkdirSync(saveDir(), { recursive: true });
  const now = Date.now();
  if (now - lastBackupAt > BACKUP_INTERVAL_MS && fs.existsSync(savePath(0))) {
    rotateBackups();
    lastBackupAt = now;
  }
  // Write to a temp file, then rename, so a crash mid-write never leaves a broken save.
  const tmp = savePath(0) + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, savePath(0));
  return true;
}

function readSave() {
  for (let i = 0; i <= BACKUP_COUNT; i++) {
    try {
      const text = fs.readFileSync(savePath(i), 'utf8');
      JSON.parse(text);
      return { text, source: i === 0 ? 'main' : `backup ${i}` };
    } catch {
      // missing or damaged, try the next one
    }
  }
  return { text: null, source: 'none' };
}

ipcMain.handle('save:read', () => readSave());
ipcMain.handle('save:write', (_e, text) => writeSave(text));
ipcMain.on('save:write-sync', (e, text) => {
  try {
    e.returnValue = writeSave(text);
  } catch {
    e.returnValue = false;
  }
});
ipcMain.handle('save:delete', () => {
  for (let i = 0; i <= BACKUP_COUNT; i++) fs.rmSync(savePath(i), { force: true });
  return true;
});
ipcMain.on('app:quit', () => app.quit());
ipcMain.on('app:toggle-fullscreen', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) win.setFullScreen(!win.isFullScreen());
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    title: 'ByteTime',
    backgroundColor: '#000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.once('ready-to-show', () => win.show());
  const query = process.env.BYTETIME_DEBUG ? { debug: '1' } : {};
  win.loadFile(path.join(__dirname, 'src', 'index.html'), { query });
  // Keep the game inside its own window: no new windows, no navigation away.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

Menu.setApplicationMenu(null);
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
