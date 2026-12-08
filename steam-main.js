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
    status = { enabled: true, appId, name, leaderboards: !!client.leaderboard };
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

// ---------------------------------------------------------------- leaderboards
// The Hall of Fame boards (data.js LEADERBOARDS; tests/steam.test.js checks they match).
// sort: 0 ascending (lower is better), 1 descending. display: 0 numeric, 1 seconds.
// steamworks.js 0.4 has no leaderboard calls, so everything here checks for
// client.leaderboard first and reports 'unsupported' without it. The calls follow the
// leaderboard API of the steamworks.js forks that add it (find/findOrCreate, uploadScore,
// downloadEntries).
const BOARDS = {
  sorter: { name: 'PACKET_SORTER_BEST', sort: 1, display: 0 },
  defrag: { name: 'DEFRAG_BEST_RUN', sort: 1, display: 0 },
  kulfi: { name: 'FASTEST_TO_KULFI', sort: 0, display: 1 },
};
const SCOPES = { global: [0, 0, 10], around: [1, -4, 5], friends: [2, 0, 100] };
const boards = new Map();

function leaderboardsReady() {
  if (!client) return 'offline';
  if (!client.leaderboard || typeof client.leaderboard.findOrCreate !== 'function') return 'unsupported';
  return '';
}

async function board(key) {
  const def = BOARDS[key];
  if (!def || leaderboardsReady()) return null;
  if (!boards.has(key)) boards.set(key, client.leaderboard.findOrCreate(def.name, def.sort, def.display).catch(() => null));
  const b = await boards.get(key);
  if (!b) boards.delete(key); // try again next time
  return b;
}

// Sends a personal best. Steam keeps the better of the stored score and this one.
async function leaderboardUpload(key, score) {
  const why = leaderboardsReady();
  if (why) return { ok: false, reason: why };
  const value = Math.round(Number(score));
  if (!BOARDS[key] || !Number.isFinite(value) || value <= 0 || value > 2147483647) return { ok: false, reason: 'invalid' };
  try {
    const b = await board(key);
    if (!b) return { ok: false, reason: 'error' };
    const r = await b.uploadScore(0, value, []);
    return { ok: !!r, rank: r ? r.globalRankNew : 0 };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

// Downloads entries: scope 'friends', 'around' (ranks around the player) or 'global' (top 10).
// Returns { ok, entries: [{ rank, score, name, me }] }. SteamIDs never leave this process.
async function leaderboardEntries(key, scope) {
  const why = leaderboardsReady();
  if (why) return { ok: false, reason: why, entries: [] };
  const sc = SCOPES[scope];
  if (!BOARDS[key] || !sc) return { ok: false, reason: 'invalid', entries: [] };
  try {
    const b = await board(key);
    if (!b) return { ok: false, reason: 'error', entries: [] };
    const list = await b.downloadEntries(sc[0], sc[1], sc[2], 0);
    let me = null;
    try {
      me = client.localplayer.getSteamId().steamId64;
    } catch {
      me = null;
    }
    const nameOf = (id) => {
      try {
        return client.friends?.getFriendPersonaNameHistory?.(id, 0) || '';
      } catch {
        return '';
      }
    };
    const entries = (Array.isArray(list) ? list : []).slice(0, 100).map((e) => {
      const mine = me !== null && e.steamId64 === me;
      return { rank: Number(e.globalRank) || 0, score: Number(e.score) || 0, name: mine ? 'You' : String(nameOf(e.steamId64) || 'Steam player').slice(0, 32), me: mine };
    });
    return { ok: true, entries };
  } catch {
    return { ok: false, reason: 'error', entries: [] };
  }
}

function registerSteamIpc(ipcMain) {
  ipcMain.handle('steam:status', () => status);
  ipcMain.handle('steam:unlock', (_e, id) => unlock(id));
  ipcMain.handle('steam:sync', (_e, ids) => sync(ids));
  ipcMain.handle('steam:lb-upload', (_e, key, score) => leaderboardUpload(key, score));
  ipcMain.handle('steam:lb-entries', (_e, key, scope) => leaderboardEntries(key, scope));
}

module.exports = { initSteam, registerSteamIpc, apiName, prepareSteamOverlay, BOARDS };
