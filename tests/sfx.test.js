// Chip sound effects in the real game (headless Chromium): the effects follow the music
// chip (by OS version, or the Music style setting), a bought sound pack keeps the tone
// sounds, and windows click open and closed.
// Run: node tests/sfx.test.js
const { chromium } = require('playwright');
const { serve, check, results } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);

async function answerDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.modal-overlay .dialog').last();
    if (!(await dlg.waitFor({ timeout: 600 }).then(() => true, () => false))) return;
    await dlg.locator('.btn').last().click();
  }
}

// Plays a sound through the game's own sound module and reports how it played.
const playIt = (page, name) => S(page, async (name) => {
  const m = await import('/js/sound.js');
  m.play(name);
  return window.__bytetime.lastSound();
}, name);

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/?debug=1`);
  await page.waitForSelector('#login:not([hidden])');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await page.waitForTimeout(400);
  await answerDialogs(page);

  // ---------------------------------------------------------------- the chip follows the OS
  await page.click('[data-k=process]');
  let s = await S(page, () => window.__bytetime.lastSound());
  check(s && s.name === 'click' && s.style === 'console8', `PROCESS plays the 8-bit click in Apricot (${JSON.stringify(s)})`);
  for (const [os, style] of [[1, 'console8'], [2, 'console8'], [3, 'handheld'], [4, 'handheld'], [5, 'bit16'], [7, 'bit16'], [8, 'original'], [9, 'original']]) {
    await S(page, (v) => { window.__bytetime.state.osVersion = v; }, os);
    s = await playIt(page, 'buy');
    check(s.style === style, `OS version ${os} plays effects on ${style} (${s.style})`);
  }
  await S(page, () => { window.__bytetime.state.osVersion = 0; });

  // ---------------------------------------------------------------- every sound in every chip
  const names = ['click', 'buy', 'firstcopy', 'byte', 'packet', 'error', 'fanfare', 'osupgrade', 'modem', 'winopen', 'winclose', 'notify',
    'upgrade', 'unlock', 'fix', 'delete', 'reinstall', 'jingle', 'meow', 'purr'];
  for (const style of ['console8', 'handheld', 'bit16']) {
    await S(page, (st) => { window.__bytetime.prefs.sound.musicStyle = st; }, style);
    const bad = [];
    for (const n of names) {
      const r = await playIt(page, n);
      if (!r || r.name !== n || r.style !== style || !(r.level > 0 && r.level <= 0.9) || !(r.seconds > 0.03 && r.seconds < 2.5)) bad.push(`${n}:${JSON.stringify(r)}`);
    }
    check(bad.length === 0, `Music style ${style}: all ${names.length} effects play on that chip at a safe level${bad.length ? ' ' + bad.join(' ') : ''}`);
  }
  await S(page, () => { window.__bytetime.prefs.sound.musicStyle = 'original'; });
  s = await playIt(page, 'buy');
  check(s.style === 'original', 'Music style Original keeps the tone sounds');
  s = await playIt(page, 'winopen');
  check(!s || s.name !== 'winopen', 'windows are silent with the tone sounds (no tone version)');
  s = await playIt(page, 'osupgrade');
  check(s && s.name === 'osupgrade' && s.style === 'original', 'the OS Upgrade sound falls back to the reinstall tones');
  await S(page, () => { window.__bytetime.prefs.sound.musicStyle = 'auto'; });

  // ---------------------------------------------------------------- a bought sound pack wins
  s = await S(page, async () => {
    const m = await import('/js/sound.js');
    m.setSoundPack('soft');
    m.play('buy');
    const r = window.__bytetime.lastSound();
    m.setSoundPack('classic');
    return r;
  });
  check(s.style === 'original' && s.pack === 'soft', `the Soft Pops pack keeps its own sounds (${JSON.stringify(s)})`);

  // ---------------------------------------------------------------- windows
  await page.click('#start-button');
  await page.click('.start-item[data-app=settings]');
  await page.waitForSelector('.window[data-app=settings]');
  s = await S(page, () => window.__bytetime.lastSound());
  check(s.name === 'winopen' && s.style === 'console8', `opening a window plays the open sweep (${s.name})`);
  await page.click('.window[data-app=settings] .tb-close');
  s = await S(page, () => window.__bytetime.lastSound());
  check(s.name === 'winclose', `closing a window with X plays the close sweep (${s.name})`);

  // ---------------------------------------------------------------- muted means silent
  await S(page, () => { window.__bytetime.prefs.sound.muted = true; });
  const before = await S(page, () => window.__bytetime.lastSound());
  await playIt(page, 'fanfare');
  const after = await S(page, () => window.__bytetime.lastSound());
  check(before === after || (after && after.name !== 'fanfare'), 'nothing plays while muted');
  await S(page, () => { window.__bytetime.prefs.sound.muted = false; });

  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  if (results.failures) {
    console.log(`\n${results.failures} sound check(s) failed`);
    process.exit(1);
  }
  console.log('\nAll sound checks passed');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
