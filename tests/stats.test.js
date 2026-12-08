// Task Manager in headless Chromium: every tab (Processes, Performance, Installs, Records)
// with a filled save, the range buttons, hover tooltips, another theme, and a brand-new
// save with empty states.
// Run: node tests/stats.test.js
const { chromium } = require('playwright');
const path = require('path');
const { serve, check, results, SHOTS } = require('./helpers');

async function answerDialogs(page, open = null) {
  for (let i = 0; i < 15; i++) {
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

const S = (page, fn, arg) => page.evaluate(fn, arg);
const WIN = '.window[data-app=taskmgr]';

async function login(browser, base, errors) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(base);
  await page.addStyleTag({ url: '/css/stats.css' });
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await answerDialogs(page);
  return page;
}

async function openTaskMgr(page) {
  await page.waitForTimeout(600);
  await answerDialogs(page);
  await S(page, () => {
    const s = window.__bytetime.state;
    if (!s.apps.includes('taskmgr')) s.apps.push('taskmgr');
  });
  await page.click('#start-button');
  await page.click('.start-item[data-app=taskmgr]');
  await page.waitForSelector(WIN);
  // Room for the window and its tooltips.
  await S(page, () => {
    for (const w of document.querySelectorAll('.window')) if (w.dataset.app !== 'taskmgr') w.querySelector('.tb-min')?.click();
  });
  await page.waitForTimeout(300);
  await answerDialogs(page);
}

// Unlock dialogs can pop up at any time; answer them before clicking.
async function click(page, sel) {
  if (await page.locator('.dialog').count()) await answerDialogs(page);
  await page.click(sel);
}

async function winShot(page, name) {
  if (await page.locator('.dialog').count()) await answerDialogs(page);
  await page.locator(WIN).screenshot({ path: path.join(SHOTS, name) });
}

async function tab(page, id) {
  await click(page, `${WIN} .set-tab[data-tab=${id}]`);
  await page.waitForTimeout(150);
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const errors = [];

  // ---------------------------------------------------------------- filled save
  const page = await login(browser, base, errors);
  await S(page, () => {
    const s = window.__bytetime.state;
    const now = Date.now();
    const samples = 600;
    s.playTime = samples * 60 + 30;
    s.history = [];
    for (let i = 0; i < samples; i++) {
      // Exponential growth with a drop after each reinstall, and one session gap.
      const cycle = i % 75;
      const r = Math.pow(2, 4 + i * 0.07 + cycle * 0.12) * (cycle === 0 ? 0.02 : 1);
      const p = 30 + i * 60;
      const t = now - (samples - i) * 60000 - (i < 300 ? 3600e3 * 20 : 0);
      s.history.push({ t, p, r, l: r * p });
    }
    s.installLog = [];
    for (let i = 0; i < 12; i++) {
      const os = i < 5 ? 0 : i < 9 ? 1 : 2;
      const kind = i === 4 || i === 8 ? 'os' : 'reinstall';
      s.installLog.push({ kind, os, lifetime: Math.pow(2, 22 + i * 2.6), seconds: 900 + i * 420, firmware: kind === 'os' ? 0 : 3 + i * 2, at: now - (12 - i) * 3600e3 });
    }
    s.osVersion = 2;
    s.osUpgrades = 2;
    s.reinstalls = 10;
    s.firmwareTotal = 40;
    s.fw = { overclock: 2 };
    Object.assign(s.stats, {
      bestRate: 3.2e9, fastestReinstall: 912, packets: 41, popups: 17, biggestEvent: 5.5e10, eventBytes: 2.1e11,
      junkDeleted: 63, defragRuns: 12, bestDefrag: 31, bestLifetime: 8.8e12, clickBytes: 4.4e9,
    });
    s.clicks = 5321;
    s.programs.textpad = 120;
    s.programs.screensaver = 80;
    s.programs.mediaplayer = 60;
    s.programs.webcrawler = 40;
    s.programs.compiler = 22;
    s.programs.serverrack = 9;
    s.programs.cloudsync = 3;
    s.buffs = [{ kind: 'rate', mult: 7, left: 42, total: 60 }];
    s.defrag = { boost: 1.6, boostLeft: 95, cooldownLeft: 0 };
    s.eventTimer = 1e9; // no random event pop-ups during the test
  });
  // Scale the made-up history so its last sample meets the real current output.
  await S(page, async () => {
    const G = await import('/js/game.js');
    const s = window.__bytetime.state;
    const k = G.totalRate(s) / s.history[s.history.length - 1].r;
    for (const h of s.history) h.r *= k;
  });
  await openTaskMgr(page);

  // Processes tab: the old Task Manager view, and still the first tab
  check(await page.isVisible(`${WIN} .set-tab.active[data-tab=processes]`), 'Task Manager opens on the Processes tab');
  const tabNames = (await page.locator(`${WIN} .set-tab`).allTextContents()).map((x) => x.trim());
  check(tabNames.join(',') === 'Processes,Performance,Installs,Records,Hall of Fame', `tabs are Processes, Performance, Installs, Records, Hall of Fame (${tabNames.join(', ')})`);
  const progs = await page.locator(`${WIN} .tm-table tr[data-id]:not([hidden]):not(.tm-clicks)`).count();
  check(progs === 7, `one row per owned program (${progs})`);
  const shares = await S(page, () => [...document.querySelectorAll('.window[data-app=taskmgr] .tm-table tr[data-id]:not([hidden]) [data-k=bar]')].map((b) => parseFloat(b.style.width)));
  const sum = shares.reduce((a, b) => a + b, 0);
  check(Math.abs(sum - 100) < 2, `shares add up to 100% (${sum.toFixed(1)})`);
  check((await page.textContent(`${WIN} [data-k=rate]`)).includes('/s'), 'Totals show the total output');
  await winShot(page, 'stats-processes.png');

  // Performance tab
  await tab(page, 'output');
  await page.waitForSelector(`${WIN} [data-k=outChart] svg .pm-line`);
  const pathLen = () => S(page, () => document.querySelector('.window[data-app=taskmgr] [data-k=outChart] .pm-line').getAttribute('d').split(/[ML]/).length - 1);
  const hourPts = await pathLen();
  check(hourPts >= 55 && hourPts <= 65, `Last hour shows about 60 points (${hourPts})`);
  const led = await page.textContent(`${WIN} [data-k=led]`);
  check(/B\/s$/.test(led.trim()), `live readout shows the current rate (${led})`);
  const boosts = await page.textContent(`${WIN} [data-k=boosts]`);
  check(boosts.includes('Output x7') && boosts.includes('Defrag x1.60'), `active boosts listed (${boosts})`);
  check((await page.textContent(`${WIN} [data-k=bestRate]`)).includes('GB/s'), 'best output listed');
  const yTicks = await page.locator(`${WIN} [data-k=outChart] .pm-labels text`).allTextContents();
  check(yTicks.some((t) => /B\/s$/.test(t)) && yTicks.includes('now'), `axes labeled (${yTicks.join(' | ')})`);
  await winShot(page, 'stats-output.png');

  await click(page, `${WIN} [data-range="600"]`);
  const tenPts = await pathLen();
  check(tenPts >= 9 && tenPts <= 13, `Last 10 min shows about 11 points (${tenPts})`);
  await click(page, `${WIN} [data-range="86400"]`);
  const dayPts = await pathLen();
  check(dayPts >= 600, `Last 24 h shows every sample (${dayPts})`);
  check(await page.isVisible(`${WIN} [data-range="86400"].active`), 'the chosen range button is marked');
  const segs = await S(page, () => document.querySelector('.window[data-app=taskmgr] [data-k=outChart] .pm-line').getAttribute('d').split('M').length - 1);
  check(segs === 1, `play-time axis has no false gaps (${segs} segment)`);

  // Hover tooltip on the line chart (achievement balloons from the made-up save must not cover it)
  await S(page, () => { const b = document.getElementById('balloon'); if (b) b.style.display = 'none'; });
  const box = await page.locator(`${WIN} [data-k=outChart]`).boundingBox();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await page.waitForTimeout(100);
  const tip = await page.locator('.pm-tip').textContent();
  check(await page.isVisible('.pm-tip') && /B\/s/.test(tip) && /of play/.test(tip), `hover shows the exact value (${tip})`);
  check(await S(page, () => document.querySelector('.window[data-app=taskmgr] .pm-cross').getAttribute('visibility') === 'visible'), 'hover shows the crosshair');
  await page.waitForTimeout(1100); // survives a redraw
  check(await page.isVisible('.pm-tip'), 'tooltip stays through a redraw');
  await winShot(page, 'stats-output-24h.png');
  await page.screenshot({ path: path.join(SHOTS, 'stats-output-hover.png'), clip: { x: box.x - 20, y: box.y - 60, width: box.width + 40, height: box.height + 120 } });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(100);
  check(!(await page.isVisible('.pm-tip')), 'tooltip hides when the pointer leaves');

  // Installs tab
  await tab(page, 'installs');
  await page.waitForSelector(`${WIN} [data-k=instChart] svg`);
  check((await page.locator(`${WIN} .pm-bar`).count()) === 12, '12 bars, one per install');
  check((await page.locator(`${WIN} .pm-bar-os`).count()) === 2, '2 OS Upgrade bars');
  const names = await page.locator(`${WIN} [data-k=instChart] .pm-labels text`).allTextContents();
  check(names.includes('to Baklava') && names.includes('to Churro'), `OS version names under OS Upgrade bars (${names.filter((n) => n.startsWith('to ')).join(', ')})`);
  check((await page.locator(`${WIN} .pm-table tbody tr`).count()) === 10, 'table of the last 10 installs');
  check((await page.textContent(`${WIN} .pm-table tbody tr`)).includes('12'), 'table starts with the newest install');
  const bar = await page.locator(`${WIN} .pm-bar-os`).first().boundingBox();
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height - 4);
  await page.waitForTimeout(100);
  const btip = await page.locator('.pm-tip').textContent();
  check(btip.includes('OS Upgrade from Apricot to Baklava') && btip.includes('processed'), `bar hover tooltip (${btip.slice(0, 80)})`);
  await page.mouse.move(5, 5);
  await winShot(page, 'stats-installs.png');

  // Records tab
  await tab(page, 'records');
  const rec = await page.textContent(`${WIN} .pm-records`);
  check(rec.includes('15m 12s') && rec.includes('Pop-ups claimed') && rec.includes('5,321'), 'records list fastest reinstall, pop-ups and clicks');
  check(/Program multiplier\s*x\d/.test(rec), 'records show the program multiplier');
  await winShot(page, 'stats-records.png');

  // Another theme
  await S(page, () => window.__bytetime.applyTheme(4));
  await tab(page, 'output');
  await page.waitForTimeout(300);
  await winShot(page, 'stats-theme4-output.png');
  await tab(page, 'installs');
  await winShot(page, 'stats-theme4-installs.png');
  await tab(page, 'records');
  await winShot(page, 'stats-theme4-records.png');
  await S(page, () => window.__bytetime.applyTheme(9));
  await tab(page, 'processes');
  await winShot(page, 'stats-theme9-processes.png');

  // Maximize redraws at the new size
  await click(page, `${WIN} .tb-max`);
  await tab(page, 'output');
  await page.waitForTimeout(1200);
  const w = await S(page, () => Number(document.querySelector('.window[data-app=taskmgr] [data-k=outChart] svg').getAttribute('width')));
  check(w > 900, `chart redraws to fill a maximized window (${w}px)`);
  await click(page, `${WIN} .tb-max`);
  await click(page, `${WIN} .tb-close`);
  check((await page.locator('.pm-tip').count()) === 0, 'closing the window removes its tooltip');

  // ---------------------------------------------------------------- brand-new save
  const fresh = await login(browser, base, errors);
  await openTaskMgr(fresh);
  await tab(fresh, 'output');
  // The game takes its first sample (0 B/s) on the first tick.
  const first = await fresh.textContent(`${WIN} [data-k=outChart]`);
  check(first.includes('No output yet') || first.includes('Collecting data'), `a new save shows the Output empty state (${first.trim().slice(0, 40)})`);
  await S(fresh, () => {
    window.__bytetime.state.history = [];
  });
  await fresh.waitForTimeout(1100);
  const again = await fresh.textContent(`${WIN} [data-k=outChart]`);
  check(/Collecting data|No output yet/.test(again), 'a cleared history still shows an empty state');
  check((await fresh.textContent(`${WIN} [data-k=boosts]`)).includes('None right now'), 'no boosts on a new save');
  await winShot(fresh, 'stats-empty-output.png');
  await click(fresh, `${WIN} [data-range="600"]`);
  await tab(fresh, 'installs');
  check((await fresh.textContent(`${WIN} [data-k=instChart]`)).includes('No finished installs yet'), 'empty install log shows the Installs empty state');
  check(!(await fresh.isVisible(`${WIN} .pm-table`)), 'no install table on a new save');
  await winShot(fresh, 'stats-empty-installs.png');
  await tab(fresh, 'records');
  check((await fresh.textContent(`${WIN} .pm-records`)).includes('None yet'), 'records say None yet');
  await tab(fresh, 'processes');
  check((await fresh.locator(`${WIN} .tm-table tr[data-id]:not([hidden])`).count()) === 0, 'no process rows on a new save');
  // One sample later the line appears.
  await S(fresh, () => {
    const s = window.__bytetime.state;
    s.programs.textpad = 1;
    s.history.push({ t: Date.now(), p: Math.round(s.playTime), r: 0.2, l: 1 });
    s.playTime += 30;
  });
  // Owning a program unlocks Control Center; its dialog must not sit over the window.
  await fresh.waitForTimeout(400);
  await answerDialogs(fresh);
  await tab(fresh, 'output');
  await fresh.waitForTimeout(1100);
  check(await fresh.isVisible(`${WIN} [data-k=outChart] .pm-line`), 'one sample plus now draws a line');
  await winShot(fresh, 'stats-first-sample.png');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} FAILED` : '\nAll checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
