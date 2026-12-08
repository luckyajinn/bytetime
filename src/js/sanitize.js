// Save repair. A save is plain JSON that players can edit, import or damage, and the
// game trusts every field: a null in a list can stop the boot screen, a string in a
// number field turns sums into text, and a huge level makes Bytes NaN. sanitizeState
// runs at the end of migrate (on every load and import) and fixes the state in place:
// numbers become finite and stay inside sane limits, maps and lists keep only known ids
// and well formed records, and lists are trimmed to their caps. A valid save comes
// through unchanged. Pure and fast: no DOM, no game.js import (game.js imports this).
import {
  COST_GROWTH, PROGRAMS, UPGRADES, APPS, MAILS, OS_VERSIONS, FIRMWARE_UPGRADES, DEFRAG, SORTER, JUNK, EVENTS, OVERDRIVE,
  BISCUIT, DAILY, CHALLENGES,
} from './data.js';
import { ACHIEVEMENTS } from './achievements-data.js';
import { COSMETICS, cosmeticById, defaultCosmetics, ownsCosmetic } from './cosmetics.js';

// These mirror game.js (HISTORY_MAX, INSTALL_LOG_MAX, MAX_OS_VERSION). They are copied
// because game.js imports this file; tests/sanitize.test.mjs checks that they match.
export const LIMITS = {
  history: 1440,
  installLog: 300,
  maxOs: OS_VERSIONS.length - 1,
  events: 200, // one-off event names for secret achievements
  tourSteps: 6, // steps in tutorial.js
  autosave: [5, 10, 30, 60], // choices in settings-app.js
  userName: 20, // maxlength of the name field in settings-app.js
  // Upper limits. Real play stays far below them, and with every field capped like this
  // the production formulas cannot overflow to Infinity.
  amount: 1e300, // Bytes and other amounts of data
  firmware: 1e150,
  count: 1e15, // clicks, seconds of play, run counts
  date: 8.64e15, // largest valid Date in milliseconds
};

const PROGRAM_IDS = new Set(PROGRAMS.map((p) => p.id));
// Most copies of a program a save can hold: past this the next copy would cost more than
// the Bytes limit (about 4400 to 4900, far beyond real play).
const PROGRAM_MAX = new Map(PROGRAMS.map((p) => [p.id, Math.floor(Math.log(LIMITS.amount / p.baseCost) / Math.log(COST_GROWTH))]));
const UPGRADE_IDS = new Set(UPGRADES.map((u) => u.id));
const APP_IDS = new Set(APPS.map((a) => a.id));
const ACH_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
const MAIL_IDS = new Set([...MAILS.map((m) => m.id), ...ACHIEVEMENTS.map((a) => 'ach:' + a.id)]);
const FW_MAX = new Map(FIRMWARE_UPGRADES.map((u) => [u.id, u.cost.length]));
const TOGGLE_IDS = new Set(COSMETICS.filter((c) => c.kind === 'toggle').map((c) => c.id));
// Event boosts: "kind:mult" to the longest time that boost can last.
// Every boost size an event can give: the base size at each Lucky Charm level (same rounding as claimEvent).
const CHARM_MAX = FIRMWARE_UPGRADES.find((u) => u.id === 'lucky_charm')?.cost.length || 0;
const BUFFS = new Map(EVENTS.rewards.filter((r) => r.mult).flatMap((r) => Array.from({ length: CHARM_MAX + 1 }, (_, lvl) =>
  [`${r.kind === 'surge' ? 'rate' : 'click'}:${Math.round(r.mult * (1 + EVENTS.charmPerLevel * lvl) * 10) / 10}`, r.seconds])));
BUFFS.set(`rate:${OVERDRIVE.mult}`, OVERDRIVE.seconds); // a completed byte
BUFFS.set(`rate:${BISCUIT.mult}`, BISCUIT.seconds); // Biscuit's purr
BUFFS.set(`rate:${DAILY.mult}`, DAILY.seconds); // the daily update surge
const DAILY_IDS = new Set(DAILY.goals.map((g) => g.id));
const CHALLENGE_IDS = new Set(CHALLENGES.list.map((c) => c.id));
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DEFRAG_MAX_SEC = DEFRAG.boostSec + UPGRADES.reduce((a, u) => a + (u.effect.type === 'defragTime' ? u.effect.seconds : 0), 0);
const JUNK_ID = /^[0-9a-z]{1,40}$/i;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isPrimitive = (v) => (typeof v === 'string' && v.length <= 200) || typeof v === 'boolean' || Number.isFinite(v);

// Finite number in [min, max]. Numeric strings are read as numbers. +Infinity becomes
// max (a value too big to store is kept as big as allowed instead of dropping to 0);
// NaN, -Infinity and anything that is not a number become def.
function num(v, def, max, min = 0) {
  let n = v;
  if (typeof n === 'string') n = n.trim() === '' ? NaN : Number(n);
  else if (typeof n !== 'number') return def;
  if (n === Infinity) return max;
  if (!Number.isFinite(n)) return def;
  return n < min ? min : n > max ? max : n;
}

const int = (v, def, max, min = 0) => Math.floor(num(v, def, max, min));

// Fixes obj[key] as a number, assigning only when it changes so key order is kept.
function fix(obj, key, def, max, isInt = false, min = 0) {
  const v = isInt ? int(obj[key], def, max, min) : num(obj[key], def, max, min);
  if (!Object.is(v, obj[key])) obj[key] = v;
}

// Deletes every key not in `keep`.
function onlyKeys(obj, keep) {
  for (const k of Object.keys(obj)) if (!keep.has(k)) delete obj[k];
}

// Strings from `known`, each once, in their first order.
function idList(list, known) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const id of list) {
    if (typeof id !== 'string' || seen.has(id) || (known && !known.has(id))) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

// Keeps the last `cap` entries.
const capTail = (list, cap) => (list.length > cap ? list.slice(list.length - cap) : list);

// Every number in a group of numbers (stats, defrag, sorter). Keys added to newState
// later are kept and checked too, with 0 as their fallback.
function numberGroup(s, key, defaults, limits) {
  if (!isObj(s[key])) s[key] = {};
  const g = s[key];
  for (const k of Object.keys(defaults)) if (!(k in g)) g[k] = defaults[k];
  for (const k of Object.keys(g)) {
    const [max, isInt] = limits[k] || [LIMITS.amount, false];
    fix(g, k, k in defaults ? defaults[k] : 0, max, isInt);
  }
}

const STATS = {
  junkDeleted: 0, defragRuns: 0, bestDefrag: 0, bestLifetime: 0, clickBytes: 0,
  bestRate: 0, fastestReinstall: 0, packets: 0, popups: 0, biggestEvent: 0, eventBytes: 0,
  sorterRuns: 0, bestSorter: 0, sorterBytes: 0,
  sorterCorrect: 0, programsBought: 0, upgradesBought: 0, biscuitVisits: 0, biscuitPets: 0, dailyDone: 0, challengesDone: 0, kulfiTime: 0,
};
const C = [LIMITS.count, true];
const STAT_LIMITS = {
  junkDeleted: C, defragRuns: C, packets: C, popups: C, sorterRuns: C,
  sorterCorrect: C, programsBought: C, upgradesBought: C, biscuitVisits: C, biscuitPets: C, dailyDone: C, challengesDone: C, kulfiTime: C,
  bestDefrag: [DEFRAG.cols * DEFRAG.rows, false], bestSorter: [LIMITS.count, false], fastestReinstall: [LIMITS.count, false],
};

export function sanitizeState(s) {
  if (!isObj(s)) return s;
  const now = Date.now();

  // ---------------------------------------------------------------- plain numbers
  fix(s, 'osVersion', 0, LIMITS.maxOs, true);
  for (const k of ['bytes', 'lifetime', 'totalLifetime', 'clickRate', 'clickAcc']) fix(s, k, 0, LIMITS.amount);
  for (const k of ['firmware', 'firmwareTotal']) fix(s, k, 0, LIMITS.firmware);
  for (const k of ['clicks', 'clicksInstall', 'reinstalls', 'osUpgrades']) fix(s, k, 0, LIMITS.count, true);
  for (const k of ['playTime', 'installStart']) fix(s, k, 0, LIMITS.count);
  fix(s, 'streak', 0, 1);
  fix(s, 'sinceClick', 0, LIMITS.count);
  fix(s, 'junkTimer', 30, JUNK.maxGapSec);
  fix(s, 'eventTimer', 200, EVENTS.maxGapSec);
  fix(s, 'startedAt', now, LIMITS.date);
  fix(s, 'lastSaved', now, LIMITS.date);
  // These always hold in real play: Bytes in hand never exceed Bytes earned this install,
  // which never exceed Bytes earned in total, and so on. Raising the bigger one gets back
  // part of a value that was lost (for example an Infinity saved as null).
  if (s.lifetime < s.bytes) s.lifetime = s.bytes;
  if (s.totalLifetime < s.lifetime) s.totalLifetime = s.lifetime;
  if (s.firmwareTotal < s.firmware) s.firmwareTotal = s.firmware;
  if (s.clicks < s.clicksInstall) s.clicks = s.clicksInstall;
  if (s.installStart > s.playTime) s.installStart = s.playTime;

  numberGroup(s, 'stats', STATS, STAT_LIMITS);
  numberGroup(s, 'defrag', { boost: 1, boostLeft: 0, cooldownLeft: 0 }, {
    boost: [Math.max(DEFRAG.maxBoost, DEFRAG.fullBoost), false], boostLeft: [DEFRAG_MAX_SEC, false], cooldownLeft: [DEFRAG.cooldownSec, false],
  });
  if (s.defrag.boost < 1) s.defrag.boost = 1;
  numberGroup(s, 'sorter', { cooldownLeft: 0 }, { cooldownLeft: [SORTER.cooldownSec, false] });
  numberGroup(s, 'biscuit', { timer: BISCUIT.firstSec }, { timer: [BISCUIT.gapSec[1], false] });
  onlyKeys(s.biscuit, new Set(['timer']));

  // Daily update: a date key, up to 3 goals with known ids, counts and rewards in range.
  {
    if (!isObj(s.daily)) s.daily = {};
    const d = s.daily;
    onlyKeys(d, new Set(['day', 'goals', 'claimed', 'best', 'streak', 'lastClaimed', 'pieces']));
    if (typeof d.day !== 'string' || !DAY.test(d.day)) d.day = '';
    if (typeof d.lastClaimed !== 'string' || !DAY.test(d.lastClaimed)) d.lastClaimed = '';
    d.claimed = d.claimed === true;
    fix(d, 'best', 0, DEFRAG.cols * DEFRAG.rows, true);
    fix(d, 'streak', 0, LIMITS.count, true);
    fix(d, 'pieces', 0, DAILY.pieces, true);
    const seen = new Set();
    d.goals = (Array.isArray(d.goals) ? d.goals : []).filter((g) => {
      if (!isObj(g) || !DAILY_IDS.has(g.id) || seen.has(g.id)) return false;
      seen.add(g.id);
      onlyKeys(g, new Set(['id', 'target', 'base']));
      fix(g, 'target', 1, LIMITS.count, true);
      if (g.target < 1) g.target = 1;
      fix(g, 'base', 0, LIMITS.count);
      return true;
    }).slice(0, 3);
    if (!d.day) d.goals = [];
  }

  // Challenge installs: known ids only; a running one needs a goal.
  {
    if (!isObj(s.challenge)) s.challenge = {};
    const c = s.challenge;
    onlyKeys(c, new Set(['next', 'active', 'goal', 'startedAt', 'done']));
    for (const k of ['next', 'active']) if (!CHALLENGE_IDS.has(c[k])) c[k] = null;
    fix(c, 'goal', 0, LIMITS.firmware);
    fix(c, 'startedAt', 0, LIMITS.count);
    c.done = idList(c.done, CHALLENGE_IDS);
    if (c.active && c.goal < 1) c.active = null;
    if (c.active && c.done.includes(c.active)) c.active = null;
  }

  // ---------------------------------------------------------------- number maps
  // Every program id, as a whole number. buyProgram adds to it, so a missing one gives NaN.
  if (!isObj(s.programs)) s.programs = {};
  const programs = s.programs;
  onlyKeys(programs, PROGRAM_IDS);
  for (const p of PROGRAMS) {
    if (!(p.id in programs)) programs[p.id] = 0;
    fix(programs, p.id, 0, PROGRAM_MAX.get(p.id), true);
  }
  // Firmware levels: known upgrades only, from 0 up to the number of levels it has.
  if (!isObj(s.fw)) s.fw = {};
  onlyKeys(s.fw, FW_MAX);
  for (const id of Object.keys(s.fw)) fix(s.fw, id, 0, FW_MAX.get(id), true);

  // ---------------------------------------------------------------- id lists
  s.upgrades = idList(s.upgrades, UPGRADE_IDS);
  s.seenUpgrades = idList(s.seenUpgrades, UPGRADE_IDS);
  s.apps = idList(s.apps, APP_IDS);
  for (const a of APPS) if (!a.unlock && !s.apps.includes(a.id)) s.apps.push(a.id);
  s.events = capTail(idList(s.events, null).filter((e) => e.length <= 64), LIMITS.events);

  // ---------------------------------------------------------------- record lists
  // Achievements: { id, at }. A bare id string is turned into a record.
  {
    const seen = new Set();
    const out = [];
    for (let a of Array.isArray(s.achievements) ? s.achievements : []) {
      if (typeof a === 'string') a = { id: a, at: s.lastSaved };
      if (!isObj(a) || !ACH_IDS.has(a.id) || seen.has(a.id)) continue;
      seen.add(a.id);
      onlyKeys(a, new Set(['id', 'at']));
      fix(a, 'at', s.lastSaved, LIMITS.date);
      out.push(a);
    }
    s.achievements = out;
  }

  // Mail: { id, read, at }. The id must be a story mail or "ach:" plus an achievement.
  {
    const seen = new Set();
    s.mail = (Array.isArray(s.mail) ? s.mail : []).filter((m) => {
      if (!isObj(m) || !MAIL_IDS.has(m.id) || seen.has(m.id)) return false;
      seen.add(m.id);
      onlyKeys(m, new Set(['id', 'read', 'at']));
      if (typeof m.read !== 'boolean') m.read = m.read === 1 || m.read === 'true';
      fix(m, 'at', s.lastSaved, LIMITS.date);
      return true;
    });
  }

  // Recycle Bin files: { id, name, size }. The id goes into HTML attributes unescaped.
  {
    const seen = new Set();
    s.recycle = (Array.isArray(s.recycle) ? s.recycle : []).filter((f) => {
      if (!isObj(f) || typeof f.id !== 'string' || !JUNK_ID.test(f.id) || seen.has(f.id) || typeof f.name !== 'string') return false;
      seen.add(f.id);
      onlyKeys(f, new Set(['id', 'name', 'size']));
      if (f.name.length > 100) f.name = f.name.slice(0, 100);
      fix(f, 'size', 1, 1e6, true);
      return true;
    }).slice(0, JUNK.max);
  }

  // Event boosts: { kind, mult, left, total }, only the kinds and sizes events give.
  {
    const seen = new Set();
    s.buffs = (Array.isArray(s.buffs) ? s.buffs : []).filter((b) => {
      if (!isObj(b)) return false;
      const key = `${b.kind}:${b.mult}`;
      const sec = BUFFS.get(key);
      if (sec === undefined || seen.has(key)) return false;
      onlyKeys(b, new Set(['kind', 'mult', 'left', 'total']));
      fix(b, 'left', 0, sec);
      fix(b, 'total', sec, sec);
      if (!(b.left > 0)) return false;
      seen.add(key);
      return true;
    });
  }

  // Performance Monitor samples: { t, p, r, l }, all finite and not negative.
  {
    const keys = new Set(['t', 'p', 'r', 'l']);
    const max = { t: LIMITS.date, p: LIMITS.count, r: LIMITS.amount, l: LIMITS.amount };
    const list = (Array.isArray(s.history) ? s.history : []).filter((h) => {
      if (!isObj(h)) return false;
      for (const k of keys) {
        if (typeof h[k] !== 'number' || Number.isNaN(h[k]) || h[k] === -Infinity) return false;
        fix(h, k, 0, max[k]);
      }
      // c: Bytes/s from manual clicks (added after the first save format). Optional.
      if ('c' in h) {
        if (typeof h.c === 'number' && !Number.isNaN(h.c)) fix(h, 'c', 0, LIMITS.amount);
        else delete h.c;
      }
      onlyKeys(h, new Set([...keys, 'c']));
      return true;
    });
    s.history = capTail(list, LIMITS.history);
  }

  // Finished installs: { kind, os, lifetime, seconds, firmware, at }.
  {
    const keys = new Set(['kind', 'os', 'lifetime', 'seconds', 'firmware', 'at']);
    const list = (Array.isArray(s.installLog) ? s.installLog : []).filter((e) => {
      if (!isObj(e) || (e.kind !== 'reinstall' && e.kind !== 'os')) return false;
      onlyKeys(e, keys);
      fix(e, 'os', 0, LIMITS.maxOs, true);
      fix(e, 'lifetime', 0, LIMITS.amount);
      fix(e, 'seconds', 0, LIMITS.count);
      fix(e, 'firmware', 0, LIMITS.firmware);
      fix(e, 'at', 0, LIMITS.date);
      return true;
    });
    s.installLog = capTail(list, LIMITS.installLog);
  }

  // Split times: { cur, last }, each a map of milestone (Bytes) to seconds, -1 meaning "no time".
  if ('splits' in s) {
    const clean = (m) => {
      const out = {};
      if (isObj(m)) for (const [k, v] of Object.entries(m)) if (/^\d+$/.test(k) && Number.isFinite(v) && v >= -1 && v <= LIMITS.count) out[k] = Math.round(v);
      return out;
    };
    s.splits = isObj(s.splits) ? { cur: clean(s.splits.cur), last: clean(s.splits.last) } : { cur: {}, last: {} };
  }

  // Open windows: migrate rebuilds these. This only guards against a list that is not one.
  if ('windows' in s) {
    if (!Array.isArray(s.windows)) s.windows = [];
    else s.windows = s.windows.filter((w) => isObj(w) && typeof w.id === 'string' && ['x', 'y', 'w', 'h'].every((k) => Number.isFinite(w[k])));
  }

  // ---------------------------------------------------------------- settings
  if (!isObj(s.settings)) s.settings = {};
  const set = s.settings;
  {
    const n = typeof set.autosaveSec === 'string' ? Number(set.autosaveSec) : set.autosaveSec;
    if (!LIMITS.autosave.includes(n)) set.autosaveSec = 10;
    else if (n !== set.autosaveSec) set.autosaveSec = n;
    let name = typeof set.userName === 'string' ? set.userName.replace(/[\u0000-\u001f\u007f]/g, '').trim() : '';
    if ([...name].length > LIMITS.userName) name = [...name].slice(0, LIMITS.userName).join('').trim();
    name = name || 'User';
    if (name !== set.userName) set.userName = name;
    for (const k of Object.keys(set)) if (k !== 'autosaveSec' && k !== 'userName' && !isPrimitive(set[k])) delete set[k];
  }

  // ---------------------------------------------------------------- tutorial
  if (!isObj(s.tutorial)) s.tutorial = { step: 0, done: true };
  {
    const t = s.tutorial;
    fix(t, 'step', 0, LIMITS.tourSteps - 1, true);
    if (typeof t.done !== 'boolean') t.done = t.done === 1 || t.done === 'true';
    if ('skipped' in t && typeof t.skipped !== 'boolean') t.skipped = !!t.skipped;
    // base is the progress snapshot a step counts from. tutorial.js rebuilds it when missing.
    if ('base' in t || 'baseStep' in t) {
      const b = t.base;
      const ok = isObj(b) && Number.isFinite(b.clicks) && Number.isFinite(b.textpad) && Number.isInteger(t.baseStep);
      if (!ok) {
        delete t.base;
        delete t.baseStep;
      } else {
        onlyKeys(b, new Set(['clicks', 'textpad']));
      }
    }
    for (const k of Object.keys(t)) if (!['step', 'done', 'skipped', 'base', 'baseStep'].includes(k) && !isPrimitive(t[k])) delete t[k];
  }

  // ---------------------------------------------------------------- cosmetics
  const base = defaultCosmetics();
  if (!isObj(s.cosmetics)) s.cosmetics = base;
  const cz = s.cosmetics;
  onlyKeys(cz, new Set(['owned', 'equipped', 'toggles']));
  cz.owned = idList(cz.owned, { has: (id) => !!cosmeticById(id) });
  if (!isObj(cz.equipped)) cz.equipped = { ...base.equipped };
  onlyKeys(cz.equipped, new Set(Object.keys(base.equipped)));
  for (const slot of Object.keys(base.equipped)) {
    const id = cz.equipped[slot];
    // null means "follow the OS version". Anything else must be an owned item for this slot.
    const ok = id === null || (typeof id === 'string' && cosmeticById(id)?.kind === slot && ownsCosmetic(s, id));
    if (!ok) cz.equipped[slot] = base.equipped[slot];
  }
  if (!isObj(cz.toggles)) cz.toggles = {};
  onlyKeys(cz.toggles, TOGGLE_IDS);
  for (const id of Object.keys(cz.toggles)) if (typeof cz.toggles[id] !== 'boolean') cz.toggles[id] = cz.toggles[id] === 1;

  return s;
}
