// Save repair checks. Run: node tests/sanitize.test.mjs
// A valid save must come through migrate + sanitizeState unchanged, and broken or random
// junk saves must come out in a shape the game rules can run on without throwing or NaN.
import { readFileSync } from 'node:fs';
import * as G from '../src/js/game.js';
import { sanitizeState, LIMITS } from '../src/js/sanitize.js';
import { ACHIEVEMENTS, mailDef, ACH_MAIL_PREFIX } from '../src/js/achv.js';
import { PROGRAMS, UPGRADES, APPS, MAILS, FIRMWARE_UPGRADES, EVENTS, JUNK, OS_VERSIONS } from '../src/js/data.js';
import { COSMETICS, cosmeticById, ownsCosmetic, buyCosmetic, wallpaperFor, schemeFor, avatarFor, orbFor, soundPackFor } from '../src/js/cosmetics.js';

let failures = 0;
function check(name, ok, detail = '') {
  if (ok) console.log(`PASS ${name}`);
  else {
    failures++;
    console.log(`FAIL ${name}${detail ? ': ' + detail : ''}`);
  }
}

// Small seeded random generator, so a failing fuzz run can be repeated.
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clone = (o) => JSON.parse(JSON.stringify(o));
const load = (raw) => sanitizeState(G.migrate(raw));

// ---------------------------------------------------------------- limits match the game
check('history cap matches game.js', LIMITS.history === G.HISTORY_MAX);
check('install log cap matches game.js', LIMITS.installLog === G.INSTALL_LOG_MAX);
check('max OS version matches game.js', LIMITS.maxOs === G.MAX_OS_VERSION);
{
  const tour = readFileSync(new URL('../src/js/tutorial.js', import.meta.url), 'utf8');
  const steps = tour.slice(tour.indexOf('const STEPS'), tour.indexOf('];', tour.indexOf('const STEPS'))).match(/^ {4}id: '/gm) || [];
  check('tour step count matches tutorial.js', steps.length === LIMITS.tourSteps, `${steps.length} vs ${LIMITS.tourSteps}`);
  const set = readFileSync(new URL('../src/js/settings-app.js', import.meta.url), 'utf8');
  const m = set.match(/key: 'autosaveSec'.*?opts\(\[([^\]]+)\]/);
  const opts = m ? m[1].split(',').map(Number) : [];
  check('autosave choices match settings-app.js', JSON.stringify(opts) === JSON.stringify(LIMITS.autosave), JSON.stringify(opts));
}

// ---------------------------------------------------------------- a valid save with progress
function give(s, n) {
  s.bytes += n;
  s.lifetime += n;
  s.totalLifetime += n;
}

function checkAll(s) {
  for (const a of G.checkAchievements(s, ACHIEVEMENTS)) s.mail.push({ id: ACH_MAIL_PREFIX + a.id, read: false, at: Date.now() });
  return G.checkUnlocks(s);
}

function buyCheap(s) {
  for (const u of G.visibleUpgrades(s)) G.buyUpgrade(s, u.id);
  for (let i = 0; i < 300; i++) {
    let best = null;
    for (const p of G.availablePrograms(s)) {
      const c = G.programCost(s, p.id);
      if (c <= s.bytes && (!best || c < best[1])) best = [p.id, c];
    }
    if (!best) break;
    G.buyProgram(s, best[0]);
  }
}

function progressedSave() {
  const s = G.newState();
  s.settings.userName = 'Tester';
  s.settings.autosaveSec = 30;
  s.tutorial = { step: 5, done: true, skipped: false, base: { clicks: 3, textpad: 0 }, baseStep: 5 };
  for (let round = 0; round < 40; round++) {
    for (let c = 0; c < 20; c++) G.click(s);
    give(s, Math.pow(2, round));
    buyCheap(s);
    G.tick(s, 61);
    if (s.eventTimer <= 0) s.eventTimer = G.nextEventGap(); // main.js does this every frame
    checkAll(s);
  }
  // A reinstall with Firmware to spend, then a few more minutes.
  give(s, 64 * 1024 * 1024 * 30);
  G.reinstall(s);
  while (G.buyFirmware(s, 'overclock'));
  G.buyFirmware(s, 'turbo_click');
  G.buyFirmware(s, 'quick_boot');
  s.firmware += 5;
  s.firmwareTotal += 5;
  buyCosmetic(s, 'wps:teal');
  buyCosmetic(s, 'clock24');
  for (let round = 0; round < 20; round++) {
    G.click(s);
    give(s, 1e6 * round);
    buyCheap(s);
    G.tick(s, 61);
    if (s.eventTimer <= 0) s.eventTimer = G.nextEventGap();
    checkAll(s);
  }
  G.finishDefrag(s, 30);
  G.finishSorter(s, 12, 2);
  G.claimEvent(s, 'packet', EVENTS.rewards[1]);
  G.claimEvent(s, 'popup', EVENTS.rewards[2]);
  G.claimEvent(s, 'packet', EVENTS.rewards[0]);
  s.mail[0].read = true;
  return s;
}

const valid = progressedSave();
{
  const ok = valid.mail.length && valid.achievements.length && valid.history.length && valid.installLog.length &&
    valid.buffs.length && Object.keys(valid.fw).length && valid.cosmetics.owned.length && valid.recycle.length && valid.upgrades.length;
  check('test save has progress in every part', !!ok,
    JSON.stringify({ mail: valid.mail.length, ach: valid.achievements.length, hist: valid.history.length, log: valid.installLog.length,
      buffs: valid.buffs.length, fw: valid.fw, owned: valid.cosmetics.owned, recycle: valid.recycle.length, upgrades: valid.upgrades.length }));
  const before = JSON.stringify(valid);
  const migrated = G.migrate(clone(valid));
  const mid = JSON.stringify(migrated);
  const after = JSON.stringify(sanitizeState(migrated));
  check('migrate keeps a valid save as it is', mid === before, firstDiff(before, mid));
  check('valid save survives sanitizeState unchanged', after === mid, firstDiff(mid, after));
  check('a fresh newState survives unchanged', JSON.stringify(load(clone(G.newState()))) === JSON.stringify(G.migrate(clone(G.newState()))) || sameExceptDates());
}

function sameExceptDates() {
  const a = G.migrate(clone(G.newState()));
  const b = load(clone(G.newState()));
  a.startedAt = b.startedAt = a.lastSaved = b.lastSaved = 0;
  return JSON.stringify(a) === JSON.stringify(b);
}

function firstDiff(a, b) {
  if (a === b) return '';
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return `first difference at ${i}: ...${a.slice(Math.max(0, i - 60), i + 60)} vs ...${b.slice(Math.max(0, i - 60), i + 60)}`;
}

// ---------------------------------------------------------------- shape checks
const PROGRAM_IDS = new Set(PROGRAMS.map((p) => p.id));
const UPGRADE_IDS = new Set(UPGRADES.map((u) => u.id));
const APP_IDS = new Set(APPS.map((a) => a.id));
const ACH_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
const MAIL_IDS = new Set([...MAILS.map((m) => m.id), ...ACHIEVEMENTS.map((a) => ACH_MAIL_PREFIX + a.id)]);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const unique = (list, key = (x) => x) => new Set(list.map(key)).size === list.length;

// Every number anywhere in the state must be finite. Returns the first bad path or ''.
function badNumber(v, path = 'state', depth = 0) {
  if (typeof v === 'number') return Number.isFinite(v) ? '' : `${path} = ${v}`;
  if (v && typeof v === 'object' && depth < 8) {
    for (const [k, x] of Object.entries(v)) {
      const bad = badNumber(x, `${path}.${k}`, depth + 1);
      if (bad) return bad;
    }
  }
  return '';
}

// Returns a list of problems with the sanitized shape.
function shapeProblems(s) {
  const p = [];
  const need = (ok, msg) => ok || p.push(msg);
  const bad = badNumber(s);
  need(!bad, `non-finite number ${bad}`);
  for (const k of ['bytes', 'lifetime', 'totalLifetime', 'clicks', 'clicksInstall', 'playTime', 'firmware', 'firmwareTotal',
    'reinstalls', 'osUpgrades', 'junkTimer', 'installStart', 'eventTimer', 'startedAt', 'lastSaved']) {
    need(typeof s[k] === 'number' && s[k] >= 0, `${k} = ${s[k]}`);
  }
  need(Number.isInteger(s.osVersion) && s.osVersion >= 0 && s.osVersion < OS_VERSIONS.length, `osVersion ${s.osVersion}`);
  for (const g of ['stats', 'defrag', 'sorter']) {
    need(isObj(s[g]) && Object.values(s[g]).every((x) => typeof x === 'number' && x >= 0), `${g} ${JSON.stringify(s[g])}`);
  }
  need(isObj(s.programs) && Object.keys(s.programs).every((k) => PROGRAM_IDS.has(k)) &&
    PROGRAMS.every((x) => Number.isInteger(s.programs[x.id]) && s.programs[x.id] >= 0), `programs ${JSON.stringify(s.programs)}`);
  need(isObj(s.fw) && Object.entries(s.fw).every(([k, v]) => {
    const u = FIRMWARE_UPGRADES.find((x) => x.id === k);
    return u && Number.isInteger(v) && v >= 0 && v <= u.cost.length;
  }), `fw ${JSON.stringify(s.fw)}`);
  for (const [k, ids] of [['upgrades', UPGRADE_IDS], ['seenUpgrades', UPGRADE_IDS], ['apps', APP_IDS]]) {
    need(Array.isArray(s[k]) && s[k].every((x) => ids.has(x)) && unique(s[k]), `${k} ${JSON.stringify(s[k])}`);
  }
  need(APPS.filter((a) => !a.unlock).every((a) => s.apps.includes(a.id)), 'starting apps missing');
  need(Array.isArray(s.events) && s.events.every((x) => typeof x === 'string') && unique(s.events), `events ${JSON.stringify(s.events)}`);
  need(Array.isArray(s.achievements) && s.achievements.every((a) => isObj(a) && ACH_IDS.has(a.id) && typeof a.at === 'number') &&
    unique(s.achievements, (a) => a.id), `achievements ${JSON.stringify(s.achievements)}`);
  need(Array.isArray(s.mail) && s.mail.every((m) => isObj(m) && MAIL_IDS.has(m.id) && typeof m.read === 'boolean' && typeof m.at === 'number') &&
    unique(s.mail, (m) => m.id), `mail ${JSON.stringify(s.mail)}`);
  need(Array.isArray(s.recycle) && s.recycle.length <= JUNK.max &&
    s.recycle.every((f) => isObj(f) && /^[0-9a-z]+$/i.test(f.id) && typeof f.name === 'string' && typeof f.size === 'number'), `recycle ${JSON.stringify(s.recycle)}`);
  need(Array.isArray(s.buffs) && s.buffs.every((b) => isObj(b) && (b.kind === 'rate' || b.kind === 'click') && b.mult > 0 && b.left > 0), `buffs ${JSON.stringify(s.buffs)}`);
  need(Array.isArray(s.history) && s.history.length <= LIMITS.history &&
    s.history.every((h) => isObj(h) && ['t', 'p', 'r', 'l'].every((k) => typeof h[k] === 'number')), 'history records');
  need(Array.isArray(s.installLog) && s.installLog.length <= LIMITS.installLog &&
    s.installLog.every((e) => isObj(e) && (e.kind === 'reinstall' || e.kind === 'os') && Number.isInteger(e.os)), 'installLog records');
  need(isObj(s.settings) && LIMITS.autosave.includes(s.settings.autosaveSec), `autosaveSec ${s.settings && s.settings.autosaveSec}`);
  need(isObj(s.settings) && typeof s.settings.userName === 'string' && s.settings.userName.length > 0 &&
    [...s.settings.userName].length <= LIMITS.userName, `userName ${JSON.stringify(s.settings && s.settings.userName)}`);
  need(isObj(s.tutorial) && Number.isInteger(s.tutorial.step) && s.tutorial.step >= 0 && s.tutorial.step < LIMITS.tourSteps &&
    typeof s.tutorial.done === 'boolean', `tutorial ${JSON.stringify(s.tutorial)}`);
  const cz = s.cosmetics;
  need(isObj(cz) && Array.isArray(cz.owned) && cz.owned.every((id) => cosmeticById(id)) && unique(cz.owned), 'cosmetics.owned');
  need(isObj(cz) && isObj(cz.equipped) && Object.entries(cz.equipped).every(([slot, id]) =>
    id === null || (cosmeticById(id)?.kind === slot && ownsCosmetic(s, id))), `cosmetics.equipped ${JSON.stringify(cz && cz.equipped)}`);
  need(isObj(cz) && isObj(cz.toggles) && Object.entries(cz.toggles).every(([id, v]) => cosmeticById(id)?.kind === 'toggle' && typeof v === 'boolean'), 'cosmetics.toggles');
  return p;
}

// Runs the game rules on a state. Returns a problem string or ''.
function playProblems(s) {
  try {
    const finite = (name, v) => {
      if (!Number.isFinite(v)) throw new Error(`${name} gave ${v}`);
    };
    finite('totalRate', G.totalRate(s));
    finite('clickPower', G.clickPower(s));
    finite('firmwareGain', G.firmwareGain(s));
    finite('nextFirmwareAt', G.nextFirmwareAt(s));
    checkAll(s);
    for (const m of s.mail) if (!mailDef(m.id)) throw new Error(`mail ${m.id} has no definition`);
    G.tick(s, 1);
    for (let i = 0; i < 20; i++) G.tick(s, 5);
    finite('click', G.click(s));
    const before = s.programs.textpad;
    give(s, G.programCost(s, 'textpad'));
    if (!G.buyProgram(s, 'textpad')) throw new Error('could not buy a Text Pad with enough Bytes');
    if (s.programs.textpad !== before + 1) throw new Error(`textpad went from ${JSON.stringify(before)} to ${JSON.stringify(s.programs.textpad)}`);
    G.buyProgram(s, 'textpad', 'max');
    for (const u of G.visibleUpgrades(s)) G.buyUpgrade(s, u.id);
    for (const u of FIRMWARE_UPGRADES) G.buyFirmware(s, u.id);
    G.claimEvent(s, 'packet');
    G.finishDefrag(s, 20);
    G.finishSorter(s, 10, 3);
    for (const f of [...s.recycle]) G.deleteJunk(s, f.id);
    G.creditAway(s, 3600);
    G.applyOffline(s);
    checkAll(s);
    finite('totalRate after play', G.totalRate(s));
    wallpaperFor(s); schemeFor(s); avatarFor(s); orbFor(s); soundPackFor(s);
    G.reinstall(s);
    G.osUpgrade(s);
    G.tick(s, 1);
    const bad = badNumber(s);
    if (bad) throw new Error(`after play: ${bad}`);
    return '';
  } catch (err) {
    return err.message;
  }
}

function verify(name, s) {
  const shape = shapeProblems(s);
  const again = JSON.stringify(sanitizeState(clone(s)));
  const idem = again === JSON.stringify(s);
  const play = playProblems(clone(s));
  // A saved and reloaded copy must load the same way.
  const reload = shapeProblems(load(JSON.parse(JSON.stringify(s))));
  const ok = !shape.length && idem && !play && !reload.length;
  if (name) check(name, ok, [...shape, idem ? '' : 'second pass changed it', play, ...reload].filter(Boolean).join('; '));
  return ok ? '' : [...shape, idem ? '' : 'second pass changed it: ' + firstDiff(JSON.stringify(s), again), play, ...reload].filter(Boolean).join('; ');
}

// ---------------------------------------------------------------- the reported cases
function broken(name, mutate, extra) {
  const raw = clone(valid);
  mutate(raw);
  let s;
  try {
    s = load(raw);
  } catch (err) {
    check(name, false, 'load threw ' + err.message);
    return;
  }
  verify(name, s);
  if (extra) {
    const [what, ok] = extra(s);
    check(`${name}: ${what}`, ok);
  }
}

broken('mail [null]', (r) => { r.mail = [null]; }, (s) => ['mail emptied', s.mail.length === 0]);
broken('mail with junk next to good mail', (r) => { r.mail.push(null, 5, 'welcome', { id: 7 }, { id: 'nope' }, { ...r.mail[0] }); },
  (s) => ['good mail kept once', s.mail.length === valid.mail.length]);
broken('achievements [null]', (r) => { r.achievements = [null]; }, (s) => ['achievements emptied', s.achievements.length === 0]);
broken('achievements as bare strings', (r) => { r.achievements = [ACHIEVEMENTS[0].id, ACHIEVEMENTS[0].id, 'nope']; },
  (s) => ['turned into one record', s.achievements.length === 1 && s.achievements[0].id === ACHIEVEMENTS[0].id]);
broken('programs.textpad "5"', (r) => { r.programs.textpad = '5'; r.bytes = 1e6; r.lifetime = 1e6; }, (s) => {
  const t = clone(s);
  G.buyProgram(t, 'textpad');
  return ['buying one more gives 6', s.programs.textpad === 5 && t.programs.textpad === 6];
});
broken('fw.overclock 5000', (r) => { r.fw.overclock = 5000; }, (s) => {
  const t = clone(s);
  G.tick(t, 1);
  return ['level clamped to 5 and Bytes stay finite', s.fw.overclock === 5 && Number.isFinite(t.bytes)];
});
broken('fw.cheap_licenses 50 (would make costs 0 times Infinity)', (r) => { r.fw.cheap_licenses = 50; }, (s) => ['clamped to 3', s.fw.cheap_licenses === 3]);
broken('settings.autosaveSec "x"', (r) => { r.settings.autosaveSec = 'x'; }, (s) => ['back to 10', s.settings.autosaveSec === 10]);
broken('settings.autosaveSec "60"', (r) => { r.settings.autosaveSec = '60'; }, (s) => ['read as 60', s.settings.autosaveSec === 60]);
broken('userName too long and blank', (r) => { r.settings.userName = '   '; }, (s) => ['back to User', s.settings.userName === 'User']);
broken('userName 40 characters', (r) => { r.settings.userName = 'abcdefghij'.repeat(4); }, (s) => ['trimmed to 20', s.settings.userName === 'abcdefghij'.repeat(2)]);
{
  // Numbers past 1e308 read from JSON text are Infinity. migrate already turns top level
  // ones into 0 before sanitizeState runs; nested ones reach sanitizeState and are capped.
  const text = JSON.stringify(valid).replace(/"bytes":[^,]+/, '"bytes":1e309').replace(/"clickBytes":[^,]+/, '"clickBytes":1e400');
  const s = load(JSON.parse(text));
  verify('numbers past 1e308 in the save text', s);
  check('nested number past 1e308 is kept as big as allowed, not 0', s.stats.clickBytes === LIMITS.amount);
  const t = G.migrate(clone(valid));
  t.bytes = Infinity;
  t.firmwareTotal = Infinity;
  sanitizeState(t);
  check('sanitizeState caps +Infinity instead of dropping it to 0', t.bytes === LIMITS.amount && t.firmwareTotal === LIMITS.firmware);
}
broken('bytes null (an Infinity that was saved)', (r) => { r.bytes = null; r.lifetime = null; },
  (s) => ['lifetime rebuilt from totalLifetime is left alone, bytes 0', s.bytes === 0 && s.totalLifetime === valid.totalLifetime]);
broken('history and installLog over their caps', (r) => {
  r.history = Array.from({ length: 3000 }, (_, i) => ({ t: i, p: i * 60, r: 1, l: i }));
  r.installLog = Array.from({ length: 900 }, () => ({ ...r.installLog[0] }));
}, (s) => ['trimmed to 1440 and 300, newest kept', s.history.length === 1440 && s.installLog.length === 300 && s.history[1439].t === 2999]);
broken('history [null] (would throw in recordHistory)', (r) => { r.history = [null]; r.playTime = 1; });
broken('a Lucky Charm boost is kept, a made-up size is dropped', (r) => { r.fw = { lucky_charm: 2 }; r.buffs = [{ kind: 'rate', mult: 14, left: 30, total: 60 }, { kind: 'rate', mult: 13, left: 30, total: 60 }]; },
  (s) => ['x14 kept, x13 dropped', s.buffs.length === 1 && s.buffs[0].mult === 14]);
broken('buffs with huge multiplier', (r) => { r.buffs = [{ kind: 'rate', mult: 1e308, left: 1e9, total: 1 }, null, 'x']; },
  (s) => ['dropped', s.buffs.length === 0]);
broken('recycle with script in the id', (r) => { r.recycle = [{ id: '"><img src=x>', name: 'a', size: 1 }, { id: 'abc', name: 'b', size: 'x' }]; },
  (s) => ['only the safe file kept', s.recycle.length === 1 && s.recycle[0].id === 'abc' && s.recycle[0].size === 1]);
broken('tutorial step past the end', (r) => { r.tutorial = { step: 99, done: false, base: 'x' }; }, (s) => ['step in range', s.tutorial.step === 5 && !('base' in s.tutorial)]);
broken('cosmetics equipped but not owned', (r) => {
  r.cosmetics.owned = [];
  r.cosmetics.equipped = { wallpaper: 'wpx:nope', scheme: 'scheme:' + 'zzz', avatar: 5, orb: 'orb:pink', sound: null, junk: 1 };
  r.cosmetics.toggles = { clock24: 'yes', nope: true };
}, (s) => ['back to defaults', s.cosmetics.equipped.wallpaper === null && s.cosmetics.equipped.orb === 'orb:orange' &&
  !('junk' in s.cosmetics.equipped) && s.cosmetics.toggles.clock24 === false && !('nope' in s.cosmetics.toggles)]);
broken('osVersion 50', (r) => { r.osVersion = 50; }, (s) => ['clamped to 9', s.osVersion === 9]);
broken('stats and defrag junk', (r) => { r.stats = { clickBytes: 'x', packets: -5, bestRate: {} }; r.defrag = { boost: 1e9, boostLeft: -1, cooldownLeft: '20' }; },
  (s) => ['repaired', s.stats.clickBytes === 0 && s.stats.packets === 0 && s.defrag.boost === 5 && s.defrag.cooldownLeft === 20 && s.stats.junkDeleted === 0]);
broken('programs as a string', (r) => { r.programs = 'lots'; }, (s) => ['every program back at 0', PROGRAMS.every((p) => s.programs[p.id] === 0)]);
broken('whole lists replaced by objects', (r) => { for (const k of ['mail', 'achievements', 'apps', 'upgrades', 'history', 'buffs', 'recycle']) r[k] = { a: 1 }; });

broken('everything at its limit still gives finite numbers', (r) => {
  for (const p of PROGRAMS) r.programs[p.id] = 1e300;
  for (const u of FIRMWARE_UPGRADES) r.fw[u.id] = 99;
  Object.assign(r, { bytes: 1e300, lifetime: 1e300, totalLifetime: 1e300, firmware: 1e300, firmwareTotal: 1e300, osVersion: 9 });
  r.upgrades = UPGRADES.map((u) => u.id);
  r.achievements = ACHIEVEMENTS.map((a) => ({ id: a.id, at: 1 }));
  r.buffs = [{ kind: 'rate', mult: 7, left: 60, total: 60 }, { kind: 'click', mult: 50, left: 15, total: 15 }];
  r.defrag = { boost: 99, boostLeft: 1e9, cooldownLeft: 0 };
}, (s) => ['rate stays finite for a full offline credit', Number.isFinite(G.totalRate(s) * 1e6)]);

// Every numeric field newState has must be repaired from a bad value.
{
  const base = G.newState();
  const bad = [];
  for (const [k, v] of Object.entries(base)) {
    if (typeof v === 'number' && k !== 'version') {
      const s = G.newState();
      s[k] = 'x';
      sanitizeState(s);
      if (!Number.isFinite(s[k])) bad.push(k);
    }
    if (isObj(v)) {
      for (const [k2, v2] of Object.entries(v)) {
        if (typeof v2 !== 'number' || k === 'programs') continue;
        const s = G.newState();
        s[k][k2] = 'x';
        sanitizeState(s);
        if (!Number.isFinite(s[k][k2])) bad.push(`${k}.${k2}`);
      }
    }
  }
  check('every number field in newState is covered', !bad.length, bad.join(', '));
}

// ---------------------------------------------------------------- fuzz
const rand = rng(Number(process.env.FUZZ_SEED) || 12345);
const pick = (list) => list[Math.floor(rand() * list.length)];
const knownIds = [
  ...PROGRAMS.slice(0, 3).map((p) => p.id), ...UPGRADES.slice(0, 3).map((u) => u.id), ...APPS.map((a) => a.id),
  ...MAILS.slice(0, 3).map((m) => m.id), ACH_MAIL_PREFIX + ACHIEVEMENTS[0].id, ACHIEVEMENTS[1].id, ...COSMETICS.slice(0, 5).map((c) => c.id),
  'overclock', 'quick_boot', 'rate', 'click', 'reinstall', 'os',
];
function junk(depth = 0) {
  const r = rand();
  if (r < 0.08) return null;
  if (r < 0.14) return pick(['x', '', '5', '-3', '1e999', 'NaN', '<b>', 'ach:nope', '   ']);
  if (r < 0.2) return pick(knownIds);
  if (r < 0.26) return -Math.floor(rand() * 1000);
  if (r < 0.32) return pick([1e308, 1e300, 1e200, 1e20, -1e308]);
  if (r < 0.38) return pick([Infinity, -Infinity, NaN]);
  if (r < 0.44) return rand() * 100;
  if (r < 0.5) return pick([true, false, 0, 1, 0.5]);
  if (r < 0.58 || depth > 2) return pick([[], {}, [null], [{}], [1, 2, 3]]);
  if (r < 0.72) return Array.from({ length: Math.floor(rand() * 4) }, () => junk(depth + 1));
  if (r < 0.86) {
    // A record that looks almost right.
    return { id: pick([...knownIds, null, 5]), read: junk(depth + 1), at: junk(depth + 1), kind: pick(['rate', 'click', 'os', 'reinstall', 5]),
      mult: pick([7, 50, 1e308, -1, 'x']), left: junk(depth + 1), total: junk(depth + 1), t: junk(depth + 1), p: junk(depth + 1),
      r: junk(depth + 1), l: junk(depth + 1), name: junk(depth + 1), size: junk(depth + 1) };
  }
  return { a: { b: [null, junk(depth + 1)] }, c: junk(depth + 1) };
}

// All [parent, key] slots in the tree, to pick one to change.
function slots(o, out = [], depth = 0) {
  if (!o || typeof o !== 'object' || depth > 4) return out;
  for (const k of Object.keys(o)) {
    out.push([o, k]);
    slots(o[k], out, depth + 1);
  }
  return out;
}

function mutate(o, times) {
  for (let i = 0; i < times; i++) {
    const all = slots(o);
    const [parent, key] = pick(all);
    const r = rand();
    if (r < 0.1) delete parent[key];
    else if (r < 0.2 && Array.isArray(parent)) parent.push(junk());
    else parent[key] = junk();
  }
}

{
  const seeds = [clone(valid), clone(G.newState())];
  let bad = 0;
  let firstBad = '';
  const RUNS = 400;
  for (let run = 0; run < RUNS; run++) {
    const raw = clone(pick(seeds));
    let s;
    try {
      mutate(raw, 1 + Math.floor(rand() * 8));
      // Through JSON text, as a real save is. Infinity is written as 1e309, which reads back as Infinity.
      const text = JSON.stringify(raw, (k, v) => (v === Infinity ? '__INF__' : v === -Infinity ? '__NINF__' : v))
        .replace(/"__INF__"/g, '1e309').replace(/"__NINF__"/g, '-1e309');
      s = G.migrate(JSON.parse(text));
      // Half the time also damage the migrated object, so sanitizeState gets shapes migrate never makes.
      // Only keys newState has: sanitizeState leaves version and unknown keys alone.
      if (rand() < 0.5) {
        const known = {};
        for (const k of Object.keys(G.newState())) if (k !== 'version') known[k] = s[k];
        mutate(known, 1 + Math.floor(rand() * 4));
        for (const k of Object.keys(G.newState())) if (k !== 'version') {
          if (k in known) s[k] = known[k];
          else delete s[k];
        }
      }
      sanitizeState(s);
    } catch (err) {
      bad++;
      if (!firstBad) firstBad = `run ${run}: threw ${err.stack}`;
      continue;
    }
    const problem = verify('', s);
    if (problem && process.env.VERBOSE) console.log(JSON.stringify(s).slice(0, 3000));
    if (problem) {
      bad++;
      if (!firstBad) firstBad = `run ${run}: ${problem}`;
      if (process.env.VERBOSE) console.log(`  run ${run}: ${problem.slice(0, 400)}`);
    }
  }
  check(`fuzz: ${RUNS} random broken saves load and play`, bad === 0, `${bad} failed, first: ${firstBad}`);
}

// ---------------------------------------------------------------- speed
{
  const big = clone(valid);
  big.history = Array.from({ length: 1440 }, (_, i) => ({ t: i, p: i * 60, r: 1, l: i }));
  big.installLog = Array.from({ length: 300 }, () => ({ ...valid.installLog[0] }));
  const text = JSON.stringify(big);
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) sanitizeState(G.migrate(JSON.parse(text)));
  const ms = (performance.now() - t0) / 100;
  check(`load of a full save takes ${ms.toFixed(2)} ms (under 20)`, ms < 20);
}

if (failures) {
  console.log(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll sanitize checks passed.');
