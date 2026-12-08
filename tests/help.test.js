// Help and Controls app: every topic renders, the controller table is complete, the topic
// list works from the keyboard, other code can open a topic, and nothing overflows the
// window at 1280x800, at 1024x640 and with 130% text. Screenshots go to tests/screens/help-*.png.
// Run: node tests/help.test.js
const path = require('path');
const { chromium } = require('playwright');
const { serve, check, results, shot, SHOTS } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);
const WIN = '.window[data-app=help]';
const TOPICS = ['start', 'reinstall', 'os', 'boosts', 'offline', 'controls', 'saves'];

async function answerDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.dialog').last();
    if (!(await dlg.waitFor({ timeout: 600 }).then(() => true, () => false))) return;
    await dlg.locator('.btn').last().click();
  }
}

async function openHelp(page) {
  await answerDialogs(page);
  if (await page.locator(WIN).count()) return;
  await page.dblclick('.desk-icon[data-app=help]');
  await page.waitForSelector(WIN);
}

async function closeHelp(page) {
  if (await page.locator(WIN).count()) await page.click(`${WIN} .tb-close`);
}

const winShot = (page, name) => page.locator(WIN).screenshot({ path: path.join(SHOTS, name) });

// Anything inside the window that sticks out sideways, or a pane that scrolls sideways.
// Vertical scrolling inside the reading pane and the topic list is expected.
function overflowReport(page) {
  return S(page, (sel) => {
    const win = document.querySelector(sel);
    const wr = win.getBoundingClientRect();
    const out = [];
    if (wr.left < 0 || wr.top < 0 || wr.right > window.innerWidth + 0.5 || wr.bottom > window.innerHeight + 0.5) out.push('window is off screen');
    for (const pane of win.querySelectorAll('.help-text, .help-topics, .help-page, .help-index, .window-body, .help-foot, .help-head')) {
      if (pane.scrollWidth > pane.clientWidth + 1) out.push(`${pane.className} scrolls sideways (${pane.scrollWidth} > ${pane.clientWidth})`);
    }
    const body = win.querySelector('.window-body');
    if (body.scrollHeight > body.clientHeight + 1) out.push('window body scrolls up and down');
    const text = win.querySelector('.help-text').getBoundingClientRect();
    for (const el of win.querySelectorAll('.window-body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      if (r.right > wr.right + 0.5 || r.left < wr.left - 0.5) out.push(`${el.tagName.toLowerCase()}.${el.className} sticks out sideways`);
      if (el.closest('.help-text') && (r.right > text.right + 0.5 || r.left < text.left - 0.5)) out.push(`${el.tagName.toLowerCase()} in the reading pane sticks out`);
    }
    for (const el of win.querySelectorAll('.help-foot .btn, .help-head, .help-topic')) {
      const r = el.getBoundingClientRect();
      if (el.classList.contains('help-topic')) continue;
      if (r.bottom > wr.bottom + 0.5) out.push(`${el.className} is cut off at the bottom`);
    }
    // Topic names in the index must be readable without clipping.
    for (const el of win.querySelectorAll('.help-topic-name, .help-title')) {
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${el.textContent} is clipped`);
    }
    return [...new Set(out)];
  }, WIN);
}

async function allTopicsFit(page, label, shotPrefix) {
  const problems = [];
  for (const id of TOPICS) {
    await page.click(`${WIN} [data-topic=${id}]`);
    const rep = await overflowReport(page);
    if (rep.length) problems.push(`${id}: ${rep.join('; ')}`);
    if (shotPrefix && (id === 'controls' || id === 'os' || id === 'start')) await winShot(page, `${shotPrefix}-${id}.png`);
  }
  check(problems.length === 0, `no topic overflows the window at ${label}${problems.length ? ': ' + problems.join(' | ') : ''}`);
}

(async () => {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(url);
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });
  await page.waitForTimeout(500);
  await answerDialogs(page);

  // ---------------------------------------------------------------- the icon and the window
  check(await page.locator('.desk-icon[data-app=help]').count() === 1, 'a new save has a Help desktop icon');
  check(await S(page, () => !!document.querySelector('.desk-icon[data-app=help] svg')), 'the Help icon has a picture');
  await openHelp(page);
  const box = await page.locator(WIN).boundingBox();
  check(Math.abs(box.width - 600) <= 2 && Math.abs(box.height - 460) <= 2, `the window is about 600 x 460 (${box.width} x ${box.height})`);
  check((await page.textContent(`${WIN} .title-text`)) === 'Help and Controls', 'the title bar reads Help and Controls');
  check(await page.locator(`${WIN} .help-topic`).count() === TOPICS.length, `${TOPICS.length} topics are listed`);
  check((await page.getAttribute(`${WIN} .help-topic.active`, 'data-topic')) === 'start', 'Help opens at Getting started');
  await shot(page, 'help-desktop.png');

  // ---------------------------------------------------------------- every topic renders
  const texts = {};
  for (const id of TOPICS) {
    await page.click(`${WIN} [data-topic=${id}]`);
    const name = await page.textContent(`${WIN} [data-topic=${id}] .help-topic-name`);
    const title = await page.textContent(`${WIN} .help-title`);
    texts[id] = await page.innerText(`${WIN} .help-text`);
    check(title === name && texts[id].length > 300, `topic "${name}" shows its title and text (${texts[id].length} characters)`);
    check(await page.getAttribute(`${WIN} [data-topic=${id}]`, 'aria-selected') === 'true', `"${name}" is marked as the selected tab`);
    await winShot(page, `help-${id}.png`);
    if (await S(page, () => { const t = document.querySelector('.window[data-app=help] .help-text'); t.scrollTop = t.scrollHeight; return t.scrollHeight > t.clientHeight; })) {
      await winShot(page, `help-${id}-end.png`);
    }
  }
  const all = Object.values(texts).join('\n') + '\n' + (await page.innerText(`${WIN} .help-index`));
  check(!/[\u2013\u2014]/.test(all), 'no em or en dashes in any topic');
  check(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(all), 'no emojis in any topic');
  const banned = all.match(/\b(Windows|XP|Microsoft|Xbox|PlayStation|Nintendo|Steam|Sony)\b/g);
  check(!banned, `no real product or company names${banned ? ': ' + banned.join(', ') : ''}`);

  // Facts that must match data.js and game.js.
  check(/Mail\s+Process 1 KB/.test(texts.start) && /Defrag\s+Process 64 KB/.test(texts.start) && /Firmware\s+Process 1 MB/.test(texts.start) &&
    /Control Center\s+Buy your first program/.test(texts.start), 'Getting started lists app unlocks with their amounts');
  check(!/Help and Controls\s+Ready/.test(texts.start), 'the app table does not list Help itself');
  check(texts.reinstall.includes('16 MB') && texts.reinstall.includes('+3%') && /double/.test(texts.reinstall), 'Reinstall names the 16 MB first point, +3% per point and the doubling tip');
  check(texts.os.includes('50 Firmware') && texts.os.includes('Kulfi') && texts.os.includes('Apricot') && texts.os.includes('x3') && /cosmetics in Setup/.test(texts.os),
    'OS Upgrade names the cost, the versions, x3 and the cosmetics tip');
  // The late game table, tuned so Kulfi is reachable: costs rise x1.5 a version after Fudge.
  check(/Gelato\s*4,050 Firmware/.test(texts.os) && /Kulfi\s*20,502 Firmware/.test(texts.os),
    'the OS table shows the tuned late game costs (Gelato 4,050, Kulfi 20,502)');
  check(await page.locator(`${WIN} .help-os tbody tr`).count() === 0, 'tables are only rendered for the shown topic');
  check(texts.offline.includes('8 hours') && texts.offline.includes('Long Sleep') && texts.offline.includes('20 hours'), 'Offline names the 8 hour cap and Long Sleep');
  check(texts.saves.includes('%APPDATA%\\ByteTime\\saves') && texts.saves.includes('Copy bug report') && texts.saves.includes('Export to a file') && texts.saves.includes('4'),
    'Saves names the save folder, bug report, export and accounts');
  check(!/\d+%/.test(texts.boosts.split('Achievements')[0]), 'event and mini-game rewards are described without exact percentages');
  check(/Biscuit/.test(texts.boosts) && texts.boosts.includes('x1.5 for 30 seconds'), 'Boosts explains Biscuit and her purr');
  check(texts.boosts.includes('x3 for 10 minutes') && texts.boosts.includes('7 pieces'), 'Boosts explains the daily ByteTime Update');
  check(/Hall of Fame/.test(texts.boosts) && texts.boosts.includes('fastest time to Kulfi'), 'Boosts explains the Hall of Fame');
  check(/Challenge installs/.test(texts.reinstall) && texts.reinstall.includes('Fudge') && ['Unplugged', 'Cutting Edge', 'Speedrun', 'Offline Control'].every((n) => texts.reinstall.includes(n)),
    'Reinstall explains challenge installs, when they open and all four rules');

  // ---------------------------------------------------------------- the controller table
  await page.click(`${WIN} [data-topic=controls]`);
  const pad = await S(page, () => [...document.querySelectorAll('.window[data-app=help] .help-pad tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent.trim())));
  check(pad.every((r) => r.length === 2), `the controller table has two columns (${pad.length} rows)`);
  const buttons = pad.map((r) => r[0]);
  for (const b of ['Left stick', 'A button', 'B button', 'X button', 'Y button', 'LB and RB', 'Start', 'Back', 'Right stick', 'D-pad']) {
    check(buttons.includes(b), `the controller table lists ${b}`);
  }
  const keys = await S(page, () => [...document.querySelectorAll('.window[data-app=help] .help-keys tbody th')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));
  check(['F1', 'F11', 'Esc', 'Tab', 'Enter', '1 2 3'].every((k) => keys.includes(k)), `the keyboard table lists F1, F11, Esc, Tab, Enter and 1 2 3 (${keys.join(', ')})`);

  // ---------------------------------------------------------------- keyboard navigation
  await page.click(`${WIN} [data-topic=start]`);
  await page.focus(`${WIN} [data-topic=start]`);
  const tabbable = await S(page, () => [...document.querySelectorAll('.window[data-app=help] .help-topic')].map((r) => r.tabIndex));
  check(tabbable.filter((t) => t === 0).length === 1, 'only the selected topic is in the Tab order');
  const activeTopic = () => S(page, () => ({ shown: document.querySelector('.window[data-app=help] .help-topic.active')?.dataset.topic, focus: document.activeElement?.dataset?.topic }));
  await page.keyboard.press('ArrowDown');
  let a = await activeTopic();
  check(a.shown === 'reinstall' && a.focus === 'reinstall', `Down shows and focuses the next topic (${JSON.stringify(a)})`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  a = await activeTopic();
  check(a.shown === 'reinstall', 'Up goes back one topic');
  await page.keyboard.press('End');
  a = await activeTopic();
  check(a.shown === 'saves' && a.focus === 'saves', 'End jumps to the last topic');
  await page.keyboard.press('ArrowDown');
  a = await activeTopic();
  check(a.shown === 'start', 'Down on the last topic wraps to the first');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Home');
  a = await activeTopic();
  check(a.shown === 'start' && a.focus === 'start', 'Home jumps to the first topic');
  // Click a topic with the mouse, move focus with Tab back to the list, then Enter.
  await S(page, () => document.querySelector('.window[data-app=help] [data-topic=offline]').focus());
  await page.keyboard.press('Enter');
  a = await activeTopic();
  check(a.shown === 'offline', 'Enter on a focused topic shows it');
  await page.keyboard.press('Tab');
  check(await S(page, () => document.activeElement.classList.contains('help-text')), 'Tab moves from the topic list to the reading pane');
  await page.keyboard.press('PageDown');
  check(await S(page, () => document.querySelector('.window[data-app=help] .help-text').scrollTop >= 0), 'the reading pane takes keyboard scrolling');
  await page.keyboard.press('Tab');
  check(await S(page, () => document.activeElement.dataset.go === '-1'), 'then to the Previous button');
  await page.keyboard.press('Enter');
  a = await activeTopic();
  check(a.shown === 'boosts', 'Previous goes back one topic');
  await page.click(`${WIN} [data-go="1"]`);
  await page.click(`${WIN} [data-go="1"]`);
  a = await activeTopic();
  check(a.shown === 'controls', 'Next goes forward');
  await page.click(`${WIN} [data-topic=start]`);
  check(await page.isDisabled(`${WIN} [data-go="-1"]`), 'Previous is off on the first topic');
  await page.click(`${WIN} [data-topic=saves]`);
  check(await page.isDisabled(`${WIN} [data-go="1"]`), 'Next is off on the last topic');
  await winShot(page, 'help-keyboard.png');

  // ---------------------------------------------------------------- remembering and opening a topic
  await page.click(`${WIN} [data-topic=os]`);
  await closeHelp(page);
  await openHelp(page);
  check((await page.getAttribute(`${WIN} .help-topic.active`, 'data-topic')) === 'os', 'Help reopens at the last topic');
  await S(page, async () => { (await import('/js/apps-help.js')).HELP_APPS.help.topic = 'controls'; });
  await page.waitForTimeout(300);
  check((await page.getAttribute(`${WIN} .help-topic.active`, 'data-topic')) === 'controls', 'setting the topic while Help is open switches to it');
  await closeHelp(page);
  await S(page, async () => { (await import('/js/apps-help.js')).HELP_APPS.help.topic = 'reinstall'; });
  await openHelp(page);
  check((await page.getAttribute(`${WIN} .help-topic.active`, 'data-topic')) === 'reinstall', 'a topic set before opening is shown when Help opens');
  const used = await S(page, async () => (await import('/js/apps-help.js')).openHelpTopic('firmware'));
  await page.waitForTimeout(300);
  check(used === 'reinstall', 'openHelpTopic understands other names for a topic');
  await S(page, async () => (await import('/js/apps-help.js')).openHelpTopic('controller'));
  await page.waitForTimeout(300);
  check((await page.getAttribute(`${WIN} .help-topic.active`, 'data-topic')) === 'controls', 'openHelpTopic switches the open window');

  // ---------------------------------------------------------------- sizes
  await allTopicsFit(page, '1280x800', 'help-1280');
  await closeHelp(page);
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.waitForTimeout(300);
  await openHelp(page);
  await allTopicsFit(page, '1024x640', 'help-1024');
  await shot(page, 'help-1024-desktop.png');

  // ---------------------------------------------------------------- 130% text, set in Settings, Accessibility
  await closeHelp(page);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.waitForSelector('.window[data-app=settings]');
  await page.click('.window[data-app=settings] [data-tab=access]');
  await page.selectOption('.window[data-app=settings] [data-field=textSize]', '130');
  await page.waitForTimeout(200);
  check(await S(page, () => document.body.classList.contains('text-130') && window.__bytetime.prefs.access.textSize === 130), 'text size 130% is on');
  await page.click('.window[data-app=settings] .tb-close');
  await openHelp(page);
  const sizes = await S(page, () => ({
    text: parseFloat(getComputedStyle(document.querySelector('.window[data-app=help] .help-text')).fontSize),
    title: parseFloat(getComputedStyle(document.querySelector('.window[data-app=help] .help-title')).fontSize),
  }));
  check(sizes.text > 15 && sizes.title > 19, `Help text grows with the text size (${sizes.text}px, title ${sizes.title}px)`);
  await allTopicsFit(page, '1024x640 with 130% text', 'help-1024-text130');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  await closeHelp(page);
  await openHelp(page);
  await allTopicsFit(page, '1280x800 with 130% text', 'help-1280-text130');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll Help checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
