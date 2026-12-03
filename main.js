// ByteTime Electron main process.
// Owns the game window and the save files. The renderer never touches the disk directly.

const { app, BrowserWindow, ipcMain, Menu, screen, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { initSteam, registerSteamIpc, prepareSteamOverlay } = require('./steam-main');

app.setName('ByteTime');
// Tests point this at a temp folder so they never touch real saves.
if (process.env.BYTETIME_USER_DATA) app.setPath('userData', process.env.BYTETIME_USER_DATA);
prepareSteamOverlay(app);

// ---------------------------------------------------------------- log file
// userData/logs/bytetime.log, for playtest bug reports. Kept under about 1 MB, with one
// older file. It holds errors and a few start-up lines, never save contents.
const LOG_MAX = 1_000_000;

function logPath() {
  return path.join(app.getPath('userData'), 'logs', 'bytetime.log');
}

function log(level, ...parts) {
  try {
    const file = logPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try {
      if (fs.statSync(file).size > LOG_MAX) fs.renameSync(file, file.replace(/\.log$/, '.old.log'));
    } catch {
      // no log yet
    }
    const text = parts.map((p) => (p instanceof Error ? p.stack || p.message : String(p))).join(' ').slice(0, 4000);
    fs.appendFileSync(file, `${new Date().toISOString()} [${level}] ${text}\n`, 'utf8');
  } catch {
    // logging must never break the game
  }
}

function readLogTail(lines = 80) {
  try {
    return fs.readFileSync(logPath(), 'utf8').split('\n').filter(Boolean).slice(-lines).join('\n');
  } catch {
    return '(no log yet)';
  }
}

process.on('uncaughtException', (err) => log('error', 'main uncaught', err));
process.on('unhandledRejection', (err) => log('error', 'main unhandled rejection', err));

const BACKUP_COUNT = 3;
const BACKUP_INTERVAL_MS = 5 * 60 * 1000;
const MAX_SLOTS = 4; // user accounts on the login screen

function saveDir() {
  // On Windows this is %APPDATA%/ByteTime/saves, which Steam Auto-Cloud can sync.
  return path.join(app.getPath('userData'), 'saves');
}

function validSlot(slot) {
  const n = Number(slot) || 1;
  if (!Number.isInteger(n) || n < 1 || n > MAX_SLOTS) throw new Error('Invalid save slot');
  return n;
}

// Slot 1 keeps the original file names, so older saves load as the first account.
function savePath(slot, n) {
  const base = slot === 1 ? 'save' : `save-${slot}`;
  return path.join(saveDir(), n ? `${base}.bak${n}.json` : `${base}.json`);
}

const lastBackupAt = {};

function rotateBackups(slot) {
  for (let i = BACKUP_COUNT; i >= 1; i--) {
    const from = savePath(slot, i - 1);
    if (fs.existsSync(from)) fs.copyFileSync(from, savePath(slot, i));
  }
}

function writeSave(slot, text) {
  slot = validSlot(slot);
  if (typeof text !== 'string' || text.length === 0 || text.length > 5_000_000) {
    throw new Error('Invalid save data');
  }
  JSON.parse(text); // refuse to write anything that is not valid JSON
  fs.mkdirSync(saveDir(), { recursive: true });
  const now = Date.now();
  if (now - (lastBackupAt[slot] || 0) > BACKUP_INTERVAL_MS && fs.existsSync(savePath(slot, 0))) {
    rotateBackups(slot);
    lastBackupAt[slot] = now;
  }
  // Write to a temp file, then rename, so a crash mid-write never leaves a broken save.
  const tmp = savePath(slot, 0) + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, text, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  renameWithRetry(tmp, savePath(slot, 0));
  return true;
}

// On Windows a virus scanner, the search indexer or Steam Cloud can hold the save for a
// moment, and the rename fails with EPERM, EBUSY or EACCES. Try again a few times.
function renameWithRetry(from, to) {
  for (let i = 0; ; i++) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (err) {
      if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
      const until = Date.now() + 40 * (i + 1);
      while (Date.now() < until) {
        // short wait; saves are small and this is rare
      }
    }
  }
}

function readSave(slot) {
  slot = validSlot(slot);
  for (let i = 0; i <= BACKUP_COUNT; i++) {
    try {
      const text = fs.readFileSync(savePath(slot, i), 'utf8');
      JSON.parse(text);
      return { text, source: i === 0 ? 'main' : `backup ${i}` };
    } catch {
      // missing or damaged, try the next one
    }
  }
  return { text: null, source: 'none' };
}

// A short summary of each account for the login screen.
function listSlots() {
  const out = [];
  for (let slot = 1; slot <= MAX_SLOTS; slot++) {
    const { text, source } = readSave(slot);
    if (!text) continue;
    try {
      const s = JSON.parse(text);
      out.push({
        slot,
        source,
        userName: String((s.settings && s.settings.userName) || 'User').slice(0, 20),
        avatar: (s.cosmetics && s.cosmetics.equipped && s.cosmetics.equipped.avatar) || null,
        osVersion: Number(s.osVersion) || 0,
        totalLifetime: Number(s.totalLifetime) || 0,
        playTime: Number(s.playTime) || 0,
        lastSaved: Number(s.lastSaved) || 0,
      });
    } catch {
      // unreadable, skip
    }
  }
  return out;
}

ipcMain.handle('save:read', (_e, slot) => readSave(slot));
ipcMain.handle('save:write', (_e, slot, text) => {
  try {
    return writeSave(slot, text);
  } catch (err) {
    log('error', `save write failed (slot ${slot})`, err);
    throw err;
  }
});
ipcMain.on('save:write-sync', (e, slot, text) => {
  try {
    e.returnValue = writeSave(slot, text);
  } catch {
    e.returnValue = false;
  }
});
ipcMain.handle('save:delete', (_e, slot) => {
  slot = validSlot(slot);
  for (let i = 0; i <= BACKUP_COUNT; i++) fs.rmSync(savePath(slot, i), { force: true });
  return true;
});
ipcMain.handle('save:list', () => listSlots());

// ---------------------------------------------------------------- save files the player picks
const FILE_FILTERS = [{ name: 'ByteTime save', extensions: ['bytetime'] }, { name: 'All files', extensions: ['*'] }];

ipcMain.handle('file:export', async (e, text, suggestedName) => {
  if (typeof text !== 'string' || text.length > 10_000_000) throw new Error('Invalid save data');
  const win = BrowserWindow.fromWebContents(e.sender);
  const name = String(suggestedName || 'ByteTime save').replace(/[^A-Za-z0-9 ._-]/g, '').slice(0, 60) || 'ByteTime save';
  const res = await dialog.showSaveDialog(win, {
    title: 'Export save',
    defaultPath: path.join(app.getPath('documents'), name.endsWith('.bytetime') ? name : name + '.bytetime'),
    filters: FILE_FILTERS,
  });
  if (res.canceled || !res.filePath) return { saved: false };
  fs.writeFileSync(res.filePath, text, 'utf8');
  return { saved: true, name: path.basename(res.filePath) };
});

ipcMain.handle('file:import', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const res = await dialog.showOpenDialog(win, { title: 'Import save', properties: ['openFile'], filters: FILE_FILTERS });
  if (res.canceled || !res.filePaths.length) return { text: null };
  const file = res.filePaths[0];
  if (fs.statSync(file).size > 10_000_000) throw new Error('That file is too large to be a ByteTime save.');
  return { text: fs.readFileSync(file, 'utf8'), name: path.basename(file) };
});

ipcMain.on('app:quit', () => app.quit());

// ---------------------------------------------------------------- about and bug reports
function appInfo() {
  return {
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    platform: `${process.platform} ${process.arch} ${require('os').release()}`,
    packaged: app.isPackaged,
    logPath: logPath(),
    dataPath: app.getPath('userData'),
  };
}

// The renderer sends its errors here. Capped so a runaway error loop cannot fill the disk.
let logBudget = { at: 0, n: 0 };
ipcMain.on('log:write', (_e, level, message) => {
  const now = Date.now();
  if (now - logBudget.at > 60_000) logBudget = { at: now, n: 0 };
  if (++logBudget.n > 100) return;
  log(level === 'error' || level === 'warn' ? level : 'info', 'renderer', String(message).slice(0, 4000));
});
ipcMain.handle('app:info', () => appInfo());
ipcMain.handle('app:open-folder', () => shell.openPath(app.getPath('userData')));
ipcMain.handle('app:report', () => {
  const i = appInfo();
  return [
    `ByteTime ${i.version}${i.packaged ? '' : ' (dev)'}`,
    `System: ${i.platform}, Electron ${i.electron}, Chromium ${i.chrome}`,
    `Log file: ${i.logPath}`,
    '',
    'Last log lines:',
    readLogTail(),
  ].join('\n');
});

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
      // An idle game keeps running while minimized; the game loop is cheap.
      backgroundThrottling: false,
      // No spellchecker: the game has nothing to spellcheck, and on Linux Electron would
      // download dictionaries from the internet (ByteTime makes no network calls).
      spellcheck: false,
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
  // A crashed page reloads instead of leaving a black window. The save on disk is at
  // most one autosave old.
  win.webContents.on('render-process-gone', (_e, details) => {
    log('error', 'renderer gone', JSON.stringify(details));
    if (details.reason !== 'clean-exit' && !win.isDestroyed()) setTimeout(() => !win.isDestroyed() && win.reload(), 500);
  });
  win.on('unresponsive', () => log('warn', 'window unresponsive'));
  win.on('responsive', () => log('info', 'window responsive again'));
  mainWindow = win;
}

let mainWindow = null;

// One copy at a time: two copies would overwrite each other's save.
const firstCopy = app.requestSingleInstanceLock();
if (!firstCopy) app.quit();
app.on('second-instance', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

Menu.setApplicationMenu(null);
registerSteamIpc(ipcMain);
app.whenReady().then(() => {
  if (!firstCopy) return;
  const steam = initSteam({ packaged: app.isPackaged });
  log('info', `ByteTime ${app.getVersion()} starting. ${appInfo().platform}, Electron ${process.versions.electron}. Steam: ${steam.enabled ? 'connected' : steam.reason}.`);
  if (steam.restart) {
    app.quit();
    return;
  }
  createWindow();
});
app.on('window-all-closed', () => app.quit());
