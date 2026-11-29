// Owner tweaks after the council: Buy All, the Defrag miss penalty, and manual clicking in
// the reports (Task Manager and Performance Monitor). Run: node tests/tweaks.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);

async function closeDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.modal-overlay .dialog').last();
    if (!(await dlg.waitFor({ timeout: 500 }).then(() => true, () => false))) return;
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
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });

  // ---------------------------------------------------------------- the PROCESS chip
  check(await page.isVisible('.proc-board .proc-button .proc-cap'), 'PROCESS is a chip on a circuit board');
  for (let i = 0; i < 5; i++) await page.click('[data-k=process]');
  const lamps = await S(page, () => [...document.querySelectorAll('[data-k=bits] i')].map((i) => (i.classList.contains('on') ? 1 : 0)).join(''));
  check(lamps === '00000101', `the eight lamps count clicks in binary (5 clicks shows ${lamps})`);
  check(await S(page, () => document.querySelector('[data-k=process]').classList.contains('hit')), 'each click plays the hit pulse');
  await page.focus('[data-k=process]');
  await page.keyboard.press('Enter');
  const lamps2 = await S(page, () => [...document.querySelectorAll('[data-k=bits] i')].map((i) => (i.classList.contains('on') ? 1 : 0)).join(''));
  check(lamps2 === '00000110', 'a keyboard press counts and pulses too');
  const chipColor = await S(page, () => getComputedStyle(document.querySelector('.proc-cap')).backgroundImage);
  await S(page, () => window.__bytetime.applyTheme(3));
  await page.waitForTimeout(200);
  const chipColor2 = await S(page, () => getComputedStyle(document.querySelector('.proc-cap')).backgroundImage);
  check(chipColor !== chipColor2, 'the chip takes its colors from the OS theme');
  await S(page, () => window.__bytetime.applyTheme(0));

  // ---------------------------------------------------------------- manual clicks in the reports
  await S(page, () => { window.__bytetime.give(300 * 1024); window.__bytetime.state.programs.textpad = 1; });
  await page.waitForTimeout(600);
  await closeDialogs(page);
  for (let i = 0; i < 60; i++) await page.click('[data-k=process]', { delay: 0 });
  const cr = await S(page, () => window.__bytetime.game.clickRate(window.__bytetime.state));
  check(cr > 0, `clicking PROCESS shows up as a click rate (${cr.toFixed(2)} B/s)`);
  await page.dblclick('.desk-icon[data-app=taskmgr]');
  await page.waitForSelector('.window[data-app=taskmgr]');
  await page.waitForTimeout(400);
  check(await page.isVisible('.window[data-app=taskmgr] tr[data-id=clicks]'), 'Task Manager lists PROCESS (your clicks) as a process');
  check((await page.textContent('.window[data-app=taskmgr] [data-k=rate]')).includes('from clicks'), 'and its total output names the part from clicks');
  await shot(page, '98-taskmgr-clicks.png');
  await S(page, () => document.querySelector('.window[data-app=taskmgr] .tb-close').click());

  await S(page, () => { const s = window.__bytetime.state; if (!s.apps.includes('perfmon')) s.apps.push('perfmon'); });
  await page.click('#start-button');
  await page.click('.start-item[data-app=perfmon]');
  await page.waitForSelector('.window[data-app=perfmon]');
  for (let i = 0; i < 30; i++) await page.click('[data-k=process]', { delay: 0 }).catch(() => {});
  await page.waitForTimeout(1200);
  check((await page.textContent('.window[data-app=perfmon] [data-k=curRate]')).includes('from clicks'), 'Performance Monitor current output includes clicking');
  await page.click('.window[data-app=perfmon] .set-tab[data-tab=programs]');
  await page.waitForTimeout(1200);
  check((await page.textContent('.window[data-app=perfmon] [data-k=progList]')).includes('PROCESS (your clicks)'), 'the Programs tab shares output with your clicks');
  await shot(page, '99-perfmon-clicks.png');
  await S(page, () => document.querySelector('.window[data-app=perfmon] .tb-close').click());
  const hist = await S(page, () => {
    const s = window.__bytetime.state;
    s.playTime += 61;
    window.__bytetime.game.tick(s, 0.05);
    return s.history[s.history.length - 1];
  });
  check(hist && Number.isFinite(hist.c), `history samples keep the click rate for the Output chart (c ${hist && hist.c})`);
  const away = await S(page, () => {
    const s = window.__bytetime.state;
    window.__bytetime.game.creditAway(s, 3600);
    return window.__bytetime.game.clickRate(s);
  });
  check(away < 0.001, 'time away does not count as clicking');

  // ---------------------------------------------------------------- banked Firmware bar
  await S(page, () => {
    const s = window.__bytetime.state;
    if (!s.apps.includes('firmware')) s.apps.push('firmware');
    s.firmwareTotal = 5;
    s.lifetime = 30 * 16 * 1024 * 1024; // enough for +3 Firmware in Apricot
  });
  await closeDialogs(page);
  await page.click('#start-button');
  await page.click('.start-item[data-app=firmware]');
  await page.waitForSelector('.window[data-app=firmware]');
  await page.waitForTimeout(400);
  const bank = await S(page, () => {
    const b = document.querySelector('.window[data-app=firmware] [data-k=bank]');
    return { hidden: b.hidden, text: b.textContent.replace(/\s+/g, ' ').trim(), w: document.querySelector('[data-k=bankfill]').style.width };
  });
  const gainNow = await S(page, () => window.__bytetime.game.firmwareGain(window.__bytetime.state));
  check(!bank.hidden && bank.text.includes(`+${gainNow} Firmware`) && bank.text.includes('Doubles at +5'), `a green bar above the next point bar shows the Firmware banked so far (${bank.text})`);
  check(Math.abs(parseFloat(bank.w) - Math.min(100, (gainNow / 5) * 100)) < 0.1, `it fills toward doubling your Firmware (${bank.w})`);
  await shot(page, '101-firmware-bank.png');
  const light = await S(page, () => {
    const c = getComputedStyle(document.querySelector('.window[data-app=firmware] .app-firmware')).backgroundColor.match(/\d+/g).map(Number);
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  });
  check(light > 0.8, `the Firmware app uses the light window face, not a dark panel (luminance ${light.toFixed(2)})`);
  check((await page.textContent('.window[data-app=firmware] [data-fw]')).startsWith('Buy ('), 'Firmware upgrade buttons read Buy (N FW)');
  const osPlace = await S(page, () => {
    const os = document.querySelector('.window[data-app=firmware] [data-k=os]');
    const list = document.querySelector('.window[data-app=firmware] [data-k=list]');
    const body = document.querySelector('.window[data-app=firmware] .window-body').getBoundingClientRect();
    const btn = document.querySelector('.window[data-app=firmware] [data-k=osupgrade]').getBoundingClientRect();
    return { above: !!(os.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING), visible: btn.bottom <= body.bottom };
  });
  check(osPlace.above && osPlace.visible, 'OS Upgrade sits right under Reinstall, visible without scrolling');
  await S(page, () => { window.__bytetime.state.lifetime = 1024; });
  await page.waitForTimeout(400);
  check(await S(page, () => document.querySelector('.window[data-app=firmware] [data-k=bank]').hidden), 'with nothing banked the green bar hides');
  await S(page, () => { const s = window.__bytetime.state; s.firmwareTotal = 0; document.querySelector('.window[data-app=firmware] .tb-close').click(); });

  // ---------------------------------------------------------------- Buy All
  await page.dblclick('.desk-icon[data-app=control]');
  await page.waitForSelector('.window[data-app=control]');
  check((await page.textContent('.window[data-app=control] [data-k=buyall]')).trim() === 'Buy All', 'the Control Center button reads Buy All');
  await S(page, () => document.querySelector('.window[data-app=control] .tb-close').click());

  // ---------------------------------------------------------------- Defrag misses cost 3 fixed blocks
  await closeDialogs(page);
  await page.dblclick('.desk-icon[data-app=defrag]');
  await page.waitForSelector('.window[data-app=defrag]');
  await S(page, () => { window.__bytetime.state.defrag.cooldownLeft = 0; });
  await page.click('.window[data-app=defrag] [data-k=start]');
  await page.waitForTimeout(200);
  for (let i = 0; i < 5; i++) {
    await page.locator('.window[data-app=defrag] [data-k=grid] .cell.bad').first().dispatchEvent('pointerdown');
  }
  await page.waitForTimeout(250);
  const r0 = await S(page, () => document.querySelector('.window[data-app=defrag] [data-k=score]').textContent);
  check(r0.startsWith('Fixed: 5'), `five clicks on red blocks fix five (${r0})`);
  await page.locator('.window[data-app=defrag] [data-k=grid] .cell:not(.bad):not(.fixed)').first().dispatchEvent('pointerdown');
  await page.waitForTimeout(250);
  const r1 = await S(page, () => document.querySelector('.window[data-app=defrag] [data-k=score]').textContent);
  check(r1.startsWith('Fixed: 2') && r1.includes('Missed: 1'), `a click on a healthy block undoes 3 fixed blocks (${r1})`);
  check((await page.locator('.window[data-app=defrag] [data-k=grid] .cell.fixed').count()) === 2, 'and three blue blocks turn red again');
  await shot(page, '100-defrag-miss.png');
  for (let i = 0; i < 3; i++) await page.locator('.window[data-app=defrag] [data-k=grid] .cell:not(.bad):not(.fixed)').nth(i + 3).dispatchEvent('pointerdown');
  await page.waitForTimeout(250);
  const r2 = await S(page, () => document.querySelector('.window[data-app=defrag] [data-k=score]').textContent);
  check(r2.startsWith('Fixed: 0'), `fixed blocks never go below zero (${r2})`);
  await page.waitForSelector('.dialog:has-text("Defrag complete")', { timeout: 8000 });
  check((await page.textContent('.modal-overlay .dialog-message')).includes('missed click'), 'the result names the missed clicks');
  await closeDialogs(page);

  // ---------------------------------------------------------------- Setup keeps its scroll position
  await S(page, () => {
    const s = window.__bytetime.state;
    if (!s.apps.includes('firmware')) s.apps.push('firmware');
    s.firmware = 60;
    s.firmwareTotal = 60;
    s.lifetime = 40 * 1024 * 1024;
  });
  await closeDialogs(page);
  await page.click('#start-button');
  await page.click('.start-item[data-app=firmware]');
  await page.waitForSelector('.window[data-app=firmware] [data-k=reinstall]:not([disabled])');
  await page.click('.window[data-app=firmware] [data-k=reinstall]');
  await page.click('.modal-overlay .btn[data-i="0"]');
  await page.waitForSelector('#setup:not([hidden]) [data-setup=next]', { timeout: 15000 });
  await page.click('[data-setup=next]');
  await page.waitForSelector('.setup-page [data-cz]');
  const kept = await S(page, async () => {
    const pageEl = document.querySelector('.setup-page');
    pageEl.scrollTop = Math.min(320, pageEl.scrollHeight - pageEl.clientHeight);
    const before = pageEl.scrollTop;
    const top = pageEl.getBoundingClientRect().top;
    const btn = [...pageEl.querySelectorAll('[data-cz]:not([disabled])')].find((b) => b.getBoundingClientRect().top > top + 20 && !b.classList.contains('on'));
    btn.click();
    await new Promise((r) => setTimeout(r, 100));
    return { before, after: document.querySelector('.setup-page').scrollTop };
  });
  check(kept.before > 0 && Math.abs(kept.after - kept.before) <= 2, `buying in Setup keeps the scroll position (${kept.before} then ${kept.after})`);
  await page.click('[data-setup=back]');
  await page.waitForSelector('.setup-page [data-setup-fw]');
  check((await page.textContent('.setup-page [data-setup-fw]')).startsWith('Buy ('), 'Setup Firmware buttons read Buy (N FW) too');
  await page.click('[data-setup=next]');
  await page.click('[data-setup=next]');
  await page.click('[data-setup=finish]');
  await page.waitForSelector('#login:not([hidden])');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll tweak checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
