// Static checks for the achievement list. Run: node tests/achievements-check.mjs
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES } from '../src/js/achievements-data.js';
import { PROGRAMS } from '../src/js/data.js';

const COND_KEYS = new Set([
  'totalLifetime', 'lifetime', 'rate', 'clicks', 'clickBytes', 'owned', 'ownedAll', 'ownedTotal',
  'upgrades', 'reinstalls', 'firmwareTotal', 'osVersion', 'junkDeleted', 'defragRuns', 'bestDefrag',
  'playTime', 'mailRead', 'achievements', 'event', 'packets', 'popups', 'eventBytes', 'sorterRuns', 'bestSorter',
  'biscuitPets', 'dailyDone', 'challengesDone',
]);
const EVENTS = new Set([
  'rename', 'mute', 'lowQuality', 'fullBin', 'nightOwl', 'speedReinstall', 'noClickInstall',
  'shutdown', 'manyWindows', 'readAllMail', 'clickLogo', 'zeroBytes',
]);
const PROGRAM_IDS = new Set(PROGRAMS.map((p) => p.id));

// Real product and company names, plus the other game's name and the dessert names
// another OS uses for its versions. Matched as whole words, ignoring case.
const BANNED = [
  'microsoft', 'windows', 'xp', 'android', 'google', 'cookie clicker', 'cookie', 'cookies', 'grandma',
  'cupcake', 'donut', 'doughnut', 'eclair', 'froyo', 'gingerbread', 'honeycomb', 'ice cream sandwich',
  'jelly bean', 'kitkat', 'kit kat', 'lollipop', 'marshmallow', 'nougat', 'oreo', 'pie',
  'apple', 'macintosh', 'mac', 'linux', 'intel', 'pentium', 'ibm', 'dell', 'compaq', 'nokia', 'netscape',
  'winamp', 'napster', 'clippy', 'solitaire', 'minesweeper', 'tetris', 'nintendo', 'playstation', 'sony',
  'yahoo', 'aol', 'icq', 'msn', 'myspace', 'ipod', 'iphone', 'youtube', 'facebook', 'amazon', 'steam', 'pixel',
];
const BANNED_RE = BANNED.map((w) => [w, new RegExp(`\\b${w.replace(/ /g, '\\s+')}\\b`, 'i')]);

const errors = [];
const fail = (a, msg) => errors.push(`${a && a.id ? a.id : '?'}: ${msg}`);

function checkText(a, where, text) {
  if (typeof text !== 'string' || !text.trim()) return fail(a, `${where} is empty`);
  if (/[\u2013\u2014]/.test(text)) fail(a, `${where} has an em or en dash`);
  // Plain ASCII only: also catches curly quotes, emoji and other dash look-alikes.
  const bad = [...text].find((ch) => ch.charCodeAt(0) > 126 || (ch.charCodeAt(0) < 32 && ch !== '\n'));
  if (bad) fail(a, `${where} has a non-ASCII character U+${bad.codePointAt(0).toString(16)}`);
  if (/ - /.test(text)) fail(a, `${where} uses a spaced hyphen as a dash`);
  for (const [w, re] of BANNED_RE) if (re.test(text)) fail(a, `${where} contains banned word "${w}"`);
}

const ids = new Set();
const names = new Set();
for (const a of ACHIEVEMENTS) {
  if (!a || typeof a !== 'object') { fail(null, 'entry is not an object'); continue; }
  if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(a.id || '')) fail(a, 'id is not snake_case');
  if (ids.has(a.id)) fail(a, 'duplicate id');
  ids.add(a.id);
  if (!(a.cat in ACHIEVEMENT_CATEGORIES)) fail(a, `unknown category "${a.cat}"`);
  checkText(a, 'name', a.name);
  if (a.name && a.name.length > 28) fail(a, `name is ${a.name.length} characters (max 28)`);
  if (names.has(a.name)) fail(a, `duplicate name "${a.name}"`);
  names.add(a.name);
  checkText(a, 'desc', a.desc);
  if (a.desc && !/[.!?]$/.test(a.desc)) fail(a, 'desc should end with a full stop');
  if (a.hidden !== undefined && typeof a.hidden !== 'boolean') fail(a, 'hidden must be a boolean');
  if ((a.cat === 'secret') !== (a.hidden === true)) fail(a, 'secret achievements, and only those, must be hidden');

  // Condition
  const c = a.cond;
  if (!c || typeof c !== 'object' || Array.isArray(c) || !Object.keys(c).length) {
    fail(a, 'cond must be a non-empty object');
  } else {
    for (const [k, v] of Object.entries(c)) {
      if (!COND_KEYS.has(k)) { fail(a, `unknown cond key "${k}"`); continue; }
      if (k === 'owned') {
        if (!Array.isArray(v) || v.length !== 2 || !PROGRAM_IDS.has(v[0]) || !(Number.isFinite(v[1]) && v[1] > 0)) {
          fail(a, `owned must be [programId, n] with a real program id, got ${JSON.stringify(v)}`);
        }
      } else if (k === 'event') {
        if (!EVENTS.has(v)) fail(a, `unknown event "${v}"`);
      } else if (k === 'osVersion') {
        if (!Number.isInteger(v) || v < 1 || v > 9) fail(a, `osVersion must be 1 to 9, got ${v}`);
      } else if (!(Number.isFinite(v) && v > 0)) {
        fail(a, `${k} must be a positive finite number, got ${v}`);
      }
    }
  }

  // Mail
  const m = a.mail;
  if (!m || typeof m !== 'object') { fail(a, 'missing mail'); continue; }
  checkText(a, 'mail.from', m.from);
  checkText(a, 'mail.subject', m.subject);
  if (!Array.isArray(m.body) || m.body.length < 1 || m.body.length > 3) {
    fail(a, 'mail.body must have 1 to 3 paragraphs');
  } else {
    m.body.forEach((p, i) => checkText(a, `mail.body[${i}]`, p));
  }
}

// Tiers: achievements that share a single condition key (owned: per program) must have
// thresholds that strictly increase in list order.
const tiers = new Map();
for (const a of ACHIEVEMENTS) {
  const keys = Object.keys(a.cond || {});
  if (keys.length !== 1 || keys[0] === 'event') continue;
  const k = keys[0];
  const tierKey = k === 'owned' ? `owned:${a.cond.owned[0]}` : k;
  const value = k === 'owned' ? a.cond.owned[1] : a.cond[k];
  if (!tiers.has(tierKey)) tiers.set(tierKey, []);
  tiers.get(tierKey).push([a.id, value]);
}
const tierLines = [];
for (const [key, list] of tiers) {
  let ok = true;
  for (let i = 1; i < list.length; i++) {
    if (!(list[i][1] > list[i - 1][1])) {
      ok = false;
      errors.push(`tier ${key}: ${list[i][0]} (${list[i][1]}) does not increase over ${list[i - 1][0]} (${list[i - 1][1]})`);
    }
  }
  tierLines.push(`  ${ok ? 'ok  ' : 'FAIL'} ${key.padEnd(22)} ${list.length} tiers`);
}

// Every Apricot program has a tier set, every later OS version has an achievement for one
// of its two programs (the list is kept under 100 for Steam), and every OS version 1 to 9
// has an achievement.
for (const p of PROGRAMS.filter((x) => !x.os)) if (!tiers.has(`owned:${p.id}`)) errors.push(`no tier set for program ${p.id}`);
for (let v = 1; v <= 9; v++) {
  if (!PROGRAMS.filter((x) => x.os === v).some((p) => tiers.has(`owned:${p.id}`))) errors.push(`no program achievement for OS version ${v}`);
}
// Steam limits new apps to 100 achievements.
if (ACHIEVEMENTS.length > 100) errors.push(`${ACHIEVEMENTS.length} achievements, Steam allows 100 for a new app`);
for (let v = 1; v <= 9; v++) {
  if (!ACHIEVEMENTS.some((a) => a.cond && a.cond.osVersion === v)) errors.push(`no achievement for OS version ${v}`);
}
const maxMeta = Math.max(0, ...ACHIEVEMENTS.filter((a) => a.cond && a.cond.achievements).map((a) => a.cond.achievements));
if (maxMeta > ACHIEVEMENTS.length - 1) errors.push(`achievements tier ${maxMeta} is more than can be unlocked`);

// Report
const perCat = {};
for (const a of ACHIEVEMENTS) perCat[a.cat] = (perCat[a.cat] || 0) + 1;
const senders = {};
for (const a of ACHIEVEMENTS) if (a.mail) senders[a.mail.from] = (senders[a.mail.from] || 0) + 1;

console.log(`Achievements: ${ACHIEVEMENTS.length} (${ACHIEVEMENTS.filter((a) => a.hidden).length} hidden)`);
console.log('Per category:');
for (const [k, label] of Object.entries(ACHIEVEMENT_CATEGORIES)) {
  console.log(`  ${k.padEnd(9)} ${String(perCat[k] || 0).padStart(3)}  ${label}`);
}
console.log('Senders:');
for (const [k, n] of Object.entries(senders).sort((x, y) => y[1] - x[1])) console.log(`  ${String(n).padStart(3)}  ${k}`);
console.log('Tiers:');
console.log(tierLines.join('\n'));

if (errors.length) {
  console.log(`\n${errors.length} problem(s):`);
  for (const e of errors) console.log('  - ' + e);
  process.exit(1);
}
console.log('\nAll achievement checks passed.');
