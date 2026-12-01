// Packet Sorter in headless Chromium: unlocking, playing a round with the keyboard and
// with the mouse, combos, sorts keyed ahead, the result dialog, the reward, the cooldown,
// and cancelling a round.
// Run: node tests/sorter.test.js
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
const WIN = '.window[data-app=sorter]';
const num = async (page, k) => Number(await page.textContent(`${WIN} [data-k=${k}]`));
const KEYS = { red: ['1', 'ArrowLeft'], green: ['2', 'ArrowDown'], blue: ['3', 'ArrowRight'] };
const WRONG = { red: 'green', green: 'blue', blue: 'red' };

// The score the game should give: combo points for correct sorts, -1 for a wrong bin.
function scorer() {
  let pts = 0;
  let combo = 0;
  return {
    add(ok) {
      if (ok) { combo++; pts += 1 + (combo >= 10) + (combo >= 20); } else { combo = 0; pts = Math.max(0, pts - 1); }
    },
    get points() { return pts; },
  };
}

// Wait for a packet at the sort point and return its color, or null when the round is over.
async function frontColor(page) {
  try {
    const h = await page.waitForSelector(`${WIN} .sorter-packet.at-gate`, { timeout: 2500 });
    return await h.getAttribute('data-color');
  } catch {
    return null;
  }
}

async function waitResult(page) {
  await page.waitForSelector('.dialog:has-text("Sorting complete")', { timeout: 10000 });
  return page.textContent('.dialog:has-text("Sorting complete") .dialog-message');
}

async function openSorter(page) {
  await page.dblclick('.desk-icon[data-app=sorter]');
  await page.waitForSelector(WIN);
  await page.click(`${WIN} .titlebar`);
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(base);
  await page.addStyleTag({ url: '/css/sorter.css' });
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });
  check(!(await page.locator('.desk-icon[data-app=sorter]').count()), 'Packet Sorter is locked at the start');
  await S(page, () => window.__bytetime.give(5 * 1024 * 1024));
  await answerDialogs(page);
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });
  await S(page, () => document.querySelectorAll('.windows .window .tb-close').forEach((b) => b.click()));
  check(await page.isVisible('.desk-icon[data-app=sorter]'), 'Packet Sorter unlocks at 4 MB processed');

  // ---------------------------------------------------------------- idle
  await openSorter(page);
  check(await page.isEnabled(`${WIN} [data-k=start]`), 'Start is enabled when the belt is ready');
  check((await page.textContent(`${WIN} [data-k=status]`)).includes('ready'), 'the idle status says the belt is ready');
  check((await page.locator(`${WIN} .sorter-bin`).count()) === 3, 'there are three bins');
  check((await page.locator(`${WIN} .sorter-bin .sorter-glyph`).count()) === 3, 'each bin has a shape, not only a color');
  await page.waitForTimeout(300);
  await shot(page, 'sorter-idle.png');

  // ---------------------------------------------------------------- round 1: keyboard
  const before = await S(page, () => ({ bytes: window.__bytetime.state.bytes, runs: window.__bytetime.state.stats.sorterRuns }));
  await page.click(`${WIN} [data-k=start]`);
  check(await page.isDisabled(`${WIN} [data-k=start]`), 'Start is disabled while a round runs');
  let correct = 0;
  let mistakes = 0;
  let wrongWanted = 2;
  let pressed = 0;
  let shotTaken = false;
  let keyFirst = 0;
  let keyArrow = 0;
  let inactiveChecked = false;
  let packetShape = false;
  const score1 = scorer();
  for (let i = 0; i < 40; i++) {
    const color = await frontColor(page);
    if (!color) break;
    if (!packetShape) packetShape = (await page.locator(`${WIN} .sorter-packet.at-gate .sorter-glyph`).count()) === 1;
    if (pressed === 2 && !inactiveChecked) {
      // Keys do nothing while another window is active.
      inactiveChecked = true;
      await page.dblclick('.desk-icon[data-app=processor]');
      await page.waitForSelector('.window[data-app=processor].active');
      await page.keyboard.press(KEYS[color][0]);
      await page.waitForTimeout(60);
      check((await num(page, 'correct')) === correct && (await num(page, 'mistakes')) === mistakes, 'keys are ignored while another window is active');
      await page.click(".task-btn[data-app=sorter]");
      await page.waitForSelector(`${WIN}.active`);
    }
    let bin = color;
    if (pressed >= 3 && wrongWanted > 0 && pressed % 2 === 1) {
      bin = WRONG[color];
      wrongWanted--;
    }
    if (!shotTaken && pressed === 5) {
      shotTaken = true;
      await shot(page, 'sorter-round.png');
      check((await num(page, 'correct')) === correct, `the score counts (${correct})`);
      check((await num(page, 'mistakes')) === mistakes, `mistakes count (${mistakes})`);
      check((await page.textContent(`${WIN} [data-k=reward]`)) !== '0 B', 'the reward preview shows Bytes');
      check(/^\d+s$/.test(await page.textContent(`${WIN} [data-k=time]`)), 'time left is shown');
    }
    const useArrow = pressed % 2 === 1;
    if (useArrow) keyArrow++;
    else keyFirst++;
    await page.keyboard.press(KEYS[bin][useArrow ? 1 : 0]);
    pressed++;
    score1.add(bin === color);
    if (bin === color) correct++;
    else mistakes++;
    await page.waitForTimeout(30);
  }
  check(packetShape, 'packets carry a shape too');
  check(keyFirst > 0 && keyArrow > 0, 'both number keys and arrow keys were used');
  check(mistakes === 2, 'two wrong sorts were made on purpose');
  const msg = await waitResult(page);
  const points = score1.points;
  await page.waitForTimeout(200);
  await shot(page, 'sorter-result.png');
  check(msg.includes(`Sorted ${correct} packet`), `the result dialog shows the sorted count (${msg.trim()})`);
  check(msg.includes(`${mistakes} mistake`), 'the result dialog shows the mistakes');
  check(msg.includes(`Score: ${points} point`), 'the result dialog shows the score');
  check(msg.includes('You earned'), 'the result dialog shows the Bytes earned');
  const after = await S(page, () => {
    const s = window.__bytetime.state;
    return { bytes: s.bytes, runs: s.stats.sorterRuns, best: s.stats.bestSorter, sorterBytes: s.stats.sorterBytes, cd: s.sorter.cooldownLeft };
  });
  check(after.bytes > before.bytes, 'Bytes went up');
  check(after.sorterBytes > 0, 'stats.sorterBytes counts the reward');
  check(after.runs === before.runs + 1, 'stats.sorterRuns went up by one');
  check(after.best === points, `stats.bestSorter is set (${after.best})`);
  check(after.cd > 200, 'the cooldown starts');
  await page.click('.dialog:has-text("Sorting complete") .btn');
  // A round can earn the fourth achievement, which installs the Achievements app.
  await answerDialogs(page);
  await page.waitForTimeout(150);
  check(await page.isDisabled(`${WIN} [data-k=start]`), 'the cooldown disables Start');
  check((await page.textContent(`${WIN} [data-k=status]`)).includes('Cooling down'), 'the status shows the cooldown');
  check((await page.textContent(`${WIN} [data-k=sub]`)).includes(`Best score: ${points}`), 'the best score shows when idle');
  check((await num(page, 'correct')) === correct && (await num(page, 'mistakes')) === mistakes, 'the readouts keep the last round when idle');
  await page.keyboard.press('1');
  check((await page.locator(`${WIN} .sorter-packet`).count()) === 0, 'the belt is clear after the round');

  // ---------------------------------------------------------------- round 2: mouse
  await S(page, () => { window.__bytetime.state.sorter.cooldownLeft = 0; });
  await page.waitForTimeout(150);
  check(await page.isEnabled(`${WIN} [data-k=start]`), 'Start comes back once the cooldown ends');
  await page.click(`${WIN} [data-k=start]`);
  let clicks = 0;
  let clickMiss = 0;
  const score2 = scorer();
  for (let i = 0; i < 6; i++) {
    const color = await frontColor(page);
    if (!color) break;
    const bin = i === 2 ? WRONG[color] : color;
    await page.click(`${WIN} .sorter-bin[data-bin=${bin}]`);
    score2.add(bin === color);
    if (bin === color) clicks++;
    else clickMiss++;
    if (bin !== color) check(await page.isVisible(`${WIN} .sorter-bin.bad[data-bin=${bin}]`), 'the wrong bin flashes red and shakes');
    else if (i === 0) check(await page.isVisible(`${WIN} .sorter-bin.ok[data-bin=${bin}]`), 'the right bin flashes green');
    await page.waitForTimeout(30);
  }
  check(clicks >= 3 && (await num(page, 'correct')) === clicks, `clicking a bin sorts the packet (${clicks})`);
  check(clickMiss === 1 && (await num(page, 'mistakes')) === 1, 'clicking the wrong bin counts a mistake');
  await waitResult(page);
  await page.click('.dialog:has-text("Sorting complete") .btn');
  await answerDialogs(page);
  check((await S(page, () => window.__bytetime.state.stats.bestSorter)) === Math.max(points, score2.points), 'the best score keeps the higher round');

  // ---------------------------------------------------------------- combo rules
  const rules = await S(page, async () => {
    const G = await import('/js/game.js');
    return { speed: [0, 5, 10, 30].map((c) => +G.sorterSpeed(c).toFixed(2)), pts: [1, 9, 10, 19, 20, 50].map((c) => G.sorterComboPoints(c)) };
  });
  check(rules.speed.join() === '1,1.4,1.8,2.5', `the belt speeds up 8% per sort in a row, up to x2.5 (${rules.speed.join(', ')})`);
  check(rules.pts.join() === '1,1,2,2,3,3', `a sort is worth 1, 2 from the 10th in a row, 3 from the 20th (${rules.pts.join(', ')})`);

  // ---------------------------------------------------------------- sorts keyed ahead, and a wrong one clears them
  await S(page, () => { window.__bytetime.state.sorter.cooldownLeft = 0; });
  await page.waitForTimeout(150);
  await page.click(`${WIN} [data-k=start]`);
  await page.waitForFunction((w) => document.querySelectorAll(`${w} .sorter-packet`).length >= 4 && document.querySelector(`${w} .sorter-packet.at-gate`), WIN, { timeout: 5000 });
  const ahead = await S(page, (w) => [...document.querySelectorAll(`${w} .sorter-packet`)].slice(0, 4).map((n) => n.dataset.color), WIN);
  await page.keyboard.press(KEYS[ahead[0]][0]);
  await page.keyboard.press(KEYS[ahead[1]][0]);
  await page.keyboard.press(KEYS[ahead[2]][0]);
  const tagged = await page.locator(`${WIN} .sorter-packet:not(.dropping) .pk-tag`).count();
  check(tagged === 2, `keying ahead tags the next packets (${tagged} waiting, the first dropped at once)`);
  await shot(page, 'sorter-queued.png');
  await page.waitForFunction((w) => Number(document.querySelector(`${w} [data-k=correct]`).textContent) === 3, WIN, { timeout: 3000 }).catch(() => {});
  check((await num(page, 'correct')) === 3, 'queued packets drop into their bins when they reach the sort point');
  check((await page.textContent(`${WIN} [data-k=combo]`)).startsWith('3'), 'three in a row shows a combo of 3');
  check((await page.textContent(`${WIN} [data-k=sub]`)).includes('Belt speed x1.2'), 'the belt runs faster with the combo');
  await page.waitForFunction((w) => document.querySelectorAll(`${w} .sorter-packet:not(.dropping)`).length >= 3, WIN, { timeout: 3000 });
  const next = await S(page, (w) => [...document.querySelectorAll(`${w} .sorter-packet:not(.dropping)`)].slice(0, 3).map((n) => n.dataset.color), WIN);
  // The first drops at once; the wrong one waits in the queue and clears the one after it.
  await page.keyboard.press(KEYS[next[0]][0]);
  await page.keyboard.press(KEYS[WRONG[next[1]]][0]);
  await page.keyboard.press(KEYS[next[2]][0]);
  await page.waitForFunction((w) => Number(document.querySelector(`${w} [data-k=mistakes]`).textContent) === 1, WIN, { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(60);
  check((await num(page, 'mistakes')) === 1 && (await num(page, 'correct')) === 4, 'the queued wrong bin counts a mistake when it drops');
  check((await page.locator(`${WIN} .sorter-packet:not(.dropping) .pk-tag`).count()) === 0, 'a wrong sort clears the sorts keyed ahead');
  const combo0 = await page.textContent(`${WIN} [data-k=combo]`);
  const slowAgain = await page.waitForFunction((w) => document.querySelector(`${w} [data-k=sub]`).textContent.includes('Belt speed x1.0'), WIN, { timeout: 800 }).then(() => true, () => false);
  check(combo0 === '0' && slowAgain, `and resets the combo and the belt speed (combo ${combo0})`);
  const msg3 = await waitResult(page);
  check(msg3.includes('Best combo: 4 in a row') && msg3.includes('Score: 3 point'), `the result shows the best combo and the score (${msg3.trim()})`);
  await page.click('.dialog:has-text("Sorting complete") .btn');
  await answerDialogs(page);

  // ---------------------------------------------------------------- round 3: closing cancels
  const pre = await S(page, () => {
    const s = window.__bytetime.state;
    s.sorter.cooldownLeft = 0;
    return { runs: s.stats.sorterRuns, sorterBytes: s.stats.sorterBytes };
  });
  await page.waitForTimeout(150);
  await page.click(`${WIN} [data-k=start]`);
  const c = await frontColor(page);
  if (c) await page.keyboard.press(KEYS[c][0]);
  await page.click(`${WIN} .tb-close`);
  await page.waitForTimeout(7000);
  const post = await S(page, () => {
    const s = window.__bytetime.state;
    return { runs: s.stats.sorterRuns, sorterBytes: s.stats.sorterBytes, cd: s.sorter.cooldownLeft };
  });
  check(!(await page.locator('.dialog:has-text("Sorting complete")').count()), 'closing mid-round shows no result');
  check(post.runs === pre.runs && post.sorterBytes === pre.sorterBytes, 'closing mid-round gives no reward');
  check(post.cd === 0, 'closing mid-round starts no cooldown');
  await openSorter(page);
  check(await page.isEnabled(`${WIN} [data-k=start]`) && (await num(page, 'correct')) === 0, 'reopening shows a fresh, ready belt');

  // ---------------------------------------------------------------- odd saves and another theme
  await S(page, () => {
    const s = window.__bytetime.state;
    s.sorter = {};
    s.stats.bestSorter = undefined;
  });
  await page.waitForTimeout(200);
  check((await page.textContent(`${WIN} [data-k=status]`)).length > 0, 'a save missing sorter fields does not break the app');
  await S(page, () => {
    const s = window.__bytetime.state;
    s.sorter = { cooldownLeft: 0 };
    s.stats.bestSorter = 12;
    window.__bytetime.applyTheme(6);
  });
  await page.waitForTimeout(400);
  await shot(page, 'sorter-theme.png');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll Packet Sorter checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
