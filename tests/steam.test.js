// Tests steam-main.js with a fake steamworks.js, so no Steam client is needed.
// Run: node tests/steam.test.js
const path = require('path');
const { check, results } = require('./helpers');

const modPath = require.resolve('steamworks.js');
const calls = { init: [], activate: [], overlay: 0, restart: [] };
let activated = new Set();
let failInit = false;
let restartAnswer = false;

require.cache[modPath] = {
  id: modPath, filename: modPath, loaded: true,
  exports: {
    init(appId) {
      calls.init.push(appId);
      if (failInit) throw new Error('Steam is not running');
      return {
        localplayer: { getName: () => 'Tester' },
        achievement: {
          isActivated: (n) => activated.has(n),
          activate: (n) => { calls.activate.push(n); activated.add(n); return true; },
        },
      };
    },
    electronEnableSteamOverlay() { calls.overlay++; },
    restartAppIfNecessary(id) { calls.restart.push(id); return restartAnswer; },
  },
};

function fresh() {
  delete require.cache[require.resolve('../steam-main.js')];
  return require('../steam-main.js');
}

// No App ID: Steam stays off and nothing is loaded
delete process.env.SteamAppId;
delete process.env.BYTETIME_STEAM_APPID;
let steam = fresh();
let st = steam.initSteam({ packaged: false });
check(!st.enabled && st.reason === 'no App ID' && calls.init.length === 0, 'without an App ID, Steam stays off');

// App ID from the environment
process.env.BYTETIME_STEAM_APPID = '480';
steam = fresh();
st = steam.initSteam({ packaged: false });
check(st.enabled && st.appId === 480 && st.name === 'Tester', 'with App ID 480 it connects and reads the player name');
check(calls.overlay === 1, 'the Steam overlay is enabled for Electron');
check(calls.restart.length === 0, 'no relaunch through Steam in development');

// Unlocks use uppercase API names, and repeats are not sent twice
const ipc = { handlers: {}, handle(n, f) { this.handlers[n] = f; } };
steam.registerSteamIpc(ipc);
check(ipc.handlers['steam:unlock']({}, 'bytes_1kb') === true && calls.activate[0] === 'BYTES_1KB', 'unlock sends BYTES_1KB to Steam');
ipc.handlers['steam:unlock']({}, 'bytes_1kb');
check(calls.activate.length === 1, 'an achievement already on Steam is not sent again');
const n = ipc.handlers['steam:sync']({}, ['bytes_1kb', 'clicks_100', 'secret_rename']);
check(n === 3 && calls.activate.length === 3, 'sync catches up achievements earned while offline');
check(ipc.handlers['steam:status']().enabled === true, 'status reports connected');

// Steam not running: the game carries on
failInit = true;
steam = fresh();
st = steam.initSteam({ packaged: false });
check(!st.enabled && st.reason === 'Steam is not running', 'when Steam is not running, the game runs without it');
const ipc2 = { handlers: {}, handle(n2, f) { this.handlers[n2] = f; } };
steam.registerSteamIpc(ipc2);
check(ipc2.handlers['steam:unlock']({}, 'bytes_1kb') === false, 'unlock is a safe no-op without Steam');

// A shipped build started outside Steam relaunches through Steam
failInit = false;
restartAnswer = true;
process.env.BYTETIME_STEAM_APPID = '123456';
steam = fresh();
st = steam.initSteam({ packaged: true });
check(st.restart === true && calls.restart.includes(123456), 'a shipped build asks Steam to relaunch it when started directly');

// Turned off by env
process.env.BYTETIME_NO_STEAM = '1';
steam = fresh();
check(steam.initSteam({ packaged: false }).reason === 'turned off', 'BYTETIME_NO_STEAM turns Steam off');

console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll Steam checks passed');
process.exit(results.failures ? 1 : 0);
