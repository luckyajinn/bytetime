// Owner tweaks after the council: Buy All, the Defrag miss penalty, and manual clicking in
// the reports (Task Manager and its Performance tab). Run: node tests/tweaks.test.js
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

  // ---------------------------------------------------------------- unread mail "!" on the desktop Mail icon
  await S(page, () => window.__bytetime.give(2048));
  await page.waitForSelector('.desk-icon[data-app=mail]');
  await page.waitForTimeout(400);
  await closeDialogs(page);
  const alertOn = await S(page, () => {
    const a = document.querySelector('.desk-icon[data-app=mail] .desk-alert');
    return { shown: getComputedStyle(a).display !== 'none', anim: getComputedStyle(a).animationName, dot: !!document.querySelector('.desk-icon[data-app=mail] .desk-icon-img > svg circle') };
  });
  check(alertOn.shown && alertOn.anim === 'alert-hop', `unread mail shows a hopping "!" on the Mail icon (${alertOn.anim})`);
  check(!alertOn.dot, 'the Mail icon itself no longer has the orange dot');
  await shot(page, '97-mail-alert.png');
  // Leave one Inbox mail unread (achievement mail lives in its own folder).
  await S(page, () => { const s = window.__bytetime.state; const keep = s.mail.find((m) => !m.id.startsWith('ach:')); s.mail.forEach((m) => { m.read = m !== keep; }); });
  await page.dblclick('.desk-icon[data-app=mail]');
  await page.waitForSelector('.window[data-app=mail] .mail-item.unread');
  await page.click('.window[data-app=mail] .mail-item.unread');
  await page.waitForTimeout(200);
  check(await S(page, () => getComputedStyle(document.querySelector('.desk-icon[data-app=mail] .desk-alert')).display === 'none'), 'reading the last unread mail hides the "!"');
  await S(page, () => document.querySelector('.window[data-app=mail] .tb-close').click());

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
  // Overdrive: the 256th click completes a byte and runs programs x2 for 8 seconds.
  await S(page, () => { const s = window.__bytetime.state; s.clicks = 255; s.buffs = []; s.programs.textpad = Math.max(1, s.programs.textpad); });
  // 255 clicks can unlock achievements and with them the Achievements app; its dialog
  // would sit over PROCESS, so let it appear and close it first.
  await page.waitForTimeout(700);
  await closeDialogs(page);
  await S(page, () => { const s = window.__bytetime.state; s.clicks = 255; s.buffs = []; });
  await page.click('[data-k=process]');
  await page.waitForTimeout(250);
  const od = await S(page, () => ({ buffs: JSON.stringify(window.__bytetime.state.buffs.map((b) => [b.kind, b.mult, Math.round(b.left)])), pill: document.querySelector('[data-k=boost]').textContent }));
  check(od.buffs === '[["rate",2,8]]' && od.pill.includes('Overdrive: output x2'), `a completed byte starts Overdrive, programs x2 for 8 s (${od.pill})`);
  await shot(page, '96-overdrive.png');
  await S(page, () => { window.__bytetime.state.buffs = []; });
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

  // The Performance tab of Task Manager counts clicking too.
  await page.click('#start-button');
  await page.click('.start-item[data-app=taskmgr]');
  await page.waitForSelector('.window[data-app=taskmgr]');
  await page.click('.window[data-app=taskmgr] .set-tab[data-tab=output]');
  for (let i = 0; i < 30; i++) await page.click('[data-k=process]', { delay: 0 }).catch(() => {});
  await page.waitForTimeout(1200);
  check((await page.textContent('.window[data-app=taskmgr] [data-k=curRate]')).includes('from clicks'), 'the Performance tab current output includes clicking');
  await shot(page, '99-taskmgr-performance-clicks.png');
  await S(page, () => document.querySelector('.window[data-app=taskmgr] .tb-close').click());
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

  // ---------------------------------------------------------------- Defrag: chain fixes, and misses cost score only
  await closeDialogs(page);
  await page.dblclick('.desk-icon[data-app=defrag]');
  await page.waitForSelector('.window[data-app=defrag]');
  await S(page, () => { window.__bytetime.state.defrag.cooldownLeft = 0; window.__bytetime.state.fw.defrag_sweep = 0; });
  await page.click('.window[data-app=defrag] [data-k=start]');
  await page.waitForTimeout(200);
  // Each step lays out its own red blocks and clicks inside one evaluate, so the round's
  // random spawns cannot land in between. The grid is 16 wide: index = row * 16 + col.
  const step = (arg) => S(page, ({ bad, click, sweep, clear }) => {
    const cells = [...document.querySelectorAll('.window[data-app=defrag] [data-k=grid] .cell')];
    if (sweep !== undefined) window.__bytetime.state.fw.defrag_sweep = sweep;
    // A miss step first makes sure the blocks it clicks are not red (random spawns land anywhere).
    for (const i of clear || []) cells[i].classList.remove('bad');
    if (bad) {
      cells.forEach((c) => c.classList.contains('bad') && c.classList.remove('bad'));
      for (const i of bad) cells[i].classList.add('bad');
    }
    const before = { fixed: cells.filter((c) => c.classList.contains('fixed')).length, bad: cells.filter((c) => c.classList.contains('bad')).length };
    for (const i of click) cells[i].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    return {
      before,
      fixed: cells.filter((c) => c.classList.contains('fixed')).length,
      bad: cells.filter((c) => c.classList.contains('bad')).map((c) => Number(c.dataset.i)),
    };
  }, arg);
  const score = async () => { await page.waitForTimeout(250); return S(page, () => document.querySelector('.window[data-app=defrag] [data-k=score]').textContent); };
  // Base: a fix repairs the closest red block nearby too (35 is next to 34, 51 is diagonal).
  const c1 = await step({ bad: [34, 35, 51, 140], click: [34] });
  check(c1.fixed === 2 && c1.bad.includes(51) && c1.bad.includes(140) && !c1.bad.includes(35), `one click fixes the block and the closest red one nearby (${c1.fixed} fixed, red left: ${c1.bad.join(' ')})`);
  check((await score()).startsWith('Fixed: 2'), 'and both count');
  // Defrag Sweep 2: up to 3 nearby, closest first, never more than 2 cells away.
  const c2 = await step({ bad: [100, 101, 102, 116, 117, 20], click: [100], sweep: 2 });
  check(c2.fixed === 6 && c2.bad.includes(102) && c2.bad.includes(20), `with Defrag Sweep a fix repairs up to 3 more nearby (${c2.fixed} fixed, red left: ${c2.bad.join(' ')})`);
  check((await score()).startsWith('Fixed: 6'), 'all of them count');
  await shot(page, '100-defrag-chain.png');
  // Clicking a block that is already fixed does nothing: no miss, no change to the score.
  // This is what an auto clicker resting on one spot does after its first fix.
  const cFree = await step({ click: [34, 34, 34, 100, 101] });
  check(cFree.fixed === cFree.before.fixed, 'clicking blocks you already fixed changes nothing');
  const rFree = await score();
  check(rFree.startsWith('Fixed: 6') && !rFree.includes('Missed'), `and does not count as a miss (${rFree})`);
  // A miss takes 3 off the score and changes no other block.
  const c3 = await step({ click: [0], clear: [0] });
  check(c3.fixed === c3.before.fixed && c3.bad.length === c3.before.bad, `a miss leaves every other block as it was (${c3.fixed} blue, ${c3.bad.length} red before and after)`);
  const r1 = await score();
  check(r1.startsWith('Fixed: 3') && r1.includes('Missed: 1'), `a miss takes 3 off the fixed count (${r1})`);
  await step({ click: [0, 1, 2], clear: [0, 1, 2] });
  const r2 = await score();
  check(r2.startsWith('Fixed: 0'), `the fixed count never goes below zero (${r2})`);
  check((await S(page, () => window.__bytetime.game.defragChain(window.__bytetime.state))) === 3, 'Defrag Sweep tops out at 3 nearby blocks');
  await S(page, () => { window.__bytetime.state.fw.defrag_sweep = 0; });
  await page.waitForSelector('.dialog:has-text("Defrag complete")', { timeout: 8000 });
  const res = await page.textContent('.modal-overlay .dialog-message');
  check(/You fixed \d+ blocks, but \d+ missed clicks took them all back/.test(res), `when misses cancel every fix, the result still says how many blocks were fixed ("${res.slice(0, 90)}")`);
  await closeDialogs(page);

  // ---------------------------------------------------------------- a full drive pays x5
  const fullRules = await S(page, () => {
    const g = window.__bytetime.game;
    const s = g.newState();
    const capped = g.finishDefrag(s, 144);
    s.defrag.cooldownLeft = 0;
    const full = g.finishDefrag(s, 144, true);
    return { capped, full, event: s.events.includes('fullDefrag') };
  });
  check(fullRules.capped === 2.5 && fullRules.full === 5 && fullRules.event, `a normal run tops out at x2.5, a full drive pays x5 (${fullRules.capped}, ${fullRules.full})`);
  await S(page, () => { window.__bytetime.state.defrag.cooldownLeft = 0; window.__bytetime.state.defrag.boostLeft = 0; });
  await page.waitForTimeout(300);
  check((await page.textContent('.window[data-app=defrag] [data-k=status]')).includes('Fix every block in one run for x5'), 'the Defrag window says what a full drive pays');
  await page.click('.window[data-app=defrag] [data-k=start]');
  await page.waitForTimeout(100);
  // Turn every block blue but one red, then fix that last one.
  const fullRun = await S(page, () => {
    const cells = [...document.querySelectorAll('.window[data-app=defrag] [data-k=grid] .cell')];
    cells.forEach((c, i) => { c.className = i === 70 ? 'cell bad' : 'cell fixed'; });
    cells[70].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    return { boost: window.__bytetime.state.defrag.boost, left: window.__bytetime.state.defrag.boostLeft };
  });
  check(fullRun.boost === 5 && fullRun.left > 0, `fixing the last block ends the round at once with x5 (x${fullRun.boost})`);
  await page.waitForSelector('.dialog:has-text("Drive fully defragmented")', { timeout: 3000 });
  check((await page.textContent('.modal-overlay .dialog-message')).includes('x5.00'), 'the result dialog names the x5 boost');
  await shot(page, '100-defrag-full.png');
  await closeDialogs(page);
  check((await page.textContent('[data-k=boost]')).includes('Defrag x5.00'), 'the Byte Processor shows the x5 Defrag boost');
  await S(page, () => { const d = window.__bytetime.state.defrag; d.boostLeft = 0; d.boost = 1; });
  // Enough red blocks spawn in a round that the whole grid can be reached.
  const { DEFRAG } = await import(require('url').pathToFileURL(require('path').join(__dirname, '../src/js/data.js')).href);
  const spawned = DEFRAG.spawnPerTick * (6 + Math.floor((DEFRAG.roundSec * 1000) / 350));
  check(spawned >= DEFRAG.cols * DEFRAG.rows, `a ${DEFRAG.roundSec} second round spawns enough red blocks to fill the grid (${spawned} for ${DEFRAG.cols * DEFRAG.rows})`);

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

  // ---------------------------------------------------------------- OS Upgrade without a reinstall first
  const os = await S(page, () => {
    const g = window.__bytetime.game;
    const s = g.newState();
    s.firmwareTotal = 40;
    s.lifetime = 1000 * 16 * 1048576; // +10 Firmware pending
    const out = { pending: g.firmwareGain(s), progress: g.osProgress(s), can: g.canOsUpgrade(s) };
    s.lifetime = 729 * 16 * 1048576; // +9: one short
    out.short = g.canOsUpgrade(s);
    s.lifetime = 1000 * 16 * 1048576;
    out.done = g.osUpgrade(s);
    out.os = s.osVersion;
    out.firmware = s.firmwareTotal;
    out.reinstalls = s.reinstalls;
    out.goal = (() => { const t = g.newState(); t.firmwareTotal = 40; t.lifetime = 1000 * 16 * 1048576; t.programs.textpad = 1; t.apps = t.apps.concat(['control', 'mail', 'recycle', 'taskmgr', 'defrag', 'sorter', 'firmware', 'achievements']); return g.nextGoal(t).text; })();
    return out;
  });
  check(os.pending === 10 && os.progress === 50 && os.can && !os.short, `40 Firmware earned plus 10 from this install is enough for Baklava, 49 is not (${os.progress}, ${os.can}, ${os.short})`);
  check(os.done && os.os === 1 && os.firmware === 0 && os.reinstalls === 0, 'the upgrade goes through with no reinstall first');
  check(os.goal.startsWith('Next: OS Upgrade is ready'), `the Byte Processor says the upgrade is ready (${os.goal})`);
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await closeDialogs(page);
  await S(page, () => {
    const s = window.__bytetime.state;
    if (!s.apps.includes('firmware')) s.apps.push('firmware');
    s.osVersion = 0;
    s.firmwareTotal = 40;
    s.firmware = 0;
    s.lifetime = 1000 * 16 * 1048576;
    s.bytes = 0;
  });
  await page.dblclick('.desk-icon[data-app=firmware]');
  await page.waitForSelector('.window[data-app=firmware]');
  await page.waitForTimeout(400);
  const osText = await page.textContent('.window[data-app=firmware] [data-k=ostext]');
  check(osText.includes('you have 40 + 10 from this install') && osText.includes('no reinstall needed'), `the Firmware app counts this install toward the upgrade ("${osText.slice(0, 90)}")`);
  check(await page.isEnabled('.window[data-app=firmware] [data-k=osupgrade]'), 'and the Upgrade button is on without a reinstall');
  await page.click('.window[data-app=firmware] [data-k=osupgrade]');
  await page.waitForSelector('.dialog:has-text("Upgrade to ByteTime OS Baklava")');
  check((await page.textContent('.modal-overlay .dialog-message')).includes('do not need to reinstall first'), 'the upgrade dialog says no reinstall is needed');
  await shot(page, '101-os-upgrade-no-reinstall.png');
  await page.locator('.modal-overlay .dialog .btn', { hasText: 'Cancel' }).click();

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll tweak checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
