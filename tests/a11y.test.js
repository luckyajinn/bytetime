// Accessibility options in headless Chromium: color vision palettes, text size, high
// contrast and reduce flashing. Each option is set through the Settings Accessibility
// tab, checked through computed styles, and turned off again to confirm the default look
// comes back. Screenshots of each mode go to tests/screens/a11y-*.png.
// Run: node tests/a11y.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

async function answerDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.dialog').last();
    try {
      await dlg.waitFor({ timeout: 600 });
    } catch {
      return;
    }
    await dlg.locator('.btn').last().click();
  }
}

const S = (page, fn, arg) => page.evaluate(fn, arg);
const win = (id) => `.window[data-app=${id}]`;
// Bring a window to the front the way a click on it does.
const focus = (page, id) => S(page, (id) => document.querySelector(`.window[data-app=${id}]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), id);

// Computed style of the first match, or null when nothing matches.
const css = (page, sel, prop) => S(page, ([sel, prop]) => {
  const el = document.querySelector(sel);
  return el ? getComputedStyle(el, prop.startsWith('::') ? prop.split('|')[0] : null).getPropertyValue(prop.split('|').pop()) : null;
}, [sel, prop]);
const px = async (page, sel) => parseFloat(await css(page, sel, 'font-size'));

// Open an app from its desktop icon, unlocking it first if needed.
async function openApp(page, id) {
  if (await page.locator(win(id)).count()) return;
  await S(page, (id) => { const s = window.__bytetime.state; if (!s.apps.includes(id)) s.apps.push(id); }, id);
  await page.waitForTimeout(250);
  await answerDialogs(page);
  // Enter on the icon opens it, like a double-click, even when a window covers the icon.
  await page.waitForSelector(`.desk-icon[data-app=${id}]`, { state: 'attached' });
  await S(page, (id) => document.querySelector(`.desk-icon[data-app=${id}]`).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })), id);
  await page.waitForSelector(win(id));
}

// Show exactly these windows at these places, in this stacking order (last on top).
async function layout(page, spec) {
  for (const [id] of spec) await openApp(page, id);
  await S(page, (ids) => {
    for (const w of document.querySelectorAll('.windows > .window')) {
      if (!ids.includes(w.dataset.app) && !w.classList.contains('minimized')) w.querySelector('.tb-min').click();
    }
  }, spec.map((s) => s[0]));
  for (const [id, x, y, w, h] of spec) {
    if (await page.locator(`${win(id)}.minimized`).count()) await page.click(`.task-btn[data-app=${id}]`);
    await S(page, ([id, x, y, w, h]) => {
      Object.assign(document.querySelector(`.window[data-app=${id}]`).style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    }, [id, x, y, w, h]);
    await focus(page, id);
  }
  await page.waitForTimeout(250);
}

// Set an Accessibility option through the Settings app, like a player would.
async function setOpt(page, key, value) {
  await openApp(page, 'settings');
  if (await page.locator(`${win('settings')}.minimized`).count()) await page.click('.task-btn[data-app=settings]');
  await focus(page, 'settings');
  await page.click(`${win('settings')} .set-tab[data-tab=access]`);
  const sel = `#set-access-${key}`;
  if (typeof value === 'boolean') await page.setChecked(sel, value);
  else await page.selectOption(sel, String(value));
  await page.waitForTimeout(150);
}
const classes = (page) => S(page, () => [...document.body.classList].filter((c) => /^(cv-|text-|high-contrast|no-flash)/.test(c)).sort().join(' '));

// Style values that the options change, read from the open apps.
const PROBES = [
  ['.defrag-legend .cell.bad', 'background-color'],
  ['.defrag-legend .cell.fixed', 'background-color'],
  ['.sorter-bin.bin-red .sorter-bin-icon', 'background-color'],
  ['.sorter-bin.bin-green .sorter-bin-icon', 'background-color'],
  ['.sorter-bin.bin-blue .sorter-bin-icon', 'background-color'],
  ['.pm-sw-reinstall', 'background-color'],
  ['.pm-sw-os', 'background-color'],
  ['.ach-badge.got .bdg-a', 'fill'],
  ['.window[data-app=store] .row-desc', 'font-size'],
  ['.desk-icon-label', 'font-size'],
  ['.window-body', 'background-color'],
  ['.window-body', 'color'],
  ['.titlebar', 'background-image'],
  ['.btn', 'border-top-width'],
  ['.wallpaper svg', 'display'],
];
const probe = (page) => S(page, (probes) => probes.map(([sel, prop]) => {
  const el = document.querySelector(sel);
  return el ? getComputedStyle(el).getPropertyValue(prop) : null;
}), PROBES);

// Fake install history so the Installs tab has bars of both kinds, a few programs for
// the share bars, and one achievement in each category for the badge colors.
async function seedInstalls(page) {
  await S(page, async () => {
    const s = window.__bytetime.state;
    const { PROGRAMS } = await import('/js/data.js');
    const { ACHIEVEMENTS } = await import('/js/achv.js');
    PROGRAMS.slice(0, 5).forEach((p, i) => { s.programs[p.id] = 12 - i * 2; });
    const have = new Set(s.achievements.map((a) => a.id));
    const seen = new Set(s.achievements.map((a) => ACHIEVEMENTS.find((x) => x.id === a.id)?.cat));
    for (const a of ACHIEVEMENTS) {
      if (seen.has(a.cat) || have.has(a.id)) continue;
      seen.add(a.cat);
      s.achievements.push({ id: a.id, at: Date.now() });
    }
    const now = Date.now();
    s.installLog = [];
    for (let i = 0; i < 12; i++) {
      const kind = i === 4 || i === 9 ? 'os' : 'reinstall';
      const os = i < 5 ? 0 : i < 10 ? 1 : 2;
      s.installLog.push({ kind, os, lifetime: Math.pow(2, 22 + i * 2.6), seconds: 900 + i * 420, firmware: kind === 'os' ? 0 : 3 + i * 2, at: now - (12 - i) * 3600e3 });
    }
  });
}

const SCENE_A = [['mail', 8, 400, 440, 362], ['store', 944, 8, 328, 754], ['taskmgr', 456, 438, 480, 324], ['defrag', 8, 8, 440, 384], ['sorter', 456, 8, 480, 424]];
const SCENE_B = [['firmware', 640, 416, 632, 346], ['settings', 8, 416, 624, 346], ['achievements', 616, 8, 656, 400], ['perfmon', 8, 8, 600, 400]];

// Scene A: Defrag and Packet Sorter mid-round, with a right and a wrong sort frozen on screen.
async function sceneA(page, name) {
  await S(page, () => { const s = window.__bytetime.state; s.defrag.cooldownLeft = 0; s.sorter.cooldownLeft = 0; });
  await layout(page, SCENE_A);
  await page.waitForTimeout(200);
  await page.click(`${win('defrag')} [data-k=start]`);
  await page.click(`${win('sorter')} [data-k=start]`);
  await page.waitForTimeout(1500);
  // Fix a few blocks so all three block kinds show.
  await S(page, () => {
    const bad = [...document.querySelectorAll('.window[data-app=defrag] .defrag-grid .cell.bad')].slice(0, 3);
    for (const c of bad) c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  await S(page, () => {
    const bins = document.querySelectorAll('.window[data-app=sorter] .sorter-bin');
    bins[0].classList.add('ok');
    bins[2].classList.add('bad');
    // Freeze the flash part way through so the screenshot shows it.
    for (const a of document.getAnimations()) {
      if (a.animationName === 'sorter-flash' || a.animationName === 'sorter-shake') {
        a.pause();
        a.currentTime = 80;
      }
    }
  });
  await page.waitForTimeout(100);
  await shot(page, `a11y-${name}-a.png`);
  const sorterFits = await S(page, () => {
    const body = document.querySelector('.window[data-app=sorter] .window-body');
    const key = body.querySelector('.sorter-bin-key');
    return key.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1;
  });
  await S(page, () => {
    for (const a of document.getAnimations()) a.play();
    document.querySelectorAll('.sorter-bin').forEach((b) => b.classList.remove('ok', 'bad'));
  });
  // Let both rounds end and close their result dialogs.
  await page.waitForTimeout(5200);
  if (await page.locator('.dialog').count()) await shot(page, `a11y-${name}-dialog.png`);
  await answerDialogs(page);
  return { sorterFits };
}

async function sceneB(page, name) {
  await layout(page, SCENE_B);
  await page.click(`${win('perfmon')} .set-tab[data-tab=installs]`);
  await page.click(`${win('settings')} .set-tab[data-tab=access]`);
  await page.waitForTimeout(400);
  await shot(page, `a11y-${name}-b.png`);
  // Every achievement category side by side, with the window maximized.
  await focus(page, 'achievements');
  await page.click(`${win('achievements')} .tb-max`);
  await page.waitForTimeout(300);
  await shot(page, `a11y-${name}-badges.png`);
  await page.click(`${win('achievements')} .tb-max`);
}

// Elements that stick out of their window body sideways (clipped or causing a side scroll).
const overflowX = (page) => S(page, () => {
  const out = [];
  for (const body of document.querySelectorAll('.windows > .window:not(.minimized) .window-body')) {
    if (body.scrollWidth > body.clientWidth + 1) out.push(body.closest('.window').dataset.app + ' scrolls sideways');
    const r = body.getBoundingClientRect();
    for (const el of body.querySelectorAll('.btn, .row-title, .row-desc, .set-row label, .set-hint, .sorter-stats b, .ach-badge-name, .ach-cat, .mail-subject, .pm-legend span, .defrag-legend span')) {
      if (!el.offsetParent) continue;
      const e = el.getBoundingClientRect();
      if (e.right > r.right + 1 || e.left < r.left - 1) out.push(`${body.closest('.window').dataset.app}: ${el.className} "${el.textContent.trim().slice(0, 30)}"`);
    }
  }
  return out;
});

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(base);
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector(win('processor'));
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });
  await S(page, () => window.__bytetime.give(20 * 1048576));
  await page.waitForTimeout(600);
  await answerDialogs(page);
  await page.waitForTimeout(400);
  await answerDialogs(page);
  await seedInstalls(page);
  await S(page, () => document.querySelectorAll('.window .tb-close').forEach((b) => b.click()));

  // ---------------------------------------------------------------- default
  check((await classes(page)) === '', 'no accessibility classes by default');
  const a0 = await sceneA(page, 'default');
  await sceneB(page, 'default');
  const def = await probe(page);
  check(def.every((v) => v !== null), 'every probed element exists');
  check(a0.sorterFits, 'default: the sorter bins fit in the window');

  // ---------------------------------------------------------------- red-green
  await setOpt(page, 'colorVision', 'redgreen');
  check((await classes(page)) === 'cv-redgreen', 'red-green adds cv-redgreen to body');
  let p = await probe(page);
  check(p[0] === 'rgb(230, 97, 0)' && p[1] === 'rgb(31, 78, 158)', `red-green: Defrag blocks are orange and blue (${p[0]}, ${p[1]})`);
  check((await css(page, '.defrag-legend .cell.bad', 'background-image')).includes('repeating-linear-gradient'), 'red-green: blocks to click are striped too');
  check(p[2] !== def[2] && p[3] !== def[3] && p[4] !== def[4], 'red-green: Packet Sorter colors change');
  check(p[5] === 'rgb(90, 160, 240)' && p[6] === 'rgb(240, 138, 36)', 'red-green: Installs chart uses blue and orange');
  check(p[7] !== def[7], `red-green: achievement badge colors change (${def[7]} to ${p[7]})`);
  check((await css(page, '.pm-bar-os', 'fill')) === 'rgb(240, 138, 36)', 'red-green: OS Upgrade bars follow the legend');
  check(p.slice(8).join() === def.slice(8).join(), 'red-green: nothing else changes');
  await sceneA(page, 'redgreen');
  await sceneB(page, 'redgreen');

  // ---------------------------------------------------------------- blue-yellow
  await setOpt(page, 'colorVision', 'blueyellow');
  check((await classes(page)) === 'cv-blueyellow', 'blue-yellow replaces cv-redgreen with cv-blueyellow');
  p = await probe(page);
  check(p[0] === 'rgb(208, 33, 58)' && p[1] === 'rgb(0, 105, 95)', `blue-yellow: Defrag blocks are red and teal (${p[0]}, ${p[1]})`);
  check(p[5] === 'rgb(42, 179, 160)' && p[6] === 'rgb(240, 80, 110)', 'blue-yellow: Installs chart uses teal and red');
  check(p[3] !== def[3] && p[4] !== def[4], 'blue-yellow: green and blue sorter bins change');
  await sceneA(page, 'blueyellow');
  await sceneB(page, 'blueyellow');

  await setOpt(page, 'colorVision', 'standard');
  check((await classes(page)) === '', 'standard colors removes the class');
  check((await probe(page)).join() === def.join(), 'standard colors restores the default look');

  // ---------------------------------------------------------------- text size
  await setOpt(page, 'textSize', 115);
  check((await classes(page)) === 'text-115', 'text size 115% adds text-115');
  check(Math.abs((await px(page, `${win('store')} .row-desc`)) - 11 * 1.15) < 0.05, '115%: store descriptions grow');
  await setOpt(page, 'textSize', 130);
  check((await classes(page)) === 'text-130', 'text size 130% adds text-130');
  await layout(page, SCENE_A);
  check(Math.abs((await px(page, `${win('store')} .row-desc`)) - 11 * 1.3) < 0.05, `130%: store description is 14.3px (${await px(page, `${win('store')} .row-desc`)})`);
  check(Math.abs((await px(page, '.desk-icon-label')) - 11.5 * 1.3) < 0.05, '130%: desktop labels grow');
  check((await px(page, `${win('store')} .row-title`)) > 15, '130%: window text grows');
  check((await px(page, '.tray-clock')) > 14 && (await px(page, '.task-label')) > 14, '130%: taskbar text grows');
  check((await px(page, `${win('store')} .title-text`)) >= 16.9 - 0.05, '130%: title bars grow');
  const zoom = await S(page, () => document.querySelector('.window[data-app=store]').getBoundingClientRect().width);
  check(zoom === 328, 'text size does not resize windows');
  const a130 = await sceneA(page, 'text130');
  check(a130.sorterFits, '130%: the sorter bins still fit');
  let over = await overflowX(page);
  check(over.length === 0, '130%: nothing sticks out sideways in scene A' + (over.length ? ': ' + over.join('; ') : ''));
  await sceneB(page, 'text130');
  over = await overflowX(page);
  check(over.length === 0, '130%: nothing sticks out sideways in scene B' + (over.length ? ': ' + over.join('; ') : ''));
  // Start menu and a dialog at 130%.
  await page.click('#start-button');
  await page.waitForTimeout(200);
  await shot(page, 'a11y-text130-start.png');
  const menuFits = await S(page, () => {
    const m = document.querySelector('#start-menu').getBoundingClientRect();
    return [...document.querySelectorAll('#start-menu .start-item-name, #start-menu .start-stat')].every((e) => e.getBoundingClientRect().right <= m.right + 1);
  });
  check(menuFits, '130%: start menu items fit');
  await page.click('#start-button');
  await setOpt(page, 'textSize', 100);
  check((await classes(page)) === '', 'normal text size removes the class');
  check((await probe(page)).join() === def.join(), 'normal text size restores the default look');

  // ---------------------------------------------------------------- high contrast
  await setOpt(page, 'highContrast', true);
  check((await classes(page)) === 'high-contrast', 'high contrast adds high-contrast');
  p = await probe(page);
  check(p[10] === 'rgb(0, 0, 0)' && p[11] === 'rgb(255, 255, 255)', 'high contrast: black window body, white text');
  check(p[12] === 'none' && (await css(page, '.window.active .titlebar', 'background-color')) === 'rgb(0, 0, 122)', 'high contrast: solid dark title bar');
  check(p[13] === '2px', 'high contrast: 2px button borders');
  check(p[14] === 'none' && (await css(page, '.wallpaper', 'background-color')) === 'rgb(0, 0, 0)', 'high contrast: plain black wallpaper');
  check((await css(page, '.window.active', 'outline-color')) === 'rgb(255, 212, 0)', 'high contrast: the active window has a yellow edge');
  check((await css(page, `${win('settings')} .set-tab.active`, 'border-top-color')) === 'rgb(255, 212, 0)', 'high contrast: the chosen tab is yellow');
  const gradients = await S(page, () => [...document.querySelectorAll('.window-body *:not(select)')]
    .filter((e) => e.offsetParent && /gradient|url\(/.test(getComputedStyle(e).backgroundImage) && !e.matches('.cell, .cz-swatch'))
    .map((e) => e.className));
  check(gradients.length === 0, 'high contrast: no gradients in window bodies' + (gradients.length ? ': ' + gradients.slice(0, 5).join(', ') : ''));
  // Disabled controls stay visible: a dimmer gray, still readable on black.
  await S(page, () => { window.__bytetime.state.bytes = 0; });
  await layout(page, SCENE_A);
  await page.waitForTimeout(300);
  const dim = await css(page, `${win('store')} .btn:disabled`, 'color');
  check(dim === 'rgb(154, 154, 154)', `high contrast: disabled buttons are gray (${dim})`);
  await S(page, () => window.__bytetime.give(20 * 1048576));
  await answerDialogs(page);
  await sceneA(page, 'contrast');
  await sceneB(page, 'contrast');
  await page.click('#start-button');
  await page.hover('.start-item[data-app=defrag]');
  await page.waitForTimeout(200);
  check((await css(page, '.start-item[data-app=defrag]', 'background-color')) === 'rgb(255, 212, 0)', 'high contrast: the start menu item under the pointer is yellow');
  await shot(page, 'a11y-contrast-start.png');
  await page.click('#start-button');
  // Other version themes: the same black, white and yellow.
  for (const [v, id] of [[4, 'fudge'], [8, 'jalebi']]) {
    await S(page, (v) => window.__bytetime.applyTheme(v), v);
    await page.waitForTimeout(200);
    const t = await probe(page);
    check(t[10] === 'rgb(0, 0, 0)' && t[11] === 'rgb(255, 255, 255)' && (await css(page, '.window.active .titlebar', 'background-color')) === 'rgb(0, 0, 122)', `high contrast works with the ${id} theme`);
    await shot(page, `a11y-contrast-${id}.png`);
  }
  await S(page, () => window.__bytetime.applyTheme(window.__bytetime.state.osVersion));
  // High contrast and a color vision option together: high contrast wins for Defrag.
  await setOpt(page, 'colorVision', 'redgreen');
  check((await css(page, '.defrag-legend .cell.bad', 'background-color')) === 'rgb(255, 212, 0)', 'high contrast Defrag colors win over the color vision palette');
  await setOpt(page, 'colorVision', 'standard');
  await setOpt(page, 'highContrast', false);
  check((await classes(page)) === '', 'turning high contrast off removes the class');
  check((await probe(page)).join() === def.join(), 'turning high contrast off restores the default look');

  // ---------------------------------------------------------------- reduce flashing
  // Only one random event can be up at a time: the pop-up first, then the packet.
  await layout(page, SCENE_B);
  await S(page, () => window.__bytetime.spawnEvent('popup'));
  await page.waitForSelector('.popup-flash');
  check((await css(page, '.popup-flash', 'animation-name')) === 'popup-blink', 'the pop-up headline blinks by default');
  await setOpt(page, 'reduceFlashing', true);
  check((await classes(page)) === 'no-flash', 'reduce flashing adds no-flash');
  check((await css(page, '.popup-flash', 'animation-name')) === 'none', 'reduce flashing: the pop-up headline stops blinking');
  await focus(page, 'popup');
  await shot(page, 'a11y-noflash-popup.png');
  await page.click('.popup-no');
  check(await S(page, () => window.__bytetime.spawnEvent('packet')), 'a Lucky Packet spawns');
  await page.waitForSelector('.lucky-packet');
  await page.waitForTimeout(1200);
  check((await css(page, '.lucky-packet', 'animation-name')) === 'none', 'reduce flashing: the Lucky Packet stops pulsing');
  check((await css(page, '.lucky-packet', 'filter')).includes('drop-shadow'), 'reduce flashing: the packet keeps a steady glow');
  await shot(page, 'a11y-noflash-packet.png');
  await setOpt(page, 'reduceFlashing', false);
  check((await css(page, '.lucky-packet', 'animation-name')) === 'packet-pulse', 'turning reduce flashing off brings the pulse back');
  // The other effects, checked on stand-in elements with the classes that start them.
  await setOpt(page, 'reduceFlashing', true);
  const others = await S(page, () => {
    const add = (html) => { const d = document.createElement('div'); d.innerHTML = html; document.querySelector('#desktop').appendChild(d); return d; };
    const holder = add('<div class="tour-target">x</div><div class="app-defrag running"><div class="cell bad"></div></div><div class="sorter-bin bad"><div class="sorter-bin-box"></div></div>');
    document.querySelector('.tray-mail').classList.add('has-unread');
    document.querySelector('.tray-save').classList.add('active');
    const get = (sel, pseudo) => getComputedStyle(document.querySelector(sel), pseudo || null).animationName;
    const r = {
      tour: get('.tour-target'), cell: get('.app-defrag.running .cell.bad'), shake: get('.sorter-bin.bad'),
      flash: get('.sorter-bin.bad .sorter-bin-box', '::after'), mail: get('.tray-mail'), save: get('.tray-save'),
      tourOutline: getComputedStyle(document.querySelector('.tour-target')).outlineStyle,
    };
    holder.remove();
    document.querySelector('.tray-save').classList.remove('active');
    return r;
  });
  check(Object.entries(others).filter(([k]) => k !== 'tourOutline').every(([, v]) => v === 'none'), 'reduce flashing: tour glow, Defrag pop-in, sorter flash and shake, mail wiggle and save blink all stop');
  check(others.tourOutline === 'solid', 'reduce flashing: the tour target keeps a steady outline');
  await setOpt(page, 'reduceFlashing', false);
  check((await classes(page)) === '', 'turning reduce flashing off removes the class');
  await page.waitForSelector('.lucky-packet', { state: 'detached', timeout: 9000 });
  check((await probe(page)).join() === def.join(), 'with every option off the look is the default again');

  // ---------------------------------------------------------------- saved options on a fresh start
  // Options saved in the prefs apply from the first frame: the login screen and the tour.
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx2.addInitScript(() => {
    if (!sessionStorage.getItem('a11y-seeded')) {
      localStorage.setItem('bytetime.prefs', JSON.stringify({ access: { textSize: 130, highContrast: true, colorVision: 'redgreen', reduceFlashing: true } }));
      sessionStorage.setItem('a11y-seeded', '1');
    }
  });
  const page2 = await ctx2.newPage();
  page2.on('pageerror', (e) => errors.push(e.message));
  page2.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page2.goto(base + '&tour=1');
  await page2.waitForSelector('#login:not([hidden])');
  check((await classes(page2)) === 'cv-redgreen high-contrast no-flash text-130', 'saved options apply at start');
  check((await css(page2, '#login', 'background-color')) === 'rgb(0, 0, 0)', 'high contrast: black login screen');
  await shot(page2, 'a11y-all-login.png');
  await page2.click('#login-user');
  await page2.waitForSelector('.tour');
  await page2.waitForTimeout(400);
  check((await px(page2, '.tour')) === 15.6, 'the tour bubble text grows');
  await shot(page2, 'a11y-all-tour.png');
  await page2.click('.tour .btn');
  await page2.waitForTimeout(300);
  check((await css(page2, '.tour-target', 'animation-name')) === 'none', 'reduce flashing: the tour target does not glow');
  await shot(page2, 'a11y-all-tour-target.png');
  await ctx2.close();

  check(errors.length === 0, 'no page or console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll checks passed');
  process.exit(results.failures ? 1 : 0);
})();
