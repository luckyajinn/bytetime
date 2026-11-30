// Batch 3 playthrough in headless Chromium: achievements and their emails, the
// Achievements app, Mail folders, secret events, OS Upgrade and themes.
// Run: node tests/batch3.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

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

(async () => {
  const { THEMES } = await import('../src/js/themes.js');
  const { ACHIEVEMENTS } = await import('../src/js/achievements-data.js');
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
  for (let i = 0; i < 5; i++) await page.click('[data-k=process]');

  // ---------------------------------------------------------------- first achievements and their emails
  // Four achievements open the Achievements app: 1 KB, 100 clicks, a Text Pad, a Screensaver.
  await S(page, () => {
    const s = window.__bytetime.state;
    window.__bytetime.give(2048);
    s.clicks += 120;
    s.clicksInstall += 120;
    s.programs.textpad = 2;
    s.programs.screensaver = 1;
  });
  await page.waitForSelector('#balloon:not([hidden])');
  const balloon = await page.textContent('#balloon');
  check(/achievement/i.test(balloon), `a tray balloon announces the achievement ("${balloon.trim().slice(0, 60)}")`);
  await answerDialogs(page, 'Achievements');
  const got = await S(page, () => window.__bytetime.state.achievements.map((a) => a.id));
  check(got.length >= 1, `achievements unlocked at 2 KB: ${got.join(', ')}`);
  const mails = await S(page, () => window.__bytetime.state.mail.map((m) => m.id));
  check(got.every((id) => mails.includes('ach:' + id)), 'every achievement sent an email');
  check(await S(page, () => window.__bytetime.state.apps.includes('achievements')), 'Achievements app unlocks with the fourth achievement');

  // ---------------------------------------------------------------- Achievements app
  await page.waitForSelector('.window[data-app=achievements]');
  check((await page.textContent('[data-k=count]')).includes(`of ${ACHIEVEMENTS.length} unlocked`), `Achievements app counts ${ACHIEVEMENTS.length} in total`);
  check((await page.locator('.ach-badge.got').count()) === got.length, 'unlocked badges match the save');
  const hiddenShown = await page.locator('.ach-badge:not(.got) .ach-badge-name', { hasText: '???' }).count();
  // Secret ones already earned (Midnight Snacker unlocks when the test runs before 4 AM) show their names.
  const owned = await S(page, () => window.__bytetime.state.achievements.map((a) => a.id));
  const hiddenLocked = ACHIEVEMENTS.filter((a) => a.hidden && !owned.includes(a.id)).length;
  check(hiddenShown === hiddenLocked, `secret achievements not yet earned show as ??? (${hiddenShown} of ${hiddenLocked})`);
  await page.click('.ach-badge.got');
  check((await page.textContent('[data-k=detail]')).includes('Unlocked'), 'clicking a badge shows its details and unlock date');
  await page.click('.ach-cat[data-cat=secret]');
  check((await page.locator('.ach-badge').count()) === ACHIEVEMENTS.filter((a) => a.cat === 'secret').length, 'category filter works');
  await page.click('.ach-cat[data-cat=all]');
  await shot(page, '20-achievements.png');
  await page.click('.window[data-app=achievements] .tb-close');

  // ---------------------------------------------------------------- Mail folders
  await page.dblclick('.desk-icon[data-app=mail]');
  await page.click('.mail-folder[data-folder=achievements]');
  check((await page.locator('.mail-item').count()) === got.length, 'Achievements folder holds one email per achievement');
  await page.click('.mail-item');
  check(await page.isVisible('.mail-ach'), 'an achievement email shows the achievement box');
  await shot(page, '21-achievement-mail.png');
  await page.click('[data-k=readall]');
  // Reading every mail can itself unlock an achievement (and its mail), so settle and read again.
  await page.waitForTimeout(600);
  await page.click('[data-k=readall]');
  check((await page.locator('.mail-folder[data-folder=achievements] .mail-folder-count').textContent()) === '', 'Mark all read clears the folder count');
  await page.click('.window[data-app=mail] .tb-close');

  // ---------------------------------------------------------------- secret events
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.fill('#set-name', 'Tester');
  await page.press('#set-name', 'Enter');
  await page.click('.set-tab[data-tab=sound]');
  await page.check('#set-sound-muted');
  await page.waitForTimeout(400);
  const ev = await S(page, () => window.__bytetime.state.events);
  check(ev.includes('rename') && ev.includes('mute'), `events recorded: ${ev.join(', ')}`);
  const secretIds = ACHIEVEMENTS.filter((a) => a.cond.event === 'rename' || a.cond.event === 'mute').map((a) => a.id);
  const now = await S(page, () => window.__bytetime.state.achievements.map((a) => a.id));
  check(secretIds.every((id) => now.includes(id)), `secret achievements for rename and mute unlocked (${secretIds.join(', ')})`);
  await page.uncheck('#set-sound-muted');
  await page.click('.window[data-app=settings] .tb-close');
  await answerDialogs(page);

  // ---------------------------------------------------------------- reinstall runs Setup with the cosmetics shop
  await S(page, () => window.__bytetime.give(461373440));
  await answerDialogs(page, 'Firmware');
  await page.waitForSelector('.window[data-app=firmware]');
  await page.click('[data-k=reinstall]');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#setup:not([hidden])', { timeout: 15000 });
  check((await page.textContent('#setup')).includes('earned you 3 Firmware'), 'Setup opens after the reinstall and shows the Firmware earned');
  await page.click('[data-setup-fw=overclock]');
  check((await S(page, () => window.__bytetime.state.fw.overclock)) === 1, 'Setup page 1 buys a Firmware upgrade');
  await page.click('[data-setup=next]');
  await shot(page, '23-setup-personalize.png');
  const orbBefore = await S(page, () => getComputedStyle(document.documentElement).getPropertyValue('--orb-b').trim());
  await page.click('[data-cz="orb:purple"]');
  const orbAfter = await S(page, () => getComputedStyle(document.documentElement).getPropertyValue('--orb-b').trim());
  check(orbAfter !== orbBefore, `buying the Grape orb recolors the start button (${orbBefore} to ${orbAfter})`);
  await page.click('[data-cz="wps:navy"]');
  check((await S(page, () => document.getElementById('desktop-wallpaper').style.background)).length > 0, 'buying Solid Navy sets the wallpaper');
  check((await S(page, () => window.__bytetime.state.firmware)) === 0, 'Firmware is spent');
  check(await page.isDisabled('[data-cz="clock24"]'), 'items you cannot afford are disabled');
  const rateMult = await S(page, () => window.__bytetime.state.cosmetics.owned.length);
  check(rateMult === 2, 'two cosmetics owned');
  await page.click('[data-setup=next]');
  await page.click('[data-setup=finish]');
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=personalize]');
  check(await page.isVisible('.cz-item.on[data-cz="orb:purple"]'), 'Settings Personalize shows the Grape orb in use');
  check((await page.locator('.cz-item[data-cz="wpx:circuit"] .cz-state').textContent()).includes('in Setup'), 'unowned items point to Setup');
  await page.click('[data-cz-default=wallpaper]');
  check((await S(page, () => document.getElementById('desktop-wallpaper').innerHTML.length)) > 100, 'Match OS version brings the version wallpaper back');
  await shot(page, '24-settings-personalize.png');
  await page.click('.window[data-app=settings] .tb-close');

  // ---------------------------------------------------------------- OS Upgrade
  await S(page, () => {
    const s = window.__bytetime.state;
    s.firmwareTotal = 60;
    s.firmware = 10;
    s.apps.includes('firmware') || s.apps.push('firmware');
  });
  await page.waitForTimeout(300);
  await answerDialogs(page);
  await page.click('#start-button');
  await page.click('.start-item[data-app=firmware]');
  await page.waitForSelector('[data-k=osupgrade]:not([disabled])');
  check((await page.textContent('[data-k=ostitle]')).includes(THEMES[1].name), `OS Upgrade offers ByteTime OS ${THEMES[1].name}`);
  await shot(page, '22-os-upgrade.png');
  const wpBefore = await S(page, () => document.getElementById('desktop-wallpaper').innerHTML.length);
  const achBefore = await S(page, () => window.__bytetime.state.achievements.length);
  await page.click('[data-k=osupgrade]');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#boot:not([hidden])');
  check((await page.textContent('#boot-foot')).includes('Upgrading to ByteTime OS ' + THEMES[1].name), 'upgrade shows the install screen with the new version');
  await page.waitForSelector('#login:not([hidden])');
  check((await page.textContent('#login-version')).includes(THEMES[1].name), 'login screen shows the new version');
  await page.click('#login-user');
  await page.waitForSelector('.dialog:has-text("Welcome to ByteTime OS")');
  await page.click('.dialog .btn[data-i="0"]');
  const after = await S(page, () => {
    const s = window.__bytetime.state;
    return { v: s.osVersion, fw: s.firmware, fwt: s.firmwareTotal, ach: s.achievements.length, theme: document.body.dataset.theme,
      title: getComputedStyle(document.documentElement).getPropertyValue('--title-b').trim(), wp: document.getElementById('desktop-wallpaper').innerHTML.length };
  });
  check(after.v === 1 && after.fw === 0 && after.fwt === 0, 'OS version 1, Firmware wiped');
  check(after.ach >= achBefore, 'achievements are kept through an OS Upgrade');
  check((await S(page, () => window.__bytetime.state.cosmetics.owned.includes('orb:purple'))), 'cosmetics are kept through an OS Upgrade');
  check(after.theme === THEMES[1].id && after.title === THEMES[1].vars['--title-b'], `the ${THEMES[1].name} theme is applied`);
  check(after.wp !== wpBefore, 'the wallpaper changed');
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=store]');
  check(await page.isVisible('.program[data-id=cloudsync]') && await page.isVisible('.program[data-id=neuralnet]'), 'Baklava adds Cloud Sync and Neural Net to the Program Store');
  check(await page.isHidden('.program[data-id=datalake]'), 'programs from later versions stay hidden');
  check(await S(page, () => window.__bytetime.state.mail.some((m) => m.id === 'os_programs_1')), 'Pip sends an email about the new programs');
  await shot(page, '25-new-programs.png');
  await page.click('.window[data-app=store] .tb-close');

  // ---------------------------------------------------------------- shell details from the design review
  await S(page, () => document.querySelectorAll('.window .tb-close').forEach((b) => b.click()));
  await page.mouse.click(900, 400, { button: 'right' });
  check(await page.isVisible('.context-menu'), 'right-clicking the desktop opens a menu');
  await page.click('.context-item:has-text("Personalize")');
  check((await page.textContent('.window[data-app=settings] .set-tab.active')).includes('Personalize'), 'the menu opens Settings on Personalize');
  await page.click('.window[data-app=settings] .tb-close');
  await page.dblclick('.desk-icon[data-app=processor]');
  await page.hover('#tray-save');
  await page.waitForSelector('.tooltip:not([hidden])', { timeout: 2000 }).catch(() => {});
  check((await page.textContent('.tooltip')) === 'Save now' && (await page.isVisible('.tooltip')), 'hovering shows an in-game tooltip instead of the native one');
  await page.mouse.move(600, 300);
  await page.click('#start-button');
  await page.click('.start-item[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.click('[data-k=reset]');
  const dlg = page.locator('.dialog');
  const b1 = await dlg.boundingBox();
  await page.mouse.move(b1.x + 80, b1.y + 12);
  await page.mouse.down();
  await page.mouse.move(b1.x + 180, b1.y + 112, { steps: 5 });
  await page.mouse.up();
  const b2 = await dlg.boundingBox();
  check(Math.abs(b2.x - b1.x - 100) < 4 && Math.abs(b2.y - b1.y - 100) < 4, 'dialogs can be dragged by their title bar');
  check(!(await page.locator('.window[data-app=settings]').getAttribute('class')).includes('active'), 'the window behind a dialog shows as inactive');
  await page.click('.dialog .btn:has-text("Cancel")');
  check((await page.locator('.window[data-app=settings]').getAttribute('class')).includes('active'), 'it becomes active again when the dialog closes');
  await page.click('.window[data-app=settings] .tb-close');
  await page.click('[data-k=process]');
  await S(page, () => window.__bytetime.save());
  await page.click('#tray-save');
  await page.waitForSelector('#balloon:not([hidden])');
  await shot(page, '26-shell-details.png');
  await page.click('.balloon-close');
  await page.waitForTimeout(200);
  check(await page.isHidden('#balloon') || !(await page.textContent('#balloon')).includes('Game saved'), 'the balloon close button dismisses it');

  // ---------------------------------------------------------------- every theme renders
  await page.dblclick('.desk-icon[data-app=processor]');
  await page.dblclick('.desk-icon[data-app=store]');
  for (let v = 0; v < THEMES.length; v++) {
    await S(page, (n) => window.__bytetime.applyTheme(n), v);
    await page.waitForTimeout(150);
    await shot(page, `30-os-${String(v).padStart(2, '0')}-${THEMES[v].id}.png`);
  }
  await S(page, () => window.__bytetime.applyTheme(window.__bytetime.state.osVersion));

  // ---------------------------------------------------------------- the save keeps it all
  await S(page, () => window.__bytetime.save());
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('#login:not([hidden])');
  check((await S(page, () => document.body.dataset.theme)) === THEMES[1].id, 'theme comes back after reload');
  check((await S(page, () => window.__bytetime.state.version)) === 4, 'save format version 4');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll batch 3 checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
