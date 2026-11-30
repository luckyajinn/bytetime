// Theme preview: renders a sample of the ByteTime OS shell for every theme in
// src/js/themes.js and saves screenshots to tests/screens/theme-<id>.png (High quality)
// and tests/screens/theme-<id>-low.png (Low quality).
// It also checks that every theme has every :root variable and reports weak contrast.
// Run with: node tests/theme-preview.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SHELL_CSS = path.join(ROOT, 'src/css/shell.css');
const APPS_CSS = path.join(ROOT, 'src/css/apps.css');
const SCREENS = path.join(__dirname, 'screens');

function rootVars() {
  const css = fs.readFileSync(SHELL_CSS, 'utf8');
  const block = css.match(/:root\s*\{([\s\S]*?)\}/)[1];
  return [...block.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]).filter((v) => v !== '--font');
}

// WCAG contrast ratio between two hex colors.
function lum(hex) {
  const v = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Pairs of [foreground, background, minimum ratio]. '#fff' means white text.
const CHECKS = [
  ['#ffffff', '--title-b', 3.5], ['#ffffff', '--title-c', 4.5],
  ['#ffffff', '--taskbar-b', 3.5], ['#ffffff', '--start-b', 3.5], ['#ffffff', '--start-c', 4.5],
  ['#ffffff', '--task-b', 3.5], ['#ffffff', '--task-active-a', 4.5], ['#ffffff', '--tray-b', 3.5],
  ['#ffffff', '--select', 4.5], ['#ffffff', '--menu-head-b', 3.5], ['#ffffff', '--menu-foot-b', 3.5],
  ['#e9eef8', '--title-inactive-b', 2.0],
  ['--text', '--body', 7], ['--text', '--face', 7], ['--muted', '--body', 4.5], ['--muted', '--face', 4.2],
  ['--accent-dark', '--body', 3.9], ['--link', '--body', 4.5],
  ['--side-text', '--side-bg', 7], ['--side-muted', '--side-bg', 4.5],
];

function validate(themes, names) {
  const problems = [];
  const warnings = [];
  if (themes.length !== 10) problems.push(`expected 10 themes, got ${themes.length}`);
  for (const t of themes) {
    const keys = Object.keys(t.vars);
    for (const k of names) if (!(k in t.vars)) problems.push(`${t.id}: missing ${k}`);
    for (const k of keys) if (!names.includes(k)) problems.push(`${t.id}: unknown var ${k}`);
    for (const [k, v] of Object.entries(t.vars)) if (!/^#[0-9a-f]{6}$/i.test(v)) problems.push(`${t.id}: ${k} is not a 6 digit hex color`);
    if (/<defs/i.test(t.logo)) problems.push(`${t.id}: logo must not contain <defs>`);
    for (const m of (t.defs || '').matchAll(/id="([^"]+)"/g)) if (!m[1].startsWith(`logo-${t.id}-`)) problems.push(`${t.id}: defs id ${m[1]} has the wrong prefix`);
    for (const m of t.logo.matchAll(/url\(#([^)]+)\)/g)) if (!(t.defs || '').includes(`id="${m[1]}"`)) problems.push(`${t.id}: logo uses undefined gradient ${m[1]}`);
    const wp = t.wallpaper();
    for (const m of wp.matchAll(/id="([^"]+)"/g)) if (!m[1].startsWith(`wp-${t.id}-`)) problems.push(`${t.id}: wallpaper id ${m[1]} has the wrong prefix`);
    if (/feGaussianBlur|<filter/i.test(wp)) problems.push(`${t.id}: wallpaper uses a filter`);
    const kb = Buffer.byteLength(wp) / 1024;
    if (kb > 6.5) warnings.push(`${t.id}: wallpaper is ${kb.toFixed(1)} KB`);
    for (const [fg, bg, min] of CHECKS) {
      const a = fg.startsWith('--') ? t.vars[fg] : fg;
      const b = t.vars[bg];
      const r = contrast(a, b);
      if (r < min) warnings.push(`${t.id}: ${fg} on ${bg} contrast ${r.toFixed(2)} (want ${min})`);
    }
    console.log(`${t.id.padEnd(8)} wallpaper ${kb.toFixed(1)} KB, logo ${(Buffer.byteLength(t.logo) / 1024).toFixed(1)} KB`);
  }
  return { problems, warnings };
}

// Collect the shared icon gradients from icons.js by giving it a tiny fake document.
async function iconKit() {
  const mod = await import(pathToFileURL(path.join(ROOT, 'src/js/icons.js')).href);
  let defs = '';
  const saved = global.document;
  try {
    global.document = {
      createElementNS: () => ({ setAttribute() {}, style: {}, set innerHTML(v) { defs = v; } }),
      body: { prepend() {} },
    };
    mod.installIconDefs?.();
  } catch (e) {
    defs = '';
  } finally {
    if (saved === undefined) delete global.document; else global.document = saved;
  }
  return { ICONS: mod.ICONS, defs };
}

function page(theme, kit, low) {
  const I = kit.ICONS;
  const vars = Object.entries(theme.vars).map(([k, v]) => `${k}: ${v};`).join(' ');
  const item = (icon, name, hint) => `<button class="start-item"><span class="start-item-icon">${I[icon] || ''}</span><span class="start-item-text"><span class="start-item-name">${name}</span>${hint ? `<span class="start-item-hint">${hint}</span>` : ''}</span></button>`;
  const winButtons = `<div class="title-buttons">
      <button class="tb-btn tb-min"><span></span></button>
      <button class="tb-btn tb-max"><span></span></button>
      <button class="tb-btn tb-close"><span></span></button></div>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${pathToFileURL(SHELL_CSS).href}">
<link rel="stylesheet" href="${pathToFileURL(APPS_CSS).href}">
<style>
  :root { ${vars} }
  .logo-card { position: absolute; width: 150px; padding: 12px; border-radius: 10px; text-align: center; font-size: 11px; }
  .logo-card .big { width: 96px; height: 96px; margin: 0 auto 6px; }
  .logo-card svg { width: 100%; height: 100%; display: block; }
  .logo-card .smalls { display: flex; justify-content: center; align-items: center; gap: 8px; }
  .logo-card .s18 { width: 18px; height: 18px; } .logo-card .s32 { width: 32px; height: 32px; }
  .dark-card { left: 600px; top: 470px; background: radial-gradient(ellipse at 50% 45%, #1d2a44 0%, #070a12 70%); color: #b9c3d6; }
  .light-card { left: 770px; top: 470px; background: #fff; color: #333; box-shadow: 0 2px 8px rgba(0,0,0,.3); }
  .sample { padding: 10px 12px; line-height: 1.5; }
  .sample h3 { margin: 0 0 4px; font-size: 15px; }
  .sample p { margin: 0 0 8px; }
  .seg { display: inline-flex; margin-bottom: 8px; }
  .seg span { padding: 2px 10px; border: 1px solid var(--face-dark); background: var(--face); }
  .seg span.on { background: var(--select); color: #fff; }
  .bar { height: 14px; border: 1px solid var(--face-dark); background: var(--face); border-radius: 3px; overflow: hidden; margin: 6px 0 10px; }
  .bar div { width: 62%; height: 100%; background: linear-gradient(180deg, var(--accent), var(--accent-dark)); }
</style></head>
<body class="${low ? 'q-low' : ''}" style="--low-wallpaper: ${theme.lowWallpaper};">
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${kit.defs.replace(/^<defs>|<\/defs>$/g, '')}${theme.defs || ''}</defs></svg>
<section id="desktop" class="screen">
  <div class="wallpaper">${theme.wallpaper()}</div>
  <div class="windows">
    <div class="window" style="left:560px;top:24px;width:440px;height:250px">
      <div class="titlebar"><span class="title-icon">${I.store || ''}</span><span class="title-text">Program Store (inactive)</span>${winButtons}</div>
      <div class="window-body sample"><h3>Programs</h3><p class="muted">This window is not focused.</p><button class="btn">Buy (12 B)</button></div>
    </div>
    <div class="window active" style="left:700px;top:120px;width:540px;height:330px">
      <div class="titlebar"><span class="title-icon">${theme.logo}</span><span class="title-text">About ByteTime OS ${theme.name}</span>${winButtons}</div>
      <div class="window-body sample">
        <h3>ByteTime OS, version ${theme.name}</h3>
        <p>Body text on the window body. Your first kilobyte has been processed. Programs keep working while you are away.</p>
        <p class="muted">Muted helper text: 0.2 B/s total, 12 programs owned.</p>
        <div class="seg"><span class="on">x1</span><span>x10</span><span>x100</span></div>
        <div class="bar"><div></div></div>
        <p>Owned <span class="owned">x3</span> and a <span style="color:var(--link);text-decoration:underline">link color</span>.</p>
        <button class="btn default">OK</button> <button class="btn">Cancel</button> <button class="btn" disabled>Disabled</button>
      </div>
    </div>
  </div>
  <div class="logo-card dark-card"><div class="big">${theme.logo}</div>
    <div class="smalls"><span class="s18">${theme.logo}</span><span class="s32">${theme.logo}</span></div>boot</div>
  <div class="logo-card light-card"><div class="big">${theme.logo}</div>
    <div class="smalls"><span class="s18">${theme.logo}</span><span class="s32">${theme.logo}</span></div>${theme.name}</div>

  <div class="start-menu">
    <div class="start-head"><span class="start-user-icon">${I.user || ''}</span><span class="start-user-name">User</span></div>
    <div class="start-body">
      <div class="start-apps">
        ${item('processor', 'Byte Processor')}
        ${item('store', 'Program Store')}
        <button class="start-item" style="background:var(--select);color:#fff"><span class="start-item-icon">${I.mail || ''}</span><span class="start-item-text"><span class="start-item-name">Mail (hover)</span></span></button>
        ${item('control', 'Control Center')}
        <button class="start-item locked"><span class="start-item-icon">${I.lock || ''}</span><span class="start-item-text"><span class="start-item-name">Locked</span><span class="start-item-hint">Process 8 MB</span></span></button>
        ${item('settings', 'Settings')}
      </div>
      <div class="start-side">
        <div class="start-side-brand"><span>${theme.logo}</span>ByteTime OS</div>
        <div class="start-stat"><span>Bytes</span>51.2 KB</div>
        <div class="start-stat"><span>Output</span>0.2 B/s</div>
        <div class="start-stat"><span>Version</span>${theme.name}</div>
      </div>
    </div>
    <div class="start-foot">
      <button class="start-foot-btn"><span>${I.logoff || ''}</span>Log Off</button>
      <button class="start-foot-btn"><span>${I.power || ''}</span>Shut Down</button>
    </div>
  </div>

  <div class="taskbar">
    <button class="start-button pressed"><span class="start-orb"></span>start</button>
    <div class="task-list">
      <button class="task-btn"><span class="task-icon">${I.store || ''}</span><span class="task-label">Program Store</span></button>
      <button class="task-btn active"><span class="task-icon">${theme.logo}</span><span class="task-label">About ByteTime OS</span></button>
      <button class="task-btn"><span class="task-icon">${I.mail || ''}</span><span class="task-label">Mail</span></button>
    </div>
    <div class="tray">
      <button class="tray-btn">${I.disk || ''}</button>
      <span class="tray-clock">3:25 PM</span>
    </div>
  </div>
</section>
</body></html>`;
}

(async () => {
  const { THEMES } = await import(pathToFileURL(path.join(ROOT, 'src/js/themes.js')).href);
  const { problems, warnings } = validate(THEMES, rootVars());
  for (const w of warnings) console.warn('warning: ' + w);
  if (problems.length) {
    for (const p of problems) console.error('error: ' + p);
    process.exit(1);
  }

  const kit = await iconKit();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bytetime-themes-'));
  fs.mkdirSync(SCREENS, { recursive: true });
  const only = process.argv.slice(2);
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    for (const theme of THEMES) {
      if (only.length && !only.includes(theme.id)) continue;
      for (const low of [false, true]) {
        const file = path.join(tmp, `theme-${theme.id}${low ? '-low' : ''}.html`);
        fs.writeFileSync(file, page(theme, kit, low));
        await tab.goto(pathToFileURL(file).href);
        await tab.evaluate(() => document.fonts.ready);
        const out = path.join(SCREENS, `theme-${theme.id}${low ? '-low' : ''}.png`);
        await tab.screenshot({ path: out });
        console.log('wrote ' + path.relative(ROOT, out));
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
