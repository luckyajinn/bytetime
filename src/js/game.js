// Game state and rules. No DOM code in this file.
import {
  PROGRAMS, BASE_PROGRAMS, UPGRADES, APPS, MAILS, COST_GROWTH, OFFLINE_CAP_SEC,
  FIRMWARE_BASE, FIRMWARE_BONUS_EACH, FIRMWARE_UPGRADES, DEFRAG, JUNK, EVENTS, SORTER, STREAK, OVERDRIVE, MB, GB, BALANCE,
  BISCUIT, DAILY, CHALLENGES, LEADERBOARDS,
} from './data.js';
import { sanitizeState } from './sanitize.js';
import { defaultCosmetics, normalizeCosmetics } from './cosmetics.js';

export const SAVE_VERSION = 4;
export const HISTORY_MAX = 1440; // one sample per minute of play, 24 hours
export const INSTALL_LOG_MAX = 300;

// OS Upgrade (second prestige layer)
export const MAX_OS_VERSION = 9;
export const OS_MULT = 3; // programs and clicks x3 per OS version
export const ACHIEVEMENT_BONUS = 0.01; // +1% to programs per achievement

function freshInstall() {
  return {
    bytes: 0,
    lifetime: 0, // bytes earned this install
    clicksInstall: 0,
    programs: Object.fromEntries(PROGRAMS.map((p) => [p.id, 0])),
    upgrades: [],
    seenUpgrades: [],
    recycle: [],
    junkTimer: 30,
    defrag: { boost: 1, boostLeft: 0, cooldownLeft: 0 },
    sorter: { cooldownLeft: 0 },
    buffs: [], // timed boosts from random events: { kind: 'rate' | 'click', mult, left, total }
    installStart: 0, // playTime when this install began
  };
}

export function newState() {
  return {
    version: SAVE_VERSION,
    ...freshInstall(),
    totalLifetime: 0, // bytes earned across all installs
    clicks: 0, // all-time clicks
    playTime: 0,
    apps: APPS.filter((a) => !a.unlock).map((a) => a.id),
    mail: [],
    osVersion: 0,
    firmware: 0, // spendable
    firmwareTotal: 0, // ever earned, drives the passive bonus
    fw: {}, // firmware upgrade levels
    reinstalls: 0,
    osUpgrades: 0,
    achievements: [], // { id, at }
    events: [], // one-off things the player did, for secret achievements
    cosmetics: defaultCosmetics(),
    stats: {
      junkDeleted: 0, defragRuns: 0, bestDefrag: 0, bestLifetime: 0, clickBytes: 0,
      bestRate: 0, fastestReinstall: 0, packets: 0, popups: 0, biggestEvent: 0, eventBytes: 0,
      sorterRuns: 0, bestSorter: 0, sorterBytes: 0,
      sorterCorrect: 0, programsBought: 0, upgradesBought: 0, biscuitVisits: 0, biscuitPets: 0, dailyDone: 0, challengesDone: 0,
      kulfiTime: 0, // play time in seconds when the account first reached Kulfi (Hall of Fame)
    },
    biscuit: { timer: BISCUIT.firstSec }, // seconds of play until Biscuit's next visit
    // Daily update: today's date key, its three goals ({ id, target, base }), and the rewards.
    daily: { day: '', goals: [], claimed: false, best: 0, streak: 0, lastClaimed: '', pieces: 0 },
    // Challenge installs: next is queued for the next reinstall, active runs now, done keep
    // their reward until the next OS Upgrade.
    challenge: { next: null, active: null, goal: 0, startedAt: 0, done: [] },
    // For the Performance Monitor: one sample per minute of play, and one entry per install.
    history: [], // { t: Date.now(), p: playTime, r: Bytes/s, l: totalLifetime }
    installLog: [], // { kind: 'reinstall' | 'os', os, lifetime, seconds, firmware, at }
    eventTimer: EVENTS.first.delaySec,
    tutorial: { step: 0, done: false }, // the skippable tour for new players
    windows: [], // open windows at the last save: { id, x, y, w, h, min }
    splits: { cur: {}, last: {} }, // seconds into the install at each SPLIT_MARKS mark, this one and the last
    streak: 0, // click streak, 0 to 1 (see STREAK)
    sinceClick: 99, // seconds of play since the last click on PROCESS
    clickRate: 0, // Bytes per second from manual clicks, a running average for the reports
    clickAcc: 0, // click Bytes since the last tick
    settings: { autosaveSec: 10, userName: 'User' },
    startedAt: Date.now(),
    lastSaved: Date.now(),
  };
}

// Bring older or partial saves up to the current shape.
export function migrate(raw) {
  const base = newState();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw };
  if (!raw.version || raw.version < 2) {
    s.clicksInstall = raw.clicks || 0;
  }
  s.programs = { ...base.programs, ...(raw.programs || {}) };
  s.settings = { ...base.settings, ...(raw.settings || {}) };
  s.stats = { ...base.stats, ...(raw.stats || {}) };
  s.defrag = { ...base.defrag, ...(raw.defrag || {}) };
  s.sorter = { ...base.sorter, ...(raw.sorter || {}) };
  s.biscuit = { ...base.biscuit, ...(raw.biscuit || {}) };
  s.daily = { ...base.daily, ...(raw.daily || {}) };
  s.challenge = { ...base.challenge, ...(raw.challenge || {}) };
  // Saves from before the tour existed belong to players who already know the game.
  s.tutorial = raw.tutorial && typeof raw.tutorial === 'object' ? { ...base.tutorial, ...raw.tutorial } : { step: 0, done: !!raw.version };
  s.fw = raw.fw && typeof raw.fw === 'object' ? { ...raw.fw } : {};
  s.cosmetics = normalizeCosmetics(raw.cosmetics);
  for (const key of ['upgrades', 'seenUpgrades', 'apps', 'mail', 'recycle', 'achievements', 'events', 'buffs', 'history', 'installLog']) {
    if (!Array.isArray(s[key])) s[key] = base[key];
  }
  for (const id of base.apps) if (!s.apps.includes(id)) s.apps.push(id);
  for (const key of ['clickRate', 'clickAcc']) if (!Number.isFinite(s[key]) || s[key] < 0 || s[key] > 1e300) s[key] = 0;
  const splitMap = (m) => {
    const out = {};
    if (m && typeof m === 'object') for (const at of SPLIT_MARKS) if (Number.isFinite(m[at]) && m[at] >= -1) out[String(at)] = Math.round(m[at]);
    return out;
  };
  s.splits = { cur: splitMap(raw.splits?.cur), last: splitMap(raw.splits?.last) };
  // A save from before split times: marks this install already passed have no time (-1).
  if (!raw.splits) for (const at of SPLIT_MARKS) if ((Number(raw.lifetime) || 0) >= at) s.splits.cur[String(at)] = -1;
  s.windows = (Array.isArray(raw.windows) ? raw.windows : [])
    .filter((w) => w && typeof w.id === 'string' && ['x', 'y', 'w', 'h'].every((k) => Number.isFinite(w[k])))
    .map((w) => ({ id: w.id, x: w.x, y: w.y, w: Math.max(200, w.w), h: Math.max(120, w.h), min: !!w.min }))
    .slice(0, 16);
  s.version = SAVE_VERSION;
  // Numbers, lists and records are repaired in sanitize.js (bad imports, hand edits, old bugs).
  return sanitizeState(s);
}

// ---------------------------------------------------------------- firmware levels
export function fwLevel(state, id) {
  return state.fw[id] || 0;
}

export function fwNextCost(state, id) {
  const u = FIRMWARE_UPGRADES.find((x) => x.id === id);
  const lvl = fwLevel(state, id);
  return lvl < u.cost.length ? u.cost[lvl] : null;
}

export function buyFirmware(state, id) {
  const cost = fwNextCost(state, id);
  if (cost === null || state.firmware < cost) return false;
  state.firmware -= cost;
  state.fw[id] = fwLevel(state, id) + 1;
  // Quick Boot bought in Setup (before the install has processed anything) counts right away.
  if (id === 'quick_boot' && !(state.lifetime > 0)) applyQuickBoot(state);
  return true;
}

// Quick Boot: each install starts with 10 Text Pads and 5 Screensavers per level.
function applyQuickBoot(state) {
  const qb = fwLevel(state, 'quick_boot');
  if (!qb) return;
  state.programs.textpad = Math.max(state.programs.textpad || 0, 10 * qb);
  state.programs.screensaver = Math.max(state.programs.screensaver || 0, 5 * qb);
}

// Firmware uses a cube root so it cannot snowball, and each OS version needs far
// more data per point (production there is much higher too).
// How many times more data a Firmware point needs in OS version v than in Apricot.
export function firmwareScaleFor(v) {
  return BALANCE.firmwareScale[Math.max(0, Math.min(BALANCE.firmwareScale.length - 1, v))];
}

function firmwareBase(state) {
  return FIRMWARE_BASE * firmwareScaleFor(state.osVersion);
}


// The next thing to aim for, shown in the Byte Processor: { text, at (Bytes processed this
// install, optional), progress 0..1 or null }.
export function nextGoal(state) {
  const pct = (now, at) => Math.max(0, Math.min(1, now / at));
  if (!Object.values(state.programs).some((n) => n > 0)) return { text: 'Next: buy your first program in the Program Store', progress: null };
  // An app whose amount is already passed unlocks on the next check, so it is not a goal.
  const locked = APPS.filter((a) => !state.apps.includes(a.id) && a.unlock && a.unlock.lifetime !== undefined && Object.keys(a.unlock).length === 1 && state.lifetime < a.unlock.lifetime)
    .sort((a, b) => a.unlock.lifetime - b.unlock.lifetime)[0];
  if (locked) return { text: `Next: ${locked.name}`, at: locked.unlock.lifetime, progress: pct(state.lifetime, locked.unlock.lifetime) };
  if (canOsUpgrade(state)) return { text: 'Next: OS Upgrade is ready (Firmware app)', progress: 1 };
  const gain = firmwareGain(state);
  const nextAt = nextFirmwareAt(state);
  const prevAt = currentFirmwareAt(state);
  const prog = Math.max(0, Math.min(1, (state.lifetime - prevAt) / (nextAt - prevAt)));
  if (gain < 1) return { text: 'Next: first Firmware point', at: nextAt, progress: prog };
  // A reinstall is suggested once it at least doubles your Firmware, and never for a single
  // point (+3%), so the first reinstall already feels faster.
  if (gain >= reinstallTarget(state)) return { text: `Next: reinstall for +${gain} Firmware`, progress: 1 };
  return { text: `Next: Firmware +${gain + 1}`, at: nextAt, progress: prog };
}

// The Firmware gain at which a reinstall pays well: double what you have, and at least 2.
export function reinstallTarget(state) {
  return Math.max(2, state.firmwareTotal);
}

// ---------------------------------------------------------------- split times
// Time into the install at which it passed each mark, for "2:05 faster than last time".
export const SPLIT_MARKS = [MB, 16 * MB, 128 * MB, GB, 8 * GB, 64 * GB];

// Returns the marks passed since the last call: [{ at, sec, lastSec }].
export function checkSplits(state) {
  const sp = state.splits;
  const out = [];
  const sec = Math.round(state.playTime - state.installStart);
  for (const at of SPLIT_MARKS) {
    const key = String(at);
    if (sp.cur[key] !== undefined || state.lifetime < at) continue;
    sp.cur[key] = sec;
    out.push({ at, sec, lastSec: sp.last[key] });
  }
  return out;
}

// At a reinstall the splits of this install become the ones to beat. An OS Upgrade
// changes the pace completely, so it starts over.
function rollSplits(state, keep) {
  state.splits = { cur: {}, last: keep ? state.splits.cur : {} };
}

export function firmwareGain(state) {
  return Math.floor(Math.cbrt(state.lifetime / firmwareBase(state)));
}

// Bytes needed this install for the next Firmware point.
export function nextFirmwareAt(state) {
  const g = firmwareGain(state) + 1;
  return g * g * g * firmwareBase(state);
}

// Bytes this install that gave the current Firmware gain (for progress bars).
export function currentFirmwareAt(state) {
  const g = firmwareGain(state);
  return g * g * g * firmwareBase(state);
}

export function reinstall(state) {
  const gain = firmwareGain(state);
  if (gain < 1) return 0;
  state.firmware += gain;
  state.firmwareTotal += gain;
  state.reinstalls++;
  state.stats.bestLifetime = Math.max(state.stats.bestLifetime, state.lifetime);
  if (state.playTime - state.installStart < 15 * 60) recordEvent(state, 'speedReinstall');
  if (state.clicksInstall === 0) recordEvent(state, 'noClickInstall');
  logInstall(state, 'reinstall', gain);
  rollSplits(state, true);
  Object.assign(state, freshInstall());
  state.installStart = state.playTime;
  applyQuickBoot(state);
  // A challenge chosen in the Firmware app starts with this install; one that was running ends.
  const ch = state.challenge;
  ch.active = null;
  if (ch.next && challengesUnlocked(state) && !ch.done.includes(ch.next)) {
    ch.active = ch.next;
    ch.goal = challengeGoal(state, challengeDef(ch.next));
    ch.startedAt = state.playTime;
  }
  ch.next = null;
  return gain;
}

function logInstall(state, kind, firmware) {
  const seconds = Math.max(0, state.playTime - state.installStart);
  state.installLog.push({ kind, os: state.osVersion, lifetime: state.lifetime, seconds: Math.round(seconds), firmware, at: Date.now() });
  if (state.installLog.length > INSTALL_LOG_MAX) state.installLog.splice(0, state.installLog.length - INSTALL_LOG_MAX);
  if (kind === 'reinstall' && (!state.stats.fastestReinstall || seconds < state.stats.fastestReinstall)) {
    state.stats.fastestReinstall = Math.round(seconds);
  }
}

// ---------------------------------------------------------------- OS Upgrade
// Firmware needed (earned in this OS version) to move to the next one.
// Firmware earned in OS version v that the upgrade to v + 1 costs.
export function osCostFor(v) {
  return BALANCE.osCost[Math.max(0, Math.min(BALANCE.osCost.length - 1, v))];
}

export function osUpgradeCost(state) {
  return osCostFor(state.osVersion);
}

// Firmware earned in this version, counting what the current install would give, so an
// upgrade never needs a reinstall first just to bank the last points.
export function osProgress(state) {
  return state.firmwareTotal + firmwareGain(state);
}

export function canOsUpgrade(state) {
  return state.osVersion < MAX_OS_VERSION && osProgress(state) >= osUpgradeCost(state);
}

// Wipes the install and all Firmware, moves to the next sweet. Apps, mail,
// achievements and all-time stats stay.
export function osUpgrade(state) {
  if (!canOsUpgrade(state)) return false;
  state.stats.bestLifetime = Math.max(state.stats.bestLifetime, state.lifetime);
  logInstall(state, 'os', firmwareGain(state));
  rollSplits(state, false);
  state.osVersion++;
  state.osUpgrades++;
  if (state.osVersion === MAX_OS_VERSION && !state.stats.kulfiTime) state.stats.kulfiTime = Math.max(1, Math.round(state.playTime));
  // Challenge rewards last until an OS Upgrade; the new version can earn them again.
  state.challenge = { next: null, active: null, goal: 0, startedAt: 0, done: [] };
  state.firmware = 0;
  state.firmwareTotal = 0;
  // Bulk Licensing is kept, so a new version does not start without x100 and Max.
  const bulk = fwLevel(state, 'bulk_buy');
  state.fw = bulk ? { bulk_buy: bulk } : {};
  Object.assign(state, freshInstall());
  state.installStart = state.playTime;
  return true;
}

export function osMultiplier(state) {
  return Math.pow(OS_MULT, state.osVersion);
}

// ---------------------------------------------------------------- achievements and events
export function recordEvent(state, name) {
  if (state.events.includes(name)) return false;
  state.events.push(name);
  return true;
}

export function hasAchievement(state, id) {
  return state.achievements.some((a) => a.id === id);
}

export function achievementMultiplier(state) {
  return 1 + ACHIEVEMENT_BONUS * state.achievements.length;
}

export function mailReadCount(state) {
  return state.mail.filter((m) => m.read).length;
}

// Unlocks every achievement in `list` whose condition is met. Returns the new ones.
export function checkAchievements(state, list) {
  const got = [];
  for (const a of list) {
    if (!hasAchievement(state, a.id) && conditionMet(state, a.cond)) {
      state.achievements.push({ id: a.id, at: Date.now() });
      got.push(a);
    }
  }
  return got;
}

// ---------------------------------------------------------------- programs and power
function costDiscount(state) {
  return 1 - 0.05 * fwLevel(state, 'cheap_licenses');
}

// Newer programs only show up once the machine runs a recent enough OS version.
export function programAvailable(state, id) {
  const p = PROGRAMS.find((x) => x.id === id);
  return !!p && (p.os || 0) <= state.osVersion;
}

export function availablePrograms(state) {
  return PROGRAMS.filter((p) => (p.os || 0) <= state.osVersion);
}

export function programCost(state, id, count = 1) {
  const p = PROGRAMS.find((x) => x.id === id);
  const owned = state.programs[id] || 0;
  // Sum of a geometric series for buying several at once.
  const first = p.baseCost * Math.pow(COST_GROWTH, owned) * costDiscount(state);
  return Math.ceil((first * (Math.pow(COST_GROWTH, count) - 1)) / (COST_GROWTH - 1));
}

// Most copies of a program the player can afford right now.
export function maxAffordable(state, id) {
  const p = PROGRAMS.find((x) => x.id === id);
  const first = p.baseCost * Math.pow(COST_GROWTH, state.programs[id] || 0) * costDiscount(state);
  if (state.bytes < first) return 0;
  let n = Math.max(1, Math.floor(Math.log((state.bytes * (COST_GROWTH - 1)) / first + 1) / Math.log(COST_GROWTH)));
  // programCost rounds up, so the estimate can be one copy too many.
  while (n > 1 && programCost(state, id, n) > state.bytes) n--;
  return n;
}

function boughtEffects(state) {
  return UPGRADES.filter((u) => state.upgrades.includes(u.id)).map((u) => u.effect);
}

// Multiplier on every program from Firmware and Defrag.
// The parts of the permanent bonus, for honest labels in the UI.
export function bonusBreakdown(state) {
  return {
    firmware: 1 + FIRMWARE_BONUS_EACH * state.firmwareTotal,
    overclock: Math.pow(1.5, fwLevel(state, 'overclock')),
    os: osMultiplier(state),
    achievements: achievementMultiplier(state),
  };
}

// Firmware and Overclock only: what a reinstall carries over.
export function firmwareMultiplier(state) {
  const b = bonusBreakdown(state);
  return b.firmware * b.overclock;
}

// The permanent bonus right after an OS Upgrade: Firmware and Overclock start over,
// the version bonus grows, achievements stay.
export function permanentAfterOsUpgrade(state) {
  return Math.pow(OS_MULT, state.osVersion + 1) * achievementMultiplier(state);
}

export function permanentMultiplier(state) {
  return (1 + FIRMWARE_BONUS_EACH * state.firmwareTotal) * Math.pow(1.5, fwLevel(state, 'overclock')) *
    osMultiplier(state) * achievementMultiplier(state);
}

export function defragBoost(state) {
  return state.defrag.boostLeft > 0 ? state.defrag.boost : 1;
}

// Product of active event boosts of one kind ('rate' or 'click').
export function buffMultiplier(state, kind) {
  let m = 1;
  for (const b of state.buffs) if (b.kind === kind && b.left > 0) m *= b.mult;
  return m;
}

export function programMultiplier(state, id) {
  let m = permanentMultiplier(state) * defragBoost(state) * buffMultiplier(state, 'rate') * challengeBonus(state, 'global');
  for (const e of boughtEffects(state)) {
    if (e.type === 'program' && e.target === id) m *= e.mult;
    if (e.type === 'global') m *= e.mult;
  }
  return m;
}

export function programRate(state, id) {
  const p = PROGRAMS.find((x) => x.id === id);
  return p.rate * (state.programs[id] || 0) * programMultiplier(state, id);
}

export function totalRate(state) {
  return PROGRAMS.reduce((sum, p) => sum + programRate(state, p.id), 0);
}

// Click streak: x1 to x2 on clicks while the player keeps pressing PROCESS.
export function streakMultiplier(state) {
  const s = Math.max(0, Math.min(1, state.streak || 0));
  return 1 + (STREAK.mult - 1) * s;
}

// A click after a short gap adds the time since the last one, so the streak fills after
// about STREAK.buildSec seconds of steady clicking at any speed. A lone click adds nothing.
function stepStreakOnClick(state) {
  const gap = state.sinceClick ?? 99;
  if (gap < STREAK.gapSec) state.streak = Math.min(1, (state.streak || 0) + gap / STREAK.buildSec);
  state.sinceClick = 0;
}

function stepStreak(state, dtSec) {
  state.sinceClick = (state.sinceClick ?? 99) + dtSec;
  if (state.sinceClick > STREAK.gapSec) state.streak = Math.max(0, (state.streak || 0) - dtSec / STREAK.drainSec);
}

// A click boost (frenzy) multiplies the whole click, the Cache Hits share included.
export function clickPower(state) {
  let mult = Math.pow(3, fwLevel(state, 'turbo_click'));
  let share = 0;
  for (const e of boughtEffects(state)) {
    if (e.type === 'click') mult *= e.mult;
    if (e.type === 'clickFromRate') share += e.share;
  }
  mult *= challengeBonus(state, 'click');
  // The OS bonus is in both parts once: the base click gets it here, Bytes/s already has it.
  const base = osMultiplier(state) + totalRate(state) * share;
  return base * mult * streakMultiplier(state) * buffMultiplier(state, 'click');
}

function earn(state, amount) {
  state.bytes += amount;
  state.lifetime += amount;
  state.totalLifetime += amount;
}

export function click(state) {
  if (challengeRule(state, 'unplugged')) return 0; // PROCESS is off during this challenge
  stepStreakOnClick(state);
  const gain = clickPower(state);
  earn(state, gain);
  state.clicks++;
  state.clicksInstall++;
  state.stats.clickBytes += gain;
  state.clickAcc = (state.clickAcc || 0) + gain;
  // A completed byte (every 256th click) starts Overdrive: programs x2 for 8 seconds.
  if ((state.clicks & 255) === 0) addBuff(state, 'rate', OVERDRIVE.mult, OVERDRIVE.seconds);
  return gain;
}

// Overdrive is the x2 output boost from a completed byte (event surges are never x2).
export function isOverdrive(b) {
  return b.kind === 'rate' && b.mult === OVERDRIVE.mult;
}

// Which family a timed boost belongs to. Overdrive (x2), Biscuit's purr (x1.5) and the daily
// update surge (x3) have sizes no event boost uses, so the size tells them apart.
export function buffGroup(b) {
  if (b.kind !== 'rate') return 'event';
  if (b.mult === OVERDRIVE.mult) return 'overdrive';
  if (b.mult === BISCUIT.mult) return 'purr';
  if (b.mult === DAILY.mult) return 'update';
  return 'event';
}

// Short names for the boost lines.
export function buffLabel(b) {
  return { overdrive: 'Overdrive: output', purr: 'Purring: output', update: 'Update surge: output' }[buffGroup(b)] || (b.kind === 'rate' ? 'Output' : 'Clicks');
}

// Adds a timed boost, or refreshes the same one if it is already running. Overdrive and the
// event boosts are separate; a second event boost of the same kind refreshes the first and
// keeps the larger size (a surge caught just after buying Lucky Charm does not stack).
function addBuff(state, kind, mult, seconds) {
  const group = buffGroup({ kind, mult });
  const existing = state.buffs.find((b) => b.kind === kind && buffGroup(b) === group);
  if (existing) {
    existing.mult = Math.max(existing.mult, mult);
    existing.left = Math.max(existing.left, seconds);
    existing.total = seconds;
  } else {
    state.buffs.push({ kind, mult, left: seconds, total: seconds });
  }
}

// Bytes per second the player makes by clicking PROCESS, averaged over about 10 seconds.
const CLICK_RATE_SEC = 10;
export function clickRate(state) {
  return state.clickRate > 0 ? state.clickRate : 0;
}

function stepClickRate(state, dtSec) {
  if (!(dtSec > 0)) return;
  const a = 1 - Math.exp(-dtSec / CLICK_RATE_SEC);
  state.clickRate = (state.clickRate || 0) + a * ((state.clickAcc || 0) / dtSec - (state.clickRate || 0));
  if (!(state.clickRate > 1e-9)) state.clickRate = 0;
  state.clickAcc = 0;
}

export function buyProgram(state, id, count = 1) {
  if (!programAvailable(state, id)) return false;
  if (count === 'max') count = maxAffordable(state, id);
  if (!count) return false;
  if (programBlocked(state, id)) return false;
  const cost = programCost(state, id, count);
  if (state.bytes < cost) return false;
  state.bytes -= cost;
  state.programs[id] += count;
  state.stats.programsBought += count;
  if (state.bytes < 1) recordEvent(state, 'zeroBytes');
  return true;
}

export function buyUpgrade(state, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || state.upgrades.includes(id) || state.bytes < u.cost) return false;
  if (challengeRule(state, 'offline')) return false; // the Control Center is offline
  state.bytes -= u.cost;
  state.upgrades.push(id);
  state.stats.upgradesBought++;
  if (state.bytes < 1) recordEvent(state, 'zeroBytes');
  return true;
}

// ---------------------------------------------------------------- unlock rules
// Shared condition checker for unlock rules on apps, upgrades and mail.
export function conditionMet(state, cond) {
  if (!cond) return true;
  // Uses this install's bytes. Apps and mail are never removed, so they stay after a reinstall.
  if (cond.lifetime !== undefined && state.lifetime < cond.lifetime) return false;
  if (cond.clicks !== undefined && state.clicks < cond.clicks) return false;
  if (cond.clicksInstall !== undefined && state.clicksInstall < cond.clicksInstall) return false;
  if (cond.owned && (state.programs[cond.owned[0]] || 0) < cond.owned[1]) return false;
  if (cond.anyProgram && !Object.values(state.programs).some((n) => n > 0)) return false;
  if (cond.reinstalls !== undefined && state.reinstalls < cond.reinstalls) return false;
  if (cond.app !== undefined && !state.apps.includes(cond.app)) return false;
  if (cond.totalLifetime !== undefined && state.totalLifetime < cond.totalLifetime) return false;
  if (cond.rate !== undefined && totalRate(state) < cond.rate) return false;
  if (cond.clickBytes !== undefined && state.stats.clickBytes < cond.clickBytes) return false;
  if (cond.ownedAll !== undefined && BASE_PROGRAMS.some((p) => (state.programs[p.id] || 0) < cond.ownedAll)) return false;
  if (cond.ownedTotal !== undefined && Object.values(state.programs).reduce((a, b) => a + b, 0) < cond.ownedTotal) return false;
  if (cond.upgrades !== undefined && state.upgrades.length < cond.upgrades) return false;
  if (cond.firmwareTotal !== undefined && state.firmwareTotal < cond.firmwareTotal) return false;
  if (cond.osVersion !== undefined && state.osVersion < cond.osVersion) return false;
  if (cond.junkDeleted !== undefined && state.stats.junkDeleted < cond.junkDeleted) return false;
  if (cond.defragRuns !== undefined && state.stats.defragRuns < cond.defragRuns) return false;
  if (cond.bestDefrag !== undefined && state.stats.bestDefrag < cond.bestDefrag) return false;
  if (cond.playTime !== undefined && state.playTime < cond.playTime) return false;
  // Only before this much play time: keeps opening mail from flooding old saves.
  if (cond.playTimeUnder !== undefined && state.playTime >= cond.playTimeUnder) return false;
  // Only in an account's very first install (no reinstall or OS Upgrade yet).
  if (cond.firstInstall && (state.reinstalls > 0 || state.osVersion > 0)) return false;
  if (cond.osVersionBelow !== undefined && state.osVersion >= cond.osVersionBelow) return false;
  if (cond.mailRead !== undefined && mailReadCount(state) < cond.mailRead) return false;
  if (cond.achievements !== undefined && state.achievements.length < cond.achievements) return false;
  if (cond.event !== undefined && !state.events.includes(cond.event)) return false;
  if (cond.packets !== undefined && state.stats.packets < cond.packets) return false;
  if (cond.sorterRuns !== undefined && state.stats.sorterRuns < cond.sorterRuns) return false;
  if (cond.bestSorter !== undefined && state.stats.bestSorter < cond.bestSorter) return false;
  if (cond.popups !== undefined && state.stats.popups < cond.popups) return false;
  if (cond.eventBytes !== undefined && state.stats.eventBytes < cond.eventBytes) return false;
  if (cond.biscuitPets !== undefined && state.stats.biscuitPets < cond.biscuitPets) return false;
  if (cond.dailyDone !== undefined && state.stats.dailyDone < cond.dailyDone) return false;
  if (cond.challengesDone !== undefined && state.stats.challengesDone < cond.challengesDone) return false;
  return true;
}

export function visibleUpgrades(state) {
  return UPGRADES.filter(
    (u) => !state.upgrades.includes(u.id) && (state.seenUpgrades.includes(u.id) || conditionMet(state, u.unlock))
  );
}

// Checks every unlock rule. Returns what changed so the shell can show dialogs.
// Apps and mail are only ever added, so they survive a reinstall.
export function checkUnlocks(state) {
  const events = { apps: [], mail: [], upgrades: [] };
  for (const app of APPS) {
    if (!state.apps.includes(app.id) && conditionMet(state, app.unlock)) {
      state.apps.push(app.id);
      if (app.id === 'recycle') state.junkTimer = Math.min(state.junkTimer, 4); // the first file shows up right away
      events.apps.push(app.id);
    }
  }
  for (const m of MAILS) {
    if (!state.mail.some((x) => x.id === m.id) && conditionMet(state, m.trigger)) {
      state.mail.push({ id: m.id, read: false, at: Date.now() });
      events.mail.push(m.id);
    }
  }
  for (const u of UPGRADES) {
    if (!state.seenUpgrades.includes(u.id) && conditionMet(state, u.unlock)) {
      state.seenUpgrades.push(u.id);
      events.upgrades.push(u.id);
    }
  }
  return events;
}

// ---------------------------------------------------------------- Defrag
export function defragReady(state) {
  return state.defrag.cooldownLeft <= 0;
}

export function defragBoostFor(state, fixed) {
  const per = DEFRAG.boostPerBlock * (fwLevel(state, 'defrag_pro') ? 1.5 : 1);
  return Math.min(DEFRAG.maxBoost, 1 + fixed * per);
}

export function defragBoostSeconds(state) {
  let sec = DEFRAG.boostSec;
  for (const e of boughtEffects(state)) if (e.type === 'defragTime') sec += e.seconds;
  return sec;
}

// How many more fragmented blocks near a clicked one a fix also repairs: 1, up to 3 with
// Defrag Sweep.
export function defragChain(state) {
  return DEFRAG.chain + fwLevel(state, 'defrag_sweep');
}

// full: every block on the grid was fixed, which pays DEFRAG.fullBoost.
export function finishDefrag(state, fixed, full = false) {
  if (!defragReady(state)) return null;
  const boost = full ? DEFRAG.fullBoost : defragBoostFor(state, fixed);
  if (full) recordEvent(state, 'fullDefrag');
  state.defrag = { boost, boostLeft: fixed > 0 ? defragBoostSeconds(state) : 0, cooldownLeft: DEFRAG.cooldownSec };
  state.stats.defragRuns++;
  state.stats.bestDefrag = Math.max(state.stats.bestDefrag, fixed);
  if (state.daily.day) state.daily.best = Math.max(state.daily.best, fixed);
  return boost;
}

// ---------------------------------------------------------------- Packet Sorter
export function sorterReady(state) {
  return state.sorter.cooldownLeft <= 0;
}

// Points = correct sorts minus mistakes. Returns the Bytes earned, or null if cooling down.
export function sorterReward(state, points) {
  if (points <= 0) return 0;
  return Math.max(totalRate(state) * SORTER.rewardSecPerPoint * points, clickPower(state) * SORTER.minClicksPerPoint * points);
}

// Belt and packet flow speed for a combo of correct sorts in a row.
export function sorterSpeed(combo) {
  return Math.min(SORTER.comboSpeedMax, 1 + SORTER.comboSpeedStep * Math.max(0, combo | 0));
}

// Points for a correct sort that brings the combo to `combo`: 1, then 2 and 3 at each tier.
export function sorterComboPoints(combo) {
  return 1 + SORTER.comboTiers.filter((n) => combo >= n).length;
}

// points: the round's score with combos. Without it (old callers), correct minus mistakes.
export function finishSorter(state, correct, mistakes, points = null) {
  if (!sorterReady(state)) return null;
  points = Math.max(0, Math.round(points ?? correct - mistakes * SORTER.mistakePenalty));
  const gain = sorterReward(state, points);
  if (gain > 0) earn(state, gain);
  state.sorter.cooldownLeft = SORTER.cooldownSec;
  state.stats.sorterRuns++;
  state.stats.sorterCorrect += Math.max(0, correct | 0);
  state.stats.bestSorter = Math.max(state.stats.bestSorter, points);
  state.stats.sorterBytes += gain;
  return { points, gain };
}

// ---------------------------------------------------------------- Recycle Bin
let junkSeq = 0;

function addJunk(state) {
  if (state.recycle.length >= JUNK.max) return;
  const name = JUNK.names[Math.floor(Math.random() * JUNK.names.length)];
  state.recycle.push({ id: `${Date.now().toString(36)}${(junkSeq++).toString(36)}`, name, size: 1 + Math.floor(Math.random() * 900) });
}

function junkReward(state) {
  return Math.max(JUNK.minReward, totalRate(state) * JUNK.rewardSec, clickPower(state) * 10);
}

export function deleteJunk(state, id) {
  const i = state.recycle.findIndex((f) => f.id === id);
  if (i < 0) return 0;
  state.recycle.splice(i, 1);
  const gain = junkReward(state);
  earn(state, gain);
  state.stats.junkDeleted++;
  return gain;
}

export function emptyBin(state) {
  if (state.recycle.length >= JUNK.max) recordEvent(state, 'fullBin');
  let total = 0;
  for (const f of [...state.recycle]) total += deleteJunk(state, f.id);
  return total;
}

function stepTimers(state, dtSec) {
  const d = state.defrag;
  if (d.boostLeft > 0) d.boostLeft = Math.max(0, d.boostLeft - dtSec);
  if (d.cooldownLeft > 0) d.cooldownLeft = Math.max(0, d.cooldownLeft - dtSec);
  if (state.sorter.cooldownLeft > 0) state.sorter.cooldownLeft = Math.max(0, state.sorter.cooldownLeft - dtSec);
  if (state.apps.includes('recycle')) {
    state.junkTimer -= dtSec;
    while (state.junkTimer <= 0) {
      addJunk(state);
      state.junkTimer += JUNK.minGapSec + Math.random() * (JUNK.maxGapSec - JUNK.minGapSec);
      if (state.recycle.length >= JUNK.max) {
        state.junkTimer = Math.max(state.junkTimer, 1);
        break;
      }
    }
  }
}

// ---------------------------------------------------------------- random events
export function eventsUnlocked(state) {
  return state.totalLifetime >= EVENTS.unlockLifetime;
}

// Packets and pop-ups claimed so far, over the whole account.
export function eventsClaimed(state) {
  return state.stats.packets + state.stats.popups;
}

function firstInstall(state) {
  return state.reinstalls === 0 && state.osVersion === 0;
}

// Lucky Charm makes every prize stronger; Packet Radar makes events come more often.
export function eventPower(state) {
  return 1 + EVENTS.charmPerLevel * fwLevel(state, 'lucky_charm');
}
export function eventFrequency(state) {
  return 1 + EVENTS.radarPerLevel * fwLevel(state, 'packet_radar');
}

// The first events of an account come sooner, and a missed first packet comes back soon.
export function nextEventGap(rng = Math.random, state = null) {
  const f = EVENTS.first;
  if (state && firstInstall(state)) {
    const n = eventsClaimed(state);
    if (n === 0) return f.missedGap[0] + rng() * (f.missedGap[1] - f.missedGap[0]);
    if (n < f.earlyCount) return f.earlyGap[0] + rng() * (f.earlyGap[1] - f.earlyGap[0]);
  }
  return (EVENTS.minGapSec + rng() * (EVENTS.maxGapSec - EVENTS.minGapSec)) / (state ? eventFrequency(state) : 1);
}

// The very first event an account gets is a Lucky Packet with a Burst.
export function firstEventPending(state) {
  return firstInstall(state) && eventsClaimed(state) === 0;
}

export function rollEventReward(rng = Math.random) {
  const total = EVENTS.rewards.reduce((a, r) => a + r.weight, 0);
  let x = rng() * total;
  for (const r of EVENTS.rewards) {
    x -= r.weight;
    if (x < 0) return r;
  }
  return EVENTS.rewards[0];
}

// Applies a reward. source is 'packet' or 'popup'. Returns what happened, for the UI.
export function claimEvent(state, source, reward = null) {
  const first = firstEventPending(state);
  // The account's first event is a Burst, the second a Frenzy (fun to click, worth what you click).
  const second = !first && firstInstall(state) && eventsClaimed(state) === 1;
  if (!reward) reward = first ? EVENTS.rewards.find((r) => r.kind === 'burst') : second ? EVENTS.rewards.find((r) => r.kind === 'frenzy') : rollEventReward();
  if (source === 'packet') state.stats.packets++;
  if (source === 'popup') state.stats.popups++;
  // After an early event is caught, the next one follows the early or normal gap, not the short retry.
  if (first || second) state.eventTimer = Math.max(state.eventTimer, nextEventGap(Math.random, state));
  const power = eventPower(state);
  if (reward.kind === 'burst') {
    const gain = power * Math.max(totalRate(state) * (first ? EVENTS.first.burstSec : EVENTS.burstRateSec), clickPower(state) * (first ? EVENTS.first.minClicks : EVENTS.burstMinClicks));
    earn(state, gain);
    state.stats.eventBytes += gain;
    state.stats.biggestEvent = Math.max(state.stats.biggestEvent, gain);
    return { kind: 'burst', gain };
  }
  const kind = reward.kind === 'surge' ? 'rate' : 'click';
  const mult = Math.round(reward.mult * power * 10) / 10;
  addBuff(state, kind, mult, reward.seconds);
  return { kind: reward.kind, mult, seconds: reward.seconds };
}

function stepBuffs(state, dtSec) {
  for (const b of state.buffs) b.left -= dtSec;
  if (state.buffs.some((b) => b.left <= 0)) state.buffs = state.buffs.filter((b) => b.left > 0);
}

// ---------------------------------------------------------------- history
function recordHistory(state) {
  const last = state.history[state.history.length - 1];
  if (last && state.playTime - last.p < 60) return;
  state.history.push({ t: Date.now(), p: Math.round(state.playTime), r: totalRate(state), c: clickRate(state), l: state.totalLifetime });
  if (state.history.length > HISTORY_MAX) state.history.splice(0, state.history.length - HISTORY_MAX);
}

// ---------------------------------------------------------------- time
export function tick(state, dtSec) {
  if (biscuitUnlocked(state)) state.biscuit.timer = Math.max(0, state.biscuit.timer - dtSec);
  const rate = totalRate(state);
  earn(state, rate * dtSec);
  state.playTime += dtSec;
  stepTimers(state, dtSec);
  stepBuffs(state, dtSec);
  stepClickRate(state, dtSec);
  // Best output counts clicking too, the same as "Current output" in Task Manager.
  const shown = rate + clickRate(state);
  if (shown > state.stats.bestRate) state.stats.bestRate = shown;
  stepStreak(state, dtSec);
  if (eventsUnlocked(state)) state.eventTimer -= dtSec;
  recordHistory(state);
}

export function offlineCap(state) {
  return OFFLINE_CAP_SEC + 4 * 3600 * fwLevel(state, 'long_sleep');
}

// Progress made while the game was closed. Capped so a long break does not break balance.
// Defrag boosts do not count while away.
export function applyOffline(state, now = Date.now()) {
  const away = Math.max(0, (now - (state.lastSaved || now)) / 1000);
  return creditAway(state, away);
}

// Credits time the game did not tick through (closed, asleep, minimized and throttled,
// or a long hitch) with the offline rules: base output only, no boosts, capped.
export function creditAway(state, away) {
  away = Math.max(0, Number(away) || 0);
  const seconds = Math.min(away, offlineCap(state));
  const d = state.defrag;
  const keepBoost = d.boostLeft;
  const keepBuffs = state.buffs;
  d.boostLeft = 0;
  state.buffs = [];
  const gained = totalRate(state) * seconds;
  d.boostLeft = keepBoost;
  state.buffs = keepBuffs;
  // Output is capped, but boosts and cooldowns run out over the whole time away.
  stepBuffs(state, away);
  if (gained > 0) earn(state, gained);
  stepTimers(state, away);
  stepClickRate(state, away); // nobody clicked while away
  state.streak = 0;
  state.sinceClick = 99;
  return { away, seconds, gained };
}

export function unreadMail(state) {
  return state.mail.filter((m) => !m.read).length;
}

// ---------------------------------------------------------------- Biscuit
// Dot's cat starts visiting once her intro mail (the first Media Player) has come, or in any
// later install. The timer only runs while the game is played.
export function biscuitUnlocked(state) {
  return state.osVersion > 0 || state.reinstalls > 0 || state.achievements.some((a) => a.id === 'mediaplayer_1');
}

export function biscuitDue(state) {
  return biscuitUnlocked(state) && state.biscuit.timer <= 0;
}

// Sets the time to the next visit (rng in [0, 1)).
export function biscuitSchedule(state, rng = Math.random) {
  const [a, b] = BISCUIT.gapSec;
  state.biscuit.timer = a + rng() * (b - a);
}

// She arrives. Returns true for her very first visit.
export function biscuitArrive(state, rng = Math.random) {
  state.stats.biscuitVisits++;
  biscuitSchedule(state, rng);
  return state.stats.biscuitVisits === 1;
}

// A pet: programs purr along x1.5 for 30 seconds.
export function petBiscuit(state) {
  state.stats.biscuitPets++;
  addBuff(state, 'rate', BISCUIT.mult, BISCUIT.seconds);
  return { mult: BISCUIT.mult, seconds: BISCUIT.seconds };
}

// On her way out she sometimes knocks a junk file into the Recycle Bin. Returns true if she did.
export function biscuitLeave(state, rng = Math.random) {
  if (!state.apps.includes('recycle') || state.recycle.length >= JUNK.max || rng() >= BISCUIT.junkChance) return false;
  addJunk(state);
  return true;
}

// ---------------------------------------------------------------- daily update
// Local date as "YYYY-MM-DD". The day starts at the player's own midnight.
export function dayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function prevDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

export function dailyUnlocked(state) {
  return state.apps.includes('update');
}

// The running count a goal follows. Goals count what happens after they were set.
export function dailyCounter(state, id) {
  const st = state.stats;
  switch (id) {
    case 'clicks': return state.clicks;
    case 'bytes': return Math.floor(state.clicks / 256);
    case 'programs': return st.programsBought;
    case 'upgrades': return st.upgradesBought;
    case 'junk': return st.junkDeleted;
    case 'packets': return st.packets + st.popups;
    case 'defragRuns': return st.defragRuns;
    case 'defragBest': return state.daily.best;
    case 'sorterCorrect': return st.sorterCorrect;
    case 'sorterRuns': return st.sorterRuns;
    default: return 0;
  }
}

function dailyAvailable(state, def) {
  if (!def.need) return true;
  if (def.need === 'events') return eventsUnlocked(state);
  return state.apps.includes(def.need);
}

// Small seeded generator: the same day and account always get the same goals.
function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sets today's goals when the day has changed. Returns true when new goals were set.
export function dailyRefresh(state, key = dayKey()) {
  if (!dailyUnlocked(state) || state.daily.day === key) return false;
  const rng = seeded(`${key}|${state.startedAt}`);
  const pool = DAILY.goals.filter((g) => dailyAvailable(state, g));
  const goals = [];
  while (goals.length < 3 && pool.length) {
    const def = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    goals.push({ id: def.id, target: def.sizes[Math.floor(rng() * def.sizes.length)], base: 0 });
  }
  const d = state.daily;
  d.day = key;
  d.claimed = false;
  d.best = 0;
  d.goals = goals;
  for (const g of goals) g.base = g.id === 'defragBest' ? 0 : dailyCounter(state, g.id);
  return true;
}

export function dailyGoals(state) {
  return state.daily.goals.map((g) => {
    const def = DAILY.goals.find((x) => x.id === g.id);
    const have = Math.max(0, Math.min(g.target, dailyCounter(state, g.id) - g.base));
    return { id: g.id, text: def ? def.text.replace('{n}', g.target.toLocaleString('en-US')) : g.id, have, target: g.target, done: have >= g.target };
  });
}

export function dailyComplete(state) {
  const goals = dailyGoals(state);
  return goals.length > 0 && goals.every((g) => g.done);
}

// The streak as it stands today: it holds while yesterday or today was claimed.
export function dailyStreak(state, key = state.daily.day) {
  const d = state.daily;
  return d.lastClaimed && (d.lastClaimed === key || d.lastClaimed === prevDayKey(key)) ? d.streak : 0;
}

// Installs the day's update once all three goals are done: programs x3 for 10 minutes and a
// wallpaper piece. Returns { pieces, wallpaper } (wallpaper is true when the last piece came in).
export function claimDaily(state) {
  const d = state.daily;
  if (d.claimed || !dailyComplete(state)) return null;
  d.claimed = true;
  d.streak = d.lastClaimed === prevDayKey(d.day) ? d.streak + 1 : 1;
  d.lastClaimed = d.day;
  state.stats.dailyDone++;
  addBuff(state, 'rate', DAILY.mult, DAILY.seconds);
  const before = d.pieces;
  d.pieces = Math.min(DAILY.pieces, d.pieces + 1);
  const wallpaper = before < DAILY.pieces && d.pieces === DAILY.pieces;
  if (wallpaper && !state.cosmetics.owned.includes(DAILY_WALLPAPER)) state.cosmetics.owned.push(DAILY_WALLPAPER);
  return { pieces: d.pieces, wallpaper };
}
export const DAILY_WALLPAPER = 'wpx:mosaic';

// ---------------------------------------------------------------- challenge installs
export function challengesUnlocked(state) {
  return state.osVersion >= CHALLENGES.unlockOs;
}

export function challengeDef(id) {
  return CHALLENGES.list.find((c) => c.id === id) || null;
}

// The goal: Firmware earned in the challenge install, a share of this version's total so far.
export function challengeGoal(state, def) {
  return Math.max(def.min, Math.ceil(def.share * state.firmwareTotal));
}

// True while a challenge with this rule is running.
export function challengeRule(state, id) {
  return state.challenge?.active === id;
}

// The rewards of finished challenges, multiplied together: type 'global' or 'click'.
export function challengeBonus(state, type) {
  let m = 1;
  for (const id of state.challenge?.done || []) {
    const r = challengeDef(id)?.reward;
    if (r && r.type === type) m *= r.mult;
  }
  return m;
}

// The newest program found this install: owned, or close enough to its price to show in
// the Store (the same 40% mark the Store uses). Programs are listed from cheapest to dearest.
export function newestFound(state) {
  let top = 0;
  PROGRAMS.forEach((p, i) => {
    if (programAvailable(state, p.id) && (state.programs[p.id] > 0 || state.lifetime >= p.baseCost * 0.4)) top = i;
  });
  return top;
}

// True when the Cutting Edge challenge stops this program from being bought: only the
// newest program found is for sale. Older ones already owned keep running.
export function programBlocked(state, id) {
  if (!challengeRule(state, 'newest')) return false;
  return PROGRAMS.findIndex((p) => p.id === id) < newestFound(state);
}

// The running challenge for the Processor and Firmware app: { def, have, goal, timeLeft }, or null.
export function challengeProgress(state) {
  const def = challengeDef(state.challenge?.active);
  if (!def) return null;
  return { def, have: firmwareGain(state), goal: state.challenge.goal, timeLeft: challengeTimeLeft(state) };
}

// What the goal would be if this challenge started with a reinstall right now.
export function challengeGoalPreview(state, def) {
  return Math.max(def.min, Math.ceil(def.share * (state.firmwareTotal + firmwareGain(state))));
}

// Queues a challenge for the next reinstall (main.js then runs the reinstall).
export function queueChallenge(state, id) {
  const def = challengeDef(id);
  if (!def || !challengesUnlocked(state) || state.challenge.done.includes(id) || state.challenge.active) return false;
  state.challenge.next = id;
  return true;
}

export function abandonChallenge(state) {
  if (!state.challenge.active) return false;
  state.challenge.active = null;
  return true;
}

// Seconds left on a timed challenge, or null.
export function challengeTimeLeft(state) {
  const def = challengeDef(state.challenge.active);
  if (!def || !def.timeSec) return null;
  return Math.max(0, def.timeSec - (state.playTime - state.challenge.startedAt));
}

// Checks the running challenge. Returns { id, ok: true } when it is done, { id, ok: false }
// when its time ran out, or null.
export function checkChallenge(state) {
  const ch = state.challenge;
  const def = challengeDef(ch.active);
  if (!def) return null;
  if (firmwareGain(state) >= ch.goal) {
    ch.active = null;
    if (!ch.done.includes(def.id)) ch.done.push(def.id);
    state.stats.challengesDone++;
    return { id: def.id, ok: true };
  }
  if (def.timeSec && challengeTimeLeft(state) <= 0) {
    ch.active = null;
    return { id: def.id, ok: false };
  }
  return null;
}

// ---------------------------------------------------------------- Hall of Fame
// Personal bests for the boards in LEADERBOARDS: { id, name, unit, low, value } (value 0: none yet).
export function hallOfFame(state) {
  return LEADERBOARDS.map((b) => ({ ...b, value: Number(state.stats[b.stat]) || 0 }));
}

