// The skippable tour for new players. Run: node tests/tutorial.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);

async function fresh(page, url) {
  await page.goto(url);
  await S(page, () => localStorage.clear());
  await page.goto(url);
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });
}

(async () => {
  const server = await serve();
  const root = `http://127.0.0.1:${server.address().port}/`;
  const tourUrl = root + '?debug=1&tour=1';
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // ---------------------------------------------------------------- the full tour
  await fresh(page, tourUrl);
  await page.waitForSelector('.tour:not([hidden])');
  check((await page.textContent('.tour')).includes('Welcome to ByteTime OS'), 'a new player is offered the tour');
  await shot(page, '50-tour-welcome.png');
  await page.click('[data-tour=next]');
  await page.waitForTimeout(400);
  check((await page.textContent('.tour-title')) === 'Make some Bytes', 'step 1 asks for a few clicks');
  check(await page.locator('[data-k=process].tour-target').count() === 1, 'and highlights the Process button');
  await shot(page, '51-tour-process.png');
  for (let i = 0; i < 5; i++) await page.click('[data-k=process]', { force: true });
  await page.waitForTimeout(500);
  check((await page.textContent('.tour-title')) === 'Let programs work for you', 'five clicks move the tour on');
  check(await page.locator('.program[data-id=textpad] [data-k=buy].tour-target').count() === 1, 'step 2 points at the Text Pad Buy button');
  await S(page, () => window.__bytetime.give(20));
  await page.waitForTimeout(300);
  await page.click('.program[data-id=textpad] [data-k=buy]', { force: true });
  await page.waitForSelector('.dialog');
  await page.waitForTimeout(300);
  check(await page.isHidden('.tour'), 'the tour steps aside while a dialog is open');
  await page.click('.dialog .btn[data-i="0"]');
  for (let i = 0; i < 5; i++) {
    const d = page.locator('.dialog').last();
    if (!(await d.waitFor({ timeout: 800 }).then(() => true, () => false))) break;
    await d.locator('.btn').last().click();
  }
  await page.waitForSelector('.tour:not([hidden])');
  check((await page.textContent('.tour-title')) === 'Upgrades', 'buying a Text Pad moves on to Control Center');
  await page.click('[data-tour=next]');
  await page.waitForTimeout(300);
  check((await page.textContent('.tour-title')) === 'Mail and saving', 'then the tray');
  await page.click('[data-tour=next]');
  await page.waitForTimeout(300);
  check((await page.textContent('.tour-title')) === 'Everything else' && (await page.locator('#start-button.tour-target').count()) === 1, 'then the start button');
  await shot(page, '52-tour-start.png');
  await page.click('[data-tour=next]');
  await page.waitForTimeout(300);
  const t1 = await S(page, () => window.__bytetime.state.tutorial);
  check(t1.done && !t1.skipped && (await page.isHidden('.tour')), 'Finish ends the tour');
  check((await page.locator('.tour-target').count()) === 0, 'no highlight is left behind');
  const sawBalloon = await page.waitForFunction(() => (document.querySelector('#balloon:not([hidden])')?.textContent || '').includes('Tour complete'), null, { timeout: 20000 }).then(() => true, () => false);
  check(sawBalloon, 'a balloon says how to replay it');

  // It stays finished after a reload
  await S(page, () => window.__bytetime.save());
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForTimeout(800);
  check(await page.isHidden('.tour'), 'a finished tour does not come back after reload');

  // ---------------------------------------------------------------- replay from Settings
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.click('[data-k=tour]');
  await page.waitForSelector('.tour:not([hidden])');
  check((await page.textContent('.tour-title')) === 'Make some Bytes', 'Show the tour again restarts it at the first step');

  // ---------------------------------------------------------------- skipping
  await fresh(page, tourUrl);
  await page.waitForSelector('.tour:not([hidden])');
  await page.click('[data-tour=skip]');
  const t2 = await S(page, () => window.__bytetime.state.tutorial);
  check(t2.done && t2.skipped && (await page.isHidden('.tour')), 'No thanks skips the tour right away');
  await fresh(page, tourUrl);
  await page.click('[data-tour=next]');
  await page.waitForTimeout(300);
  await page.click('[data-tour=skip]');
  check((await S(page, () => window.__bytetime.state.tutorial.skipped)) === true, 'Skip tour works from any step');

  // ---------------------------------------------------------------- existing players
  await page.goto(tourUrl);
  await S(page, () => {
    localStorage.setItem('bytetime.save', JSON.stringify({ version: 3, bytes: 500, lifetime: 5000, totalLifetime: 5000, programs: { textpad: 3 }, apps: ['processor', 'store', 'settings'], lastSaved: Date.now() }));
  });
  await page.goto(tourUrl);
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForTimeout(800);
  check(await page.isHidden('.tour'), 'a save from before the tour existed never sees it');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll tutorial checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
