// Steam integration for the main process. Everything here is optional: when Steam
// is not running, there is no App ID, or the library fails to load, the game runs
// exactly the same without it.
//
// App ID, first match wins:
//   1. the SteamAppId environment variable (Steam sets it when it launches the game)
//   2. BYTETIME_STEAM_APPID (for testing)
//   3. steam_appid.txt next to package.json (developer use only, never shipped)
const fs = require('fs');
const path = require('path');

let client = null;
let lib = null;
let status = { enabled: false, reason: 'not started' };

function configuredAppId() {
  const fromEnv = Number(process.env.SteamAppId || process.env.BYTETIME_STEAM_APPID || 0);
  if (fromEnv) return fromEnv;
  try {
    return Number(fs.readFileSync(path.join(__dirname, 'steam_appid.txt'), 'utf8').trim()) || 0;
  } catch {
    return 0;
  }
}

// The Steam overlay needs two Chromium switches, and switches only work when set before
// the app is ready. initSteam runs after ready, so main.js calls this at load time.
// Windows builds only (the Steam Deck runs the Windows build too).
function prepareSteamOverlay(app) {
  if (process.env.BYTETIME_NO_STEAM || process.platform !== 'win32' || !configuredAppId()) return false;
  app.commandLine.appendSwitch('in-process-gpu');
  app.commandLine.appendSwitch('disable-direct-composition');
  return true;
}

// Call once, before the first window is created.
function initSteam({ packaged }) {
  if (process.env.BYTETIME_NO_STEAM) {
    status = { enabled: false, reason: 'turned off' };
    return status;
  }
  const appId = configuredAppId();
  if (!appId) {
    status = { enabled: false, reason: 'no App ID' };
    return status;
  }
  try {
    lib = require('steamworks.js');
    // In a shipped build started outside Steam, let Steam relaunch it properly.
    // 480 is Valve's public test app, used only during development.
    if (packaged && appId !== 480 && lib.restartAppIfNecessary(appId)) {
      status = { enabled: false, reason: 'restarting through Steam', restart: true };
      return status;
    }
    client = lib.init(appId);
    lib.electronEnableSteamOverlay();
    let name = '';
    try {
      name = client.localplayer.getName();
    } catch {
      name = '';
    }
    status = { enabled: true, appId, name };
  } catch (err) {
    client = null;
    status = { enabled: false, reason: 'Steam is not running' };
    console.warn('Steam unavailable:', err && err.message);
  }
  return status;
}

// Achievement ids in the game are snake_case; Steam API names are the same in uppercase.
const apiName = (id) => String(id).toUpperCase();

function unlock(id) {
  if (!client) return false;
  try {
    const name = apiName(id);
    return client.achievement.isActivated(name) || client.achievement.activate(name);
  } catch {
    return false;
  }
}

// Makes sure Steam has every achievement the save already holds (offline unlocks,
// imported saves, or progress made before Steam was connected).
function sync(ids) {
  if (!client || !Array.isArray(ids)) return 0;
  let n = 0;
  for (const id of ids.slice(0, 1000)) if (unlock(id)) n++;
  return n;
}

function registerSteamIpc(ipcMain) {
  ipcMain.handle('steam:status', () => status);
  ipcMain.handle('steam:unlock', (_e, id) => unlock(id));
  ipcMain.handle('steam:sync', (_e, ids) => sync(ids));
}

module.exports = { initSteam, registerSteamIpc, apiName, prepareSteamOverlay };
