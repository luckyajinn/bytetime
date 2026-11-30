// Controller support in headless Chromium with a fake standard gamepad.
// Run: node tests/gamepad.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const MB = 1024 * 1024;
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

// Replaces navigator.getGamepads with a pad the test drives through window.__pad.
function fakePad() {
  const pad = {
    id: 'Test pad (standard)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  };
  window.__pad = pad;
  window.__padOn = false;
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]) });
  const send = (type) => {
    const e = new Event(type);
    Object.defineProperty(e, 'gamepad', { value: pad });
    window.dispatchEvent(e);
  };
  window.__connectPad = () => {
    window.__padOn = true;
    send('gamepadconnected');
  };
  window.__disconnectPad = () => {
    window.__padOn = false;
    send('gamepaddisconnected');
  };
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(fakePad);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  const S = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const axes = (a) => S((v) => (window.__pad.axes = v), a);
  const btn = (i, on) => S(([n, v]) => (window.__pad.buttons[n] = { pressed: v, touched: v, value: v ? 1 : 0 }), [i, on]);
  const tap = async (i, hold = 60) => {
    await btn(i, true);
    await wait(hold);
    await btn(i, false);
    await wait(60);
  };
  const pos = () => S(() => window.__gamepad.pos);
  const center = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    return b && { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  // Steers the left stick until the cursor reaches (x, y).
  const moveTo = async (x, y) => {
    for (let i = 0; i < 500; i++) {
      const p = await pos();
      const dx = x - p.x;
      const dy = y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 4) {
        await axes([0, 0, 0, 0]);
        await wait(40);
        return true;
      }
      const k = Math.min(1, 0.21 + d / 260);
      await axes([(dx / d) * k, (dy / d) * k, 0, 0]);
      await wait(16);
    }
    await axes([0, 0, 0, 0]);
    return false;
  };
  const moveToSel = async (sel) => {
    const c = await center(sel);
    return !!c && (await moveTo(c.x, c.y));
  };
  const activeApp = () => S(() => document.querySelector('#windows .window.active')?.dataset.app || null);
  const bytes = () => S(() => window.__bytetime.state.bytes);

  // ---------------------------------------------------------------- boot and connect
  await page.goto(base);
  await page.addStyleTag({ url: '/css/gamepad.css' });
  await page.waitForFunction(() => window.__gamepad && window.__connectPad);
  await S(() => window.__connectPad());
  check(await page.isVisible('#gp-hints'), 'hint bar shows when a controller connects');
  const hintText = await page.textContent('#gp-hints');
  check(/A\s*Click/.test(hintText) && /B\s*Back/.test(hintText) && /Menu/.test(hintText), 'hint bar lists A Click, B Back, Start Menu');
  check((await page.textContent('#gp-toast')).includes('Controller connected'), 'toast says Controller connected');
  check(await S(() => window.__gamepad.running), 'polling runs while a pad is connected');
  await tap(B.A); // on the boot screen this just must not throw
  await tap(B.B);
  await tap(B.START);

  // ---------------------------------------------------------------- cursor and login
  await page.waitForSelector('#login:not([hidden])');
  const p0 = await pos();
  await axes([1, 0, 0, 0]);
  await wait(250);
  await axes([0, 0, 0, 0]);
  await wait(40);
  const p1 = await pos();
  check(p1.x > p0.x + 40 && Math.abs(p1.y - p0.y) < 2, `left stick moves the cursor right (${Math.round(p0.x)} to ${Math.round(p1.x)})`);
  check(await page.isVisible('#gp-cursor'), 'drawn cursor shows when the stick moves');
  const cb = await page.locator('#gp-cursor svg').boundingBox();
  check(cb.width >= 24 && cb.height >= 26 && cb.height <= 30, `cursor is ${cb.width}x${cb.height} px`);
  await axes([0.1, 0.1, 0, 0]);
  await wait(150);
  const p2 = await pos();
  check(p2.x === p1.x && p2.y === p1.y, 'small stick drift inside the dead zone does not move the cursor');
  await axes([0, 0, 0, 0]);

  check(await moveToSel('#login-user'), 'cursor reaches the login tile');
  await tap(B.A);
  await page.waitForSelector('#desktop:not([hidden])', { timeout: 3000 });
  check(true, 'A on the user tile signs in');
  await S(() => (window.__bytetime.state.eventTimer = 1e9));
  await page.waitForSelector('.window[data-app=processor]');

  // ---------------------------------------------------------------- A and Y on PROCESS
  let before = await bytes();
  await moveToSel('.window[data-app=processor] [data-k=process]');
  await tap(B.A);
  check((await bytes()) > before, 'A on the PROCESS button makes Bytes');
  before = await bytes();
  await tap(B.Y);
  await tap(B.Y);
  check((await bytes()) >= before + 2, 'Y presses PROCESS');

  // ---------------------------------------------------------------- desktop icons
  await moveToSel('.desk-icon[data-app=settings]');
  await tap(B.A);
  check(await S(() => document.querySelector('.desk-icon[data-app=settings]').classList.contains('selected')), 'one A selects a desktop icon');
  await wait(500); // longer than a double click
  await tap(B.A, 50);
  await tap(B.A, 50);
  await page.waitForSelector('.window[data-app=settings]', { timeout: 2000 }).catch(() => {});
  check(await page.isVisible('.window[data-app=settings]'), 'a quick double A on a desktop icon opens the app');
  await moveToSel('.desk-icon[data-app=store]');
  await wait(300);
  await shot(page, 'gamepad-cursor.png');

  // ---------------------------------------------------------------- dragging a window
  const r0 = await S(() => { const w = document.querySelector('.window[data-app=settings]'); return { l: w.offsetLeft, t: w.offsetTop }; });
  await moveToSel('.window[data-app=settings] .title-text');
  const c0 = await pos();
  await btn(B.A, true);
  await wait(50);
  await axes([0.9, 0.5, 0, 0]);
  await wait(300);
  await axes([0, 0, 0, 0]);
  await wait(50);
  await btn(B.A, false);
  await wait(60);
  const c1 = await pos();
  const r1 = await S(() => { const w = document.querySelector('.window[data-app=settings]'); return { l: w.offsetLeft, t: w.offsetTop }; });
  const dx = r1.l - r0.l;
  const dy = r1.t - r0.t;
  check(dx > 30 && Math.abs(dx - (c1.x - c0.x)) < 3 && Math.abs(dy - (c1.y - c0.y)) < 3, `holding A on a title bar drags the window (${dx}, ${dy})`);
  const r2 = await S(() => document.querySelector('.window[data-app=settings]').offsetLeft);
  await axes([1, 0, 0, 0]);
  await wait(150);
  await axes([0, 0, 0, 0]);
  check((await S(() => document.querySelector('.window[data-app=settings]').offsetLeft)) === r2, 'the window stops following after A is released');

  // ---------------------------------------------------------------- LB and RB
  const order = await S(() => [...document.querySelectorAll('#task-list .task-btn')].map((b) => b.dataset.app));
  const a0 = await activeApp();
  await tap(B.RB);
  const a1 = await activeApp();
  check(a1 === order[(order.indexOf(a0) + 1) % order.length], `RB moves to the next window (${a0} to ${a1})`);
  await tap(B.RB);
  await tap(B.LB);
  check((await activeApp()) === a1, 'LB moves back to the previous window');
  await tap(B.LB);
  check((await activeApp()) === a0, `LB again returns to ${a0}`);

  // ---------------------------------------------------------------- D-pad sends arrow keys
  await S(() => {
    window.__keys = [];
    document.addEventListener('keydown', (e) => window.__keys.push(e.key + (e.repeat ? '*' : '')));
    document.activeElement?.blur();
  });
  for (const k of [B.UP, B.DOWN, B.LEFT, B.RIGHT]) await tap(k);
  check((await S(() => window.__keys.join(','))) === 'ArrowUp,ArrowDown,ArrowLeft,ArrowRight', 'D-pad sends ArrowUp, ArrowDown, ArrowLeft and ArrowRight to the document');
  await S(() => (window.__keys = []));
  await btn(B.RIGHT, true);
  await wait(700);
  await btn(B.RIGHT, false);
  await wait(60);
  const held = await S(() => window.__keys);
  check(held[0] === 'ArrowRight' && held.length >= 3 && held.slice(1).every((k) => k === 'ArrowRight*'), `holding the D-pad repeats the key (${held.length} presses)`);

  // ---------------------------------------------------------------- start menu
  await S(() => (window.__keys = []));
  await tap(B.START);
  check(await page.isVisible('#start-menu'), 'Start opens the start menu');
  const f0 = await S(() => document.activeElement?.dataset.app);
  check(f0 === 'processor' && (await S(() => document.activeElement.classList.contains('start-item'))), 'the first start menu item has focus');
  await tap(B.DOWN);
  const f1 = await S(() => document.activeElement?.dataset.app);
  check(f1 === 'store', `D-pad down moves to the next start menu item (${f1})`);
  check((await S(() => getComputedStyle(document.activeElement).outlineStyle)) === 'dotted', 'focused start menu item has a dotted focus ring');
  check((await S(() => window.__keys.length)) === 0, 'D-pad in the start menu does not leak arrow keys to apps');
  await tap(B.RIGHT);
  check(await S(() => document.activeElement.classList.contains('quick-link')), 'D-pad right moves to the settings links column');
  await tap(B.LEFT);
  await tap(B.UP);
  await tap(B.DOWN);
  await shot(page, 'gamepad-start-menu.png');
  const picked = await S(() => document.activeElement?.dataset.app);
  await tap(B.A);
  check(!(await page.isVisible('#start-menu')) && (await activeApp()) === picked, `A on the focused start item opens it (${picked})`);

  // ---------------------------------------------------------------- Back opens Settings, X opens the right-click menu
  await S(() => document.querySelector('.window[data-app=settings] .tb-close').click());
  await tap(B.BACK);
  check(await page.isVisible('.window[data-app=settings]'), 'Back opens Settings');
  const spot = await S(() => {
    for (let y = 750; y > 20; y -= 20) for (let x = 1260; x > 20; x -= 20) {
      const el = document.elementFromPoint(x, y);
      if (el && ['desktop-wallpaper', 'desktop-icons', 'windows'].includes(el.id)) return { x, y };
    }
    return null;
  });
  await moveTo(spot.x, spot.y);
  await tap(B.X);
  check(await page.isVisible('.context-menu'), 'X opens the right-click menu at the cursor');
  await tap(B.B);
  check(!(await page.isVisible('.context-menu')), 'B closes the right-click menu');

  // ---------------------------------------------------------------- the mouse takes over
  await page.mouse.move(640, 300);
  await page.mouse.move(650, 310);
  check(!(await page.isVisible('#gp-cursor')) && !(await S(() => window.__gamepad.cursorShown)), 'moving the mouse hides the drawn cursor');
  await axes([0.5, 0, 0, 0]);
  await wait(80);
  await axes([0, 0, 0, 0]);
  const pm = await pos();
  check((await page.isVisible('#gp-cursor')) && Math.abs(pm.y - 310) < 2, 'the stick brings it back from the mouse position');

  // ---------------------------------------------------------------- keyboard
  await S(() => document.querySelector('.window[data-app=settings] .tb-close').click());
  await S(() => document.querySelector('.desk-icon[data-app=settings]').focus());
  check((await S(() => getComputedStyle(document.querySelector('.desk-icon[data-app=settings] .desk-icon-label')).outlineStyle)) === 'dotted', 'focused desktop icon shows a dotted ring');
  await page.keyboard.press('Space');
  await wait(100);
  check(await page.isVisible('.window[data-app=settings]'), 'Space on a focused desktop icon opens it');
  const rings = await S(() => ['.task-btn', '.set-tab'].map((sel) => {
    const el = document.querySelector(sel);
    el.focus();
    return getComputedStyle(el).outlineStyle;
  }));
  check(rings.every((r) => r === 'dotted'), `task buttons and Settings tabs show dotted focus rings (${rings})`);

  // ---------------------------------------------------------------- B: dialog, then start menu, then window
  await S(() => document.activeElement?.blur());
  await S(() => window.__bytetime.give(1100));
  await page.waitForSelector('.modal-overlay .dialog', { timeout: 3000 });
  await S(() => (window.__bytetime.state.eventTimer = 1e9));
  const firstBtn = await S(() => document.activeElement?.textContent);
  check(/^Open/.test(firstBtn), `the dialog starts with focus on its first button (${firstBtn})`);
  await tap(B.RIGHT);
  const secondBtn = await S(() => document.activeElement?.textContent);
  check(secondBtn !== firstBtn && !!secondBtn, `D-pad right moves to the next dialog button (${secondBtn})`);
  await tap(B.LEFT);
  check((await S(() => document.activeElement?.textContent)) === firstBtn, 'D-pad left moves back');
  for (let i = 0; i < 3 && (await S(() => document.activeElement?.textContent)) !== 'Later'; i++) await tap(B.RIGHT);
  check((await S(() => document.activeElement?.textContent)) === 'Later', 'and on to Later');
  await page.keyboard.press('Enter');
  await wait(100);
  check(!(await page.isVisible('.window[data-app=mail]')), 'keyboard Enter presses the dialog button picked with the arrows (Later)');
  for (let i = 0; i < 6 && (await page.isVisible('.modal-overlay')); i++) {
    await tap(B.B);
    await wait(120);
  }
  await S(() => window.__bytetime.give(8 * 1024));
  await page.waitForSelector('.dialog:has-text("Recycle Bin")', { timeout: 3000 });
  await S(() => (window.__bytetime.state.eventTimer = 1e9));
  for (let i = 0; i < 6 && (await page.isVisible('.modal-overlay')); i++) {
    await tap(B.B);
    await wait(120);
  }
  check(!(await page.isVisible('.modal-overlay')), 'B closes the dialog');
  check(!(await page.isVisible('.window[data-app=recycle]')), 'B chose the cancel button (Later), so Recycle Bin did not open');
  await tap(B.START);
  check(await page.isVisible('#start-menu'), 'Start opens the menu again');
  await tap(B.B);
  check(!(await page.isVisible('#start-menu')), 'B closes the start menu');
  const open0 = await S(() => document.querySelectorAll('#windows .window').length);
  const act = await activeApp();
  await tap(B.B);
  const open1 = await S(() => document.querySelectorAll('#windows .window').length);
  check(open1 === open0 - 1 && !(await page.isVisible(`.window[data-app=${act}]`)), `B closes the active window (${act})`);

  // ---------------------------------------------------------------- hint bar on the desktop
  await S(() => window.__connectPad());
  await wait(250);
  await shot(page, 'gamepad-hints.png');
  const hb = await page.locator('#gp-hints').boundingBox();
  check(hb.y + hb.height <= 800 - 30 && hb.x + hb.width <= 1280, 'hint bar sits above the taskbar at the bottom right');
  await page.waitForSelector('#gp-hints', { state: 'hidden', timeout: 8000 });
  check(true, 'hint bar hides itself after about 6 seconds');

  // ---------------------------------------------------------------- many unlocks: B answers each dialog with Later
  await S((n) => window.__bytetime.give(n), 136 * MB);
  await wait(400);
  let answered = 0;
  for (let i = 0; i < 30; i++) {
    if (!(await page.isVisible('.modal-overlay'))) {
      await wait(400);
      if (!(await page.isVisible('.modal-overlay'))) break;
    }
    await tap(B.B);
    answered++;
    await wait(80);
  }
  await S(() => (window.__bytetime.state.eventTimer = 1e9));
  check(answered >= 1 && !(await page.isVisible(".modal-overlay")), `B answered ${answered} unlock dialogs (apps that unlock together share one)`);

  // ---------------------------------------------------------------- right stick scrolls a long list
  // The Achievements app opens at 4 achievements: add a few programs and clicks for them.
  await S(() => {
    const s = window.__bytetime.state;
    s.programs.textpad = Math.max(2, s.programs.textpad);
    s.programs.screensaver = Math.max(1, s.programs.screensaver);
    s.clicks += 120;
  });
  await page.waitForSelector('.desk-icon[data-app=achievements]', { timeout: 3000 });
  for (let i = 0; i < 6 && (await page.isVisible('.modal-overlay')); i++) {
    await tap(B.B);
    await wait(120);
  }
  await moveToSel('.desk-icon[data-app=achievements]');
  await tap(B.A, 50);
  await tap(B.A, 50);
  await page.waitForSelector('.window[data-app=achievements] .ach-grid', { timeout: 2000 });
  const grid = '.window[data-app=achievements] .ach-grid';
  check(await S((sel) => { const g = document.querySelector(sel); return g.scrollHeight > g.clientHeight; }, grid), 'the Achievements grid is long enough to scroll');
  await moveToSel(grid);
  await axes([0, 0, 0, 1]);
  await wait(400);
  await axes([0, 0, 0, 0]);
  const st = await S((sel) => document.querySelector(sel).scrollTop, grid);
  check(st > 50, `right stick down scrolls the list under the cursor (${st} px)`);
  await axes([0, 0, 0, -1]);
  await wait(500);
  await axes([0, 0, 0, 0]);
  check((await S((sel) => document.querySelector(sel).scrollTop, grid)) === 0, 'right stick up scrolls back to the top');

  // ---------------------------------------------------------------- Setup screen
  await S(() => document.querySelector('.desk-icon[data-app=firmware]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
  await page.waitForSelector('.window[data-app=firmware] [data-k=reinstall]');
  await moveToSel('.window[data-app=firmware] [data-k=reinstall]');
  await tap(B.A);
  await page.waitForSelector('.dialog:has-text("Reinstall ByteTime OS")');
  await moveToSel('.dialog .btn[data-i="0"]');
  await tap(B.A);
  await page.waitForSelector('#setup:not([hidden])', { timeout: 15000 });
  check(true, 'A confirms the reinstall dialog and Setup opens');
  await moveToSel('[data-setup=next]');
  await tap(B.A);
  check((await page.textContent('.setup-title')) === 'Personalize', 'A on Next moves Setup to Personalize');
  await tap(B.B);
  check((await page.textContent('.setup-title')) === 'Firmware upgrades', 'B on Setup goes back a step');
  for (let i = 0; i < 3; i++) {
    await moveToSel('[data-setup=next], [data-setup=finish]');
    await tap(B.A);
  }
  await page.waitForSelector('#login:not([hidden])', { timeout: 5000 });
  check(true, 'A on Finish leaves Setup for the login screen');

  // ---------------------------------------------------------------- disconnect
  await S(() => window.__disconnectPad());
  await wait(100);
  check(!(await S(() => window.__gamepad.running)), 'polling stops when the pad disconnects');
  check(!(await page.isVisible('#gp-cursor')), 'cursor hides on disconnect');
  check((await page.textContent('#gp-toast')).includes('Controller disconnected'), 'toast says Controller disconnected');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);

  // ---------------------------------------------------------------- no Gamepad API at all
  const bare = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await bare.addInitScript(() => {
    delete Navigator.prototype.getGamepads;
  });
  const page2 = await bare.newPage();
  const errors2 = [];
  page2.on('pageerror', (e) => errors2.push(e.message));
  page2.on('console', (m) => m.type() === 'error' && errors2.push(m.text()));
  await page2.goto(base);
  await page2.addStyleTag({ url: '/css/gamepad.css' });
  await page2.waitForSelector('#login:not([hidden])');
  await page2.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  await page2.waitForTimeout(100);
  check(!(await page2.evaluate(() => window.__gamepad.running)) && errors2.length === 0, `no Gamepad API: nothing runs and nothing throws${errors2.length ? ': ' + errors2.join(' | ') : ''}`);

  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll gamepad checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
