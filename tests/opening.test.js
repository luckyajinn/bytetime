// The opening: early events, re-spaced unlocks, Rex's mail chain, the click streak,
// reactions, balloon merging, and the minute 15 to 120 hooks (two-point first reinstall,
// the Baklava line, split times, the reinstall-era mails). Run: node tests/opening.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);
const KB = 1024;
const MB = KB * 1024;

async function closeDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.modal-overlay .dialog').last();
    if (!(await dlg.waitFor({ timeout: 400 }).then(() => true, () => false))) return;
    const later = dlg.locator('.btn', { hasText: 'Later' });
    await ((await later.count()) ? later.first() : dlg.locator('.btn').last()).click();
  }
}

(async () => {
  const server = await serve();
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1`);
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  const G = (fn, arg) => S(page, fn, arg);

  // ---------------------------------------------------------------- rules, straight from game.js
  const rules = await G(() => {
    const g = window.__bytetime.game;
    const s = g.newState();
    const out = {};
    out.firstTimer = s.eventTimer;
    // Click streak: steady clicking builds clicks from x1 to x2, a pause drains it.
    const k = g.newState();
    out.click0 = g.clickPower(k);
    for (let i = 0; i < 25; i++) { g.click(k); g.tick(k, 0.2); }
    out.clickHalf = g.streakMultiplier(k);
    for (let i = 0; i < 40; i++) { g.click(k); g.tick(k, 0.2); }
    out.clickFull = g.streakMultiplier(k);
    g.tick(k, 5);
    out.clickRested = g.streakMultiplier(k);
    const later = g.newState();
    later.reinstalls = 3; later.osVersion = 4;
    for (let i = 0; i < 60; i++) { g.click(later); g.tick(later, 0.2); }
    out.clickLater = g.streakMultiplier(later);
    // Events: first a packet with a Burst, then a Frenzy, then the usual mix.
    s.programs.textpad = 5;
    out.firstPending = g.firstEventPending(s);
    const r1 = g.claimEvent(s, 'packet');
    out.r1 = r1.kind;
    out.gap1 = s.eventTimer;
    const r2 = g.claimEvent(s, 'packet');
    out.r2 = r2.kind;
    out.missedGap = g.nextEventGap(Math.random, g.newState());
    // Unlock conditions for the opening mail.
    const cm = (cond, patch) => g.conditionMet(Object.assign(g.newState(), patch), cond);
    out.rexFirst = cm({ lifetime: 2048, firstInstall: true, playTimeUnder: 3600 }, { lifetime: 4096, totalLifetime: 4096 });
    out.rexAfterReinstall = cm({ lifetime: 2048, firstInstall: true, playTimeUnder: 3600 }, { lifetime: 4096, reinstalls: 1 });
    out.rexOldSave = cm({ lifetime: 2048, firstInstall: true, playTimeUnder: 3600 }, { lifetime: 4096, playTime: 5000 });
    out.pipBaklava = cm({ firmwareTotal: 10, osVersionBelow: 1 }, { firmwareTotal: 12 });
    out.pipInBaklava = cm({ firmwareTotal: 10, osVersionBelow: 1 }, { firmwareTotal: 12, osVersion: 1 });
    // Two-point first reinstall.
    const r = g.newState();
    r.lifetime = 40 * 1024 * 1024; // gain 1
    out.goal1 = g.nextGoal(Object.assign(r, { apps: [...r.apps, 'control', 'mail', 'recycle', 'taskmgr', 'defrag', 'sorter', 'firmware', 'achievements'], programs: { ...r.programs, textpad: 1 } })).text;
    r.lifetime = 130 * 1024 * 1024; // gain 2
    out.goal2 = g.nextGoal(r).text;
    return out;
  });
  check(rules.firstTimer === 60, `a new account's first event is due a minute after events start (${rules.firstTimer} s)`);
  check(rules.click0 === 1 && Math.abs(rules.clickHalf - 1.5) < 0.05 && rules.clickFull === 2 && rules.clickRested === 1,
    `click streak: x1 at rest, about x1.5 after 5 s of clicking, x2 after 10 s, back to x1 after a pause (${rules.click0}, ${rules.clickHalf.toFixed(2)}, ${rules.clickFull}, ${rules.clickRested})`);
  check(rules.clickLater === 2, 'the click streak works in every install, after reinstalls and OS Upgrades too');
  check(rules.firstPending && rules.r1 === 'burst' && rules.r2 === 'frenzy', `the first event is a Burst, the second a Frenzy (${rules.r1}, ${rules.r2})`);
  check(rules.gap1 >= 70 && rules.gap1 <= 110, `the second event follows 70 to 110 s after the first (${rules.gap1.toFixed(0)} s)`);
  check(rules.missedGap >= 45 && rules.missedGap <= 75, `a missed first packet comes back in 45 to 75 s (${rules.missedGap.toFixed(0)} s)`);
  check(rules.rexFirst && !rules.rexAfterReinstall && !rules.rexOldSave, "Rex's chain only plays in a new account's first install");
  check(rules.pipBaklava && !rules.pipInBaklava, "Pip's Baklava teasers only arrive while still in Apricot");
  check(rules.goal1.startsWith('Next: Firmware +2') && rules.goal2.startsWith('Next: reinstall for +2'), `the first reinstall is suggested at +2 Firmware, not +1 ("${rules.goal1}", "${rules.goal2}")`);

  // ---------------------------------------------------------------- the click streak, on screen
  check(await page.isHidden('[data-k=boost]') || !(await page.textContent('[data-k=boost]')).includes('Click streak'), 'no click streak before any clicking');
  for (let i = 0; i < 30; i++) { await page.click('[data-k=process]'); await page.waitForTimeout(150); }
  const streakUi = await G(() => ({ text: document.querySelector('[data-k=boost]').textContent, meter: Number(getComputedStyle(document.querySelector('[data-k=bits]')).getPropertyValue('--streak')) }));
  check(/Click streak: clicks x1\.[2-9]/.test(streakUi.text) && streakUi.meter > 0.2, `steady clicking shows the streak and fills the meter under the lamps ("${streakUi.text}", ${streakUi.meter})`);

  // ---------------------------------------------------------------- first copy of a program, a full byte
  for (let i = 0; i < 6; i++) await page.click('[data-k=process]');
  await page.click('.program[data-id=textpad] [data-k=buy]');
  check(await page.isVisible('.program[data-id=textpad].first-buy'), 'the first copy of a program gets its own flash');
  await closeDialogs(page);
  await G(() => { window.__bytetime.state.clicks = 255; });
  await page.click('[data-k=process]');
  check(await page.isVisible('[data-k=bits].full'), 'the 256th click fills the byte: the lamps chase');
  await page.waitForSelector('#balloon:not([hidden]):has-text("Byte complete")', { timeout: 20000 });
  check(true, 'and a balloon says one full byte is done');
  await closeDialogs(page);

  // ---------------------------------------------------------------- the early Lucky Packet, in the shell
  await G(() => { const s = window.__bytetime.state; window.__bytetime.give(1100); s.eventTimer = 1e9; });
  await page.waitForTimeout(500);
  await closeDialogs(page);
  // While a dialog is open the event waits and retries, instead of being dropped.
  await G(() => { window.__bytetime.dialog({ title: 'Test', message: 'Blocking', buttons: [{ label: 'OK', value: true }] }); window.__bytetime.state.eventTimer = 0; });
  await page.waitForTimeout(400);
  const blocked = await G(() => ({ timer: window.__bytetime.state.eventTimer, packet: !!document.querySelector('.lucky-packet') }));
  check(!blocked.packet && blocked.timer > 3 && blocked.timer <= 5, `an event due during a dialog retries in 5 s (${blocked.timer.toFixed(1)} s)`);
  await closeDialogs(page);
  // Let earlier balloons clear, so the packet's own balloon shows at once.
  await page.waitForSelector('#balloon', { state: 'hidden', timeout: 30000 });
  await G(() => { window.__bytetime.state.eventTimer = 0; });
  await page.waitForSelector('.lucky-packet', { timeout: 3000 });
  check(await page.waitForSelector('#balloon:has-text("Lucky Packet")', { timeout: 3000 }).then(() => true, () => false), 'the first packet introduces itself in a balloon');
  const before = await G(() => window.__bytetime.state.stats.eventBytes);
  await G(() => document.querySelector('.lucky-packet').click());
  await page.waitForTimeout(300);
  check((await G(() => window.__bytetime.state.stats.eventBytes)) > before, 'and pays a Burst');
  await closeDialogs(page);

  // ---------------------------------------------------------------- re-spaced unlocks
  await G(() => window.__bytetime.give(4096));
  await page.waitForTimeout(500);
  const early = await G(() => ({ apps: window.__bytetime.state.apps.slice(), junk: window.__bytetime.state.junkTimer }));
  check(early.apps.includes('recycle') && early.junk <= 4, `Recycle Bin opens at 4 KB with its first file right away (timer ${early.junk.toFixed(1)} s)`);
  await closeDialogs(page);
  await G(() => window.__bytetime.give(65536));
  await page.waitForTimeout(500);
  check(await G(() => ['taskmgr', 'defrag'].every((a) => window.__bytetime.state.apps.includes(a))), 'Task Manager (20 KB) and Defrag (64 KB) open by 64 KB');
  await closeDialogs(page);
  await G(() => window.__bytetime.give(1048576));
  await page.waitForTimeout(500);
  check(await G(() => window.__bytetime.state.apps.includes('firmware') && !window.__bytetime.state.apps.includes('sorter')), 'Firmware opens at 1 MB, Packet Sorter waits for 4 MB');
  const mails = await G(() => window.__bytetime.state.mail.map((m) => m.id));
  check(mails.includes('rex_1'), 'Rex sends his first challenge');
  await closeDialogs(page);

  // ---------------------------------------------------------------- the 1 KB/s fanfare
  const rate0 = await G(() => window.__bytetime.rate());
  await G(() => { window.__bytetime.state.programs.screensaver = 3000; });
  const glow = await page.waitForFunction(() => document.body.classList.contains('milestone'), null, { timeout: 4000 }).then(() => true, () => false);
  const rate1 = await G(() => window.__bytetime.rate());
  check(await G(() => window.__bytetime.state.achievements.some((a) => a.id === 'rate_1kb')), `reaching 1 KB/s earns Dial-Up Speed (${rate0.toFixed(0)} to ${rate1.toFixed(0)} B/s)`);
  check(glow, 'with a fanfare and a taskbar glow');
  await closeDialogs(page);

  // ---------------------------------------------------------------- balloons merge
  await page.waitForSelector('#balloon', { state: 'hidden', timeout: 40000 });
  await G(() => {
    for (const who of ['Rex', 'Dot', 'Pip']) window.__bytetime.notify('New mail', `From ${who}: hello`, 'mail');
  });
  await page.waitForTimeout(200);
  check((await page.textContent('#balloon .balloon-title')) === '3 new messages', `three mails in a row become one balloon ("${await page.textContent('#balloon .balloon-title')}")`);
  await shot(page, '102-opening-merged-balloon.png');

  // ---------------------------------------------------------------- after the first reinstall
  await G(() => {
    const s = window.__bytetime.state;
    const g = window.__bytetime.game;
    s.lifetime = 140 * 1048576; // +2 Firmware
    g.checkSplits(s);
    g.reinstall(s);
  });
  await page.waitForTimeout(400);
  check(await G(() => !document.querySelector('[data-k=goalthen]').hidden && document.querySelector('[data-k=goalthen]').textContent.includes('Then: ByteTime OS Baklava at 50 Firmware')), 'after a reinstall the Byte Processor keeps Baklava in view');
  await closeDialogs(page);
  await page.waitForSelector('#balloon', { state: 'hidden', timeout: 40000 });
  await G(() => { const s = window.__bytetime.state; s.playTime += 5; window.__bytetime.give(1048576); });
  await page.waitForSelector('#balloon:has-text("Split time")', { timeout: 20000 });
  const split = await page.textContent('#balloon .balloon-text');
  check(/^1\.00 MB at .+ (faster than|slower than|about the same as) your last install\.$/.test(split), `a split time compares this install with the last ("${split}")`);
  check(await G(() => window.__bytetime.state.streak === 0 && window.__bytetime.game.streakMultiplier(window.__bytetime.state) === 1), 'the streak starts from zero in the next install');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll opening checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
