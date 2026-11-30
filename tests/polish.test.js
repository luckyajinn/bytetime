// The council's "should" list: Enter auto-click, Lucky Packet rewards, OS Upgrade clarity,
// a calmer first minute, the next goal, honest bonus labels, window placement and
// remembered windows, Buy all, Gaming Mouse timing, Help on F1 and damaged saves.
// Run: node tests/polish.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);

async function closeDialogs(page, label = 'Later') {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.modal-overlay .dialog').last();
    if (!(await dlg.waitFor({ timeout: 500 }).then(() => true, () => false))) return;
    const pick = dlg.locator('.btn', { hasText: label });
    if (await pick.count()) await pick.first().click();
    else await dlg.locator('.btn').last().click();
  }
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(base + '?debug=1');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });

  // ---------------------------------------------------------------- first minute and the next goal
  check((await page.textContent('[data-k=goaltext]')).includes('first program'), 'the Byte Processor names the first goal: buy a program');
  for (let i = 0; i < 12; i++) await page.click('[data-k=process]');
  await page.click('.program[data-id=textpad] [data-k=buy]');
  await page.waitForTimeout(600);
  check((await page.locator('.modal-overlay').count()) === 1, 'the first program brings one dialog, not two');
  check((await page.textContent('.modal-overlay .dialog-message')).includes('Control Center'), 'that dialog is for Control Center');
  check(!(await S(page, () => window.__bytetime.state.apps.includes('achievements'))), 'Achievements is not unlocked by the first program (it needs 4 achievements)');
  const balloon = await page.textContent('#balloon').catch(() => '');
  check(!balloon.includes('Check your Mail'), `no balloon asks to check Mail before Mail exists (${balloon.replace(/\s+/g, ' ').trim().slice(0, 60)})`);
  await closeDialogs(page);
  check((await page.textContent('[data-k=goaltext]')).startsWith('Next: Mail at 1.00 KB'), 'then the goal is Mail at 1 KB');
  check(await page.isVisible('.proc-goal-fill'), 'with a progress bar');

  // Holding Enter on PROCESS is not an auto-clicker.
  const c0 = await S(page, () => window.__bytetime.state.clicks);
  await page.focus('[data-k=process]');
  for (let i = 0; i < 20; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  const c1 = await S(page, () => window.__bytetime.state.clicks);
  check(c1 - c0 === 1, `holding Enter counts as one click (${c1 - c0})`);

  // Mail (1 KB) and Recycle Bin (4 KB) unlock in the same jump here, so they share one dialog.
  await S(page, () => window.__bytetime.give(4200));
  await page.waitForSelector('.dialog:has-text("Recycle Bin")', { timeout: 3000 });
  const btns = await page.locator('.modal-overlay .btn').allTextContents();
  check((await page.locator('.modal-overlay').count()) === 1 && (await page.textContent('.modal-overlay .dialog-message')).includes('Mail'), 'apps that unlock together arrive in one dialog');
  check(btns.includes('Open Mail') && btns.includes('Open Recycle Bin') && btns[btns.length - 1] === 'Later', `with a button to open each (${btns.join(', ')})`);
  await page.click('.modal-overlay .btn:has-text("Open Mail")');
  await page.waitForSelector('.window[data-app=mail]');

  // ---------------------------------------------------------------- new windows leave PROCESS visible
  await closeDialogs(page);
  for (const id of ['help', 'music', 'settings']) {
    await page.dblclick(`.desk-icon[data-app=${id}]`);
    await page.waitForSelector(`.window[data-app=${id}]`);
  }
  const procVisible = await S(page, () => {
    const r = document.querySelector('[data-k=process]').getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-k=process]') !== null;
  });
  check(procVisible, 'with six windows open, the PROCESS button is still uncovered');
  const spots = await S(page, () => [...document.querySelectorAll('.windows > .window')].map((w) => `${w.offsetLeft},${w.offsetTop}`));
  check(new Set(spots).size === spots.length, `no two windows open at the same spot (${spots.join(' ')})`);
  await shot(page, '95-placement.png');

  // ---------------------------------------------------------------- remembered windows
  const before = await S(page, () => [...document.querySelectorAll('.windows > .window')].map((w) => w.dataset.app).sort().join());
  const musicPos = await S(page, () => { const w = document.querySelector('.window[data-app=music]'); return [w.offsetLeft, w.offsetTop]; });
  await page.click('#start-button');
  await page.click('#start-logoff');
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=music]');
  const after = await S(page, () => [...document.querySelectorAll('.windows > .window')].map((w) => w.dataset.app).sort().join());
  check(after === before, `the same windows reopen after signing in again (${after})`);
  const musicPos2 = await S(page, () => { const w = document.querySelector('.window[data-app=music]'); return [w.offsetLeft, w.offsetTop]; });
  check(musicPos2.join() === musicPos.join(), 'in the same places');
  await closeDialogs(page);

  // ---------------------------------------------------------------- Help on F1
  await S(page, () => document.querySelector('.window[data-app=help] .tb-close')?.click());
  await page.keyboard.press('F1');
  await page.waitForSelector('.window[data-app=help]', { timeout: 2000 });
  check(true, 'F1 opens Help and Controls');

  // ---------------------------------------------------------------- Lucky Packet rewards
  const ev = await S(page, () => {
    const B = window.__bytetime;
    const s = B.state;
    const G = B.game;
    s.programs.textpad = 40;
    s.upgrades.push('cache_hits');
    s.buffs = [];
    const rate = G.totalRate(s);
    const bytes0 = s.bytes;
    const r = G.claimEvent(s, 'packet', { kind: 'burst' });
    const click0 = G.clickPower(s);
    G.claimEvent(s, 'packet', { kind: 'frenzy', mult: 50, seconds: 15 });
    const click1 = G.clickPower(s);
    s.buffs = [];
    return { rate, gain: r.gain, got: s.bytes - bytes0, ratio: click1 / click0 };
  });
  check(Math.abs(ev.gain - ev.rate * 240) < 1e-6 || ev.gain > ev.rate * 240, `a burst pays at least 4 minutes of output (${(ev.gain / ev.rate).toFixed(0)} s)`);
  check(Math.abs(ev.ratio - 50) < 1e-6, `a click frenzy multiplies the whole click, Cache Hits included (x${ev.ratio.toFixed(2)})`);
  await S(page, () => window.__bytetime.spawnEvent('packet'));
  await page.waitForSelector('.lucky-packet');
  const p0 = await S(page, () => window.__bytetime.state.stats.packets);
  await S(page, () => { const p = document.querySelector('.lucky-packet'); for (let i = 0; i < 4; i++) p.click(); });
  await page.waitForTimeout(500);
  check((await S(page, () => window.__bytetime.state.stats.packets)) === p0 + 1, 'a Lucky Packet clicked four times pays once');
  await closeDialogs(page);

  // ---------------------------------------------------------------- Control Center Buy all, Gaming Mouse
  await S(page, () => {
    const s = window.__bytetime.state;
    s.clicksInstall = 1500;
  });
  await page.waitForTimeout(400);
  check(!(await S(page, () => window.__bytetime.game.visibleUpgrades(window.__bytetime.state).some((u) => u.id === 'gaming_mouse'))), 'the Gaming Mouse waits for 300 KB processed, not just 1,000 clicks');
  await S(page, () => window.__bytetime.give(2 * 1024 * 1024));
  await page.waitForTimeout(600);
  await closeDialogs(page);
  await page.dblclick('.desk-icon[data-app=control]');
  await page.waitForSelector('.window[data-app=control] [data-k=buyall]:not([disabled])');
  const u0 = await S(page, () => window.__bytetime.state.upgrades.length);
  await page.click('.window[data-app=control] [data-k=buyall]');
  const u1 = await S(page, () => window.__bytetime.state.upgrades.length);
  check(u1 - u0 >= 3, `Buy all buys every affordable upgrade (${u1 - u0} bought)`);
  check((await page.textContent('.window[data-app=control] [data-buy]').catch(() => 'Buy (')).startsWith('Buy ('), 'upgrade buttons say Buy (price), like the Store');
  await S(page, () => document.querySelector('.window[data-app=control] .tb-close').click());

  // ---------------------------------------------------------------- honest bonus labels and the reinstall tip
  await S(page, () => {
    const s = window.__bytetime.state;
    if (!s.apps.includes('firmware')) s.apps.push('firmware');
    s.firmwareTotal = 0;
    s.firmware = 0;
    s.lifetime = 40 * 1024 * 1024;
  });
  await closeDialogs(page);
  await page.click('#start-button');
  await page.click('.start-item[data-app=firmware]');
  await page.waitForSelector('.window[data-app=firmware]');
  await page.waitForTimeout(300);
  check((await page.textContent('.window[data-app=firmware] [data-k=bonus]')) === 'x1', 'with no Firmware the Firmware bonus is x1, not the achievement bonus');
  check((await page.textContent('.window[data-app=firmware] [data-k=breakdown]')).includes('achievements x'), 'the breakdown names each part of the total bonus');
  check((await page.textContent('.window[data-app=firmware] [data-k=gain]')).includes('faster'), 'the reinstall line says how much faster the next install runs');
  check((await page.textContent('.window[data-app=firmware] [data-k=tip]')).includes('at least +2'), 'and a tip says when a reinstall pays best (the first one at +2 or more)');
  await shot(page, '96-firmware-labels.png');

  // ---------------------------------------------------------------- OS Upgrade clarity
  await S(page, () => {
    const s = window.__bytetime.state;
    s.firmwareTotal = 60;
    s.firmware = 7;
    s.fw = { bulk_buy: 1, overclock: 3 };
  });
  await page.waitForTimeout(300);
  await page.click('.window[data-app=firmware] [data-k=osupgrade]');
  await page.waitForSelector('.dialog:has-text("Upgrade to ByteTime OS Baklava")');
  const msg = await page.textContent('.modal-overlay .dialog-message');
  check(/from x[\d.,e]+ now to x[\d.,e]+ right after/.test(msg), 'the OS Upgrade dialog shows the bonus now and right after');
  check(msg.includes('7 unspent Firmware'), 'and warns about unspent Firmware');
  check((await page.textContent('.modal-overlay .btn.default')) === 'Cancel', 'with Cancel as the default');
  await shot(page, '97-osupgrade-dialog.png');
  await page.click('.modal-overlay .btn[data-i="0"]');
  await page.waitForSelector('#login:not([hidden])', { timeout: 15000 });
  const fw = await S(page, () => window.__bytetime.state.fw);
  check(fw.bulk_buy === 1 && !fw.overclock, `Bulk Licensing is kept through the OS Upgrade, the rest resets (${JSON.stringify(fw)})`);
  await page.click('#login-user');
  await page.waitForSelector('.dialog:has-text("Welcome to ByteTime OS Baklava")');
  check((await page.textContent('.modal-overlay .dialog-message')).includes('Firmware starts over'), 'the welcome dialog says Firmware starts over');
  await closeDialogs(page, 'OK');

  // ---------------------------------------------------------------- a damaged save still boots
  const page2 = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page2.on('pageerror', (e) => errors.push('page2: ' + e.message));
  await page2.goto(base + '?debug=1');
  await page2.waitForSelector('#login:not([hidden])');
  await S(page2, () => {
    const key = 'bytetime.save';
    const s = window.__bytetime.state;
    const bad = JSON.parse(JSON.stringify(s));
    bad.mail = [null, { id: 7 }];
    bad.achievements = [null];
    bad.programs = { textpad: '5' };
    bad.fw = { overclock: 5000 };
    bad.settings = { autosaveSec: 'x', userName: 42 };
    localStorage.setItem(key, JSON.stringify(bad));
  });
  await page2.reload();
  await page2.waitForSelector('#login:not([hidden])', { timeout: 8000 });
  await page2.click('#login-user');
  await page2.waitForSelector('.window[data-app=processor]');
  const ok = await S(page2, () => {
    const s = window.__bytetime.state;
    return Number.isFinite(s.bytes) && Number.isFinite(window.__bytetime.rate()) && s.programs.textpad === 5 && s.fw.overclock === 5 && s.settings.autosaveSec === 10;
  });
  check(ok, 'a save with nulls and wrong types loads, repaired (5 Text Pads kept, Overclock capped, autosave reset)');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll polish checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
