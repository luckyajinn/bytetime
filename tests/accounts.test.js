// Accounts (save slots) on the login screen, and save file export and import.
// Run: node tests/accounts.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-accounts-'));

async function answerDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.dialog').last();
    if (!(await dlg.waitFor({ timeout: 600 }).then(() => true, () => false))) return;
    await dlg.locator('.btn').last().click();
  }
}

async function logOff(page) {
  await answerDialogs(page);
  await page.click('#start-button');
  await page.click('#start-logoff');
  await page.waitForSelector('#login:not([hidden])');
  await page.waitForTimeout(200);
}

const tiles = (page) => page.locator('#login-users .login-user');

(async () => {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(url);
  await page.waitForSelector('#login:not([hidden])');
  check((await tiles(page).count()) === 1 && (await page.textContent('#login-user')).includes('New account'), 'a fresh install shows one new account');

  // Account 1 makes some progress
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; window.__bytetime.give(5000); });
  await logOff(page);
  check((await page.textContent('#login-user')).includes('processed'), 'after playing, the tile shows the progress');

  // New account
  await page.click('#login-add');
  await page.waitForSelector('.window[data-app=processor]');
  const a2 = await S(page, () => ({ slot: window.__bytetime.currentSlot(), bytes: window.__bytetime.state.bytes, name: window.__bytetime.state.settings.userName }));
  check(a2.slot === 2 && a2.bytes < 1 && a2.name === 'User 2', 'New account starts fresh in slot 2 as User 2');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; window.__bytetime.give(99); });
  await logOff(page);
  check((await tiles(page).count()) === 2, 'the login screen lists both accounts');
  await shot(page, '70-accounts-login.png');

  // Switch back to account 1
  await page.click('#login-users .login-user[data-slot="1"]');
  await page.waitForSelector('.window[data-app=processor]');
  const a1 = await S(page, () => ({ slot: window.__bytetime.currentSlot(), life: window.__bytetime.state.totalLifetime }));
  check(a1.slot === 1 && a1.life >= 5000, 'signing in to the first account loads its own progress');

  // Export to a file (browser download)
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-k=exportfile]')]);
  const file = path.join(tmp, download.suggestedFilename());
  await download.saveAs(file);
  const text = fs.readFileSync(file, 'utf8');
  check(/^ByteTime User \d{4}-\d\d-\d\d\.bytetime$/.test(download.suggestedFilename()), `the file is named ${download.suggestedFilename()}`);
  check(text.startsWith('BYTETIME1:'), 'the file holds a ByteTime save');
  await page.click('.window[data-app=settings] .tb-close');
  await logOff(page);

  // Import that file as a new account from the login screen
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#login-import')]);
  await chooser.setFiles(file);
  await page.waitForFunction(() => document.querySelectorAll('#login-users .login-user').length === 3);
  check(true, 'importing a save file at login adds a third account');
  await page.click('#login-users .login-user[data-slot="3"]');
  await page.waitForSelector('.window[data-app=processor]');
  check((await S(page, () => window.__bytetime.state.totalLifetime)) >= 5000, 'the imported account has the exported progress');

  // Import a plain JSON save into this account from Settings
  const jsonFile = path.join(tmp, 'plain.json');
  fs.writeFileSync(jsonFile, JSON.stringify({ version: 4, bytes: 777, lifetime: 777, totalLifetime: 123456, programs: { textpad: 2 }, settings: { userName: 'Plain' } }));
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  const [chooser2] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-k=importfile]')]);
  await chooser2.setFiles(jsonFile);
  await page.waitForSelector('.dialog:has-text("replaces the progress")');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#login:not([hidden])');
  check((await page.textContent('#login-user')).includes('Plain'), 'importing into an account replaces it (a plain JSON save works too)');

  // A bad file is refused with a message
  const badFile = path.join(tmp, 'bad.bytetime');
  fs.writeFileSync(badFile, 'hello');
  const [chooser3] = await Promise.all([page.waitForEvent('filechooser'), page.click('#login-import')]);
  await chooser3.setFiles(badFile);
  await page.waitForSelector('.dialog:has-text("does not look like")');
  check(true, 'a file that is not a save is refused with a message');
  await page.click('.dialog .btn');

  // Delete the third account
  await page.click('#login-users .login-user[data-slot="3"]');
  await page.waitForSelector('.window[data-app=processor]');
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.click('[data-k=deleteaccount]');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#login:not([hidden])');
  await page.waitForFunction(() => document.querySelectorAll('#login-users .login-user').length === 2);
  check(true, 'Delete this account removes it from the login screen');

  // The last account used is remembered after a reload
  await page.click('#login-users .login-user[data-slot="2"]');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => window.__bytetime.save());
  await page.waitForTimeout(400);
  await page.reload();
  await page.waitForSelector('#login:not([hidden])');
  check((await page.getAttribute('#login-user', 'data-slot')) === '2', 'after a reload, the last account used is selected');

  // At most four accounts
  for (let i = 0; i < 2; i++) {
    await page.click('#login-add');
    await page.waitForSelector('.window[data-app=processor]');
    await logOff(page);
  }
  check((await tiles(page).count()) === 4 && (await page.isHidden('#login-add')), 'four accounts at most: New account hides');
  await shot(page, '71-accounts-four.png');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll account checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
