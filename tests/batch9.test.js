// Batch 9: Biscuit the cat, the daily ByteTime Update, the Hall of Fame tab and challenge
// installs. Run: node tests/batch9.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);

async function answerDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.dialog').last();
    if (!(await dlg.waitFor({ timeout: 600 }).then(() => true, () => false))) return;
    await dlg.locator('.btn').last().click();
  }
}

async function openFromStart(page, id) {
  await answerDialogs(page);
  if (await page.locator(`.window[data-app=${id}]`).count()) return;
  await page.click('#start-button');
  await page.click(`.start-item[data-app=${id}]`);
  await page.waitForSelector(`.window[data-app=${id}]`);
}

async function closeApp(page, id) {
  const w = page.locator(`.window[data-app=${id}] .tb-close`);
  if (await w.count()) await w.click();
}

(async () => {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(url);
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { const s = window.__bytetime.state; s.eventTimer = 1e9; s.biscuit.timer = 1e9; });
  await page.waitForTimeout(500);
  await answerDialogs(page);

  // ---------------------------------------------------------------- Biscuit
  check(!(await S(page, () => window.__bytetime.game.biscuitUnlocked(window.__bytetime.state))), 'Biscuit does not visit before the first reinstall');
  await S(page, () => { const s = window.__bytetime.state; s.reinstalls = 1; s.programs.textpad = 5; });
  await page.waitForTimeout(300);
  await answerDialogs(page);
  check(await S(page, () => window.__bytetime.spawnBiscuit()), 'Biscuit arrives');
  await page.waitForTimeout(600);
  check((await page.locator('.biscuit').count()) === 1, 'she is on the desktop');
  check(await S(page, () => window.__bytetime.state.stats.biscuitVisits === 1), 'the visit is counted');
  await shot(page, '90-biscuit.png');
  await page.click('.biscuit');
  await page.waitForTimeout(200);
  const purr = await S(page, () => ({ buffs: window.__bytetime.state.buffs, pets: window.__bytetime.state.stats.biscuitPets, sound: window.__bytetime.lastSound() }));
  check(purr.pets === 1, 'petting her is counted');
  check(purr.buffs.some((b) => b.kind === 'rate' && b.mult === 1.5 && b.left > 29), `a purr gives programs x1.5 for 30 seconds (${JSON.stringify(purr.buffs)})`);
  check((await page.textContent('.window[data-app=processor] [data-k=boost]')).includes('Purring: output x1.5'), 'the Processor names the purr boost');
  await page.waitForTimeout(2400);
  check((await page.locator('.biscuit').count()) === 0, 'she leaves after a pet');
  await S(page, () => { window.__bytetime.state.buffs = []; });

  // ---------------------------------------------------------------- Daily update
  await S(page, () => window.__bytetime.give(300 * 1024));
  await page.waitForTimeout(1500);
  await answerDialogs(page);
  check(await S(page, () => window.__bytetime.state.apps.includes('update')), 'ByteTime Update unlocks at 256 KB');
  const day = await S(page, () => ({ d: window.__bytetime.state.daily, key: window.__bytetime.game.dayKey() }));
  check(day.d.day === day.key && day.d.goals.length === 3, `three goals are set for today (${day.d.goals.map((g) => g.id).join(', ')})`);
  check(new Set(day.d.goals.map((g) => g.id)).size === 3, 'the three goals are different');
  await openFromStart(page, 'update');
  await page.waitForTimeout(400);
  check((await page.locator('.upd-goal').count()) === 3, 'the app lists the three goals');
  check(await page.isDisabled('.window[data-app=update] [data-k=claim]'), 'Install update is disabled until all three are done');
  await S(page, () => { const s = window.__bytetime.state; for (const g of s.daily.goals) g.base -= g.target; s.daily.best = 999; });
  await page.waitForTimeout(1300);
  check(!(await page.isDisabled('.window[data-app=update] [data-k=claim]')), 'Install update turns on when the goals are done');
  await shot(page, '91-daily-update.png');
  await page.click('.window[data-app=update] [data-k=claim]');
  await page.waitForTimeout(300);
  const claimed = await S(page, () => ({ d: window.__bytetime.state.daily, buffs: window.__bytetime.state.buffs }));
  check(claimed.d.claimed && claimed.d.pieces === 1 && claimed.d.streak === 1, 'claiming gives piece 1 and a 1 day streak');
  check(claimed.buffs.some((b) => b.kind === 'rate' && b.mult === 3 && b.left > 590), 'the update surge is programs x3 for 10 minutes');
  check(await page.isDisabled('.window[data-app=update] [data-k=claim]'), 'it cannot be claimed twice in a day');
  await closeApp(page, 'update');
  await S(page, () => { window.__bytetime.state.buffs = []; });

  // ---------------------------------------------------------------- Hall of Fame
  await S(page, () => { const st = window.__bytetime.state.stats; st.bestSorter = 1840; st.bestDefrag = 37; });
  await openFromStart(page, 'taskmgr');
  await page.click('.window[data-app=taskmgr] [data-tab=fame]');
  await page.waitForTimeout(300);
  check((await page.textContent('[data-k=fameBest]')) === '1,840 points', 'Hall of Fame shows your best Packet Sorter score');
  check(await page.isHidden('[data-k=fameSteam]'), 'without leaderboard support the On Steam part is hidden (personal bests only)');
  await page.click('[data-board=kulfi]');
  await page.waitForTimeout(200);
  check((await page.textContent('[data-k=fameBest]')) === 'Not reached yet', 'Fastest to Kulfi reads Not reached yet');
  // A later Steam library with leaderboards: the On Steam part turns on by itself.
  await closeApp(page, 'taskmgr');
  await S(page, () => {
    window.__lbCalls = 0;
    window.bytetimeHost = Object.assign(window.bytetimeHost || {}, {
      steamStatus: async () => ({ enabled: true, leaderboards: true }),
      steamLbEntries: async () => {
        window.__lbCalls++;
        return { ok: true, entries: [{ rank: 1, score: 2400, name: '<b>Pal</b>', me: false }, { rank: 2, score: 1840, name: 'You', me: true }] };
      },
    });
  });
  await openFromStart(page, 'taskmgr');
  await page.click('.window[data-app=taskmgr] [data-tab=fame]');
  await page.click('[data-board=sorter]');
  await page.waitForTimeout(500);
  check(await page.isVisible('[data-k=fameSteam]'), 'with leaderboard support the On Steam part shows');
  check((await page.locator('.fame-table tbody tr').count()) === 2, 'Steam entries show in a table');
  check((await page.locator('.fame-table tr.me').count()) === 1, 'your own row is marked');
  check((await page.locator('.fame-table b').count()) === 0, 'player names are escaped');
  await page.click('[data-scope=around]');
  await page.waitForTimeout(300);
  await page.click('[data-scope=friends]');
  await page.waitForTimeout(1300);
  const calls = await S(page, () => window.__lbCalls);
  // Kulfi (the board left open before), Packet Sorter, Around you; Friends again is cached.
  check(calls === 3, `entries are cached for a minute per board and view (${calls} calls)`);
  await shot(page, '92-hall-of-fame.png');
  await S(page, () => { delete window.bytetimeHost.steamLbEntries; delete window.bytetimeHost.steamStatus; });
  await closeApp(page, 'taskmgr');

  // ---------------------------------------------------------------- Challenge installs
  await S(page, () => {
    const s = window.__bytetime.state;
    s.osVersion = 2;
    s.firmwareTotal = 20;
    for (const id of ['firmware', 'control']) if (!s.apps.includes(id)) s.apps.push(id);
  });
  await page.waitForTimeout(300);
  await answerDialogs(page);
  await openFromStart(page, 'firmware');
  await page.waitForTimeout(400);
  check(await page.isHidden('.window[data-app=firmware] [data-k=chal]'), 'challenges are hidden before Fudge');
  check((await page.textContent('.window[data-app=firmware] [data-k=challock]')).includes('Fudge'), 'a line says they open at Fudge');
  await S(page, () => {
    const s = window.__bytetime.state;
    const G = window.__bytetime.game;
    s.osVersion = 4;
    window.__bytetime.give(G.nextFirmwareAt(s) - s.lifetime + 1);
  });
  await page.waitForTimeout(600);
  await answerDialogs(page);
  check((await page.locator('.window[data-app=firmware] [data-chal]').count()) === 4, 'four challenges can be started at Fudge');
  const gain = await S(page, () => window.__bytetime.game.firmwareGain(window.__bytetime.state));
  await page.click('.window[data-app=firmware] [data-chal=newest]');
  const msg = await page.textContent('.dialog');
  const expectGoal = Math.max(5, Math.ceil(0.25 * (20 + gain)));
  check(msg.includes('Only the newest program you have found is for sale.') && msg.includes(`earn ${expectGoal} Firmware`), `the start dialog names the rule and the goal (${expectGoal})`);
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#setup:not([hidden])', { timeout: 15000 });
  for (let i = 0; i < 6 && (await page.locator('[data-setup=next]').count()); i++) await page.click('[data-setup=next]');
  await page.click('[data-setup=finish]');
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { const s = window.__bytetime.state; s.eventTimer = 1e9; s.biscuit.timer = 1e9; });
  await page.waitForTimeout(500);
  await answerDialogs(page);
  const ch = await S(page, () => window.__bytetime.state.challenge);
  check(ch.active === 'newest' && ch.goal === expectGoal && ch.next === null, `the reinstall started Cutting Edge (goal ${ch.goal})`);
  check((await page.textContent('.window[data-app=processor] [data-k=chal]')).includes('Challenge: Cutting Edge'), 'the Processor shows the running challenge');

  // Web Crawler (18 KB) shows in the Store at 40% of its price; the Compiler not yet.
  const ce = await S(page, () => {
    const s = window.__bytetime.state;
    const G = window.__bytetime.game;
    s.programs.textpad = 1; s.programs.screensaver = 1; s.lifetime = 20000; s.bytes = 1e9;
    return { old: G.buyProgram(s, 'textpad', 1), newest: G.buyProgram(s, 'webcrawler', 1) };
  });
  check(!ce.old, 'Cutting Edge: an older program is not for sale');
  check(ce.newest, 'the newest one found is');
  await openFromStart(page, 'store');
  await page.waitForTimeout(400);
  const tp = page.locator('.program[data-id=textpad] [data-k=buy]');
  check((await tp.textContent()) === 'Retired' && (await tp.isDisabled()), 'the Store marks older programs Retired');
  check(!(await page.isDisabled('.program[data-id=webcrawler] [data-k=buy]')), 'and keeps the newest for sale');
  await closeApp(page, 'store');

  await S(page, () => {
    window.__balloons = [];
    new MutationObserver(() => {
      const t = document.querySelector('#balloon:not([hidden]) .balloon-title')?.textContent;
      if (t && window.__balloons.at(-1) !== t) window.__balloons.push(t);
    }).observe(document.querySelector('#balloon'), { subtree: true, childList: true, characterData: true, attributes: true });
    const s = window.__bytetime.state;
    const G = window.__bytetime.game;
    while (G.firmwareGain(s) < s.challenge.goal) window.__bytetime.give(G.nextFirmwareAt(s) - s.lifetime + 1);
  });
  await page.waitForTimeout(1500);
  const done = await S(page, () => ({ ch: window.__bytetime.state.challenge, n: window.__bytetime.state.stats.challengesDone, b: window.__bytetime.game.challengeBonus(window.__bytetime.state, 'global') }));
  check(done.ch.active === null && done.ch.done.includes('newest') && done.n === 1, 'reaching the goal finishes the challenge');
  check(Math.abs(done.b - 1.1) < 1e-9, 'the reward is all programs x1.1');
  // Balloons queue behind the achievements from the jump in Bytes, so wait for its turn.
  const seen = await page.waitForFunction(() => document.querySelector('#balloon:not([hidden]) .balloon-title')?.textContent.includes('Challenge complete'), null, { timeout: 20000 }).then(() => true, () => false);
  check(seen, `a notification says the challenge is complete${seen ? '' : ' (saw: ' + (await S(page, () => window.__balloons.join(' / '))) + ')'}`);
  await answerDialogs(page);

  // Unplugged: PROCESS does nothing, and giving up ends the rule.
  await S(page, () => { const c = window.__bytetime.state.challenge; c.active = 'unplugged'; c.goal = 999; c.startedAt = window.__bytetime.state.playTime; });
  await page.waitForTimeout(300);
  const before = await S(page, () => window.__bytetime.state.clicks);
  await page.click('.window[data-app=processor] [data-k=process]');
  check((await S(page, () => window.__bytetime.state.clicks)) === before, 'Unplugged: clicking PROCESS does nothing');
  await openFromStart(page, 'firmware');
  await page.waitForTimeout(400);
  check((await page.textContent('.window[data-app=firmware] [data-k=chalname]')) === 'Running: Unplugged', 'the Firmware app shows the running challenge');
  await page.locator('.window[data-app=firmware] [data-k=chal]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await shot(page, '93-challenges.png');
  await page.click('.window[data-app=firmware] [data-k=giveup]');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForTimeout(200);
  check((await S(page, () => window.__bytetime.state.challenge.active)) === null, 'giving up ends the challenge');
  check(!(await S(page, () => window.__bytetime.state.challenge.done.includes('unplugged'))), 'giving up gives no reward');
  await closeApp(page, 'firmware');

  // Offline Control: the Control Center cannot buy.
  await S(page, () => { const c = window.__bytetime.state.challenge; c.active = 'offline'; c.goal = 999; });
  await openFromStart(page, 'control');
  await page.waitForTimeout(400);
  check(await page.isVisible('.window[data-app=control] [data-k=offline]'), 'Offline Control: the Control Center says it is offline');
  check(await page.isDisabled('.window[data-app=control] [data-k=buyall]'), 'Buy All is off');
  check(await S(page, () => [...document.querySelectorAll('.window[data-app=control] [data-buy]')].every((b) => b.disabled)), 'every upgrade button is off');
  await closeApp(page, 'control');

  // Speedrun: running out of time ends it with no reward.
  await S(page, () => { const s = window.__bytetime.state; const c = s.challenge; c.active = 'speedrun'; c.goal = 999; c.startedAt = s.playTime - 901; });
  await page.waitForTimeout(1500);
  const sr = await S(page, () => window.__bytetime.state.challenge);
  check(sr.active === null && !sr.done.includes('speedrun'), 'Speedrun ends when 15 minutes pass');

  // A plain reinstall never starts a challenge left queued by mistake.
  await S(page, () => { window.__bytetime.state.challenge.next = 'offline'; });
  await answerDialogs(page);
  await openFromStart(page, 'firmware');
  await page.click('.window[data-app=firmware] [data-k=reinstall]');
  if (await page.locator('.dialog').count()) await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#setup:not([hidden])', { timeout: 15000 });
  check((await S(page, () => window.__bytetime.state.challenge.active)) === null, 'a normal reinstall starts no challenge');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll batch 9 checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
