// Game state and rules. No DOM code in this file.
import { PROGRAMS, UPGRADES, APPS, MAILS, COST_GROWTH, OFFLINE_CAP_SEC } from './data.js';

export const SAVE_VERSION = 1;

export function newState() {
  return {
    version: SAVE_VERSION,
    bytes: 0,
    lifetime: 0, // bytes earned this install
    totalLifetime: 0, // bytes earned across all installs
    clicks: 0,
    playTime: 0,
    programs: Object.fromEntries(PROGRAMS.map((p) => [p.id, 0])),
    upgrades: [], // bought upgrade ids
    seenUpgrades: [], // upgrade ids that have appeared in the shop
    apps: APPS.filter((a) => !a.unlock).map((a) => a.id),
    mail: [], // { id, read }
    osVersion: 0,
    firmware: 0,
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
  s.programs = { ...base.programs, ...(raw.programs || {}) };
  s.settings = { ...base.settings, ...(raw.settings || {}) };
  for (const key of ['upgrades', 'seenUpgrades', 'apps', 'mail']) {
    if (!Array.isArray(s[key])) s[key] = base[key];
  }
  for (const id of base.apps) if (!s.apps.includes(id)) s.apps.push(id);
  for (const key of ['bytes', 'lifetime', 'totalLifetime', 'clicks', 'playTime', 'firmware']) {
    if (!Number.isFinite(s[key]) || s[key] < 0) s[key] = 0;
  }
  s.version = SAVE_VERSION;
  return s;
}

export function programCost(state, id, count = 1) {
  const p = PROGRAMS.find((x) => x.id === id);
  const owned = state.programs[id] || 0;
  // Sum of a geometric series for buying several at once.
  const first = p.baseCost * Math.pow(COST_GROWTH, owned);
  return Math.ceil((first * (Math.pow(COST_GROWTH, count) - 1)) / (COST_GROWTH - 1));
}

function hasUpgrade(state, id) {
  return state.upgrades.includes(id);
}

function boughtEffects(state) {
  return UPGRADES.filter((u) => hasUpgrade(state, u.id)).map((u) => u.effect);
}

export function programMultiplier(state, id) {
  let m = 1;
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
  let power = 1;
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
  return gain;
}

export function buyProgram(state, id, count = 1) {
  const cost = programCost(state, id, count);
  if (state.bytes < cost) return false;
  state.bytes -= cost;
  state.programs[id] += count;
  return true;
}

export function buyUpgrade(state, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || hasUpgrade(state, id) || state.bytes < u.cost) return false;
  state.bytes -= u.cost;
  state.upgrades.push(id);
  return true;
}

// Shared condition checker for unlock rules on apps, upgrades and mail.
export function conditionMet(state, cond) {
  if (!cond) return true;
  if (cond.lifetime !== undefined && state.lifetime < cond.lifetime) return false;
  if (cond.clicks !== undefined && state.clicks < cond.clicks) return false;
  if (cond.owned && (state.programs[cond.owned[0]] || 0) < cond.owned[1]) return false;
  if (cond.anyProgram && !Object.values(state.programs).some((n) => n > 0)) return false;
  return true;
}

export function visibleUpgrades(state) {
  return UPGRADES.filter(
    (u) => !hasUpgrade(state, u.id) && (state.seenUpgrades.includes(u.id) || conditionMet(state, u.unlock))
  );
}

// Checks every unlock rule. Returns what changed so the shell can show dialogs.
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

export function tick(state, dtSec) {
  earn(state, totalRate(state) * dtSec);
  state.playTime += dtSec;
}

// Progress made while the game was closed. Capped so a long break does not break balance.
export function applyOffline(state, now = Date.now()) {
  const away = Math.max(0, (now - (state.lastSaved || now)) / 1000);
  const seconds = Math.min(away, OFFLINE_CAP_SEC);
  const gained = totalRate(state) * seconds;
  if (gained > 0) earn(state, gained);
  return { away, seconds, gained };
}

export function unreadMail(state) {
  return state.mail.filter((m) => !m.read).length;
}
