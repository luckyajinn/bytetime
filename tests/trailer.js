// ByteTime store trailer: records real gameplay and builds steam/trailer/bytetime-trailer.mp4.
// Run: node tests/trailer.js            (records, renders music, encodes)
//      node tests/trailer.js --work=DIR  (keep the frames and audio in DIR instead of a temp folder)
//
// How it works:
// - Every scene opens the real game (src/) in headless Chromium with a save staged by
//   buildSave() from tests/steam-assets.js, at a 1280x720 page with device scale 1.5,
//   which is the in-game 150% UI scale on a 1920x1080 screen.
// - Scenes are recorded in real time with the Chrome DevTools Protocol screencast (JPEG
//   frames with their capture timestamps). Each scene keeps the frames between its in and
//   out marks, and ffmpeg turns them into a constant 30 fps video from those timestamps.
// - Headless Chromium draws no mouse pointer, so the page gets a small arrow cursor and a
//   click ripple of our own that follow the real mouse events Playwright sends.
// - The music is the game's own (src/js/music.js), rendered with an OfflineAudioContext:
//   Apricot Morning, then a crossfade to Iced Bun Bakery for the montage and the end card.
//   Web Audio is not captured, so the in-game sound effects are not in the trailer.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { chromium } = require('playwright');
const { serve } = require('./helpers');
const A = require('./steam-assets');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'steam', 'trailer');
const OUT = path.join(OUT_DIR, 'bytetime-trailer.mp4');
const FPS = 30;
const VIDEO_KBPS = 10000; // Steam asks for 5,000 kbps or more
const VIEW = { width: 1280, height: 720 };
const DSF = 1.5;

const args = process.argv.slice(2);
const flag = (name, def) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : def;
};
const WORK = flag('work', null) || fs.mkdtempSync(path.join(os.tmpdir(), 'bytetime-trailer-'));
const FRAMES = path.join(WORK, 'frames');

const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const now = () => Date.now() / 1000;

// Prefs for recording: the smoothest number updates the game offers, no random events
// (the scenes call them on cue) and no gameplay balloons over the action.
const PREFS = {
  ...A.PREFS,
  graphics: { quality: 'high', animations: true, clickPopups: true, uiFps: 30 },
  gameplay: { numberFormat: 'units', notifications: false, confirmReinstall: true, offlineReport: false, randomEvents: false },
};

// ---------------------------------------------------------------- the cursor
// An original arrow: a short white arrowhead with a rounded tail, a dark navy outline and a
// soft shadow, sized like the era's pointers. A ring ripples out from the tip on each press.
const CURSOR_SVG = `<svg width="26" height="30" viewBox="0 0 26 30" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 2.5 L3 21 L8 16.6 L11.4 24.4 Q12.1 26 13.6 25.3 L15.6 24.4 Q17 23.7 16.3 22.2 L12.9 14.6 L19.6 14.2 Z"
    fill="#ffffff" stroke="#16203d" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M5.2 6.6 L5.2 15.8 L9.2 12.6" fill="none" stroke="#cfe0ff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function cursorScript(svg) {
  let el = null;
  const install = () => {
    if (el && el.isConnected) return el;
    const st = document.createElement('style');
    st.textContent = `
      #tr-cursor { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none; width: 26px; height: 30px;
        margin: -2px 0 0 -3px; filter: drop-shadow(1px 2px 1.5px rgba(0, 0, 0, .45)); will-change: transform; }
      #tr-cursor svg { display: block; }
      .tr-ripple { position: fixed; z-index: 2147483646; pointer-events: none; width: 34px; height: 34px; margin: -17px 0 0 -17px;
        border-radius: 50%; border: 2.5px solid rgba(255, 255, 255, .95); box-shadow: 0 0 0 1.5px rgba(22, 32, 61, .55), inset 0 0 0 1.5px rgba(22, 32, 61, .35);
        animation: tr-ripple .38s ease-out forwards; }
      @keyframes tr-ripple { from { transform: scale(.25); opacity: 1; } to { transform: scale(1); opacity: 0; } }`;
    document.documentElement.appendChild(st);
    el = document.createElement('div');
    el.id = 'tr-cursor';
    el.innerHTML = svg;
    document.documentElement.appendChild(el);
    return el;
  };
  document.addEventListener('mousemove', (e) => {
    install().style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  }, true);
  document.addEventListener('mousedown', (e) => {
    install();
    const r = document.createElement('div');
    r.className = 'tr-ripple';
    r.style.left = e.clientX + 'px';
    r.style.top = e.clientY + 'px';
    document.documentElement.appendChild(r);
    setTimeout(() => r.remove(), 420);
  }, true);
}

// ---------------------------------------------------------------- mouse helpers
const mouse = new WeakMap();

// Moves the mouse in small steps along a gentle arc, easing in and out, in about ms.
async function glide(page, x, y, ms = 380) {
  const p = mouse.get(page) || { x: VIEW.width * 0.75, y: VIEW.height * 0.8 };
  const dx = x - p.x;
  const dy = y - p.y;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(2, Math.round(ms / 15));
  const bend = Math.min(40, dist * 0.08);
  const t0 = Date.now();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const arc = Math.sin(Math.PI * e) * bend;
    const nx = dist ? -dy / dist : 0;
    const ny = dist ? dx / dist : 0;
    await page.mouse.move(p.x + dx * e + nx * arc, p.y + dy * e + ny * arc);
    await sleep(t0 + (ms * i) / steps - Date.now());
  }
  mouse.set(page, { x, y });
}

async function press(page, hold = 45) {
  await page.mouse.down();
  await sleep(hold);
  await page.mouse.up();
}

// The point at fx, fy inside an element's box (CSS pixels).
async function spot(page, selector, fx = 0.5, fy = 0.5) {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`not on screen: ${selector}`);
  return { x: b.x + b.width * fx, y: b.y + b.height * fy };
}

async function glideTo(page, selector, ms, fx, fy) {
  const p = await spot(page, selector, fx, fy);
  await glide(page, p.x, p.y, ms);
  return p;
}

async function clickOn(page, selector, ms = 380, fx, fy) {
  await glideTo(page, selector, ms, fx, fy);
  await press(page);
}

// Clicks the PROCESS chip n times at about cps clicks a second, with a little hand jitter.
async function tapProcess(page, n, cps = 9) {
  const b = await page.locator('.window[data-app=processor] [data-k=process]').boundingBox();
  const cx = b.x + b.width * 0.5;
  const cy = b.y + b.height * 0.52;
  for (let i = 0; i < n; i++) {
    const t0 = Date.now();
    const a = i * 2.4;
    await page.mouse.move(cx + Math.cos(a) * b.width * 0.16, cy + Math.sin(a) * b.height * 0.14);
    mouse.set(page, { x: cx + Math.cos(a) * b.width * 0.16, y: cy + Math.sin(a) * b.height * 0.14 });
    await press(page, 35);
    await sleep(t0 + 1000 / cps - Date.now());
  }
}

// ---------------------------------------------------------------- recording
class Recorder {
  constructor(page, name) {
    this.page = page;
    this.name = name;
    this.frames = [];
    this.n = 0;
  }
  async start() {
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', (f) => {
      const file = path.join(FRAMES, `${this.name}-${String(this.n++).padStart(5, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
      this.frames.push({ file, ts: f.metadata.timestamp });
      this.cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    });
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
    // A first frame even on a still screen.
    await this.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  async stop() {
    await sleep(120);
    await this.cdp.send('Page.stopScreencast').catch(() => {});
    await sleep(60);
  }
}

// Opens the real game with a save. With login, signs in and waits for a quiet desktop.
async function openScene(browser, base, save, { debug = true, login = true } = {}) {
  const ctx = await A.newContext(browser, { viewport: VIEW, deviceScaleFactor: DSF });
  await ctx.addInitScript(([s, p]) => {
    if (sessionStorage.getItem('trailer-seeded')) return;
    localStorage.clear();
    localStorage.setItem('bytetime.save', s);
    localStorage.setItem('bytetime.prefs', p);
    sessionStorage.setItem('trailer-seeded', '1');
  }, [JSON.stringify(save), JSON.stringify(PREFS)]);
  await ctx.addInitScript(cursorScript, CURSOR_SVG);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(A.FIXED);
  if (!login) return { ctx, page, errors, url: `${base}/${debug ? '?debug=1' : ''}` };
  await page.goto(`${base}/${debug ? '?debug=1' : ''}`);
  await page.waitForSelector('#login:not([hidden])');
  await page.evaluate(() => document.fonts.ready);
  await page.click('#login-user');
  await page.waitForSelector('#desktop:not([hidden]) .window[data-app=processor]');
  await A.quiet(page);
  await page.waitForTimeout(300);
  return { ctx, page, errors };
}

// A save for the trailer: windows where the scene wants them, no tour, no surprise events.
function stage(K, o, windows) {
  const s = A.buildSave(K, o);
  s.tutorial.done = true;
  s.eventTimer = 1e9;
  s.windows = windows.map(([id, x, y, w, h]) => ({ id, x, y, w, h, min: false }));
  return s;
}

// Holds the rest of the scene until `at` seconds after its in mark.
const until = (rec, at) => sleep((rec.in + at - now()) * 1000);

// ---------------------------------------------------------------- scenes
// Each scene returns { frames, in, out }; the times are in seconds on the frame clock.

// 0 to 10 s: boot, sign in, then a brand new Apricot desktop.
async function sceneIntro(browser, base, K) {
  const save = stage(K, {
    lifetime: 262, bytes: 236, total: 262, programs: {}, clicks: 186, clicksInstall: 186, playTime: 170, installAge: 170, reinstalls: 0, firmwareTotal: 0,
    stats: { junkDeleted: 0, defragRuns: 0, bestDefrag: 0 }, upgradeShare: 0,
  }, [['processor', 150, 26, 380, 410], ['store', 552, 26, 470, 232]]);
  const { ctx, page, errors, url } = await openScene(browser, base, save, { debug: false, login: false });
  const rec = new Recorder(page, 'intro');
  await rec.start();
  await page.goto(url);
  await page.waitForFunction(() => parseFloat(document.getElementById('boot-bar-fill')?.style.width || '0') >= 30);
  rec.in = now();
  await page.waitForSelector('#login:not([hidden])');
  await page.evaluate(() => document.fonts.ready);
  // The pointer comes in from the lower right and picks the account.
  mouse.set(page, { x: 1010, y: 640 });
  await page.mouse.move(1010, 640);
  await sleep(200);
  await glideTo(page, '#login-user', 750, 0.3, 0.5);
  await until(rec, 2.7);
  await press(page);
  await page.waitForSelector('#desktop:not([hidden]) .window[data-app=store]');
  // Desktop: a quick burst on the PROCESS chip.
  await sleep(60);
  await glideTo(page, '.window[data-app=processor] [data-k=process]', 380, 0.5, 0.55);
  await tapProcess(page, 12, 10);
  // The first program. Buying it unlocks the Control Center.
  await clickOn(page, '.window[data-app=store] .program[data-id=textpad] [data-k=buy]', 420);
  await page.waitForSelector('.modal-overlay .dialog');
  await sleep(260);
  await clickOn(page, '.modal-overlay .dialog .btn >> text=Open', 380);
  await page.waitForSelector('.window[data-app=control]');
  await sleep(260);
  await clickOn(page, '.window[data-app=control] [data-k=buyall]', 420);
  await sleep(200);
  // A Screensaver with what is left.
  await clickOn(page, '.window[data-app=store] .program[data-id=screensaver] [data-k=buy]', 420);
  await sleep(120);
  // Back to clicking, now at 2 B a click.
  await glideTo(page, '.window[data-app=processor] [data-k=process]', 400, 0.5, 0.55);
  while (now() < rec.in + 9.55) await tapProcess(page, 1, 10);
  rec.out = Math.max(rec.in + 9.6, now());
  await rec.stop();
  await ctx.close();
  return { rec, errors };
}

// 10 to 14 s: later in Apricot, a Lucky Packet drifts in and gets caught: Output x7.
async function scenePacket(browser, base, K) {
  const save = stage(K, {
    lifetime: 3.1e8, bytes: 6.4e7, total: 9.2e8, reinstalls: 1, firmware: 0, firmwareTotal: 2, fw: { overclock: 1 }, upgradeShare: 0.006,
    programs: { textpad: 38, screensaver: 27, mediaplayer: 19, webcrawler: 11, compiler: 4 }, clicks: 2600, playTime: 2.4 * 3600,
  }, [['processor', 228, 26, 380, 410], ['store', 640, 26, 470, 400]]);
  const { ctx, page, errors } = await openScene(browser, base, save);
  const chip = await spot(page, '.window[data-app=processor] [data-k=process]', 0.5, 0.55);
  mouse.set(page, chip);
  await page.mouse.move(chip.x, chip.y);
  // The packet comes in from the right, low over the hills (its side and height come from
  // Math.random, so two values are queued for them).
  await page.evaluate(() => {
    const orig = Math.random;
    const queue = [0.8, 0.9];
    Math.random = () => (queue.length ? queue.shift() : orig());
    window.__bytetime.spawnEvent('packet');
    Math.random = orig;
  });
  const center = () => page.evaluate(() => {
    const p = document.querySelector('.lucky-packet:not(.popped)');
    if (!p) return null;
    const r = p.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.waitForFunction(() => {
    const p = document.querySelector('.lucky-packet');
    return p && p.getBoundingClientRect().left < 1200;
  });
  const rec = new Recorder(page, 'packet');
  await rec.start();
  rec.in = now();
  await tapProcess(page, 5, 8);
  // Head for where the packet will be, then follow it and click it.
  let c = await center();
  await glide(page, c.x - 240, c.y - 20, 650);
  for (let i = 0; i < 60; i++) {
    c = await center();
    if (!c) break;
    const p = mouse.get(page);
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < 8) break;
    const k = Math.min(1, 22 / d);
    const q = { x: p.x + (c.x - p.x) * k, y: p.y + (c.y - p.y) * k };
    await page.mouse.move(q.x, q.y);
    mouse.set(page, q);
    await sleep(14);
  }
  // A surge (Output x7) rather than the other two rewards, for the shot.
  await page.evaluate(() => {
    const orig = Math.random;
    Math.random = () => 0.6;
    setTimeout(() => (Math.random = orig), 400);
  });
  c = await center();
  if (c) {
    await page.mouse.move(c.x, c.y);
    mouse.set(page, c);
  }
  await press(page, 30);
  const claimed = now();
  await sleep(800);
  await glideTo(page, '.window[data-app=processor] [data-k=rate]', 600, 0.8, 0.5);
  rec.out = Math.max(rec.in + 4, claimed + 2.2);
  await sleep((rec.out - now()) * 1000);
  await rec.stop();
  await ctx.close();
  return { rec, errors };
}

// 14 to 18 s: Churro, a Defrag round, clicking only the red blocks.
async function sceneDefrag(browser, base, K) {
  const os2 = 2;
  const save = stage(K, {
    os: os2, lifetime: 4e15, bytes: 1.1e15, total: 3e17, programs: A.LATE_PROGRAMS(os2), reinstalls: 8, firmware: 3, firmwareTotal: 40, keepAch: A.veteran(os2),
    stats: { defragRuns: 18, bestDefrag: 31 },
  }, [['processor', 214, 40, 360, 410], ['defrag', 590, 24, 660, 520]]);
  const { ctx, page, errors } = await openScene(browser, base, save);
  const start = await spot(page, '.window[data-app=defrag] [data-k=start]');
  mouse.set(page, { x: start.x - 120, y: start.y + 160 });
  await page.mouse.move(start.x - 120, start.y + 160);
  const rec = new Recorder(page, 'defrag');
  await rec.start();
  await sleep(150);
  rec.in = now();
  await glide(page, start.x, start.y, 380);
  await press(page);
  // Fix the red block nearest the pointer, again and again, for the whole round.
  while (now() < rec.in + 3.82) {
    const p = mouse.get(page);
    const target = await page.evaluate(([px, py]) => {
      let best = null;
      for (const c of document.querySelectorAll('.window[data-app=defrag] .cell.bad')) {
        const r = c.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const d = Math.hypot(x - px, y - py);
        if (!best || d < best.d) best = { x, y, d };
      }
      return best;
    }, [p.x, p.y]);
    if (!target) {
      await sleep(40);
      continue;
    }
    await glide(page, target.x, target.y, Math.min(140, 60 + target.d * 0.28));
    // Only click if the block is still red under the pointer (a miss undoes 3).
    const ok = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.cell.bad'), [target.x, target.y]);
    if (ok) await press(page, 30);
  }
  rec.out = Math.max(rec.in + 4, now());
  await rec.stop();
  await ctx.close();
  return { rec, errors };
}

// 18 to 21 s: Fudge, a Packet Sorter round, sorting into the bins with the mouse.
async function sceneSorter(browser, base, K) {
  const os4 = 4;
  const save = stage(K, {
    os: os4, lifetime: 2e21, bytes: 6e20, total: 3e22, programs: A.LATE_PROGRAMS(os4), reinstalls: 22, firmware: 14, firmwareTotal: 900, keepAch: A.veteran(os4),
    stats: { sorterRuns: 12, bestSorter: 21 },
  }, [['processor', 214, 40, 360, 410], ['sorter', 600, 30, 600, 500]]);
  const { ctx, page, errors } = await openScene(browser, base, save);
  await page.click('.window[data-app=sorter] [data-k=start]');
  const mid = await spot(page, '.window[data-app=sorter] [data-bin=green]', 0.5, 0.45);
  mouse.set(page, mid);
  await page.mouse.move(mid.x, mid.y);
  await sleep(1150);
  const rec = new Recorder(page, 'sorter');
  await rec.start();
  rec.in = now();
  while (now() < rec.in + 3) {
    const color = await page.evaluate(() => document.querySelector('.window[data-app=sorter] .sorter-packet.at-gate')?.dataset.color || null);
    if (!color) {
      await sleep(30);
      continue;
    }
    await clickOn(page, `.window[data-app=sorter] [data-bin=${color}]`, 200, 0.5, 0.45);
    await sleep(60);
  }
  rec.out = Math.max(rec.in + 3, now());
  await rec.stop();
  await ctx.close();
  return { rec, errors };
}

// 21 to 25 s: Halva, Reinstall from the Firmware app, then Setup's cosmetics shop.
async function sceneSetup(browser, base, K) {
  const os6 = 6;
  const save = stage(K, {
    os: os6, lifetime: 9e26, bytes: 2e26, total: 9e27, programs: A.LATE_PROGRAMS(os6), reinstalls: 30, firmware: 4, firmwareTotal: 1800,
    fw: { overclock: 3, turbo_click: 2, bulk_buy: 1 }, keepAch: A.veteran(os6), cosmetics: { owned: ['av:cat', 'clock24'] },
  }, [['processor', 214, 40, 360, 410], ['firmware', 600, 20, 560, 660]]);
  const { ctx, page, errors } = await openScene(browser, base, save);
  const btn = await spot(page, '.window[data-app=firmware] [data-k=reinstall]');
  mouse.set(page, { x: btn.x + 140, y: btn.y + 120 });
  await page.mouse.move(btn.x + 140, btn.y + 120);
  const rec = new Recorder(page, 'setup');
  await rec.start();
  await sleep(150);
  rec.in = now();
  await glide(page, btn.x, btn.y, 300);
  await press(page);
  await page.waitForSelector('.modal-overlay .dialog');
  await sleep(150);
  await clickOn(page, '.modal-overlay .dialog .btn >> text=Reinstall', 320);
  await page.waitForSelector('#setup:not([hidden]) [data-setup=next]', { timeout: 15000 });
  await sleep(220);
  await clickOn(page, '#setup [data-setup=next]', 380);
  await page.waitForSelector('#setup [data-cz="wpx:shapes"]');
  await sleep(200);
  await clickOn(page, '#setup [data-cz="wpx:shapes"]', 430);
  rec.out = Math.max(rec.in + 4, now() + 0.45);
  await sleep((rec.out - now()) * 1000);
  await rec.stop();
  await ctx.close();
  return { rec, errors };
}

// 25 to 28 s: OS Upgrade montage, the same desktop through five later versions.
const MONTAGE = [
  { os: 1, lifetime: 4.1e12, bytes: 3.5e12 },
  { os: 3, lifetime: 6.3e16, bytes: 5.5e16 },
  { os: 5, lifetime: 1.2e21, bytes: 1.05e21 },
  { os: 8, lifetime: 7.4e22, bytes: 6.6e22 },
  { os: 9, lifetime: 4.4e26, bytes: 3.7e26 },
];

async function sceneMontage(browser, base, K, m, i, len) {
  const o = {
    os: m.os, lifetime: m.lifetime, bytes: m.bytes, total: m.lifetime * 8, programs: { ...(m.os === 9 ? A.KULFI_PROGRAMS : A.LATE_PROGRAMS(m.os)) },
    reinstalls: 6 + m.os * 4, firmware: 6, firmwareTotal: 30 * m.os, keepAch: A.veteran(m.os), playTime: (8 + m.os * 9) * 3600,
  };
  // Part way into the install: leave out the newest programs until the output is small
  // next to the Bytes, so the readout holds its size while the cut is on screen.
  const ids = K.PROGRAMS.map((p) => p.id);
  for (let guard = 0; guard < 30 && K.G.totalRate(A.buildSave(K, o)) > m.bytes / 40; guard++) {
    const top = ids.filter((id) => o.programs[id] > 0).pop();
    delete o.programs[top];
  }
  const save = stage(K, o, [['processor', 228, 40, 380, 410], ['store', 640, 40, 470, 520]]);
  const { ctx, page, errors } = await openScene(browser, base, save);
  // The newest programs at the top of the Store's view.
  await page.evaluate(() => {
    const body = document.querySelector('.window[data-app=store] .window-body');
    const rows = [...body.querySelectorAll('.program:not([hidden])')];
    const row = rows[Math.max(0, rows.length - 5)];
    const bar = body.querySelector('.toolbar').getBoundingClientRect();
    if (row) body.scrollTop += row.getBoundingClientRect().top - bar.bottom - 6;
  });
  const p = await spot(page, '.window[data-app=processor] [data-k=process]', 0.5, 0.55);
  mouse.set(page, p);
  await page.mouse.move(p.x, p.y);
  await sleep(150);
  const rec = new Recorder(page, `montage${i}`);
  await rec.start();
  rec.in = now();
  await sleep(40);
  await tapProcess(page, 3, 6);
  rec.out = Math.max(rec.in + len, now());
  await sleep((rec.out - now()) * 1000);
  await rec.stop();
  await ctx.close();
  return { rec, errors };
}

// 28 to 30 s: the end card, an HTML page with the game's logo, font and wallpapers.
// The motion is driven from requestAnimationFrame, so every step paints a new frame.
function endCardPage(K) {
  const bg = A.backgroundPage(K, VIEW.width, VIEW.height);
  const logo = K.THEMES[0].logo;
  const card = `
    <div class="ec-glow"></div>
    <div class="ec-wrap">
      <div class="ec-logo" id="ec-logo">${logo}</div>
      <div class="sb-word ec-word" id="ec-word" style="--fs:112px">Byte<b>Time</b></div>
      <div class="ec-tag" id="ec-tag">Click. Process. Reinstall. Upgrade.</div>
    </div>
    <script>
      const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
      const back = (t) => { t = Math.min(1, Math.max(0, t)); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
      const el = (id) => document.getElementById(id);
      function frame(ms) {
        const l = back(ms / 550);
        el('ec-logo').style.transform = 'scale(' + (0.6 + 0.4 * l) + ')';
        el('ec-logo').style.opacity = String(ease(ms / 300));
        const w = ease((ms - 120) / 500);
        el('ec-word').style.transform = 'translateY(' + (14 * (1 - w)) + 'px)';
        el('ec-word').style.opacity = String(w);
        const g = ease((ms - 260) / 380);
        el('ec-tag').style.transform = 'translateY(' + (14 * (1 - g)) + 'px)';
        el('ec-tag').style.opacity = String(g);
      }
      frame(0);
      window.playCard = () => {
        const t0 = performance.now();
        const step = (t) => {
          frame(t - t0);
          if (t - t0 < 2800) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
    </script>`;
  const css = `
    .bg { will-change: transform; transform: translateZ(0); }
    .ec-logo, .ec-word, .ec-tag { will-change: transform, opacity; }
    .ec-glow { position: absolute; inset: 0; background: radial-gradient(ellipse 46% 52% at 50% 48%, rgba(8, 24, 70, .55), rgba(8, 24, 70, 0)); }
    .ec-wrap { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
    .ec-logo { width: 170px; height: 170px; filter: drop-shadow(0 8px 12px rgba(0, 0, 0, .45)); }
    .ec-logo svg { width: 100%; height: 100%; display: block; }
    .ec-tag { margin-top: 10px; font: 600 34px/1.2 'Noto Sans', sans-serif; color: #fff; letter-spacing: .02em;
      text-shadow: 0 2px 0 rgba(13, 37, 96, .9), 0 0 14px rgba(8, 24, 70, .8); }`;
  return bg.replace('</style>', css + '</style>').replace('</body>', card + '</body>');
}

async function sceneEndCard(browser, base, K, len) {
  A.PAGES.set('endcard.html', endCardPage(K));
  const ctx = await A.newContext(browser, { viewport: VIEW, deviceScaleFactor: DSF });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/__steam/endcard.html`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const rec = new Recorder(page, 'endcard');
  await rec.start();
  await page.evaluate(() => window.playCard());
  rec.in = now();
  await sleep(len * 1000 + 100);
  rec.out = rec.in + len;
  await rec.stop();
  await ctx.close();
  return { rec, errors };
}

// ---------------------------------------------------------------- music
// Renders a track with the game's own engine in an OfflineAudioContext and writes a WAV.
async function renderTrack(browser, base, id, seconds, file) {
  A.PAGES.set('audio.html', '<!doctype html><meta charset="utf-8"><body></body>');
  const ctx = await A.newContext(browser, { viewport: { width: 200, height: 200 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/__steam/audio.html`);
  const b64 = await page.evaluate(async ([trackId, sec]) => {
    const M = await import('/js/music.js');
    const sr = 48000;
    const ac = new OfflineAudioContext(2, Math.round(sec * sr), sr);
    const dest = ac.createGain();
    dest.gain.value = 1;
    dest.connect(ac.destination);
    M.createMusic(ac, dest).play(trackId);
    const buf = await ac.startRendering();
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    const n = L.length;
    const out = new DataView(new ArrayBuffer(44 + n * 4));
    const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, sr, true);
    out.setUint32(28, sr * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) {
      out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true);
      out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true);
    }
    const bytes = new Uint8Array(out.buffer);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }, [id, seconds]);
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  await ctx.close();
}

// ---------------------------------------------------------------- assembly
// One concat list for all scenes: every kept frame lasts until the next frame of its scene
// (or the scene's out mark), so the video runs in real time.
function concatList(scenes) {
  const lines = [];
  let total = 0;
  let last = null;
  for (const { rec } of scenes) {
    const fr = [...rec.frames].sort((x, y) => x.ts - y.ts);
    let prevTo = rec.in;
    let first = fr.findIndex((f) => f.ts > rec.in) - 1;
    if (first < 0) first = fr.length && fr[0].ts <= rec.in ? fr.length - 1 : 0;
    for (let i = Math.max(0, first); i < fr.length && fr[i].ts < rec.out; i++) {
      const from = Math.max(fr[i].ts, rec.in, prevTo);
      const to = Math.min(i + 1 < fr.length ? fr[i + 1].ts : rec.out, rec.out);
      if (to - from <= 0) continue;
      lines.push(`file '${fr[i].file}'`, `duration ${(to - from).toFixed(4)}`);
      prevTo = to;
      total += to - from;
      last = fr[i].file;
    }
  }
  lines.push(`file '${last}'`);
  return { text: lines.join('\n') + '\n', total };
}

function ff(argv) {
  return execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
}

// The music graph: Apricot with a fade in, a 1 s crossfade into the later track at `cross`
// seconds, a fade out at the end, then `tail` (the loudness filter).
function musicGraph(total, cross, laterFrom) {
  const fadeOut = 1.6;
  return (tail) =>
    `[0:a]atrim=0:${(cross + 1).toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=1.2[a];` +
    `[1:a]atrim=${laterFrom}:${(laterFrom + total - cross + 1).toFixed(3)},asetpts=PTS-STARTPTS[b];` +
    `[a][b]acrossfade=d=1:c1=tri:c2=tri,atrim=0:${total.toFixed(3)},afade=t=out:st=${(total - fadeOut).toFixed(3)}:d=${fadeOut}${tail}`;
}

const LOUD = 'I=-16:TP=-1.5:LRA=11';

// First loudnorm pass: measure the mix.
function measureLoudness(apricot, later, graph) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', apricot, '-i', later, '-filter_complex', graph(`,loudnorm=${LOUD}:print_format=json`), '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /\{[^{}]*"input_i"[^{}]*\}/s.exec(r.stderr);
  if (!m) throw new Error('loudnorm measurement failed:\n' + r.stderr.slice(-2000));
  return JSON.parse(m[0]);
}

// ---------------------------------------------------------------- main
async function main() {
  fs.mkdirSync(FRAMES, { recursive: true });
  for (const f of fs.readdirSync(FRAMES)) fs.unlinkSync(path.join(FRAMES, f));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const K = await A.loadKit();
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const scenes = [];
  try {
    const run = async (label, fn) => {
      const r = await fn();
      if (r.errors.length) console.warn(`  page errors in ${label}: ${r.errors.join(' | ')}`);
      console.log(`recorded ${label}: ${(r.rec.out - r.rec.in).toFixed(2)} s, ${r.rec.frames.length} frames`);
      scenes.push({ label, ...r });
    };
    await run('intro', () => sceneIntro(browser, base, K));
    await run('packet', () => scenePacket(browser, base, K));
    await run('defrag', () => sceneDefrag(browser, base, K));
    await run('sorter', () => sceneSorter(browser, base, K));
    await run('setup', () => sceneSetup(browser, base, K));
    for (let i = 0; i < MONTAGE.length; i++) await run(`montage ${K.THEMES[MONTAGE[i].os].name}`, () => sceneMontage(browser, base, K, MONTAGE[i], i, 0.6));
    const sofar = scenes.reduce((a, s) => a + s.rec.out - s.rec.in, 0);
    await run('end card', () => sceneEndCard(browser, base, K, Math.max(1.8, 30 - sofar)));

    // Music, rendered by the game's own engine.
    const apricot = path.join(WORK, 'apricot.wav');
    const later = path.join(WORK, 'icedbun.wav');
    await renderTrack(browser, base, 'apricot', 32, apricot);
    await renderTrack(browser, base, 'icedbun', 24, later);
    console.log('rendered music: Apricot Morning, Iced Bun Bakery');
  } finally {
    await browser.close();
    server.close();
  }

  // Timeline
  let t = 0;
  const marks = scenes.map((s) => {
    const d = s.rec.out - s.rec.in;
    const row = { label: s.label, from: t, to: t + d };
    t += d;
    return row;
  });
  for (const m of marks) console.log(`  ${m.from.toFixed(2).padStart(6)} to ${m.to.toFixed(2).padStart(6)} s  ${m.label}`);
  fs.writeFileSync(path.join(WORK, 'timeline.json'), JSON.stringify(marks, null, 2));

  const { text, total } = concatList(scenes);
  const list = path.join(WORK, 'frames.txt');
  fs.writeFileSync(list, text);

  // Audio: Apricot under the first part, a 1 s crossfade into Iced Bun Bakery as the
  // montage starts, fades at both ends, two-pass loudnorm to -16 LUFS.
  const montageAt = marks.find((m) => m.label.startsWith('montage')).from;
  const cross = Math.max(1, montageAt - 0.9);
  const apricot = path.join(WORK, 'apricot.wav');
  const later = path.join(WORK, 'icedbun.wav');
  // Iced Bun Bakery from its fifth bar (118 bpm, 4/4), where the full arrangement is in.
  const laterFrom = Number(flag('later-from', (60 / 118) * 4 * 4));
  const graph = musicGraph(total, cross, laterFrom);
  const m = measureLoudness(apricot, later, graph);
  const audio = path.join(WORK, 'music.m4a');
  const second = `,loudnorm=${LOUD}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
  ff(['-i', apricot, '-i', later, '-filter_complex', graph(second), '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-ar', '48000', audio]);

  // Video: constant 30 fps from the frame timestamps, a short fade from black at the very
  // start (the boot screen is black anyway) and to black at the end. Steam re-encodes
  // uploads and asks for a high bitrate source (5 Mbps or more), so this is a two-pass
  // encode at VIDEO_KBPS instead of a quality target (a mostly still desktop came out
  // near 1 Mbps with -crf 20).
  const vf = `fps=${FPS},scale=1920:1080:flags=lanczos,format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=${(total - 0.45).toFixed(3)}:d=0.45`;
  const venc = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', `${VIDEO_KBPS}k`, '-maxrate', `${VIDEO_KBPS * 2}k`, '-bufsize', `${VIDEO_KBPS * 4}k`,
    '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-passlogfile', path.join(WORK, 'x264')];
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-vf', vf, ...venc, '-pass', '1', '-an', '-t', total.toFixed(3), '-f', 'null', '-']);
  ff([
    '-f', 'concat', '-safe', '0', '-i', list, '-i', audio,
    '-vf', vf, ...venc, '-pass', '2',
    '-c:a', 'copy', '-shortest', '-movflags', '+faststart', '-t', total.toFixed(3), OUT,
  ]);
  const size = fs.statSync(OUT).size;
  console.log(`wrote steam/trailer/bytetime-trailer.mp4 (${total.toFixed(2)} s, ${(size / 1048576).toFixed(1)} MB), work files in ${WORK}`);
  if (!flag('work', null)) fs.rmSync(WORK, { recursive: true, force: true });
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
