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
    env: { ...process.env, BYTETIME_DEBUG: '1', BYTETIME_USER_DATA: userData },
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
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  for (let i = 0; i < 12; i++) await page.click('[data-k=process]');
  await page.click('.program[data-id=textpad] [data-k=buy]');
  await page.click('.dialog .btn.default');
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

  // A damaged main save falls back to a backup
  await page.evaluate(() => window.__bytetime.save());
  await app.close();
  fs.copyFileSync(saveFile, path.join(userData, 'saves', 'save.bak1.json'));
  fs.writeFileSync(saveFile, '{ broken');
  ({ app, page, errors } = await launch());
  check((await page.evaluate(() => window.__bytetime.loadSource)) === 'backup 1', 'damaged save falls back to backup 1');
  check((await page.evaluate(() => window.__bytetime.state.programs.textpad)) === 1, 'backup restores the progress');
  check(errors.length === 0, `no errors in later runs${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await app.close();

  fs.rmSync(userData, { recursive: true, force: true });
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll Electron checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
