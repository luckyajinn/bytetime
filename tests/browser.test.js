// Plays through the first-playable loop in headless Chromium against the plain web build.
// Run: node tests/browser.test.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const { serve, check, results, SHOTS } = require('./helpers');

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // Boot and login
  await page.goto(base);
  await page.waitForSelector('#boot:not([hidden])');
  await page.screenshot({ path: path.join(SHOTS, '01-boot.png') });
  await page.waitForSelector('#login:not([hidden])');
  await page.screenshot({ path: path.join(SHOTS, '02-login.png') });
  check(await page.isVisible('#login-user'), 'login screen shows the user tile');
  await page.click('#login-user');
  await page.waitForSelector('#desktop:not([hidden])');
  check(await page.isVisible('.window[data-app=processor]'), 'Byte Processor window opens on login');
  check(await page.isVisible('.window[data-app=store]'), 'Program Store window opens on login');
  check((await page.locator('.desk-icon').count()) === 5, 'desktop starts with 5 icons (Processor, Store, Music, Help and Controls, Settings)');

  // Core loop: click to earn bytes
  for (let i = 0; i < 15; i++) await page.click('[data-k=process]');
  const bytes = await page.evaluate(() => window.__bytetime.state.bytes);
  check(bytes >= 15, `15 clicks earned ${bytes.toFixed(1)} bytes`);

  // Buy the first program
  await page.waitForFunction(() => !document.querySelector('.program[data-id=textpad] [data-k=buy]').disabled);
  await page.click('.program[data-id=textpad] [data-k=buy]');
  check((await page.evaluate(() => window.__bytetime.state.programs.textpad)) === 1, 'bought 1 Text Pad');

  // Control Center unlocks after the first program
  await page.waitForSelector('.dialog', { timeout: 3000 });
  check((await page.textContent('.dialog')).includes('Control Center'), 'unlock dialog names Control Center');
  await page.screenshot({ path: path.join(SHOTS, '03-unlock-dialog.png') });
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('.window[data-app=control]');
  check(true, 'Control Center opened from the unlock dialog');
  // Owning a first program is also an achievement, which unlocks the Achievements app.
  const achDlg = page.locator('.dialog:has-text("Achievements")');
  if (await achDlg.waitFor({ timeout: 1500 }).then(() => true, () => false)) await achDlg.locator('.btn', { hasText: 'Later' }).click();

  // Rate is produced over time
  const before = await page.evaluate(() => window.__bytetime.state.lifetime);
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => window.__bytetime.state.lifetime);
  check(after > before, `programs produce bytes over time (+${(after - before).toFixed(2)} B)`);

  // Upgrade tier 1: Better Mouse Driver
  await page.evaluate(() => window.__bytetime.give(200));
  await page.waitForSelector('[data-buy=mouse_driver]');
  const powerBefore = await page.evaluate(() => Number(document.querySelector('[data-k=power]').textContent.split(' ')[0]));
  await page.click('[data-buy=mouse_driver]');
  await page.waitForTimeout(200);
  check((await page.evaluate(() => window.__bytetime.state.upgrades)).includes('mouse_driver'), 'bought Better Mouse Driver');
  const powerAfter = await page.evaluate(() => Number(document.querySelector('[data-k=power]').textContent.split(' ')[0]));
  check(powerAfter === powerBefore * 2, `click power doubled (${powerBefore} B to ${powerAfter} B)`);

  // Mail unlocks at 1 KB lifetime
  await page.evaluate(() => window.__bytetime.give(1024));
  await page.waitForSelector('.dialog');
  check((await page.textContent('.dialog')).includes('Mail'), 'Mail unlock dialog shows at 1 KB');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('.window[data-app=mail]');
  const achDlg2 = page.locator('.dialog:has-text("Achievements")');
  if (await achDlg2.waitFor({ timeout: 1000 }).then(() => true, () => false)) await achDlg2.locator('.btn', { hasText: 'Later' }).click();
  check((await page.locator('.mail-item.unread').count()) >= 1, 'welcome mail is waiting, unread');
  await page.click('.mail-item');
  check((await page.textContent('.mail-view')).includes('Welcome to ByteTime OS'), 'reading the welcome mail');
  check(await page.evaluate(() => window.__bytetime.state.mail.find((m) => m.id === 'welcome').read), 'reading marks the welcome mail as read');

  // Task Manager unlocks at 50 KB (the Recycle Bin at 8 KB unlocks on the way). Apps that
  // unlock together share one dialog, with a button for each.
  await page.evaluate(() => window.__bytetime.give(50 * 1024));
  await page.waitForSelector('.dialog:has-text("Recycle Bin and Task Manager")');
  check(true, 'Recycle Bin and Task Manager arrive in one unlock dialog');
  await page.click('.dialog .btn:has-text("Open Task Manager")');
  await page.waitForSelector('.window[data-app=taskmgr]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, '04-desktop-apps.png') });

  // Window manager: minimize, restore from taskbar, maximize, close
  await page.click('.window[data-app=taskmgr] .tb-min');
  check(await page.isHidden('.window[data-app=taskmgr]'), 'minimize hides the window');
  await page.click('.task-btn[data-app=taskmgr]');
  check(await page.isVisible('.window[data-app=taskmgr]'), 'taskbar button restores it');
  await page.click('.window[data-app=taskmgr] .tb-max');
  const maxW = await page.evaluate(() => document.querySelector('.window[data-app=taskmgr]').offsetWidth);
  check(maxW >= 1270, `maximize fills the desktop (${maxW}px)`);
  await page.click('.window[data-app=taskmgr] .tb-close');
  check((await page.locator('.window[data-app=taskmgr]').count()) === 0, 'close removes the window and its taskbar button');

  // Dragging a window by its title bar
  const box = await page.locator('.window[data-app=mail] .titlebar').boundingBox();
  await page.mouse.move(box.x + 100, box.y + 12);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 72, { steps: 5 });
  await page.mouse.up();
  const moved = await page.locator('.window[data-app=mail]').boundingBox();
  check(Math.abs(moved.x - box.x - 60) < 4 && Math.abs(moved.y - box.y - 60) < 4, 'title bar drag moves the window');

  // Start menu
  await page.click('#start-button');
  check(await page.isVisible('#start-menu'), 'start menu opens');
  const appsNow = await page.evaluate(() => window.__bytetime.state.apps.length);
  check((await page.locator('.start-item:not(.locked)').count()) === appsNow, `start menu lists every unlocked app (${appsNow})`);
  const lockedNow = await page.locator('.start-item.locked').count();
  check(lockedNow >= 3 && (await page.locator('.start-item.locked').first().textContent()).includes('Process'), `start menu shows the locked apps with hints (${lockedNow})`);
  await page.screenshot({ path: path.join(SHOTS, '05-start-menu.png') });
  await page.click('.start-item[data-app=settings]');
  check(await page.isVisible('.window[data-app=settings]'), 'Settings opens from the start menu');
  await page.click('.set-tab[data-tab=account]');

  // Saving and reload
  await page.click('[data-k=savenow]');
  await page.waitForTimeout(300);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bytetime.save')));
  check(saved && saved.programs.textpad === 1 && saved.upgrades.includes('mouse_driver'), 'save holds programs and upgrades');

  // Export and import round trip
  await page.click('[data-k=export]');
  const exported = await page.inputValue('[data-k=text]');
  check(exported.startsWith('BYTETIME1:'), 'export produces a ByteTime save string');

  // Offline progress: pretend the last save was 1 hour ago, then reload
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('bytetime.save'));
    s.lastSaved = Date.now() - 3600 * 1000;
    localStorage.setItem('bytetime.save', JSON.stringify(s));
    window.onbeforeunload = null;
  });
  // Block the unload save so the edited timestamp survives the reload.
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {};
    window.__restore = orig;
  });
  await page.reload();
  await page.waitForSelector('#login:not([hidden])');
  check((await page.evaluate(() => window.__bytetime.loadSource)) === 'main', 'save loads after reload');
  await page.click('#login-user');
  await page.waitForSelector('.dialog');
  const away = await page.textContent('.dialog');
  check(away.includes('While you were away') && away.includes('1h 0m'), 'offline dialog reports 1 hour away');
  await page.screenshot({ path: path.join(SHOTS, '06-offline.png') });
  await page.click('.dialog .btn[data-i="0"]');
  const appsAfter = await page.evaluate(() => window.__bytetime.state.apps.length);
  check((await page.locator('.desk-icon').count()) === appsAfter && appsAfter >= 9, `all ${appsAfter} unlocked desktop icons come back after reload`);

  // Import the earlier export
  await page.click('#start-button');
  await page.click('.start-item[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.fill('[data-k=text]', exported);
  await page.click('[data-k=import]');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#login:not([hidden])');
  check((await page.evaluate(() => window.__bytetime.state.upgrades)).includes('mouse_driver'), 'import restores the exported save');
  await page.click('#login-user');

  // Bad import shows an error dialog
  await page.click('#start-button');
  await page.click('.start-item[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.fill('[data-k=text]', 'not a save');
  await page.click('[data-k=import]');
  await page.waitForSelector('.dialog');
  check((await page.textContent('.dialog')).includes('does not look like'), 'bad import string is rejected with a message');
  await page.click('.dialog .btn[data-i="0"]');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  const failures = results.failures;
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll browser checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
