// Tests steam-main.js with a fake steamworks.js, so no Steam client is needed.
// Run: node tests/steam.test.js
const path = require('path');
const { check, results } = require('./helpers');

const modPath = require.resolve('steamworks.js');
const calls = { init: [], activate: [], overlay: 0, restart: [] };
let activated = new Set();
let failInit = false;
let restartAnswer = false;
let withBoards = false;
const lb = { find: [], upload: [], download: [] };
const ME = 76561190000000001n;
const FRIEND = 76561190000000002n;
const fakeBoards = {
  async findOrCreate(name, sort, display) {
    lb.find.push([name, sort, display]);
    return {
      async uploadScore(method, score, details) { lb.upload.push([name, method, score, details]); return { globalRankNew: 7 }; },
      async downloadEntries(request, start, end, maxDetails) {
        lb.download.push([name, request, start, end, maxDetails]);
        return [
          { steamId64: FRIEND, globalRank: 3, score: 900, details: [] },
          { steamId64: ME, globalRank: 4, score: 850, details: [] },
        ];
      },
    };
  },
};

require.cache[modPath] = {
  id: modPath, filename: modPath, loaded: true,
  exports: {
    init(appId) {
      calls.init.push(appId);
      if (failInit) throw new Error('Steam is not running');
      return {
        localplayer: { getName: () => 'Tester', getSteamId: () => ({ steamId64: ME }) },
        friends: { getFriendPersonaNameHistory: (id) => (id === FRIEND ? 'Pal' : '') },
        leaderboard: withBoards ? fakeBoards : undefined,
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

delete process.env.BYTETIME_NO_STEAM;

// Hall of Fame leaderboards
(async () => {
  restartAnswer = false;
  process.env.BYTETIME_STEAM_APPID = '480';
  steam = fresh();
  steam.initSteam({ packaged: false });
  let lbIpc = { handlers: {}, handle(n2, f) { this.handlers[n2] = f; } };
  steam.registerSteamIpc(lbIpc);
  let r = await lbIpc.handlers['steam:lb-entries']({}, 'sorter', 'friends');
  check(!r.ok && r.reason === 'unsupported' && lb.find.length === 0, 'without a leaderboard API the Hall of Fame says unsupported and calls nothing');
  r = await lbIpc.handlers['steam:lb-upload']({}, 'sorter', 500);
  check(!r.ok && r.reason === 'unsupported', 'upload is a safe no-op without a leaderboard API');

  withBoards = true;
  steam = fresh();
  steam.initSteam({ packaged: false });
  lbIpc = { handlers: {}, handle(n2, f) { this.handlers[n2] = f; } };
  steam.registerSteamIpc(lbIpc);
  r = await lbIpc.handlers['steam:lb-upload']({}, 'sorter', 512.4);
  check(r.ok && r.rank === 7, 'upload reports the new global rank');
  check(lb.find[0][0] === 'PACKET_SORTER_BEST' && lb.find[0][1] === 1 && lb.find[0][2] === 0, 'Packet Sorter board: descending, numeric');
  check(lb.upload[0][1] === 0 && lb.upload[0][2] === 512, 'upload uses KeepBest and a whole number');
  await lbIpc.handlers['steam:lb-upload']({}, 'sorter', 600);
  check(lb.find.length === 1, 'the board handle is looked up once and reused');
  await lbIpc.handlers['steam:lb-upload']({}, 'kulfi', 3600);
  const kulfi = lb.find.find((f) => f[0] === 'FASTEST_TO_KULFI');
  check(kulfi && kulfi[1] === 0 && kulfi[2] === 1, 'Fastest to Kulfi board: ascending, shown as time');
  for (const bad of [0, -5, NaN, 3e9]) {
    const x = await lbIpc.handlers['steam:lb-upload']({}, 'defrag', bad);
    check(!x.ok && x.reason === 'invalid', `upload refuses ${bad}`);
  }
  check(!(await lbIpc.handlers['steam:lb-upload']({}, 'nope', 5)).ok, 'upload refuses an unknown board');

  r = await lbIpc.handlers['steam:lb-entries']({}, 'sorter', 'friends');
  check(r.ok && r.entries.length === 2, 'friends entries come back');
  check(r.entries[0].name === 'Pal' && r.entries[0].rank === 3 && !r.entries[0].me, 'a friend shows by persona name and global rank');
  check(r.entries[1].name === 'You' && r.entries[1].me === true, 'your own row is marked');
  check(r.entries.every((e) => Object.keys(e).sort().join() === 'me,name,rank,score'), 'no SteamIDs are passed to the page');
  check(lb.download.at(-1)[1] === 2, 'friends scope asks Steam for friends');
  await lbIpc.handlers['steam:lb-entries']({}, 'sorter', 'around');
  check(lb.download.at(-1)[1] === 1 && lb.download.at(-1)[2] === -4, 'around scope asks for ranks near the player');
  await lbIpc.handlers['steam:lb-entries']({}, 'sorter', 'global');
  check(lb.download.at(-1)[1] === 0 && lb.download.at(-1)[3] === 10, 'global scope asks for the top 10');
  check(!(await lbIpc.handlers['steam:lb-entries']({}, 'sorter', 'everyone')).ok, 'an unknown scope is refused');

  // The game's boards and the Steam boards must match.
  const { LEADERBOARDS } = await import('../src/js/data.js');
  const ids = LEADERBOARDS.map((b) => b.id).sort().join();
  check(ids === Object.keys(steam.BOARDS).sort().join(), 'data.js LEADERBOARDS and steam-main.js BOARDS have the same boards');
  check(LEADERBOARDS.every((b) => steam.BOARDS[b.id].name === b.steam), 'Steam board names match data.js');
  check(LEADERBOARDS.every((b) => steam.BOARDS[b.id].sort === (b.low ? 0 : 1)), 'lower-is-better boards sort ascending on Steam');
  check(LEADERBOARDS.every((b) => steam.BOARDS[b.id].display === (b.unit === 'time' ? 1 : 0)), 'time boards display as time on Steam');

  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll Steam checks passed');
  process.exit(results.failures ? 1 : 0);
})();
