// Batch 5 random events in headless Chromium: the Lucky Packet, pop-up offers, timed
// boosts, the event achievements, and the Random events setting.
// Run: node tests/batch5.test.js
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
  // Keep events from spawning on their own during the scripted part.
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });
  await S(page, () => window.__bytetime.give(20000));
  await answerDialogs(page);
  await S(page, () => document.querySelectorAll('.window:not([data-app=processor]) .tb-close').forEach((b) => b.click()));

  // ---------------------------------------------------------------- Lucky Packet
  check(await S(page, () => window.__bytetime.spawnEvent('packet')), 'a Lucky Packet can spawn');
  await page.waitForSelector('.lucky-packet');
  await page.waitForTimeout(1500);
  await shot(page, '40-lucky-packet.png');
  const before = await S(page, () => ({ bytes: window.__bytetime.state.bytes, buffs: window.__bytetime.state.buffs.length }));
  await page.click('.lucky-packet', { force: true });
  await page.waitForTimeout(500);
  const after = await S(page, () => ({ bytes: window.__bytetime.state.bytes, buffs: window.__bytetime.state.buffs.length, packets: window.__bytetime.state.stats.packets }));
  check(after.packets === 1, 'clicking the packet counts it');
  check(after.bytes > before.bytes || after.buffs > before.buffs, 'the packet gives Bytes or a boost');
  check(await page.isHidden('.lucky-packet'), 'the packet disappears once caught');
  await page.waitForSelector('#balloon:not([hidden])');
  await page.waitForTimeout(700);
  const got = await S(page, () => window.__bytetime.state.achievements.map((a) => a.id));
  check(got.includes('events_packet_1'), 'catching a first packet unlocks Special Delivery');

  // A packet that is not caught drifts away with no reward
  await S(page, () => window.__bytetime.spawnEvent('packet'));
  await page.waitForSelector('.lucky-packet');
  await page.waitForSelector('.lucky-packet', { state: 'detached', timeout: 9000 });
  check((await S(page, () => window.__bytetime.state.stats.packets)) === 1, 'a missed packet drifts off with no reward');

  // ---------------------------------------------------------------- pop-up offers
  await S(page, () => window.__bytetime.spawnEvent('popup'));
  await page.waitForSelector('.window[data-app=popup]');
  await shot(page, '41-popup-offer.png');
  check(await page.isVisible('.task-btn[data-app=popup]'), 'the pop-up gets a taskbar button like any window');
  await page.click('.popup-no');
  check((await page.locator('.window[data-app=popup]').count()) === 0 && (await S(page, () => window.__bytetime.state.stats.popups)) === 0, 'No thanks closes it with no prize');
  await S(page, () => window.__bytetime.spawnEvent('popup'));
  await page.waitForSelector('.window[data-app=popup]');
  await page.click('.popup-claim');
  check((await S(page, () => window.__bytetime.state.stats.popups)) === 1, 'the claim button gives the prize');
  check((await page.locator('.window[data-app=popup]').count()) === 0, 'and closes the pop-up');
  check(!(await S(page, () => window.__bytetime.spawnEvent('packet') && window.__bytetime.spawnEvent('popup'))), 'only one event at a time');
  await S(page, () => document.querySelector('.lucky-packet')?.remove());

  // ---------------------------------------------------------------- timed boosts
  const r0 = await S(page, () => {
    const s = window.__bytetime.state;
    s.buffs = [];
    s.programs.textpad = Math.max(10, s.programs.textpad);
    return s.programs.textpad;
  });
  await page.waitForTimeout(200);
  const rateBase = await S(page, () => Number(document.querySelector('[data-k=rate]').textContent.split(' ')[0]));
  await S(page, () => window.__bytetime.state.buffs.push({ kind: 'rate', mult: 7, left: 5, total: 5 }));
  await page.waitForTimeout(400);
  check((await page.textContent('[data-k=boost]')).includes('Output x7'), 'an output surge shows on the Byte Processor');
  const rateBoost = await S(page, () => Number(document.querySelector('[data-k=rate]').textContent.split(' ')[0]));
  check(rateBoost > rateBase * 6, `the surge multiplies output (${rateBase} to ${rateBoost})`);
  await page.waitForTimeout(5300);
  // The boost line may still show a click streak, but not the surge.
  check((await S(page, () => window.__bytetime.state.buffs.length)) === 0 && !(await page.textContent('[data-k=boost]')).includes('Output x7'), `the surge ends on time (${r0} Text Pads)`);

  // ---------------------------------------------------------------- Lucky Charm and Packet Radar (Firmware upgrades)
  const lucky = await S(page, async () => {
    const G = await import('/js/game.js');
    const { EVENTS } = await import('/js/data.js');
    const s = window.__bytetime.state;
    const gap = (st) => { let a = 0; for (let i = 0; i < 400; i++) a += G.nextEventGap(() => i / 400, st); return a / 400; };
    const out = { gap0: gap(s) };
    s.fw.lucky_charm = 1;
    s.fw.packet_radar = 3;
    out.gap3 = gap(s);
    out.surge = G.claimEvent(s, 'packet', EVENTS.rewards.find((r) => r.kind === 'surge')).mult;
    out.frenzy = G.claimEvent(s, 'packet', EVENTS.rewards.find((r) => r.kind === 'frenzy')).mult;
    return out;
  });
  check(lucky.surge === 10.5 && lucky.frenzy === 75, `Lucky Charm level 1 makes prizes 50% stronger (Output x${lucky.surge}, Clicks x${lucky.frenzy})`);
  check(Math.abs(lucky.gap3 * 1.75 - lucky.gap0) < 1, `Packet Radar level 3 brings events 75% more often (${lucky.gap0.toFixed(0)} s to ${lucky.gap3.toFixed(0)} s apart)`);
  await page.waitForTimeout(400);
  check((await page.textContent('[data-k=boost]')).includes('Output x10.5'), 'the stronger surge shows on the Byte Processor');
  await S(page, () => { const s = window.__bytetime.state; s.buffs = []; s.fw.lucky_charm = 0; s.fw.packet_radar = 0; });

  // ---------------------------------------------------------------- automatic spawning and the setting
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=gameplay]');
  await page.uncheck('#set-gameplay-randomEvents');
  await page.click('.window[data-app=settings] .tb-close');
  await S(page, () => { window.__bytetime.state.eventTimer = 0; });
  await page.waitForTimeout(800);
  check(!(await page.locator('.lucky-packet, .window[data-app=popup]').count()), 'with Random events off, nothing spawns');
  check((await S(page, () => window.__bytetime.state.eventTimer)) > 100, 'the timer still resets for next time');
  await S(page, () => {
    window.__bytetime.prefs.gameplay.randomEvents = true;
    window.__bytetime.state.eventTimer = 0;
  });
  await page.waitForFunction(() => document.querySelector('.lucky-packet, .window[data-app=popup]'), null, { timeout: 3000 }).catch(() => {});
  check((await page.locator('.lucky-packet, .window[data-app=popup]').count()) === 1, 'with Random events on, an event spawns when the timer runs out');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll batch 5 checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
