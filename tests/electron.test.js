// Runs the packaged Electron app: file saves, save on close, and reload from disk.
// Run: xvfb-run -a node tests/electron.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron } = require('playwright');

const APP = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'screens');
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'bytetime-test-'));
const saveFile = path.join(userData, 'saves', 'save.json');

let failures = 0;
function check(cond, label) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`);
  if (!cond) failures++;
}

async function launch() {
  const app = await electron.launch({
    executablePath: require(path.join(APP, 'node_modules', 'electron')),
    args: [APP, '--no-sandbox'],
    env: { ...process.env, BYTETIME_DEBUG: '1', BYTETIME_USER_DATA: userData, BYTETIME_STEAM_APPID: '480' },
  });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.waitForSelector('#login:not([hidden])', { timeout: 15000 });
  return { app, page, errors };
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });

  // First run: fresh save
  let { app, page, errors } = await launch();
  check((await page.title()) === 'ByteTime', 'window title is ByteTime');
  check((await page.evaluate(() => window.__bytetime.storageKind)) === 'file', 'Electron build saves to a file');
  check((await page.evaluate(() => typeof window.require)) === 'undefined', 'renderer has no Node access');
  check((await page.evaluate(() => window.__bytetime.loadSource)) === 'none', 'first run starts with no save');
  const steamSt = await page.evaluate(() => window.bytetimeHost.steamStatus());
  check(steamSt.enabled === false && steamSt.reason === 'Steam is not running', `the real Steam library loads and the game carries on without a Steam client (${steamSt.reason})`);
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  for (let i = 0; i < 12; i++) await page.click('[data-k=process]');
  await page.click('.program[data-id=textpad] [data-k=buy]');
  await page.click('.dialog .btn[data-i="0"]');
  // Owning a first program is an achievement, which unlocks the Achievements app.
  const achDlg = page.locator('.dialog:has-text("Achievements")');
  if (await achDlg.waitFor({ timeout: 2000 }).then(() => true, () => false)) await achDlg.locator('.btn', { hasText: 'Later' }).click();
  await page.click('.window[data-app=control] .tb-close');
  await page.evaluate(() => window.__bytetime.save());
  await page.waitForTimeout(300);
  check(fs.existsSync(saveFile), 'save file written to the user data folder');
  const first = JSON.parse(fs.readFileSync(saveFile, 'utf8'));
  check(first.programs.textpad === 1 && first.clicks === 12, 'save file holds 1 Text Pad and 12 clicks');

  // More clicks, then close the window without a manual save
  for (let i = 0; i < 5; i++) await page.click('[data-k=process]');
  await page.screenshot({ path: path.join(SHOTS, '07-electron.png') });
  check(errors.length === 0, `no errors in first run${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await app.close();
  const onClose = JSON.parse(fs.readFileSync(saveFile, 'utf8'));
  check(onClose.clicks === 17, `closing the window saves progress (clicks: ${onClose.clicks})`);

  // Second run: loads from disk
  ({ app, page, errors } = await launch());
  check((await page.evaluate(() => window.__bytetime.loadSource)) === 'main', 'second run loads the save file');
  check((await page.evaluate(() => window.__bytetime.state.programs.textpad)) === 1, 'Text Pad is still owned');
  await page.click('#login-user');
  check((await page.locator('.desk-icon[data-app=control]').count()) === 1, 'Control Center icon is still unlocked');

  // Display settings drive the real window
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=display]');
  check(!(await page.isDisabled('#set-display-resolution')), 'resolution can be changed in the desktop app');
  await page.selectOption('#set-display-resolution', '1600x900');
  await page.waitForFunction(() => window.innerWidth === 1600 && window.innerHeight === 900, null, { timeout: 5000 }).catch(() => {});
  check((await page.evaluate(() => [innerWidth, innerHeight].join('x'))) === '1600x900', 'resolution 1600 x 900 resizes the window');
  await page.selectOption('#set-display-uiScale', '125');
  await page.waitForFunction(() => window.innerWidth === 1280, null, { timeout: 5000 }).catch(() => {});
  check((await page.evaluate(() => innerWidth)) === 1280, 'UI scale 125% zooms the page (1600 px shows as 1280 CSS px)');
  await page.selectOption('#set-display-uiScale', '100');
  await page.selectOption('#set-display-mode', 'fullscreen');
  await page.waitForTimeout(1500);
  check(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()), 'Full screen mode makes the window full screen');
  await page.selectOption('#set-display-mode', 'windowed');
  await page.waitForTimeout(1500);
  check(!(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen())), 'Windowed mode leaves full screen');
  await page.waitForTimeout(400);
  const prefsFile = JSON.parse(fs.readFileSync(path.join(userData, 'prefs.json'), 'utf8'));
  check(prefsFile.display.resolution === '1600x900', 'prefs.json is written next to, not inside, the saves folder');
  await page.screenshot({ path: path.join(SHOTS, '16-electron-1600.png') });

  // Accounts are separate files, and save files go through the native dialogs
  await page.click('.window[data-app=settings] .tb-close').catch(() => {});
  const exportPath = path.join(userData, 'exported.bytetime');
  await app.evaluate(({ dialog }, p) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] });
  }, exportPath);
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=account]');
  await page.click('[data-k=exportfile]');
  await page.waitForTimeout(500);
  check(fs.existsSync(exportPath) && fs.readFileSync(exportPath, 'utf8').startsWith('BYTETIME1:'), 'Export to a file writes a .bytetime file through the save dialog');
  await page.click('.window[data-app=settings] .tb-close');
  await page.click('#start-button');
  await page.click('#start-logoff');
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-add');
  await page.waitForSelector('.window[data-app=processor]');
  await page.evaluate(() => window.__bytetime.save());
  await page.waitForTimeout(300);
  check(fs.existsSync(path.join(userData, 'saves', 'save-2.json')), 'a second account is saved as save-2.json next to save.json');
  await page.click('#start-button');
  await page.click('#start-logoff');
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-import');
  await page.waitForFunction(() => document.querySelectorAll('#login-users .login-user').length === 3, null, { timeout: 5000 }).catch(() => {});
  check(fs.existsSync(path.join(userData, 'saves', 'save-3.json')), 'importing that file at login makes a third account (save-3.json)');
  const slots = await page.evaluate(() => window.__bytetime.listSlots());
  const s1 = slots.find((x) => x.slot === 1);
  const s3 = slots.find((x) => x.slot === 3);
  check(slots.length === 3 && s3 && s3.totalLifetime > 0 && s3.totalLifetime <= s1.totalLifetime && s3.totalLifetime > s1.totalLifetime * 0.9, 'the imported account matches the exported one (account 1 kept earning since)');
  await page.click('#login-users .login-user[data-slot="1"]');
  await page.waitForSelector('.window[data-app=processor]');

  // A damaged main save falls back to a backup
  await page.evaluate(() => window.__bytetime.save());
  await app.close();
  fs.copyFileSync(saveFile, path.join(userData, 'saves', 'save.bak1.json'));
  fs.writeFileSync(saveFile, '{ broken');
  ({ app, page, errors } = await launch());
  check((await page.evaluate(() => window.__bytetime.loadSource)) === 'backup 1', 'damaged save falls back to backup 1');
  check((await page.evaluate(() => window.__bytetime.state.programs.textpad)) === 1, 'backup restores the progress');
  check((await page.evaluate(() => [innerWidth, innerHeight].join('x'))) === '1600x900', 'saved resolution is used at the next launch');
  await page.evaluate(() => window.__bytetime.save());
  await page.waitForTimeout(300);
  check(!('display' in JSON.parse(fs.readFileSync(saveFile, 'utf8'))), 'game save holds no display settings');
  check(errors.length === 0, `no errors in later runs${errors.length ? ': ' + errors.join(' | ') : ''}`);

  // Playtest support: version, log file, bug report, one copy at a time.
  const pkg = require(path.join(APP, 'package.json'));
  const info = await page.evaluate(() => window.bytetimeHost.appInfo());
  check(info.version === pkg.version, `the app reports version ${info.version}`);
  const logFile = path.join(userData, 'logs', 'bytetime.log');
  const logText = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
  check(logText.includes(`ByteTime ${pkg.version} starting`) && logText.includes('Steam: Steam is not running'), 'a log file in the user data folder records each start and the Steam status');
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new Error('test error for the log') })));
  await page.waitForTimeout(300);
  check(fs.readFileSync(logFile, 'utf8').includes('test error for the log'), 'errors in the game page are written to the log file');
  const report = await page.evaluate(() => window.bytetimeHost.bugReport());
  check(report.includes(`ByteTime ${pkg.version}`) && report.includes('test error for the log') && report.includes(logFile), 'the bug report holds the version, the log path and the last log lines');
  check(!/"bytes"|"programs"/.test(fs.readFileSync(logFile, 'utf8')), 'the log holds no save contents');
  const { spawn } = require('child_process');
  const second = spawn(require(path.join(APP, 'node_modules', 'electron')), [APP, '--no-sandbox'], {
    env: { ...process.env, BYTETIME_USER_DATA: userData, BYTETIME_STEAM_APPID: '480' },
    stdio: 'ignore',
  });
  const exitCode = await new Promise((r) => {
    const t = setTimeout(() => { second.kill(); r('still running'); }, 15000);
    second.on('exit', (code) => { clearTimeout(t); r(code); });
  });
  check(exitCode === 0, `a second copy quits at once and leaves the save to the first (${exitCode})`);
  check(await page.evaluate(() => !!window.__bytetime.state), 'the first copy keeps running');
  await app.close();

  fs.rmSync(userData, { recursive: true, force: true });
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll Electron checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
