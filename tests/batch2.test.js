// Batch 2 playthrough in headless Chromium: Recycle Bin, Defrag, Firmware and reinstall,
// start menu quick settings, the Settings tabs, prefs storage, and v1 save migration.
// Run: node tests/batch2.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const KB = 1024;
const MB = KB * 1024;

// Answers every unlock dialog: opens the one named `open`, says Later to the rest.
async function answerDialogs(page, open = null) {
  for (let i = 0; i < 12; i++) {
    const dlg = page.locator('.dialog').last();
    try {
      await dlg.waitFor({ timeout: 700 });
    } catch {
      return;
    }
    const text = await dlg.textContent();
    if (open && text.includes(open)) {
      // Apps that unlock together share a dialog with an "Open <name>" button each.
      const named = dlg.locator('.btn', { hasText: `Open ${open}` });
      await ((await named.count()) ? named.first() : dlg.locator('.btn[data-i="0"]')).click();
    }
    else await dlg.locator('.btn').last().click();
  }
}

const S = (page, fn) => page.evaluate(fn);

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
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => window.__bytetime.give(20));
  await page.click('.program[data-id=textpad] [data-k=buy]');
  await answerDialogs(page);
  await S(page, () => window.__bytetime.give(307200));
  await answerDialogs(page);
  const apps = await S(page, () => window.__bytetime.state.apps);
  check(['control', 'mail', 'recycle', 'taskmgr', 'defrag'].every((a) => apps.includes(a)), 'Control Center, Mail, Recycle Bin, Task Manager and Defrag unlocked by 300 KB');
  await S(page, () => document.querySelectorAll('.window .tb-close').forEach((b) => b.click()));

  // ---------------------------------------------------------------- Recycle Bin
  await S(page, () => (window.__bytetime.state.junkTimer = 0));
  await page.dblclick('.desk-icon[data-app=recycle]');
  await page.waitForSelector('.window[data-app=recycle] .file');
  await page.waitForFunction(() => document.querySelector('.desk-icon[data-app=recycle]').dataset.full === '1', null, { timeout: 2000 }).catch(() => {});
  check((await page.getAttribute('.desk-icon[data-app=recycle]', 'data-full')) === '1', 'Recycle Bin desktop icon shows as full');
  const b0 = await S(page, () => window.__bytetime.state.bytes);
  await page.click('.window[data-app=recycle] [data-del]');
  const b1 = await S(page, () => window.__bytetime.state.bytes);
  check(b1 > b0, `deleting a junk file pays out (+${(b1 - b0).toFixed(0)} B)`);
  await S(page, () => (window.__bytetime.state.junkTimer = 0));
  await page.waitForSelector('.window[data-app=recycle] .file');
  await S(page, () => (window.__bytetime.state.junkTimer = 0));
  await page.waitForFunction(() => document.querySelectorAll('.window[data-app=recycle] .file').length >= 2);
  await shot(page, '10-recycle.png');
  await page.click('.window[data-app=recycle] [data-k=empty]');
  await page.waitForTimeout(400);
  check((await S(page, () => window.__bytetime.state.recycle.length)) === 0, 'Empty Recycle Bin clears every file');
  check((await S(page, () => window.__bytetime.state.stats.junkDeleted)) >= 3, 'junk deleted count is tracked');
  check((await page.getAttribute('.desk-icon[data-app=recycle]', 'data-full')) === '0', 'icon goes back to empty');
  await page.click('.window[data-app=recycle] .tb-close');

  // ---------------------------------------------------------------- Defrag
  await page.dblclick('.desk-icon[data-app=defrag]');
  await page.waitForSelector('.window[data-app=defrag]');
  await page.click('[data-k=start]');
  const until = Date.now() + 4500;
  let clicked = 0;
  while (Date.now() < until && !(await page.locator('.dialog').count())) {
    const bad = page.locator('.window[data-app=defrag] .cell.bad').first();
    if (await bad.count()) {
      await bad.dispatchEvent('pointerdown');
      clicked++;
      if (clicked === 6) await shot(page, '11-defrag.png');
    } else await page.waitForTimeout(50);
  }
  await page.waitForSelector('.dialog:has-text("Defrag complete")');
  const d = await S(page, () => window.__bytetime.state.defrag);
  check(d.boost > 1 && d.boostLeft > 0, `Defrag gives a boost (x${d.boost.toFixed(2)} for ${Math.round(d.boostLeft)}s)`);
  check(d.cooldownLeft > 0, 'Defrag goes on cooldown after a run');
  await page.click('.dialog .btn[data-i="0"]');
  check(await page.isDisabled('[data-k=start]'), 'Start button is disabled during cooldown');
  // A big run can earn the fourth achievement, which installs the Achievements app.
  await answerDialogs(page);
  await page.click('.window[data-app=defrag] .tb-close');
  await page.dblclick('.desk-icon[data-app=processor]');
  check(await page.isVisible('[data-k=boost]'), 'Byte Processor shows the active Defrag boost');

  // ---------------------------------------------------------------- Firmware and reinstall
  await S(page, () => window.__bytetime.give(136314880));
  await answerDialogs(page, 'Firmware');
  await page.waitForSelector('.window[data-app=firmware]');
  check((await page.textContent('[data-k=gain]')).includes('+2 Firmware'), 'Firmware app offers +2 Firmware at 130 MB');
  await shot(page, '12-firmware.png');
  await page.click('[data-k=reinstall]');
  await page.waitForSelector('.dialog:has-text("Reinstall ByteTime OS")');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#boot:not([hidden])');
  check((await page.textContent('#boot-foot')).includes('Reinstalling'), 'reinstall shows the install screen');
  await page.waitForSelector('#setup:not([hidden])');
  check((await page.textContent('#setup')).includes('earned you 2 Firmware'), 'Setup reports 2 Firmware earned');
  await page.click('[data-setup=next]');
  await page.click('[data-setup=next]');
  await page.click('[data-setup=finish]');
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  const st = await S(page, () => {
    const s = window.__bytetime.state;
    return { bytes: s.bytes, fw: s.firmware, n: s.reinstalls, progs: Object.values(s.programs).reduce((a, b) => a + b, 0), ups: s.upgrades.length, apps: s.apps.length };
  });
  check(st.fw === 2 && st.n === 1, 'Firmware 2 and 1 reinstall recorded');
  check(st.bytes < 50 && st.progs === 0 && st.ups === 0, 'Bytes, programs and upgrades are reset');
  const nApps = await S(page, async () => (await import('/js/data.js')).APPS.length);
  check(st.apps === nApps && (await page.locator('.desk-icon').count()) === nApps, `all ${nApps} apps stay unlocked after reinstall (Help and Controls included)`);
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=firmware]');
  await page.click('[data-fw=overclock]');
  const fw = await S(page, () => ({ lvl: window.__bytetime.state.fw.overclock, left: window.__bytetime.state.firmware }));
  check(fw.lvl === 1 && fw.left === 1, 'bought Overclock level 1 with Firmware');
  const nAch = await S(page, () => window.__bytetime.state.achievements.length);
  const short = (m) => 'x' + Number(m.toFixed(2));
  check((await page.textContent('[data-k=bonus]')) === short(1.06 * 1.5), 'Firmware bonus is x1.59 (2 Firmware at 3%, Overclock x1.5)');
  const want = short(1.06 * 1.5 * (1 + 0.01 * nAch));
  check((await page.textContent('[data-k=breakdown]')).includes(`All programs ${want} in total`), `the breakdown gives the total ${want} (${nAch} achievements at 1% on top)`);
  await S(page, () => document.querySelectorAll('.window .tb-close').forEach((b) => b.click()));

  // ---------------------------------------------------------------- start menu quick settings
  await page.click('#start-button');
  check(await page.isVisible('#start-quick'), 'start menu shows quick settings');
  await shot(page, '13-start-quick.png');
  await page.selectOption('#start-quick [data-q=quality]', 'low');
  check(await S(page, () => document.body.classList.contains('q-low')), 'quality Low applies at once');
  await page.click('#start-button');
  await shot(page, '14-quality-low.png');
  await page.click('#start-button');
  await page.selectOption('#start-quick [data-q=quality]', 'high');
  await page.click('#start-button');
  await page.click('#tray-volume');
  check(await page.isVisible('#volume-pop'), 'the tray speaker opens the volume popup');
  await page.check('#volume-mute');
  check(await S(page, () => window.__bytetime.prefs.sound.muted), 'Mute from the tray popup');
  await S(page, () => {
    const r = document.querySelector('#volume-slider');
    r.value = '35';
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  check((await S(page, () => window.__bytetime.prefs.sound.master)) === 35, 'volume slider in the tray popup');
  await page.click('#tray-clock');
  check(await page.isHidden('#volume-pop'), 'clicking elsewhere closes the volume popup');
  await page.click('#start-button');
  await page.click('.quick-link[data-tab=graphics]');
  await page.waitForSelector('.window[data-app=settings]');
  check((await page.textContent('.set-tab.active')).includes('Graphics'), 'Graphics settings link opens Settings on the Graphics tab');

  // ---------------------------------------------------------------- Settings tabs
  await page.uncheck('#set-graphics-animations');
  check(await S(page, () => document.body.classList.contains('no-anim')), 'turning off animations applies');
  await page.selectOption('#set-graphics-uiFps', '30');
  check((await S(page, () => window.__bytetime.prefs.graphics.uiFps)) === 30, 'number refresh rate set to 30');
  await page.click('.set-tab[data-tab=display]');
  check(await page.isDisabled('#set-display-resolution'), 'resolution is marked desktop-app only in the browser');
  await shot(page, '15-settings-display.png');
  await page.click('.set-tab[data-tab=sound]');
  check((await page.inputValue('#set-sound-master')) === '35', 'Sound tab shows the volume set from the start menu');
  await page.click('[data-action=testSound]');
  await page.click('.set-tab[data-tab=gameplay]');
  await S(page, () => window.__bytetime.give(3145728));
  await page.selectOption('#set-gameplay-numberFormat', 'scientific');
  await page.dblclick('.desk-icon[data-app=processor]');
  await page.waitForTimeout(400);
  check(/e\d/.test(await page.textContent('[data-k=bytes]')), 'scientific number format shows e-notation');
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.selectOption('#set-gameplay-numberFormat', 'units');
  await page.selectOption('#set-game-autosaveSec', '30');
  check((await S(page, () => window.__bytetime.state.settings.autosaveSec)) === 30, 'autosave interval lives in the game save');

  // ---------------------------------------------------------------- prefs stored apart from the save
  await S(page, () => window.__bytetime.save());
  await page.waitForTimeout(400);
  const stored = await S(page, () => ({ prefs: JSON.parse(localStorage.getItem('bytetime.prefs')), save: JSON.parse(localStorage.getItem('bytetime.save')) }));
  check(stored.prefs && stored.prefs.graphics.animations === false && stored.prefs.sound.master === 35, 'prefs saved on their own');
  check(!('graphics' in stored.save) && !('display' in stored.save), 'game save holds no device settings');
  await page.reload();
  await page.waitForSelector('#login:not([hidden])');
  check(await S(page, () => document.body.classList.contains('no-anim')), 'prefs apply again after reload');

  // ---------------------------------------------------------------- v1 save migration
  await S(page, () => {
    localStorage.setItem('bytetime.save', JSON.stringify({
      version: 1, bytes: 500, lifetime: 5000, totalLifetime: 5000, clicks: 42, playTime: 99,
      programs: { textpad: 3 }, upgrades: ['mouse_driver'], seenUpgrades: ['mouse_driver'],
      apps: ['processor', 'store', 'settings', 'control', 'mail'], mail: [{ id: 'welcome', read: true }],
      osVersion: 0, firmware: 0, settings: { autosaveSec: 10, userName: 'Old Save' }, lastSaved: Date.now(),
    }));
    Storage.prototype.setItem = function () {};
  });
  await page.reload();
  await page.waitForSelector('#login:not([hidden])');
  const m = await S(page, () => window.__bytetime.state);
  check(m.version === 4 && m.clicksInstall === 42 && m.programs.textpad === 3 && m.programs.quantumdrive === 0, 'a v1 save loads and is upgraded to the current version');
  check((await page.textContent('.login-user-name')) === 'Old Save', 'user name carries over from the v1 save');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll batch 2 checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
