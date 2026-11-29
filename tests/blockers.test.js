// Playtest blockers from the review council. Run: node tests/blockers.test.js
// Dialog keys, time lost to sleep or hitches, autosave with a clock moved back, window
// stacking under the taskbar, the Settings Account tab, the version and the bug report.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);

async function closeDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.modal-overlay .dialog').last();
    if (!(await dlg.waitFor({ timeout: 500 }).then(() => true, () => false))) return;
    await dlg.locator('.btn').last().click();
  }
}

(async () => {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://127.0.0.1:${server.address().port}` });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // ---------------------------------------------------------------- version
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  const verSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'version.js'), 'utf8');
  check(verSrc.includes(`VERSION = '${pkg.version}'`), `src/js/version.js matches package.json (${pkg.version})`);
  await page.goto(url);
  await page.waitForSelector('#login:not([hidden])');
  check((await page.textContent('#login-build')) === `ByteTime ${pkg.version}`, 'the login screen shows the build version');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });

  // ---------------------------------------------------------------- dialogs: Enter, Tab, stacking
  for (let i = 0; i < 30; i++) await page.click('[data-k=process]');
  await closeDialogs(page);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.click('[data-k=reset]');
  await page.waitForSelector('.dialog:has-text("Erase all progress")');
  check((await S(page, () => document.activeElement?.textContent)) === 'Cancel', 'a warning dialog starts with focus on Cancel');
  check((await S(page, () => document.querySelector('.modal-overlay .btn.default')?.textContent)) === 'Cancel', 'and Cancel is the default button');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  check(await S(page, () => !!document.activeElement?.closest('.dialog')), 'Tab keeps focus inside the dialog');
  // Earn enough for Mail: its "new app" dialog must wait, not stack on the question.
  await S(page, () => window.__bytetime.give(4096));
  await page.waitForTimeout(800);
  check((await page.locator('.modal-overlay').count()) === 1, 'a new app dialog waits while a question is open');
  await S(page, () => document.activeElement.blur());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  check(await page.isVisible('.dialog:has-text("Erase all progress")'), 'Enter with focus outside the dialog does nothing');
  check((await S(page, () => document.activeElement?.textContent)) === 'Cancel', 'and puts focus back on Cancel');
  const before = await S(page, () => window.__bytetime.state.clicks);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.dialog:has-text("has been added to your desktop")', { timeout: 3000 });
  check((await S(page, () => window.__bytetime.state.clicks)) === before && before >= 30, 'Enter on Cancel keeps the progress');
  check(!(await page.isVisible('.dialog:has-text("Erase all progress")')), 'the question closed, then the waiting new app dialog opened');
  check((await page.locator('.modal-overlay').count()) === 1, 'only one dialog is open at a time');
  await closeDialogs(page);

  // Two dialogs stacked: one key press answers only the top one.
  await S(page, () => {
    window.__answers = [];
    for (const t of ['Lower', 'Upper']) window.__bytetime.dialog({ title: t, message: t, buttons: [{ label: 'Yes', value: t + ' yes' }, { label: 'No', value: t + ' no' }] }).then((v) => window.__answers.push(v));
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check(JSON.stringify(await S(page, () => window.__answers)) === '["Upper no"]', 'Escape answers only the top dialog');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check(JSON.stringify(await S(page, () => window.__answers)) === '["Upper no","Lower yes"]', 'Enter then answers the next one, with its focused button');

  // ---------------------------------------------------------------- Settings Account tab fits
  const tabBox = await page.locator('.set-tab[data-tab=account]').boundingBox();
  const winBox = await page.locator('.window[data-app=settings] .window-body').boundingBox();
  check(tabBox && tabBox.x + tabBox.width <= winBox.x + winBox.width && tabBox.y >= winBox.y, 'the Account tab is inside the Settings window at the default size');
  const scrolled = await S(page, () => document.querySelector('.window[data-app=settings] .window-body').scrollLeft);
  check(scrolled === 0, 'the Settings window does not scroll sideways');
  await shot(page, '90-settings-account.png');

  // ---------------------------------------------------------------- bug report
  check((await page.textContent('.window[data-app=settings] fieldset:has(legend:text("About and bug reports"))')).includes(`ByteTime ${pkg.version}`), 'Settings, Account shows the version');
  await page.click('[data-k=bugreport]');
  await page.waitForTimeout(300);
  const report = await S(page, () => navigator.clipboard.readText());
  check(report.includes(`ByteTime ${pkg.version}`) && report.includes('ByteTime OS Apricot') && report.includes('Errors this session'), 'Copy bug report puts the version, game summary and errors on the clipboard');
  await page.click('.window[data-app=settings] .tb-close');

  // ---------------------------------------------------------------- windows stay under the taskbar
  await S(page, () => {
    const w = document.querySelector('.window[data-app=processor]');
    for (let i = 0; i < 12000; i++) w.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  const z = await S(page, () => Number(document.querySelector('.window[data-app=processor]').style.zIndex));
  check(z < 1000, `the window counter stays small after 12,000 clicks (z ${z})`);
  await S(page, () => document.querySelector('.window[data-app=processor] .tb-max').click());
  const startHit = await S(page, () => {
    const r = document.querySelector('#start-button').getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#start-button') !== null;
  });
  check(startHit, 'the start button is still on top of a maximized window');
  await page.click('#start-button');
  check(await page.isVisible('#start-menu'), 'the start menu opens over the windows');
  await page.click('#start-button');
  await S(page, () => document.querySelector('.window[data-app=processor] .tb-max').click());
  await shot(page, '91-zorder.png');

  // ---------------------------------------------------------------- time lost to a hitch is credited
  await S(page, () => {
    const s = window.__bytetime.state;
    s.programs.textpad = 50;
    s.buffs = [];
    s.defrag.boostLeft = 0;
  });
  await page.waitForTimeout(400);
  const hitch = await S(page, async () => {
    const s = window.__bytetime.state;
    const t0 = s.lifetime;
    const until = performance.now() + 5000;
    while (performance.now() < until) {
      // freeze the page for 5 s, like a long hitch
    }
    await new Promise((r) => setTimeout(r, 300));
    return s.lifetime - t0;
  });
  const rate = await S(page, () => window.__bytetime.rate());
  check(hitch > rate * 4.5, `a 5 s freeze is credited (${hitch.toFixed(0)} B gained at ${rate.toFixed(1)} B/s)`);

  // A long sleep (the wall clock jumps ahead an hour) is credited and reported.
  const sleep = await S(page, async () => {
    const s = window.__bytetime.state;
    const t0 = s.lifetime;
    const real = Date.now;
    const shift = 3600 * 1000;
    Date.now = () => real() + shift;
    window.__restoreClock = () => { Date.now = real; };
    await new Promise((r) => setTimeout(r, 400));
    return s.lifetime - t0;
  });
  check(sleep > rate * 3400 && sleep < rate * 3800, `an hour asleep is credited with base output (${(sleep / rate / 60).toFixed(1)} min of output)`);
  await page.waitForSelector('.dialog:has-text("While you were away")', { timeout: 2000 });
  check((await page.textContent('.dialog:has-text("While you were away")')).includes('1h'), 'and the away report shows how long it was');
  await closeDialogs(page);

  // The clock moved back an hour: no time is taken away and autosave keeps going.
  await S(page, () => {
    window.__restoreClock();
    const real = Date.now;
    Date.now = () => real() - 3600 * 1000;
    window.__bytetime.state.settings.autosaveSec = 5;
  });
  const lsKey = await S(page, () => Object.keys(localStorage).find((k) => k.includes('save')));
  const saved0 = await S(page, (k) => JSON.parse(localStorage.getItem(k)).playTime, lsKey);
  const life0 = await S(page, () => window.__bytetime.state.lifetime);
  await page.waitForTimeout(6500);
  const saved1 = await S(page, (k) => JSON.parse(localStorage.getItem(k)).playTime, lsKey);
  check(saved1 > saved0, `autosave still runs after the clock moved back (${saved0.toFixed(1)} s to ${saved1.toFixed(1)} s played)`);
  check((await S(page, () => window.__bytetime.state.lifetime)) > life0, 'and progress keeps going');
  check(!(await page.isVisible('.dialog:has-text("While you were away")')), 'a clock moved back shows no away report');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll blocker checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
