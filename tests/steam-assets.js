// Steam store and Steamworks assets for ByteTime.
// Regenerates everything under steam/:
//   steam/store/          store capsules and library art (PNG, exact sizes)
//   steam/screenshots/    1920x1080 gameplay screenshots (PNG)
//   steam/achievements/   256x256 achievement icons, unlocked and locked (JPG)
//   steam/achievements.json and steam/achievements.csv
//   steam/store-text.md and steam/README-assets.md
// Run: node tests/steam-assets.js            (everything)
//      node tests/steam-assets.js icons store (only some parts: data, icons, store, screens, text)
// Screenshots use the game's own 150% UI scale on a 1920x1080 screen by default.
// Pass --ui-scale=100 (or 125) to change it. The PNG is always 1920x1080.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const { serve } = require('./helpers');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'steam');
const DIRS = {
  store: path.join(OUT, 'store'),
  screens: path.join(OUT, 'screenshots'),
  icons: path.join(OUT, 'achievements'),
};

const args = process.argv.slice(2);
const flag = (name, def) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.split('=')[1] : def;
};
const PARTS = args.filter((a) => !a.startsWith('--'));
const want = (p) => PARTS.length === 0 || PARTS.includes(p);
const UI_SCALE = Number(flag('ui-scale', 150)) / 100;

// A fixed clock so screenshots show the same time and dates every run.
const FIXED = new Date(2026, 2, 14, 15, 25, 0).getTime();
const DAY = 86400000;

// Store and library asset sizes. Valve's docs could not be fetched when this was made
// (see steam/README-assets.md), so these are the sizes given in the asset brief.
const CAPSULES = {
  header_capsule: [920, 430],
  small_capsule: [462, 174],
  main_capsule: [1232, 706],
  vertical_capsule: [748, 896],
  page_background: [1438, 810],
  library_capsule: [600, 900],
  library_header: [920, 430],
  library_hero: [3840, 1240],
  library_logo: [1280, 720],
};

const imp = (rel) => import(pathToFileURL(path.join(SRC, 'js', rel)).href);

// ---------------------------------------------------------------- achievements.json and .csv
function apiName(id) {
  return id.toUpperCase();
}

function writeAchievementData(ACHIEVEMENTS) {
  const rows = ACHIEVEMENTS.map((a) => ({
    apiName: apiName(a.id),
    displayName: a.name,
    description: a.desc,
    hidden: !!a.hidden,
    icon: `achievements/${a.id}.jpg`,
    iconLocked: `achievements/${a.id}_locked.jpg`,
  }));
  const names = new Set(rows.map((r) => r.apiName));
  if (names.size !== rows.length) throw new Error('duplicate achievement API names');
  for (const r of rows) {
    if (!/^[A-Z0-9_]+$/.test(r.apiName)) throw new Error(`bad API name ${r.apiName}`);
    if (/[\u2013\u2014]/.test(r.displayName + r.description)) throw new Error(`dash in ${r.apiName}`);
  }
  fs.writeFileSync(path.join(OUT, 'achievements.json'), JSON.stringify(rows, null, 2) + '\n');
  const cols = ['apiName', 'displayName', 'description', 'hidden', 'icon', 'iconLocked'];
  const cell = (v) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
  fs.writeFileSync(path.join(OUT, 'achievements.csv'), csv);
  console.log(`wrote steam/achievements.json and steam/achievements.csv (${rows.length} achievements)`);
}

// ---------------------------------------------------------------- a server for src/ plus generated pages
// Generated pages are served from /__steam/ so they can load the game's own CSS, fonts and modules.
const PAGES = new Map();

async function newContext(browser, opts) {
  const ctx = await browser.newContext(opts);
  await ctx.route('**/__steam/**', (route) => {
    const name = new URL(route.request().url()).pathname.replace('/__steam/', '');
    if (!PAGES.has(name)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: 'text/html', body: PAGES.get(name) });
  });
  return ctx;
}

const HEAD = `<meta charset="utf-8">
<link rel="stylesheet" href="/css/shell.css">
<link rel="stylesheet" href="/css/apps.css">
<link rel="stylesheet" href="/css/components.css">`;

// ---------------------------------------------------------------- achievement icons
// [light, base, dark] per category. The base and dark tones are the in-game badge colors
// (BADGE_COLORS in src/js/icons.js), so the Steam icons and the Achievements app agree.
const CAT_TINT = {
  bytes: ['#a9cdff', '#4d8df0', '#1f5fd0'],
  rate: ['#a6eab0', '#2fb847', '#1b7a2c'],
  clicks: ['#ffd29c', '#f08c2a', '#b8600f'],
  programs: ['#d3c1ff', '#8b5cf6', '#5b2fc2'],
  upgrades: ['#ffb3cf', '#d6336c', '#9c1f4a'],
  prestige: ['#ffe9a3', '#e0a316', '#8a6200'],
  apps: ['#a5ecf5', '#15aabf', '#0b7285'],
  secret: ['#aab3bf', '#495057', '#212529'],
};

// Short label for the ribbon under the medal, from the achievement's condition.
function unitLabel(n) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB', 'RB', 'QB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${Math.round(n)} ${units[i]}`;
}
function countLabel(n) {
  if (n >= 1000) return (n / 1000).toString().replace(/\.0$/, '') + 'K';
  return String(n);
}
function tierLabel(a, THEMES) {
  const c = a.cond;
  if (c.osVersion !== undefined) return THEMES[c.osVersion].name.toUpperCase();
  if (c.eventBytes !== undefined) return unitLabel(c.eventBytes);
  for (const k of ['sorterRuns', 'packets', 'popups']) if (c[k] !== undefined) return c[k] > 1 ? countLabel(c[k]) : '';
  if (c.bestSorter !== undefined) return countLabel(c.bestSorter);
  if (c.totalLifetime !== undefined) return unitLabel(c.totalLifetime);
  if (c.lifetime !== undefined) return unitLabel(c.lifetime);
  if (c.clickBytes !== undefined) return unitLabel(c.clickBytes);
  if (c.rate !== undefined) return unitLabel(c.rate) + '/s';
  if (c.clicks !== undefined) return countLabel(c.clicks);
  if (c.owned) return c.owned[1] > 1 ? 'x' + c.owned[1] : '';
  if (c.ownedAll !== undefined) return c.ownedAll > 1 ? `ALL x${c.ownedAll}` : 'ALL';
  if (c.ownedTotal !== undefined) return String(c.ownedTotal);
  if (c.upgrades !== undefined) return String(c.upgrades);
  if (c.reinstalls !== undefined) return 'x' + c.reinstalls;
  if (c.firmwareTotal !== undefined) return countLabel(c.firmwareTotal) + ' FW';
  if (c.playTime !== undefined) return c.playTime / 3600 + 'h';
  for (const k of ['junkDeleted', 'defragRuns', 'bestDefrag', 'mailRead', 'achievements']) if (c[k] !== undefined) return countLabel(c[k]);
  return '';
}

// Small original glyphs for things the game has no icon for.
const GLYPHS = {
  cursor: '<svg viewBox="0 0 32 32"><path d="M9 4v21l5.5-5 3.8 8.5 3.6-1.6-3.8-8.4 7.4-.5z" fill="#fff" stroke="#1b1b1b" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  clock: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#fff" stroke="#2c4f8f" stroke-width="2"/><path d="M16 16V9M16 16l5 3" stroke="#2c4f8f" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="16" r="1.6" fill="#2c4f8f"/></svg>',
  moon: '<svg viewBox="0 0 32 32"><path d="M20 4a12 12 0 1 0 8 19A10 10 0 0 1 20 4z" fill="#ffe08a" stroke="#8a6200" stroke-width="1.4"/><circle cx="8" cy="8" r="1.4" fill="#9fb7e6"/><circle cx="26" cy="6" r="1" fill="#9fb7e6"/></svg>',
  refresh: '<svg viewBox="0 0 32 32"><path d="M25 12a10 10 0 0 0-18-2M7 20a10 10 0 0 0 18 2" fill="none" stroke="#2f9e44" stroke-width="3" stroke-linecap="round"/><path d="M5 5v6h6M27 27v-6h-6" fill="none" stroke="#2f9e44" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  windows: '<svg viewBox="0 0 32 32"><rect x="3" y="4" width="16" height="12" rx="1.5" fill="#9fb7e6" stroke="#1c3f86"/><rect x="3" y="4" width="16" height="3" fill="#2f6fd6"/><rect x="8" y="10" width="16" height="12" rx="1.5" fill="#c9dcf2" stroke="#1c3f86"/><rect x="8" y="10" width="16" height="3" fill="#2f6fd6"/><rect x="13" y="16" width="16" height="12" rx="1.5" fill="#fff" stroke="#1c3f86"/><rect x="13" y="16" width="16" height="3" fill="#2f6fd6"/></svg>',
  zero: '<svg viewBox="0 0 32 32"><text x="16" y="23" font-size="20" text-anchor="middle" font-family="Noto Sans, sans-serif" font-weight="700" fill="#e03131">0 B</text></svg>',
  popup: '<svg viewBox="0 0 32 32"><rect x="4.5" y="6.5" width="23" height="19" rx="2" fill="#fff" stroke="#1c3f86"/><path d="M4.5 11.5v-3a2 2 0 0 1 2-2h19a2 2 0 0 1 2 2v3z" fill="#e8590c" stroke="#1c3f86"/><path d="M16 13l1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5z" fill="#ffd43b" stroke="#8a6200" stroke-width=".9" stroke-linejoin="round"/></svg>',
  stopwatch: '<svg viewBox="0 0 32 32"><circle cx="16" cy="18" r="11" fill="#fff" stroke="#9c3a06" stroke-width="2"/><rect x="13" y="2" width="6" height="4" rx="1" fill="#e8590c"/><path d="M16 18l5-6" stroke="#e8590c" stroke-width="2.6" stroke-linecap="round"/></svg>',
};

// Which small picture sits in the corner chip of each icon.
function chipFor(a, PROGRAMS, THEMES) {
  const c = a.cond;
  if (a.cat === 'secret') {
    return {
      rename: 'icon:account', mute: 'icon:sound', lowQuality: 'icon:graphics', fullBin: 'icon:recycleFull', nightOwl: 'glyph:moon',
      speedReinstall: 'glyph:stopwatch', noClickInstall: 'glyph:cursor', shutdown: 'icon:power', manyWindows: 'glyph:windows',
      readAllMail: 'icon:mail', clickLogo: 'logo:0', zeroBytes: 'glyph:zero',
    }[c.event] || 'icon:lock';
  }
  if (c.owned) return 'program:' + PROGRAMS.findIndex((p) => p.id === c.owned[0]);
  if (c.osVersion !== undefined) return 'logo:' + c.osVersion;
  if (c.ownedAll !== undefined || c.ownedTotal !== undefined) return 'icon:store';
  if (c.clicks !== undefined || c.clickBytes !== undefined) return 'glyph:cursor';
  if (c.totalLifetime !== undefined || c.lifetime !== undefined) return 'icon:disk';
  if (c.rate !== undefined) return 'icon:taskmgr';
  if (c.upgrades !== undefined) return 'icon:control';
  if (c.reinstalls !== undefined) return 'glyph:refresh';
  if (c.firmwareTotal !== undefined) return 'icon:firmware';
  if (c.junkDeleted !== undefined) return 'icon:recycleFull';
  if (c.defragRuns !== undefined || c.bestDefrag !== undefined) return 'icon:defrag';
  if (c.playTime !== undefined) return 'glyph:clock';
  if (c.mailRead !== undefined) return 'icon:mail';
  if (c.achievements !== undefined) return 'icon:achievements';
  if (c.sorterRuns !== undefined || c.bestSorter !== undefined) return 'icon:sorter';
  if (c.packets !== undefined || c.eventBytes !== undefined) return 'icon:packet';
  if (c.popups !== undefined) return 'glyph:popup';
  return 'icon:info';
}

// The Steam medal is the in-game badge (ribbon tails, colored disc, white ring, one white
// mark per category) redrawn large with a beveled rim and a glossy face. The mark itself
// is taken from badgeIcon() in src/js/icons.js, so it always matches the game.
function iconPage() {
  return `<!doctype html><html><head>${HEAD}
<style>
  html, body { margin: 0; background: #000; }
  .ic { width: 256px; height: 256px; position: relative; overflow: hidden; }
  .ic-art, .ic-art svg { position: absolute; inset: 0; width: 256px; height: 256px; display: block; }
  .ic-ribbon { position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); white-space: nowrap;
    padding: 1px 16px 3px; border-radius: 11px; font: 700 32px/1.2 'Noto Sans', sans-serif; letter-spacing: .5px; color: #fff;
    background: linear-gradient(180deg, var(--r1), var(--r2)); border: 3px solid #fff;
    box-shadow: 0 3px 7px rgba(0,0,0,.4), inset 0 2px 0 rgba(255,255,255,.28); text-shadow: 0 2px 0 rgba(0,0,0,.35); }
  .ic-chip { position: absolute; right: 9px; top: 9px; width: 78px; height: 78px; border-radius: 18px; padding: 9px; box-sizing: border-box;
    background: linear-gradient(180deg, #ffffff 0%, #f3f6fb 48%, #dde5f0 100%); border: 2px solid #fff;
    box-shadow: 0 0 0 1.5px rgba(0,0,0,.28), 0 4px 8px rgba(0,0,0,.4), inset 0 -3px 0 rgba(0,0,0,.07); }
  .ic-chip svg { width: 100%; height: 100%; display: block; }
  .locked .ic-chip { filter: grayscale(1) brightness(.94); opacity: .92; }
</style></head><body>
<div id="ic" class="ic"><div class="ic-art"></div><div class="ic-ribbon"></div><div class="ic-chip"></div></div>
<script type="module">
  import { ICONS, badgeIcon, programIcon, installIconDefs } from '/js/icons.js';
  import { THEMES } from '/js/themes.js';
  import { allThemeDefs } from '/js/theme.js';
  installIconDefs(allThemeDefs());
  const GLYPHS = ${JSON.stringify(GLYPHS)};
  const pic = (key) => {
    const [kind, v] = key.split(':');
    if (kind === 'icon') return ICONS[v];
    if (kind === 'glyph') return GLYPHS[v];
    if (kind === 'logo') return THEMES[Number(v)].logo;
    if (kind === 'program') return programIcon(Number(v));
    return '';
  };
  const mix = (a, b, t) => {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  // The white mark of the in-game badge: everything after its five medal shapes.
  const markOf = (cat, unlocked, hidden) => {
    const t = document.createElement('div');
    t.innerHTML = badgeIcon(cat, unlocked, hidden);
    const kids = [...t.firstElementChild.children];
    if (kids.length < 6) throw new Error('badgeIcon changed shape: no mark found for ' + cat);
    return kids.slice(5).map((n) => n.outerHTML).join('');
  };
  // Disc center and scale: the in-game medal is centered at 16,19 on a 32 grid.
  const CX = 128, CY = 138, S = 6.5;
  const medal = (cat, unlocked, hidden, [L, M, D]) => {
    const rimHi = mix(M, '#ffffff', 0.55), rimLo = mix(D, '#000000', 0.25), edge = mix(D, '#000000', 0.45);
    const band = (flip) => \`<g transform="\${flip ? 'translate(256 0) scale(-1 1)' : ''}">
      <path d="M52 -6h50l44 104h-50z" fill="url(#tail)" stroke="\${edge}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M70 -6h14l44 104h-14z" fill="#fff" opacity=".5"/>
      <path d="M55 -6l44 104M99 -6l44 104" stroke="#fff" stroke-opacity=".28" stroke-width="2.5" fill="none"/></g>\`;
    return \`<svg viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="bg" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="\${mix(L, '#ffffff', 0.25)}"/><stop offset=".5" stop-color="\${mix(L, M, 0.75)}"/><stop offset="1" stop-color="\${mix(M, D, 0.8)}"/></radialGradient>
      <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
      <linearGradient id="tail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="\${M}"/><stop offset="1" stop-color="\${mix(M, D, 0.75)}"/></linearGradient>
      <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="\${rimHi}"/><stop offset=".45" stop-color="\${mix(M, D, 0.45)}"/><stop offset="1" stop-color="\${rimLo}"/></linearGradient>
      <linearGradient id="well" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="\${rimLo}"/><stop offset="1" stop-color="\${rimHi}"/></linearGradient>
      <radialGradient id="face" cx=".36" cy=".26" r=".85"><stop offset="0" stop-color="\${mix(L, '#ffffff', 0.2)}"/><stop offset=".55" stop-color="\${mix(L, M, 0.8)}"/><stop offset="1" stop-color="\${mix(M, D, 0.55)}"/></radialGradient>
      <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient>
      <filter id="drop" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="\${mix(D, '#000000', 0.6)}" flood-opacity=".55"/></filter>
      <filter id="ink" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy=".3" stdDeviation=".22" flood-color="\${edge}" flood-opacity=".7"/></filter>
    </defs>
    <rect width="256" height="256" fill="url(#bg)"/>
    <circle cx="\${CX}" cy="\${CY}" r="118" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="14"/>
    <circle cx="\${CX}" cy="\${CY}" r="152" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="18"/>
    <path d="M0 0h256v74Q128 122 0 74z" fill="url(#sheen)" opacity=".5"/>
    <g filter="url(#drop)">
      \${band(false)}\${band(true)}
      <circle cx="\${CX}" cy="\${CY}" r="88" fill="url(#rim)" stroke="\${edge}" stroke-width="3"/>
      <path d="M\${CX - 80} \${CY - 20}a82 82 0 0 1 160 0" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
      <circle cx="\${CX}" cy="\${CY}" r="73" fill="url(#well)"/>
      <circle cx="\${CX}" cy="\${CY}" r="70" fill="url(#face)"/>
      <circle cx="\${CX}" cy="\${CY}" r="62" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3"/>
      <path d="M\${CX - 64} \${CY - 12}a65 65 0 0 1 128 0q-64 -30 -128 0z" fill="url(#gloss)" opacity=".55"/>
    </g>
    <g transform="translate(\${CX - 16 * S} \${CY - 19 * S}) scale(\${S})" filter="url(#ink)">\${markOf(cat, unlocked, hidden)}</g>
    <rect x="1.5" y="1.5" width="253" height="253" fill="none" stroke="\${edge}" stroke-opacity=".7" stroke-width="3"/>
    <rect x="5" y="5" width="246" height="246" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="4"/>
  </svg>\`;
  };
  window.draw = ({ cat, unlocked, hidden, chip, ribbon, tint }) => {
    const ic = document.getElementById('ic');
    ic.className = 'ic' + (unlocked ? '' : ' locked');
    const cols = unlocked ? tint : ['#dfe2e7', '#9da3ac', '#5b616a'];
    ic.style.setProperty('--r1', mix(cols[1], cols[2], 0.35));
    ic.style.setProperty('--r2', mix(cols[2], '#000000', 0.15));
    ic.querySelector('.ic-art').innerHTML = medal(cat, unlocked, hidden, cols);
    const showDetail = unlocked || !hidden;
    const rb = ic.querySelector('.ic-ribbon');
    rb.textContent = ribbon;
    rb.hidden = !showDetail || !ribbon;
    // Long labels (the OS version names) shrink to fit.
    rb.style.fontSize = '';
    if (!rb.hidden) for (let px = 32; rb.offsetWidth > 222 && px > 18; px--) rb.style.fontSize = px + 'px';
    const ch = ic.querySelector('.ic-chip');
    ch.innerHTML = showDetail ? pic(chip) : '';
    ch.hidden = !showDetail;
  };
  document.body.dataset.ready = '1';
</script></body></html>`;
}

async function makeAchievementIcons(browser, base, ACHIEVEMENTS, PROGRAMS, THEMES) {
  fs.mkdirSync(DIRS.icons, { recursive: true });
  PAGES.set('icon.html', iconPage());
  const ctx = await newContext(browser, { viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${base}/__steam/icon.html`);
  await page.waitForSelector('body[data-ready="1"]');
  await page.evaluate(() => document.fonts.ready);
  const keep = new Set();
  for (const a of ACHIEVEMENTS) {
    const spec = { cat: a.cat, hidden: !!a.hidden, chip: chipFor(a, PROGRAMS, THEMES), ribbon: tierLabel(a, THEMES), tint: CAT_TINT[a.cat] || CAT_TINT.bytes };
    for (const unlocked of [true, false]) {
      await page.evaluate((s) => window.draw(s), { ...spec, unlocked });
      const file = `${a.id}${unlocked ? '' : '_locked'}.jpg`;
      keep.add(file);
      await page.locator('#ic').screenshot({ path: path.join(DIRS.icons, file), type: 'jpeg', quality: 92 });
    }
  }
  for (const f of fs.readdirSync(DIRS.icons)) if (!keep.has(f)) fs.unlinkSync(path.join(DIRS.icons, f));
  await ctx.close();
  console.log(`wrote ${keep.size} achievement icons to steam/achievements/`);
}

// ---------------------------------------------------------------- saves for the screenshots and capsules
// Builds a believable save with the game's own rules: achievements, apps and mail
// unlock from the numbers, exactly as they would in play.
function buildSave(K, o) {
  const { G, ACHIEVEMENTS, UPGRADES } = K;
  const s = G.newState();
  s.settings.userName = 'Alex';
  s.osVersion = o.os || 0;
  s.osUpgrades = s.osVersion;
  Object.assign(s.programs, o.programs || {});
  s.lifetime = o.lifetime;
  s.bytes = o.bytes ?? o.lifetime * 0.3;
  s.totalLifetime = o.total ?? o.lifetime * 4;
  s.clicks = o.clicks ?? 4200;
  s.clicksInstall = o.clicksInstall ?? 900;
  s.playTime = o.playTime ?? 5 * 3600;
  s.installStart = s.playTime - (o.installAge ?? 50 * 60);
  s.reinstalls = o.reinstalls ?? 0;
  s.firmware = o.firmware ?? 0;
  s.firmwareTotal = o.firmwareTotal ?? s.firmware;
  s.fw = { ...(o.fw || {}) };
  Object.assign(s.stats, { junkDeleted: 40, defragRuns: 6, bestDefrag: 24, clickBytes: s.lifetime * 0.02, bestLifetime: s.lifetime }, o.stats || {});
  s.events = [...(o.events || [])];
  s.recycle = [...(o.recycle || [])];
  if (o.cosmetics) {
    s.cosmetics.owned.push(...(o.cosmetics.owned || []));
    Object.assign(s.cosmetics.equipped, o.cosmetics.equipped || {});
    Object.assign(s.cosmetics.toggles, o.cosmetics.toggles || {});
  }
  // Upgrades a steady player would have bought by now.
  const share = o.upgradeShare ?? 0.02;
  for (const u of UPGRADES) if (G.conditionMet(s, u.unlock) && u.cost <= s.lifetime * share) s.upgrades.push(u.id);
  s.seenUpgrades = [...s.upgrades];
  // Achievements from earlier OS versions are kept, so add those first.
  for (const id of o.keepAch || []) s.achievements.push({ id, at: 0 });
  G.checkAchievements(s, ACHIEVEMENTS);
  G.checkUnlocks(s);
  G.checkAchievements(s, ACHIEVEMENTS);
  G.checkUnlocks(s);
  // Spread unlock dates over the last few weeks, oldest first.
  const n = s.achievements.length;
  s.achievements.forEach((a, i) => (a.at = FIXED - Math.round(((n - i) / n) * 18 * DAY) + i * 60000));
  const story = s.mail.map((m) => m.id);
  s.mail = [];
  const when = new Map(s.achievements.map((a) => [a.id, a.at]));
  story.forEach((id, i) => s.mail.push({ id, read: true, at: FIXED - (story.length - i) * DAY * 0.7 }));
  for (const a of s.achievements) s.mail.push({ id: 'ach:' + a.id, read: true, at: when.get(a.id) });
  s.mail.sort((a, b) => a.at - b.at);
  for (const m of s.mail.slice(-(o.unread ?? 0))) if (o.unread) m.read = false;
  s.startedAt = FIXED - 20 * DAY;
  s.lastSaved = FIXED;
  if (o.history) stageHistory(G, s, o.history);
  return s;
}

// One-minute output samples for the Task Manager's Performance tab, the way the game records them:
// each install climbs from a slow start to its peak, a reinstall drops the line, and
// every install peaks a little higher than the one before. The last sample meets the
// current output. h: { installs: [minutes, ...] } oldest first, the last is this install.
function stageHistory(G, s, h) {
  const now = G.totalRate(s);
  const lens = h.installs;
  const total = lens.reduce((a, b) => a + b, 0);
  s.installStart = s.playTime - lens[lens.length - 1] * 60;
  let p = s.playTime - total * 60;
  let wobble = 0.37;
  lens.forEach((len, k) => {
    const peak = now / Math.pow(h.growth || 1.7, lens.length - 1 - k);
    for (let m = 0; m < len; m++) {
      const f = (m + 1) / len;
      wobble = (wobble * 9301 + 49297) % 1;
      const r = peak * Math.pow(10, -(h.depth || 2.4) * Math.pow(1 - f, 1.5)) * (0.94 + wobble * 0.1);
      const t = FIXED - (s.playTime - p) * 1000;
      s.history.push({ t, p: Math.round(p), r, c: 0, l: s.totalLifetime * (0.6 + 0.4 * (p / s.playTime)) });
      p += 60;
    }
    if (k < lens.length - 1) {
      s.installLog.push({ kind: 'reinstall', os: s.osVersion, lifetime: peak * len * 20, seconds: len * 60, firmware: 1 + k, at: FIXED - (s.playTime - p) * 1000 });
    }
  });
  s.stats.bestRate = Math.max(s.stats.bestRate || 0, now);
}

const PREFS = {
  display: { resolution: '1920x1080', mode: 'windowed', uiScale: 150 },
  graphics: { quality: 'high', animations: true, clickPopups: true, uiFps: 10 },
  sound: { master: 70, effects: 80, muted: false },
  gameplay: { numberFormat: 'units', notifications: false, confirmReinstall: true, offlineReport: false },
};

// Opens the real game with a save, logs in and waits for a quiet desktop.
async function openGame(browser, base, save, { viewport, dsf = 1 }) {
  const ctx = await newContext(browser, { viewport, deviceScaleFactor: dsf });
  await ctx.addInitScript(([s, p]) => {
    if (sessionStorage.getItem('steam-seeded')) return;
    localStorage.clear();
    localStorage.setItem('bytetime.save', s);
    localStorage.setItem('bytetime.prefs', p);
    sessionStorage.setItem('steam-seeded', '1');
  }, [JSON.stringify(save), JSON.stringify(PREFS)]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(FIXED);
  await page.goto(`${base}/?debug=1`);
  await page.waitForSelector('#login:not([hidden])');
  await page.evaluate(() => document.fonts.ready);
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=store]');
  await quiet(page);
  return { ctx, page, errors };
}

// Closes dialogs and balloons, clears icon selection and parks the mouse.
async function quiet(page) {
  for (let i = 0; i < 10; i++) {
    const n = await page.locator('.modal-overlay .dialog').count();
    if (!n) break;
    await page.locator('.modal-overlay .dialog .btn').last().click();
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => {
    document.querySelectorAll('.desk-icon.selected, .desk-icon.new').forEach((n) => n.classList.remove('selected', 'new'));
    const b = document.getElementById('balloon');
    if (b) b.hidden = true;
  });
}

async function openApp(page, id) {
  await page.dblclick(`.desk-icon[data-app=${id}]`);
  await page.waitForSelector(`.window[data-app=${id}]`);
}

async function place(page, id, x, y, w, h) {
  await page.evaluate(([id, x, y, w, h]) => {
    const win = document.querySelector(`.window[data-app=${id}]`);
    Object.assign(win.style, { left: x + 'px', top: y + 'px' });
    if (w) win.style.width = w + 'px';
    if (h) win.style.height = h + 'px';
  }, [id, x, y, w, h]);
}

// Brings a window to the front the way a click on it would, even when another window covers its title bar.
async function focus(page, id) {
  await page.evaluate((id) => document.querySelector(`.window[data-app=${id}]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), id);
}

async function closeApp(page, id) {
  await page.click(`.window[data-app=${id}] .tb-close`);
}

// Where the mouse rests for a shot (somewhere on the wallpaper).
async function park(page, x, y) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(250);
}

// Program counts for a player part way through an install.
const APRICOT_PROGRAMS = { textpad: 72, screensaver: 61, mediaplayer: 52, webcrawler: 44, compiler: 33, serverrack: 21, renderfarm: 9, quantumdrive: 3 };
const LATE_PROGRAMS = (os) => {
  const out = { textpad: 160, screensaver: 150, mediaplayer: 140, webcrawler: 128, compiler: 115, serverrack: 104, renderfarm: 92, quantumdrive: 80 };
  const extra = ['cloudsync', 'neuralnet', 'datalake', 'fractalengine', 'hologramserver', 'satelliteuplink', 'fusioncore', 'swarmbots', 'dysonarray',
    'wormholerouter', 'starforge', 'dreamcompiler', 'galaxycluster', 'entropyreverser', 'multiversemirror', 'realitykernel', 'infiniteloop', 'bigbyte'];
  extra.slice(0, os * 2).forEach((id, i) => (out[id] = Math.max(2, 70 - i * 6)));
  return out;
};
const OS_ACH = ['os_baklava', 'os_churro', 'os_dango', 'os_fudge', 'os_gelato', 'os_halva', 'os_icedbun', 'os_jalebi', 'os_kulfi'];
const veteran = (os) => ['reinstall_1', 'reinstall_5', 'reinstall_10', 'firmware_10', 'firmware_100', 'all_1', 'all_25', 'textpad_100', 'screensaver_100',
  'secret_rename', 'secret_clicklogo', 'secret_nightowl', 'secret_speedreinstall', ...OS_ACH.slice(0, os)];

// Just after the last OS Upgrade: older programs rebuilt, the newest not bought yet.
const KULFI_PROGRAMS = { textpad: 60, screensaver: 55, mediaplayer: 50, webcrawler: 45, compiler: 40, serverrack: 35, renderfarm: 30, quantumdrive: 25,
  cloudsync: 30, neuralnet: 28, datalake: 26, fractalengine: 24, hologramserver: 22, satelliteuplink: 20, fusioncore: 18, swarmbots: 16,
  dysonarray: 14, wormholerouter: 12, starforge: 10, dreamcompiler: 8, galaxycluster: 6, entropyreverser: 4, multiversemirror: 2 };
// Late in Dango, a few installs after the last reinstall paid well.
const DANGO_PROGRAMS = { textpad: 260, screensaver: 240, mediaplayer: 225, webcrawler: 210, compiler: 196, serverrack: 182, renderfarm: 170, quantumdrive: 158,
  cloudsync: 140, neuralnet: 128, datalake: 112, fractalengine: 98, hologramserver: 84, satelliteuplink: 70 };
// Kulfi a little while after the upgrade: the newest programs not bought yet.
const KULFI_EARLY = Object.fromEntries(Object.entries(KULFI_PROGRAMS).filter(([id]) => !['entropyreverser', 'multiversemirror', 'galaxycluster'].includes(id)));
const JUNK_FILES = ['old_homework.txt', 'cat_photo (3).bmp', 'screenshot_final_v2.png', 'resume_2003.doc', 'new folder (5).zip']
  .map((name, i) => ({ id: 'junk' + i, name, size: [12, 418, 96, 33, 702][i] }));

// Clicks the PROCESS chip n times, spread over the chip so the "+N" pops land apart.
async function clickProcess(page, n, gap = 25) {
  const b = await page.locator('.window[data-app=processor] [data-k=process]').boundingBox();
  for (let i = 0; i < n; i++) {
    const a = (i * 2.399) % (Math.PI * 2);
    const r = 0.18 + ((i * 7) % 5) * 0.05;
    await page.mouse.click(b.x + b.width * (0.5 + Math.cos(a) * r), b.y + b.height * (0.5 + Math.sin(a) * r));
    if (gap) await page.waitForTimeout(gap);
  }
}

// Spawns a Lucky Packet and holds it still at (x, y) on the desktop for the shot.
async function holdPacket(page, x, y) {
  await page.evaluate(([x, y]) => {
    window.__bytetime.spawnEvent('packet');
    const st = document.createElement('style');
    st.textContent = `.lucky-packet { transform: translate(${x}px, ${y}px) !important; opacity: 1 !important; }`;
    document.head.appendChild(st);
  }, [x, y]);
  await page.waitForTimeout(120);
}

// Starts a Defrag round and fixes red blocks for a while, the way a player would.
async function defragFor(page, ms, step = 150) {
  await page.click('.window[data-app=defrag] [data-k=start]');
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const cell = page.locator('.window[data-app=defrag] .cell.bad').first();
    if (await cell.count()) await cell.dispatchEvent('pointerdown');
    await page.waitForTimeout(step);
  }
}

const SHOTS = [
  {
    // Apricot, second install: the PROCESS chip mid-click with its lamps counting, the
    // Program Store, a fresh Control Center and a Lucky Packet drifting past.
    name: '01-apricot-processor',
    desc: "Apricot, the first OS version: the PROCESS chip mid-click with its binary lamps and +Bytes pops, the Program Store, the Control Center and a Lucky Packet drifting past.",
    save: { lifetime: 3.1e8, bytes: 6.4e7, total: 9.2e8, reinstalls: 1, firmware: 0, firmwareTotal: 2, fw: { overclock: 1 }, upgradeShare: 0.006, unread: 1,
      programs: { textpad: 38, screensaver: 27, mediaplayer: 19, webcrawler: 11, compiler: 4 }, clicks: 2600, playTime: 2.4 * 3600 },
    async run(page) {
      await openApp(page, 'control');
      await place(page, 'processor', 214, 22, 380, 410);
      await place(page, 'store', 612, 14, 480, 318);
      await place(page, 'control', 700, 300, 540, 384);
      await focus(page, 'store');
      await focus(page, 'control');
      await holdPacket(page, 560, 470);
      await focus(page, 'processor');
      // A quick burst (the lamps count it in binary), then two last clicks whose pops show.
      await clickProcess(page, 107, 0);
      await page.waitForTimeout(1000);
      const b = await page.locator('.window[data-app=processor] [data-k=process]').boundingBox();
      await page.mouse.click(b.x + b.width * 0.86, b.y + b.height * 0.5);
      await page.waitForTimeout(170);
      await page.mouse.click(b.x + b.width * 0.14, b.y + b.height * 0.62);
      await page.waitForTimeout(110);
    },
  },
  {
    // Gelato, a long session: the Task Manager's Performance tab over several installs,
    // next to the Program Store with big numbers.
    name: '02-gelato-performance',
    desc: "Gelato: the Task Manager's Performance tab charting output over a long session of reinstalls, next to the Program Store with its late programs.",
    save: { os: 5, lifetime: 7e23, total: 4e25, programs: LATE_PROGRAMS(5), reinstalls: 26, firmware: 4, firmwareTotal: 210, playTime: 58 * 3600,
      keepAch: veteran(5), clicks: 41000, history: { installs: [52, 47, 58, 44, 61, 49, 55, 40] } },
    async run(page) {
      await closeApp(page, 'processor');
      await openApp(page, 'taskmgr');
      await place(page, 'store', 920, 20, 350, 660);
      await place(page, 'taskmgr', 196, 40, 700, 540);
      await page.click('.window[data-app=taskmgr] .set-tab[data-tab=output]');
      await page.click('.window[data-app=taskmgr] [data-range="86400"]');
      await focus(page, 'store');
      await page.evaluate(() => {
        const b = document.querySelector('.window[data-app=store] .window-body');
        b.scrollTop = b.scrollHeight;
      });
      await focus(page, 'taskmgr');
      await park(page, 1240, 660);
    },
  },
  {
    // ByteTime OS Setup after a reinstall, on the Personalize page with the cosmetics shop.
    name: '03-setup-personalize',
    desc: "ByteTime OS Setup after a reinstall, on the Personalize page: color schemes, user pictures and start buttons bought with Firmware.",
    save: { os: 8, lifetime: 4e30, bytes: 1e30, total: 9e31, programs: LATE_PROGRAMS(8), reinstalls: 34, firmware: 9, firmwareTotal: 2400, fw: { overclock: 3, turbo_click: 2, bulk_buy: 1 },
      keepAch: veteran(8), cosmetics: { owned: ['orb:blue', 'av:cat', 'wpx:night', 'clock24', 'snd:soft'] } },
    async run(page) {
      await openApp(page, 'firmware');
      await page.click('[data-k=reinstall]');
      await page.click('.dialog .btn[data-i="0"]');
      await page.waitForSelector('#setup:not([hidden])', { timeout: 15000 });
      await page.click('[data-setup=next]');
      await page.waitForTimeout(200);
      // Buy a wallpaper, then scroll on to the user pictures and start buttons.
      await page.click('#setup [data-cz="wpx:shapes"]');
      await page.waitForTimeout(150);
      await page.click('#setup [data-cz="av:robot"]');
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        // The scrolling box is whichever of the Setup panes overflows.
        const p = [...document.querySelectorAll('#setup .setup-page, #setup .setup-main, #setup .setup-body')].find((n) => n.scrollHeight > n.clientHeight + 4);
        const t = [...document.querySelectorAll('#setup .cz-group-title')].find((n) => n.textContent === 'User pictures');
        if (p && t) p.scrollTop += t.getBoundingClientRect().top - p.getBoundingClientRect().top - 210;
      });
      await park(page, 1240, 700);
    },
  },
  {
    // Dango: the Firmware app with the green banked bar and OS Upgrade ready.
    name: '04-dango-firmware',
    desc: "Dango: the Firmware app with the green banked Firmware bar and OS Upgrade ready for the next version.",
    save: { os: 3, lifetime: 3e23, bytes: 4.1e22, total: 1.9e24, programs: DANGO_PROGRAMS, reinstalls: 19, firmware: 30, firmwareTotal: 1362, upgradeShare: 0.05,
      fw: { overclock: 4, turbo_click: 2, quick_boot: 2, long_sleep: 2, bulk_buy: 1, cheap_licenses: 1 }, keepAch: veteran(3), playTime: 40 * 3600 },
    async run(page) {
      await openApp(page, 'firmware');
      await place(page, 'firmware', 560, 12, 560, 668);
      await place(page, 'processor', 180, 60);
      await focus(page, 'firmware');
      await park(page, 1240, 680);
    },
  },
  {
    // Kulfi, the last version: the start menu, Packet Sorter mid-round and the Music app.
    name: '05-kulfi-late-game',
    desc: "Kulfi, the last version: the start menu, a Packet Sorter round in progress and the Music app playing the Kulfi track.",
    save: { os: 9, lifetime: 9e25, bytes: 6.2e25, total: 9e26, programs: KULFI_EARLY, reinstalls: 41, firmware: 12, firmwareTotal: 120, playTime: 96 * 3600, clicks: 88000,
      stats: { junkDeleted: 900, defragRuns: 90, bestDefrag: 58, sorterRuns: 30, bestSorter: 34 }, keepAch: veteran(9),
      events: ['rename', 'mute', 'clickLogo', 'nightOwl', 'shutdown'], recycle: JUNK_FILES },
    async run(page) {
      await closeApp(page, 'store');
      await closeApp(page, 'processor');
      await openApp(page, 'music');
      await openApp(page, 'sorter');
      await place(page, 'music', 900, 16, 370, 470);
      await place(page, 'sorter', 403, 150, 492, 450);
      await focus(page, 'sorter');
      await page.click('.window[data-app=sorter] [data-k=start]');
      // Sort at a relaxed pace so a few packets queue up on the belt.
      const end = Date.now() + 2900;
      let next = Date.now() + 700;
      while (Date.now() < end) {
        const pk = page.locator('.window[data-app=sorter] .sorter-packet.at-gate').first();
        if (Date.now() >= next && (await pk.count())) {
          const c = await pk.getAttribute('data-color');
          await page.keyboard.press({ red: '1', green: '2', blue: '3' }[c]);
          next = Date.now() + 520;
        }
        await page.waitForTimeout(40);
      }
      await page.click('#start-button');
      await page.hover('.start-item[data-app=sorter]');
      await page.waitForTimeout(200);
    },
  },
  {
    // Baklava, mid-Defrag: red blocks being fixed, the boost growing, Byte Processor beside it.
    name: '06-baklava-defrag',
    desc: 'Baklava: a Defrag round in progress, red blocks turning blue as they are fixed, with the Byte Processor beside it.',
    save: { os: 1, lifetime: 2.2e12, bytes: 5.1e11, total: 6e13, programs: LATE_PROGRAMS(1), reinstalls: 11, firmware: 6, firmwareTotal: 64, fw: { overclock: 2, turbo_click: 1 },
      keepAch: veteran(1), playTime: 9 * 3600, clicks: 16000 },
    async run(page) {
      await closeApp(page, 'store');
      await openApp(page, 'defrag');
      await place(page, 'processor', 150, 60, 380, 420);
      await place(page, 'defrag', 560, 40);
      await focus(page, 'defrag');
      // Stop part way, while red blocks are left (fixing them all ends the round at once).
      await defragFor(page, 1700, 260);
      await park(page, 1240, 690);
    },
  },
  {
    // Fudge: the Achievements app with a badge selected, many unlocked.
    name: '07-fudge-achievements',
    desc: 'Fudge: the Achievements app, with over half the badges unlocked and one picked to show how it was earned.',
    save: { os: 4, lifetime: 6e19, bytes: 2e19, total: 8e20, programs: LATE_PROGRAMS(4), reinstalls: 22, firmware: 8, firmwareTotal: 900,
      fw: { overclock: 4, turbo_click: 3, bulk_buy: 1, quick_boot: 1 }, keepAch: [...veteran(4), 'all_100', 'webcrawler_100', 'mediaplayer_100', 'compiler_100'],
      playTime: 30 * 3600, clicks: 52000, stats: { junkDeleted: 400, defragRuns: 60, bestDefrag: 49, sorterRuns: 18, bestSorter: 31 } },
    async run(page) {
      await closeApp(page, 'store');
      await openApp(page, 'achievements');
      await place(page, 'processor', 120, 70);
      await place(page, 'achievements', 470, 16, 640, 660);
      await focus(page, 'achievements');
      await page.click('.window[data-app=achievements] .ach-badge.got >> nth=6');
      await park(page, 1240, 690);
    },
  },
  {
    // Halva: Mail with a few unread messages and a story mail open, the Recycle Bin filling up.
    name: '08-halva-mail',
    desc: 'Halva: Mail with new messages from the ByteTime OS team, and the Recycle Bin filling up with old files to delete for Bytes.',
    save: { os: 6, lifetime: 3e27, bytes: 9e26, total: 5e28, programs: LATE_PROGRAMS(6), reinstalls: 30, firmware: 5, firmwareTotal: 1500,
      fw: { overclock: 4, turbo_click: 3, bulk_buy: 1 }, keepAch: veteran(6), playTime: 52 * 3600, unread: 3, recycle: JUNK_FILES },
    async run(page) {
      await closeApp(page, 'store');
      await closeApp(page, 'processor');
      await openApp(page, 'mail');
      await openApp(page, 'recycle');
      await place(page, 'recycle', 900, 290, 380, 330);
      await place(page, 'mail', 150, 30, 720, 520);
      await focus(page, 'mail');
      await page.evaluate(() => {
        const items = [...document.querySelectorAll('.window[data-app=mail] .mail-item')].filter((n) => !n.dataset.id.startsWith('ach:'));
        (items.find((n) => !n.classList.contains('unread')) || items[0])?.click();
      });
      await park(page, 1240, 690);
    },
  },
  {
    // Churro: Biscuit the cat sitting on the ByteTime Update window, two of today's three
    // goals done, and her purr boost showing on the Byte Processor.
    name: '09-churro-biscuit-update',
    desc: "Churro: Biscuit, the cat from next door, sitting on top of the ByteTime Update app with two of today's three goals done, and her purr boost on the Byte Processor.",
    save: { os: 2, lifetime: 4.4e15, bytes: 9e14, total: 3e17, programs: LATE_PROGRAMS(2), reinstalls: 14, firmware: 7, firmwareTotal: 150, fw: { overclock: 3, turbo_click: 1 },
      keepAch: veteran(2), playTime: 16 * 3600, clicks: 21000, stats: { biscuitVisits: 6, biscuitPets: 5, dailyDone: 4 } },
    async run(page) {
      await closeApp(page, 'store');
      // Today's goals: two done, one most of the way; four wallpaper pieces and a 4 day streak.
      await page.evaluate(() => {
        const s = window.__bytetime.state;
        const G = window.__bytetime.game;
        G.dailyRefresh(s, G.dayKey());
        s.daily.goals.forEach((g, i) => (g.base -= i < 2 ? g.target : Math.round(g.target * 0.7)));
        if (s.daily.goals.some((g) => g.id === 'defragBest')) s.daily.best = 99;
        Object.assign(s.daily, { pieces: 4, streak: 4, lastClaimed: G.prevDayKey(G.dayKey()) });
        G.petBiscuit(s);
      });
      await openApp(page, 'update');
      await place(page, 'processor', 168, 60, 380, 420);
      await place(page, 'update', 610, 150, 540, 404);
      await focus(page, 'update');
      await page.waitForTimeout(1200);
      // She sits on the window in front; a fixed draw keeps her in the same place every run.
      await page.evaluate(() => {
        const r = Math.random;
        Math.random = () => 0.42;
        window.__bytetime.spawnBiscuit();
        Math.random = r;
        document.querySelectorAll('.desk-icon.selected, .desk-icon.new').forEach((n) => n.classList.remove('selected', 'new'));
      });
      await page.waitForTimeout(900);
      await park(page, 1240, 690);
    },
  },
  {
    // Iced Bun: challenge installs in the Firmware app, Offline Control running and two
    // done, the Control Center showing it is offline, and the Task Manager's Hall of Fame.
    name: '10-icedbun-challenges',
    desc: 'Iced Bun: challenge installs in the Firmware app with Offline Control running (the Control Center says it is offline) and two finished, next to the Task Manager\'s Hall of Fame.',
    save: { os: 7, lifetime: 6e27, bytes: 1.4e27, total: 2e30, programs: LATE_PROGRAMS(7), reinstalls: 37, firmware: 11, firmwareTotal: 2100, upgradeShare: 0,
      fw: { overclock: 4, turbo_click: 3, bulk_buy: 1, quick_boot: 2 }, keepAch: veteran(7), playTime: 70 * 3600, clicks: 76000,
      stats: { bestSorter: 41, sorterRuns: 26, bestDefrag: 63, defragRuns: 80 } },
    async run(page) {
      await closeApp(page, 'store');
      await closeApp(page, 'processor');
      await page.evaluate(() => {
        const s = window.__bytetime.state;
        const G = window.__bytetime.game;
        const gain = G.firmwareGain(s);
        Object.assign(s.challenge, { active: 'offline', goal: Math.max(gain + 1, Math.round(gain / 0.62)), startedAt: s.playTime - 11 * 60, done: ['unplugged', 'newest'] });
      });
      await openApp(page, 'firmware');
      await openApp(page, 'taskmgr');
      await openApp(page, 'control');
      await place(page, 'taskmgr', 168, 30, 540, 226);
      await place(page, 'control', 168, 274, 540, 406);
      await place(page, 'firmware', 730, 12, 540, 668);
      await page.click('.window[data-app=taskmgr] .set-tab[data-tab=fame]');
      await focus(page, 'control');
      await focus(page, 'taskmgr');
      await focus(page, 'firmware');
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        const b = document.querySelector('.window[data-app=firmware] .window-body');
        const t = document.querySelector('.window[data-app=firmware] [data-k=chal]');
        b.scrollTop += t.getBoundingClientRect().top - b.getBoundingClientRect().top - 8;
      });
      await park(page, 1240, 690);
    },
  },
];

async function makeScreenshots(browser, base, K) {
  fs.mkdirSync(DIRS.screens, { recursive: true });
  const css = { width: Math.round(1920 / UI_SCALE), height: Math.round(1080 / UI_SCALE) };
  const only = PARTS.filter((p) => /^\d\d$/.test(p));
  const keep = new Set();
  for (const shot of SHOTS) {
    const file = `${shot.name}.png`;
    keep.add(file);
    if (only.length && !only.includes(shot.name.slice(0, 2))) continue;
    const { ctx, page, errors } = await openGame(browser, base, buildSave(K, shot.save), { viewport: css, dsf: UI_SCALE });
    await shot.run(page);
    await page.screenshot({ path: path.join(DIRS.screens, file) });
    if (shot.after) await shot.after(page);
    if (errors.length) console.warn(`  page errors in ${shot.name}: ${errors.join(' | ')}`);
    await ctx.close();
    console.log(`wrote steam/screenshots/${file}`);
  }
  if (!only.length) for (const f of fs.readdirSync(DIRS.screens)) if (!keep.has(f)) fs.unlinkSync(path.join(DIRS.screens, f));
}

// ---------------------------------------------------------------- store capsules and library art
// The wordmark: bold white "Byte" and an apricot "Time", like "ByteTime OS" on the boot
// screen, with a dark outline so it reads on any background.
const BRAND_CSS = `
  .sb { position: absolute; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 99999; }
  .sb-in { display: flex; align-items: center; }
  .sb.sb-col .sb-in { flex-direction: column; }
  .sb-glow { position: absolute; inset: 0; background: radial-gradient(closest-side, rgba(8, 24, 70, var(--glow, .42)), rgba(8, 24, 70, 0)); }
  .sb-logo { position: relative; flex: 0 0 auto; filter: drop-shadow(0 calc(var(--fs) * .06) calc(var(--fs) * .08) rgba(0, 0, 0, .45)); }
  .sb-logo svg { width: 100%; height: 100%; display: block; }
  .sb-word { position: relative; font-family: 'Noto Sans', sans-serif; font-weight: 700; font-size: var(--fs); line-height: 1.05; letter-spacing: -.01em;
    white-space: nowrap; color: #fff; -webkit-text-stroke: calc(var(--fs) * .1) #0d2560; paint-order: stroke fill;
    filter: drop-shadow(0 calc(var(--fs) * .05) calc(var(--fs) * .05) rgba(0, 0, 0, .5)); }
  .sb-word b { color: #ffad4d; font-weight: 700; }`;

function brandHtml(logo, { x, y, w, h, logoPx, fontPx, dir = 'row', gap, glow = 0.42 }) {
  gap = gap ?? Math.round(fontPx * (dir === 'row' ? 0.22 : 0.08));
  return `<div class="sb sb-${dir}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;--fs:${fontPx}px;--glow:${glow}">
    ${glow ? '<div class="sb-glow"></div>' : ''}
    <div class="sb-in" style="gap:${gap}px"><div class="sb-logo" style="width:${logoPx}px;height:${logoPx}px">${logo}</div>
    <div class="sb-word">Byte<b>Time</b></div></div></div>`;
}

// Desktop scene capsules: the real game desktop, scaled with CSS, with the wordmark on top.
// win: [appId, x, y, width, height] in desktop pixels before scaling.
const SCENES = {
  header_capsule: {
    k: 0.66, icons: false,
    // The Byte Processor in front and whole, the Program Store peeking out behind it.
    win: [['store', 868, 28, 470, 470], ['processor', 1000, 176, 380, 410]], focus: 'processor',
    brand: { x: 10, y: 20, w: 560, h: 370, logoPx: 150, fontPx: 100, dir: 'col' },
  },
  small_capsule: {
    k: 0.5, icons: false,
    win: [], focus: null,
    brand: { x: 0, y: 4, w: 462, h: 150, logoPx: 98, fontPx: 66, dir: 'row', glow: 0.3 },
  },
  main_capsule: {
    k: 0.92, icons: false,
    win: [['store', 750, 44, 470, 470], ['processor', 910, 236, 380, 420]], focus: 'processor',
    brand: { x: 10, y: 70, w: 700, h: 520, logoPx: 230, fontPx: 132, dir: 'col' },
  },
  vertical_capsule: {
    // Tall capsules keep the left of the wallpaper, so the apricot branch stays clear of the name.
    k: 0.86, icons: false, wp: 'xMinYMid slice',
    win: [['processor', 60, 500, 380, 400], ['store', 330, 560, 470, 470]], focus: 'store',
    brand: { x: 0, y: 20, w: 748, h: 400, logoPx: 190, fontPx: 128, dir: 'col' },
  },
  library_capsule: {
    k: 0.72, icons: false, wp: 'xMinYMid slice',
    win: [['processor', 50, 560, 380, 400], ['store', 330, 650, 470, 470]], focus: 'store',
    brand: { x: 0, y: 40, w: 600, h: 400, logoPx: 170, fontPx: 104, dir: 'col' },
  },
};
SCENES.library_header = SCENES.header_capsule;

// The OS version the store capsules and library art show (owner's choice: lead the store
// with a later version than Apricot, so the first look is less like a real OS). The game
// itself still starts in Apricot. STORE_OS=<n> overrides it for trying others.
const STORE_OS = Number(process.env.STORE_OS ?? 5);
const CAPSULE_SAVE = STORE_OS
  ? { os: STORE_OS, lifetime: 7e23, bytes: 2.4e23, total: 4e25, programs: LATE_PROGRAMS(STORE_OS), reinstalls: 26, firmware: 4, firmwareTotal: 210, fw: { bulk_buy: 1 }, unread: 2, keepAch: veteran(STORE_OS) }
  : { lifetime: 9.6e9, bytes: 3.1e9, total: 3.4e10, programs: APRICOT_PROGRAMS, reinstalls: 3, firmware: 1, firmwareTotal: 14, fw: { bulk_buy: 1 }, unread: 2 };

async function sceneCapsule(browser, base, K, name) {
  const [W, H] = CAPSULES[name];
  const sc = SCENES[name];
  const { ctx, page, errors } = await openGame(browser, base, buildSave(K, CAPSULE_SAVE), { viewport: { width: W, height: H }, dsf: 1 });
  const sw = Math.round(W / sc.k);
  const sh = sc.sh || Math.round(H / sc.k);
  const dy = Math.round(H - sh * sc.k);
  await page.evaluate(([sw, sh, k, icons, dy]) => {
    const st = document.createElement('style');
    st.textContent = `#desktop { inset: auto; left: 0; top: 0; width: ${sw}px; height: ${sh}px; transform: translateY(${dy}px) scale(${k}); transform-origin: 0 0; }
      ${icons ? '' : '.desktop-icons { display: none; }'} .windows > .window::after { display: none; }`;
    document.head.appendChild(st);
  }, [sw, sh, sc.k, sc.icons, dy]);
  if (sc.wp) await page.evaluate((v) => document.querySelector('#desktop-wallpaper svg').setAttribute('preserveAspectRatio', v), sc.wp);
  // Only the windows the scene asks for.
  const ids = sc.win.map((w) => w[0]);
  for (const id of ['processor', 'store']) if (!ids.includes(id)) await page.evaluate((id) => document.querySelector(`.window[data-app=${id}] .tb-close`).click(), id);
  for (const [id, x, y, w, h] of sc.win) await place(page, id, x, y, w, h);
  // Stack the windows in the order listed, then give the last word to sc.focus.
  for (const [id] of sc.win) await focus(page, id);
  if (sc.focus) await focus(page, sc.focus);
  await page.evaluate(([css, html]) => {
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    document.body.insertAdjacentHTML('beforeend', html);
  }, [BRAND_CSS, brandHtml(K.THEMES[0].logo, sc.brand)]);
  await page.mouse.move(W - 2, 2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(DIRS.store, `${name}.png`) });
  if (errors.length) console.warn(`  page errors in ${name}: ${errors.join(' | ')}`);
  await ctx.close();
}

// Pages made from the game's art alone: the transparent logo, the hero and the page background.
function artPage(K, body, css = '') {
  return `<!doctype html><html><head>${HEAD}<style>html, body { margin: 0; background: transparent; overflow: hidden; } ${BRAND_CSS} ${css}</style></head>
<body><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${K.iconDefs}${K.THEMES.map((t) => t.defs || '').join('')}</defs></svg>${body}</body></html>`;
}

function libraryLogoPage(K) {
  return artPage(K, brandHtml(K.THEMES[0].logo, { x: 0, y: 0, w: 1280, h: 720, logoPx: 270, fontPx: 176, dir: 'row', glow: 0 }));
}

// Wide key art with no text or logo: the store version's wallpaper with the game's app and
// program icons drifting up like bubbles on the right.
function heroPage(K) {
  const wp = K.THEMES[STORE_OS].wallpaper();
  const I = K.ICONS;
  // [icon, left, top, size]. The bubbles rise from the lower right and stay below the
  // apricot branch (it fills the top of the picture from about x 2150 to 3460).
  const items = [
    [I.processor, 2740, 500, 320], [I.store, 3170, 470, 220], [I.achievements, 3450, 650, 200], [I.mail, 2450, 470, 170],
    [I.defrag, 3150, 770, 180], [I.firmware, 2290, 700, 160], [K.programIcon(2), 3610, 370, 140], [K.programIcon(3), 2540, 890, 140],
    [K.programIcon(5), 3380, 980, 130], [K.programIcon(0), 2110, 470, 120], [K.programIcon(1), 3660, 930, 120], [K.programIcon(7), 2060, 940, 100],
    [I.sorter, 2850, 930, 150],
  ];

  const bubbles = items.map(([svg, x, y, s]) => `<div class="hb" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px">
    <div class="hbi" style="width:${Math.round(s * 0.66)}px;height:${Math.round(s * 0.66)}px">${svg}</div></div>`).join('');
  return artPage(K, `<div class="hero"><div class="hwp">${wp}</div>${bubbles}</div>`, `
    .hero { position: absolute; left: 0; top: 0; width: 3840px; height: 1240px; overflow: hidden; }
    .hwp, .hwp svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .hb { position: absolute; display: flex; align-items: center; justify-content: center; border-radius: 50%;
      background: radial-gradient(circle at 35% 28%, rgba(255,255,255,.85), rgba(255,255,255,.35) 45%, rgba(255,255,255,.12) 70%);
      box-shadow: inset 0 0 0 3px rgba(255,255,255,.7), 0 18px 30px rgba(20,50,110,.28); }
    .hbi { filter: drop-shadow(0 6px 6px rgba(0,0,0,.3)); }
    .hbi svg { width: 100%; height: 100%; display: block; }`);
}

// Page background: all ten OS version wallpapers in slanted strips, dimmed so the store
// text stays readable on top.
function backgroundPage(K, W, H) {
  const n = K.THEMES.length;
  const slant = 160;
  const strip = (W + slant) / n;
  const strips = K.THEMES.map((t, i) => {
    // Strip i runs from i * strip at the top to i * strip - slant at the bottom (page pixels);
    // the layer is shifted left by slant, so add it back.
    const x0 = i * strip + slant;
    const clip = `polygon(${x0}px 0, ${x0 + strip + 1}px 0, ${x0 + strip + 1 - slant}px 100%, ${x0 - slant}px 100%)`;
    return `<div class="bgs" style="clip-path:${clip}">${t.wallpaper()}</div>`;
  }).join('');
  return artPage(K, `<div class="bg" style="width:${W}px;height:${H}px">${strips}<div class="bgdim"></div></div>`, `
    .bg { position: absolute; left: 0; top: 0; overflow: hidden; background: #10182a; }
    .bgs { position: absolute; left: -${slant}px; top: 0; width: ${W + slant * 2}px; height: 100%; }
    .bgs svg { width: 100%; height: 100%; display: block; }
    .bgdim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12, 20, 40, .5), rgba(12, 20, 40, .68)); }`);
}

async function artCapsule(browser, base, name, html, transparent = false) {
  const [W, H] = CAPSULES[name];
  PAGES.set(`${name}.html`, html);
  const ctx = await newContext(browser, { viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${base}/__steam/${name}.html`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(DIRS.store, `${name}.png`), omitBackground: transparent });
  await ctx.close();
}

async function makeStoreArt(browser, base, K) {
  fs.mkdirSync(DIRS.store, { recursive: true });
  const only = PARTS.filter((p) => CAPSULES[p]);
  const pick = (n) => !only.length || only.includes(n);
  for (const name of Object.keys(CAPSULES)) {
    if (!pick(name)) continue;
    if (SCENES[name]) await sceneCapsule(browser, base, K, name);
    else if (name === 'library_logo') await artCapsule(browser, base, name, libraryLogoPage(K), true);
    else if (name === 'library_hero') await artCapsule(browser, base, name, heroPage(K));
    else if (name === 'page_background') await artCapsule(browser, base, name, backgroundPage(K, ...CAPSULES[name]));
    console.log(`wrote steam/store/${name}.png (${CAPSULES[name].join('x')})`);
  }
}

// ---------------------------------------------------------------- store-text.md and README-assets.md
// Words the store text must not use: real product names, and dashes other than hyphens.
const BANNED = [/\bwindows?\b/i, /\bXP\b/, /microsoft/i, /cookie clicker/i, /[\u2013\u2014]/, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u];

function storeText(K) {
  const ach = K.ACHIEVEMENTS.length;
  const secret = K.ACHIEVEMENTS.filter((a) => a.hidden).length;
  const progs = K.PROGRAMS.length;
  const versions = K.THEMES.map((t) => t.name);
  const short = `ByteTime is an idle game set on the desktop of ByteTime OS, a made-up operating system from the early 2000s. ` +
    `Click to process data, buy programs that keep working while you are away, unlock new apps, and reinstall your way up through ${versions.length} OS versions named after sweets.`;
  if (short.length > 300) throw new Error(`short description is ${short.length} characters`);
  const about = [
    `ByteTime OS, version ${versions[0]}, starts you with a PROCESS button and no Bytes. Click it to make some. Ten Bytes buys a Text Pad, which makes Bytes without you. After that the numbers go from bytes to kilobytes to megabytes, and they keep going all the way to quettabytes, the biggest unit there is.`,
    `The whole game is a desktop, with a taskbar, a start menu and icons you double-click. New apps show up on it as you process more data. The Program Store has ${progs} programs, from a Text Pad up to a Dyson Array (it wraps a star in solar panels to run one spreadsheet). Control Center sells upgrades. Mail brings notes from ByteTime Support, the neighbors and the OS team. Task Manager shows where your Bytes come from. The Recycle Bin collects old files you can delete for Bytes. Defrag and Packet Sorter are short mini-games that pay a speed boost or a pile of Bytes.`,
    `When an install slows down, reinstall it. You lose your Bytes and programs and get Firmware, which makes every later install faster. Earn enough Firmware and you can upgrade the OS itself. There are ${versions.length} versions, ${versions[0]} to ${versions[versions.length - 1]}. Each one has its own theme, wallpaper and logo, adds two programs, and gives x3 to everything you make.`,
    `After each reinstall, ByteTime OS Setup lets you spend Firmware on permanent upgrades, or on cosmetics such as wallpapers, user pictures, start button colors and sound packs. Cosmetics do not change your numbers, and you keep them through every OS Upgrade.`,
    `Programs keep working while the game is closed, for up to 8 hours at first.`,
  ];
  const words = about.join(' ').split(/\s+/).length;
  if (words < 200 || words > 300) throw new Error(`About this game is ${words} words`);
  const features = [
    `${progs} programs that make Bytes on their own, each with its own upgrades`,
    `Sizes in real units, from bytes up to quettabytes and past them`,
    `${versions.length} OS versions to reach: ${versions.join(', ')}`,
    `Each version has its own theme, wallpaper and logo, all drawn for the game`,
    `Two kinds of reset: Reinstall for Firmware, then OS Upgrade for a permanent x3`,
    `Desktop apps that unlock as you play: Program Store, Control Center, Mail, Task Manager, Recycle Bin, Defrag, Packet Sorter, Firmware and Achievements`,
    `Task Manager: each program's share of your output, a Performance chart over the last 10 minutes, hour or day, a bar for every past install, and records`,
    `Lucky Packets that drift across the desktop and joke pop-up ads with a real prize button, for a burst of Bytes or a short boost (they can be turned off)`,
    `A Music app with ${versions.length} original tracks, one for each OS version, played on a sound chip that upgrades with the OS, from 8-bit to the full sound (or pick one in Settings), with sound effects on the same chip`,
    `A quiet PC fan and drive hum that get busier as your output grows, and can be turned down or off`,
    `${ach} achievements in ${Object.keys(K.ACHIEVEMENT_CATEGORIES).length} categories, ${secret} of them secret. Each one makes your programs 1% faster and arrives with its own email`,
    `Mail from five regulars: ByteTime Support, Dot next door, Gus the network admin, Pip from the OS team and Rex across the street`,
    `Two mini-games: Defrag (20 seconds, for a timed speed boost) and Packet Sorter (30 seconds, for Bytes)`,
    `Offline progress, so your programs keep working while the game is closed`,
    `Biscuit, the cat from next door, who drops by to sit on top of your apps and purrs for a short boost when you pet her`,
    `A daily ByteTime Update with three small goals, a big boost when you finish them, and wallpaper pieces to collect`,
    `Challenge installs from Fudge on: reinstall under one rule, such as no clicking or no upgrades, for a lasting bonus`,
    `A Hall of Fame with your best Packet Sorter score, Defrag run and time to Kulfi`,
    `Cosmetics bought with Firmware during Setup: wallpapers, solid colors, user pictures, start button colors, sound packs, a 24-hour clock, large icons and a screensaver`,
    `Sound effects made in code, original art drawn in code`,
    `Display options for UI scale, resolution and full screen, plus texture quality and number format settings`,
    `Full controller support with an on-screen cursor, and Steam Deck defaults (full screen at 125% UI scale)`,
    `Up to 4 accounts on one PC, each with its own save, name and picture`,
    `Accessibility options: color vision modes, larger text and reduced flashing`,
    `Automatic saves with backups, and save export and import`,
  ];
  const tags = ['Incremental', 'Idle', 'Clicker', 'Casual', 'Simulation', 'Retro', 'Relaxing', 'Cute', 'Funny', 'Singleplayer', '2D', 'Indie', 'Management', 'Colorful'];
  const md = `# ByteTime: store page draft

All text below is a draft for the owner to review before pasting into Steamworks.
Counts come from the game data and are filled in by \`node tests/steam-assets.js text\`.

## Game name

ByteTime

## Short description

(${short.length} of 300 characters)

${short}

## About this game

(${words} words)

${about.join('\n\n')}

## Features

${features.map((f) => `- ${f}`).join('\n')}

## Suggested tags

${tags.join(', ')}

## Notes for the owner

- Steam Achievements and Steam Cloud are wired up in the game. Once they work in a real
  Steam build, consider adding "Steam Achievements", "Steam Cloud" and "Full Controller
  Support" to the features list and ticking them in the Steamworks store settings.
- Please run the trademark check on the name ByteTime (see PLAN.md) before the page goes live.
`;
  return md;
}

function readmeAssets(K, docsNote) {
  const rows = Object.entries(CAPSULES).map(([name, [w, h]]) => `| ${name.replace(/_/g, ' ')} | \`store/${name}.png\` | ${w} x ${h} |`).join('\n');
  return `# ByteTime: Steam assets

Everything in this folder is made by \`node tests/steam-assets.js\` from the game's own code,
CSS, fonts and art. There are no real OS logos, wallpapers or trademarks in any image.
Run it again after changing the art or the achievement list.

\`\`\`
node tests/steam-assets.js                  # everything
node tests/steam-assets.js store            # capsules and library art
node tests/steam-assets.js screens          # all screenshots (or a number: 03)
node tests/steam-assets.js icons data       # achievement icons, achievements.json and .csv
node tests/steam-assets.js text             # store-text.md and this file
node tests/steam-assets.js screens --ui-scale=100   # screenshots at 100% UI scale
\`\`\`

## Sizes and where they come from

${docsNote}

| Asset | File | Pixels |
| --- | --- | --- |
${rows}
| screenshots | \`screenshots/*.png\` | 1920 x 1080 |
| achievement icons | \`achievements/<id>.jpg\`, \`achievements/<id>_locked.jpg\` | 256 x 256 |
| community icon | \`icons/community_icon.jpg\` | 184 x 184 |
| client icon | \`icons/client_icon.ico\` | 16 to 256 |
| trailer | \`trailer/bytetime-trailer.mp4\` | 1920 x 1080, 30 fps |

Before uploading, compare these sizes with the current Steamworks pages "Store Graphical
Assets" and "Library Assets". If Valve has changed a size, change \`CAPSULES\` at the top
of the script and run it again.

## Store and library art

- Capsules show the real game desktop in ${K.THEMES[STORE_OS].name} (STORE_OS in the script; the owner
  chose to lead the store with a later version than Apricot, so the first look is less like a
  real OS), with the Byte Processor and Program Store, and the ByteTime wordmark and the
  apricot app logo on top. The wide capsules put the Byte Processor in front; the tall ones
  keep the left of the wallpaper so the name sits on clear sky. They are rendered at the exact
  size with device scale factor 1, using \`src/css/*.css\` and the bundled Noto Sans.
- \`library_hero.png\` has no text and no logo, as Steam asks. It is the ${K.THEMES[STORE_OS].name} wallpaper
  with the game's app and program icons floating in bubbles on the right.
- \`library_logo.png\` is a transparent PNG with only the logo and the wordmark.
- \`page_background.png\` shows all ${K.THEMES.length} OS version wallpapers in slanted strips, dimmed so
  store text reads well on top of it.
- \`library_header.png\` is the same picture as \`header_capsule.png\`.

## Screenshots

${SHOTS.length} gameplay screenshots, 1920 x 1080. They are real play states built from saves made with
the game's own rules, so every number, unlock and email is one the game would show.
They use the in-game UI scale of 150% on a 1920 x 1080 screen (a 1280 x 720 page at device
scale 1.5), which is how the game looks in full screen at that setting and keeps text
readable in the store. \`--ui-scale=100\` renders a 1920 x 1080 page at scale 1 instead.

${SHOTS.map((s) => `- \`screenshots/${s.name}.png\`: ${s.desc}`).join('\n')}

## Icons and trailer

- \`icons/community_icon.jpg\` (184 x 184 JPG, the apricot logo on title bar blue) and
  \`icons/client_icon.ico\` (16, 24, 32, 48, 64, 128 and 256 px) go in Steamworks, Library
  Assets. The same .ico is the exe icon (\`build/icon.ico\`). Each size is drawn
  from the logo SVG, not scaled down. Make them again with \`node tests/make-icon.js\`.
- \`trailer/bytetime-trailer.mp4\` is 30 s of real gameplay with the game's own music,
  H.264 at about 6 Mbps (two-pass, 10 Mbps target) and AAC 192 kbps. Steam asks for a
  high bitrate source of 5 Mbps or more. Make it again with \`node tests/trailer.js\`.

## Achievements

- \`achievements.json\` and \`achievements.csv\` list all ${K.ACHIEVEMENTS.length} achievements with the columns
  apiName, displayName, description, hidden, icon and iconLocked.
- apiName is the achievement id in upper case (for example \`BYTES_1KB\`). The game calls
  Steam with exactly these names, so enter them in Steamworks as they are.
- Icons are 256 x 256 JPG. Each one is the in-game badge as a glossy medal: the same
  ribbon tails, category color and white category mark as the Achievements app (the mark
  is read from \`badgeIcon()\` in \`src/js/icons.js\`). A corner picture shows what the
  achievement is about (the program, app or OS version logo) and a label shows the amount
  or the version name. The locked icon is the same in gray. Secret achievements show a
  question mark when locked, and their real picture once earned.
- Mark the ${K.ACHIEVEMENTS.filter((a) => a.hidden).length} achievements with hidden = true as Hidden in Steamworks.
`;
}

function writeText(K, docsNote) {
  const store = storeText(K);
  const readme = readmeAssets(K, docsNote);
  for (const [name, text] of [['store-text.md', store], ['README-assets.md', readme]]) {
    for (const re of BANNED) if (re.test(text)) throw new Error(`${name} contains a banned word or character: ${re}`);
    fs.writeFileSync(path.join(OUT, name), text);
    console.log(`wrote steam/${name}`);
  }
}

const DOCS_NOTE = `Valve's Steamworks documentation (partner.steamgames.com) could not be reached from the
machine that made these files, so the sizes below are the ones given in the asset brief,
which match Valve's published sizes as of 2024 and 2025. Check them against the live
docs before uploading.`;

// ---------------------------------------------------------------- main
// The game's own data and rules, loaded in Node (also used by tests/trailer.js).
async function loadKit() {
  const { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES } = await imp('achievements-data.js');
  const { THEMES } = await imp('themes.js');
  const { PROGRAMS, UPGRADES } = await imp('data.js');
  const G = await imp('game.js');
  const icons = await imp('icons.js');
  // The shared icon gradients, collected by giving icons.js a tiny stand-in document.
  let iconDefs = '';
  global.document = { createElementNS: () => ({ setAttribute() {}, style: {}, set innerHTML(v) { iconDefs = v; } }), body: { prepend() {} } };
  icons.installIconDefs();
  delete global.document;
  iconDefs = iconDefs.replace(/^<defs>|<\/defs>$/g, '');
  return { G, ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES, UPGRADES, PROGRAMS, THEMES, ICONS: icons.ICONS, programIcon: icons.programIcon, iconDefs };
}

async function main() {
  const K = await loadKit();
  const { ACHIEVEMENTS, PROGRAMS, THEMES } = K;
  fs.mkdirSync(OUT, { recursive: true });
  if (want('data')) writeAchievementData(ACHIEVEMENTS);
  if (want('text')) writeText(K, DOCS_NOTE);
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    if (want('icons')) await makeAchievementIcons(browser, base, ACHIEVEMENTS, PROGRAMS, THEMES);
    if (want('store') || PARTS.some((p) => CAPSULES[p])) await makeStoreArt(browser, base, K);
    if (want('screens') || PARTS.some((p) => /^\d\d$/.test(p))) await makeScreenshots(browser, base, K);
  } finally {
    await browser.close();
    server.close();
  }
}

module.exports = {
  loadKit, buildSave, openGame, quiet, openApp, place, focus, closeApp, park, newContext, PAGES, PREFS, HEAD, FIXED, DAY,
  APRICOT_PROGRAMS, LATE_PROGRAMS, KULFI_PROGRAMS, OS_ACH, veteran, JUNK_FILES, BRAND_CSS, brandHtml, artPage, backgroundPage, STORE_OS,
};

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
