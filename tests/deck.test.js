// Steam Deck defaults and layout. Run: node tests/deck.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

(async () => {
  const server = await serve();
  const root = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];

  // On a Deck, Electron adds ?deck=1. The defaults become 125% UI scale and full screen.
  let page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(root + '?debug=1&deck=1');
  await page.waitForSelector('#login:not([hidden])');
  const d = await page.evaluate(() => window.__bytetime.prefs.display);
  check(d.uiScale === 125 && d.mode === 'fullscreen', 'on a Steam Deck the defaults are 125% UI scale and full screen');
  await page.close();

  // 1280x800 at 125% is 1024x640 CSS pixels. Every window must stay on screen.
  page = await (await browser.newContext({ viewport: { width: 1024, height: 640 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(root + '?debug=1');
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=store]');
  await page.evaluate(() => { window.__bytetime.state.eventTimer = 1e9; window.__bytetime.give(9e6); });
  for (let i = 0; i < 12; i++) {
    const dlg = page.locator('.dialog').last();
    if (!(await dlg.waitFor({ timeout: 700 }).then(() => true, () => false))) break;
    await dlg.locator('.btn[data-i="0"]').click();
  }
  const out = await page.evaluate(() => [...document.querySelectorAll('.windows > .window')].map((w) => {
    const r = w.getBoundingClientRect();
    return { app: w.dataset.app, ok: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight - 30 };
  }));
  check(out.length >= 4, `several windows open (${out.map((o) => o.app).join(', ')})`);
  check(out.every((o) => o.ok), `every window fits on a 1024x640 screen${out.filter((o) => !o.ok).map((o) => ' ' + o.app).join(',')}`);
  await shot(page, '60-deck-125.png');

  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll Steam Deck checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
