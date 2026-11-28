// Renders the shop cosmetics so they can be checked by eye.
// Saves tests/screens/cosmetic-avatars.png and one cosmetic-wp-<id>.png per wallpaper
// (plus a -medium and -low version each, to check the quality levels).
// Run: node tests/cosmetics-preview.js
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const SHOTS = path.join(__dirname, 'screens');
const ART = pathToFileURL(path.join(__dirname, '..', 'src', 'js', 'cosmetics-art.js')).href;

const base = `
  html, body { margin: 0; font-family: Tahoma, Verdana, sans-serif; }
  .wp-host { position: absolute; inset: 0; }
  .wp-host svg { width: 100%; height: 100%; display: block; }
  .medium .wp-detail { display: none; }
`;

function avatarSheet(avatars) {
  const cards = avatars.map((a) => `
    <div class="card">
      <div class="big">${a.svg}</div>
      <div class="small">${a.svg}</div>
      <div class="hidden" hidden>${a.svg}</div>
      <div class="name">${a.name}<br><code>${a.id}</code></div>
    </div>`).join('');
  return `<!doctype html><html><head><style>${base}
    body { background: #dfe8f6; padding: 20px; }
    .grid { display: grid; grid-template-columns: repeat(4, 180px); gap: 16px; }
    .card { background: #fff; border: 1px solid #9fb2d0; border-radius: 6px; padding: 12px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .big svg { width: 64px; height: 64px; display: block; }
    .small { background: linear-gradient(180deg, #3f7fe8, #1b47a6); padding: 4px; border-radius: 4px; }
    .small svg { width: 44px; height: 44px; display: block; }
    .name { width: 100%; font-size: 12px; }
  </style></head><body><div class="grid">${cards}</div></body></html>`;
}

function desktop(wp, mode) {
  const labels = ['Firmware', 'Byte Processor', 'Program Store', 'Settings', 'Recycle Bin'];
  const icons = labels.map((l) => `
    <div class="icon"><div class="glyph"></div><div class="label">${l}</div></div>`).join('');
  const bg = mode === 'low' ? `<div class="wp-host" style="background:${wp.lowWallpaper}"></div>` : `<div class="wp-host">${wp.wallpaper()}</div>`;
  return `<!doctype html><html><head><style>${base}
    .icons { position: absolute; top: 12px; left: 8px; display: flex; flex-direction: column; gap: 6px; }
    .icon { width: 76px; display: flex; flex-direction: column; align-items: center; gap: 4px; color: #fff; }
    .glyph { width: 32px; height: 32px; border-radius: 5px; background: #f0a630; border: 1px solid #fff; }
    .label { font-size: 12px; text-align: center; text-shadow: 1px 1px 2px #000, 0 0 3px #000; }
    .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 36px; background: linear-gradient(180deg, #6ea2f2 0%, #3f7fe8 8%, #2458c8 50%, #1b47a6 100%); }
    .start { position: absolute; left: 0; top: 0; bottom: 0; width: 100px; background: linear-gradient(180deg, #6cc05a, #2f8a24); color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; border-radius: 0 10px 10px 0; }
  </style></head><body class="${mode}">${bg}<div class="icons">${icons}</div><div class="bar"><div class="start">start</div></div></body></html>`;
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const { AVATARS, EXTRA_WALLPAPERS } = await import(ART);
  let failures = 0;
  const check = (cond, label) => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`);
    if (!cond) failures++;
  };

  check(AVATARS.length === 8, '8 avatars');
  check(EXTRA_WALLPAPERS.length === 6, '6 wallpapers');
  for (const a of AVATARS) {
    check(!/<defs|Gradient|<filter|\bid=|url\(/.test(a.svg), `avatar ${a.id} has no defs, gradients, filters or ids`);
  }
  for (const w of EXTRA_WALLPAPERS) {
    const s = w.wallpaper();
    const ids = [...s.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    check(ids.every((id) => id.startsWith(`wp-x-${w.id}-`)), `wallpaper ${w.id} ids use the wp-x-${w.id}- prefix`);
    check(!/<filter|Blur/.test(s), `wallpaper ${w.id} has no filters`);
    check(s.length < 6500, `wallpaper ${w.id} is ${(s.length / 1024).toFixed(1)} KB`);
    check(s === w.wallpaper(), `wallpaper ${w.id} renders the same every call`);
    check(typeof w.lowWallpaper === 'string' && w.lowWallpaper.length > 0, `wallpaper ${w.id} has a Low quality background`);
  }

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 820, height: 420 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.setContent(avatarSheet(AVATARS));
  await page.screenshot({ path: path.join(SHOTS, 'cosmetic-avatars.png'), fullPage: true });

  await page.setViewportSize({ width: 1280, height: 800 });
  for (const w of EXTRA_WALLPAPERS) {
    for (const mode of ['high', 'medium', 'low']) {
      await page.setContent(desktop(w, mode));
      const suffix = mode === 'high' ? '' : `-${mode}`;
      await page.screenshot({ path: path.join(SHOTS, `cosmetic-wp-${w.id}${suffix}.png`) });
    }
  }
  await browser.close();
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join('; ') : ''}`);
  console.log(failures ? `${failures} FAILED` : 'all checks passed');
  process.exitCode = failures ? 1 : 0;
})();
