// ByteTime Electron main process.
// Owns the game window and the save files. The renderer never touches the disk directly.

const { app, BrowserWindow, ipcMain, Menu, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { initSteam, registerSteamIpc } = require('./steam-main');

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

// ---------------------------------------------------------------- device preferences
// Kept outside the saves folder so Steam Cloud only syncs game progress.
function prefsPath() {
  return path.join(app.getPath('userData'), 'prefs.json');
}

function readPrefs() {
  try {
    return JSON.parse(fs.readFileSync(prefsPath(), 'utf8'));
  } catch {
    return null;
  }
}

ipcMain.handle('prefs:read', () => {
  const p = readPrefs();
  return p ? JSON.stringify(p) : null;
});
ipcMain.handle('prefs:write', (_e, text) => {
  if (typeof text !== 'string' || text.length > 100_000) throw new Error('Invalid prefs');
  JSON.parse(text);
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(prefsPath(), text, 'utf8');
  return true;
});

const MIN_W = 1024;
const MIN_H = 640;

function parseResolution(res) {
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(res || '');
  return m ? { width: Number(m[1]), height: Number(m[2]) } : { width: 1280, height: 800 };
}

// Applies resolution, window mode and UI scale. Sizes are clamped to the screen.
function applyDisplay(win, display) {
  const { width, height } = parseResolution(display.resolution);
  const area = screen.getDisplayMatching(win.getBounds()).workAreaSize;
  const w = Math.max(MIN_W, Math.min(width, area.width));
  const h = Math.max(MIN_H, Math.min(height, area.height));
  const fullscreen = display.mode === 'fullscreen';
  if (win.isFullScreen() !== fullscreen) win.setFullScreen(fullscreen);
  if (!fullscreen) {
    win.setContentSize(w, h);
    win.center();
  }
  const zoom = Math.min(1.5, Math.max(0.8, (Number(display.uiScale) || 100) / 100));
  win.webContents.setZoomFactor(zoom);
  return { width: w, height: h, fullscreen, clamped: w !== width || h !== height };
}

ipcMain.handle('window:apply-display', (e, display) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  return win ? applyDisplay(win, display || {}) : null;
});

function createWindow() {
  const display = (readPrefs() || {}).display || (process.env.SteamDeck === '1' ? { uiScale: 125 } : {});
  const { width, height } = parseResolution(display.resolution);
  const win = new BrowserWindow({
    width,
    height,
    useContentSize: true,
    minWidth: MIN_W,
    minHeight: MIN_H,
    fullscreen: display.mode === 'fullscreen',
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
  win.webContents.on('did-finish-load', () => {
    win.webContents.setZoomFactor(Math.min(1.5, Math.max(0.8, (Number(display.uiScale) || 100) / 100)));
  });
  // Let the page know when the player leaves full screen with Esc or F11.
  win.on('enter-full-screen', () => win.webContents.send('window:fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('window:fullscreen', false));
  const query = process.env.BYTETIME_DEBUG ? { debug: '1' } : {};
  // Steam sets SteamDeck=1 on the Deck. The page then defaults to a 125% UI scale.
  if (process.env.SteamDeck === '1') query.deck = '1';
  win.loadFile(path.join(__dirname, 'src', 'index.html'), { query });
  // Keep the game inside its own window: no new windows, no navigation away.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

Menu.setApplicationMenu(null);
registerSteamIpc(ipcMain);
app.whenReady().then(() => {
  const steam = initSteam({ packaged: app.isPackaged });
  if (steam.restart) {
    app.quit();
    return;
  }
  createWindow();
});
app.on('window-all-closed', () => app.quit());
