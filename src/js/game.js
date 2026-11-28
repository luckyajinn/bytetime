// Game state and rules. No DOM code in this file.
import {
  PROGRAMS, UPGRADES, APPS, MAILS, COST_GROWTH, OFFLINE_CAP_SEC,
  FIRMWARE_BASE, FIRMWARE_BONUS_EACH, FIRMWARE_UPGRADES, DEFRAG, JUNK,
} from './data.js';

export const SAVE_VERSION = 2;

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
    stats: { junkDeleted: 0, defragRuns: 0, bestDefrag: 0, bestLifetime: 0 },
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
  s.fw = raw.fw && typeof raw.fw === 'object' ? { ...raw.fw } : {};
  for (const key of ['upgrades', 'seenUpgrades', 'apps', 'mail', 'recycle']) {
    if (!Array.isArray(s[key])) s[key] = base[key];
  }
  for (const id of base.apps) if (!s.apps.includes(id)) s.apps.push(id);
  for (const key of ['bytes', 'lifetime', 'totalLifetime', 'clicks', 'clicksInstall', 'playTime',
    'firmware', 'firmwareTotal', 'reinstalls', 'junkTimer']) {
    if (!Number.isFinite(s[key]) || s[key] < 0) s[key] = 0;
  }
  s.version = SAVE_VERSION;
  return s;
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
  return true;
}

export function firmwareGain(state) {
  return Math.floor(Math.sqrt(state.lifetime / FIRMWARE_BASE));
}

// Bytes needed this install for the next Firmware point.
export function nextFirmwareAt(state) {
  const g = firmwareGain(state) + 1;
  return g * g * FIRMWARE_BASE;
}

export function reinstall(state) {
  const gain = firmwareGain(state);
  if (gain < 1) return 0;
  state.firmware += gain;
  state.firmwareTotal += gain;
  state.reinstalls++;
  state.stats.bestLifetime = Math.max(state.stats.bestLifetime, state.lifetime);
  Object.assign(state, freshInstall());
  const qb = fwLevel(state, 'quick_boot');
  if (qb) {
    state.programs.textpad = 10 * qb;
    state.programs.screensaver = 5 * qb;
  }
  return gain;
}

// ---------------------------------------------------------------- programs and power
function costDiscount(state) {
  return 1 - 0.05 * fwLevel(state, 'cheap_licenses');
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
  return Math.max(1, Math.floor(Math.log((state.bytes * (COST_GROWTH - 1)) / first + 1) / Math.log(COST_GROWTH)));
}

function boughtEffects(state) {
  return UPGRADES.filter((u) => state.upgrades.includes(u.id)).map((u) => u.effect);
}

// Multiplier on every program from Firmware and Defrag.
export function permanentMultiplier(state) {
  return (1 + FIRMWARE_BONUS_EACH * state.firmwareTotal) * Math.pow(1.5, fwLevel(state, 'overclock'));
}

export function defragBoost(state) {
  return state.defrag.boostLeft > 0 ? state.defrag.boost : 1;
}

export function programMultiplier(state, id) {
  let m = permanentMultiplier(state) * defragBoost(state);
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

export function clickPower(state) {
  let power = Math.pow(3, fwLevel(state, 'turbo_click'));
  let share = 0;
  for (const e of boughtEffects(state)) {
    if (e.type === 'click') power *= e.mult;
    if (e.type === 'clickFromRate') share += e.share;
  }
  return power + totalRate(state) * share;
}

function earn(state, amount) {
  state.bytes += amount;
  state.lifetime += amount;
  state.totalLifetime += amount;
}

export function click(state) {
  const gain = clickPower(state);
  earn(state, gain);
  state.clicks++;
  state.clicksInstall++;
  return gain;
}

export function buyProgram(state, id, count = 1) {
  if (count === 'max') count = maxAffordable(state, id);
  if (!count) return false;
  const cost = programCost(state, id, count);
  if (state.bytes < cost) return false;
  state.bytes -= cost;
  state.programs[id] += count;
  return true;
}

export function buyUpgrade(state, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || state.upgrades.includes(id) || state.bytes < u.cost) return false;
  state.bytes -= u.cost;
  state.upgrades.push(id);
  return true;
}

// ---------------------------------------------------------------- unlock rules
// Shared condition checker for unlock rules on apps, upgrades and mail.
export function conditionMet(state, cond) {
  if (!cond) return true;
  // Uses this install's bytes. Apps and mail are never removed, so they stay after a reinstall.
  if (cond.lifetime !== undefined && state.lifetime < cond.lifetime) return false;
  if (cond.clicks !== undefined && state.clicksInstall < cond.clicks) return false;
  if (cond.owned && (state.programs[cond.owned[0]] || 0) < cond.owned[1]) return false;
  if (cond.anyProgram && !Object.values(state.programs).some((n) => n > 0)) return false;
  if (cond.reinstalls !== undefined && state.reinstalls < cond.reinstalls) return false;
  if (cond.app !== undefined && !state.apps.includes(cond.app)) return false;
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

export function finishDefrag(state, fixed) {
  if (!defragReady(state)) return null;
  const boost = defragBoostFor(state, fixed);
  state.defrag = { boost, boostLeft: fixed > 0 ? defragBoostSeconds(state) : 0, cooldownLeft: DEFRAG.cooldownSec };
  state.stats.defragRuns++;
  state.stats.bestDefrag = Math.max(state.stats.bestDefrag, fixed);
  return boost;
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
  let total = 0;
  for (const f of [...state.recycle]) total += deleteJunk(state, f.id);
  return total;
}

function stepTimers(state, dtSec) {
  const d = state.defrag;
  if (d.boostLeft > 0) d.boostLeft = Math.max(0, d.boostLeft - dtSec);
  if (d.cooldownLeft > 0) d.cooldownLeft = Math.max(0, d.cooldownLeft - dtSec);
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

// ---------------------------------------------------------------- time
export function tick(state, dtSec) {
  earn(state, totalRate(state) * dtSec);
  state.playTime += dtSec;
  stepTimers(state, dtSec);
}

export function offlineCap(state) {
  return OFFLINE_CAP_SEC + 4 * 3600 * fwLevel(state, 'long_sleep');
}

// Progress made while the game was closed. Capped so a long break does not break balance.
// Defrag boosts do not count while away.
export function applyOffline(state, now = Date.now()) {
  const away = Math.max(0, (now - (state.lastSaved || now)) / 1000);
  const seconds = Math.min(away, offlineCap(state));
  const d = state.defrag;
  const keepBoost = d.boostLeft;
  d.boostLeft = 0;
  const gained = totalRate(state) * seconds;
  d.boostLeft = keepBoost;
  if (gained > 0) earn(state, gained);
  stepTimers(state, seconds);
  return { away, seconds, gained };
}

export function unreadMail(state) {
  return state.mail.filter((m) => !m.read).length;
}
