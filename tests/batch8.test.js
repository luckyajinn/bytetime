// Batch 8: background music, the Music app, and PC ambience. Run: node tests/batch8.test.js
const { chromium } = require('playwright');
const { serve, check, results, shot } = require('./helpers');

const S = (page, fn, arg) => page.evaluate(fn, arg);

async function answerDialogs(page) {
  for (let i = 0; i < 15; i++) {
    const dlg = page.locator('.dialog').last();
    if (!(await dlg.waitFor({ timeout: 600 }).then(() => true, () => false))) return;
    await dlg.locator('.btn').last().click();
  }
}

(async () => {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/?debug=1`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(url);
  await page.waitForSelector('#login:not([hidden])');
  check(!(await S(page, () => window.__bytetime.music())), 'no audio before signing in');
  await page.click('#login-user');
  await page.waitForSelector('.window[data-app=processor]');
  await S(page, () => { window.__bytetime.state.eventTimer = 1e9; });
  await page.waitForTimeout(800);

  // ---------------------------------------------------------------- music starts with the version's track
  const st = await S(page, () => window.__bytetime.music().state());
  check(st.playing && st.trackId === 'apricot', `the Apricot track plays after sign in (${JSON.stringify(st)})`);

  // ---------------------------------------------------------------- ambience follows output
  const amb0 = await S(page, () => ({ running: window.__bytetime.ambience().running, i: window.__bytetime.ambience().intensity }));
  check(amb0.running && amb0.i < 0.2, `PC ambience runs, quietly at first (intensity ${amb0.i.toFixed(2)})`);
  await S(page, () => { const s = window.__bytetime.state; s.programs.serverrack = 200; s.programs.renderfarm = 100; });
  await page.waitForTimeout(3600);
  const amb1 = await S(page, () => window.__bytetime.ambience().intensity);
  check(amb1 > amb0.i + 0.2, `a busier machine makes the fan and drive busier (intensity ${amb1.toFixed(2)})`);

  // ---------------------------------------------------------------- the Music app
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=music]');
  await page.waitForSelector('.window[data-app=music]');
  await page.waitForTimeout(400);
  const title = await page.textContent('.window[data-app=music] [data-k=title]');
  check(title.length > 0 && title !== 'No track', `the Music app shows the playing track (${title})`);
  check((await page.locator('.mu-track').count()) === 10, 'ten tracks are listed');
  check((await page.locator('.mu-track:not(.locked)').count()) === 1, 'only the Apricot track is unlocked at first');
  check((await page.textContent('.mu-track.locked')).includes('Reach Baklava'), 'locked tracks name the version that unlocks them');
  await page.waitForTimeout(600);
  await shot(page, '80-music-app.png');

  await page.click('[data-act=play]');
  check((await S(page, () => window.__bytetime.music().state().paused)) === true, 'the play button pauses');
  await page.click('[data-act=play]');
  check((await S(page, () => window.__bytetime.music().state().playing)) === true, 'and resumes');
  await page.click('[data-act=stop]');
  await page.waitForTimeout(700);
  check((await S(page, () => window.__bytetime.music().state().playing)) === false, 'stop stops the music');
  await page.click('.mu-track:not(.locked)');
  check((await S(page, () => window.__bytetime.music().state().playing)) === true, 'clicking a track plays it');
  await page.click('[data-act=shuffle]');
  check((await S(page, () => window.__bytetime.prefs.music.shuffle)) === true && (await page.isVisible('[data-act=shuffle].on')), 'shuffle turns on');
  await page.click('[data-act=repeat]');
  check((await page.textContent('[data-act=repeat]')) === 'Repeat one' && (await S(page, () => window.__bytetime.prefs.music.repeat)) === 'one', 'repeat cycles to Repeat one');
  await S(page, () => {
    const r = document.querySelector('.window[data-app=music] [data-k=vol]');
    r.value = '20';
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  check((await S(page, () => window.__bytetime.prefs.sound.music)) === 20, 'the Music volume slider sets the music volume');
  await page.click('.window[data-app=music] .tb-close');
  check((await S(page, () => window.__bytetime.music().state().playing)) === true, 'music keeps playing with the app closed');

  // ---------------------------------------------------------------- Sound settings
  await page.dblclick('.desk-icon[data-app=settings]');
  await page.click('.set-tab[data-tab=sound]');
  check(await page.isVisible('#set-sound-music') && await page.isVisible('#set-sound-ambience'), 'Sound settings have music and ambience volumes');
  await page.uncheck('#set-sound-musicOn');
  await page.waitForTimeout(800);
  check((await S(page, () => window.__bytetime.music().state().playing)) === false, 'Play music off stops the music');
  await page.uncheck('#set-sound-ambienceOn');
  check((await S(page, () => window.__bytetime.ambience().running)) === false, 'Play PC ambience off stops the ambience');
  await page.check('#set-sound-musicOn');
  await page.check('#set-sound-ambienceOn');
  await page.waitForTimeout(300);
  check((await S(page, () => window.__bytetime.music().state().playing && window.__bytetime.ambience().running)) === true, 'turning them back on starts both again');
  // Music style: by default the sound chip follows the OS version (8-bit in Apricot).
  check((await page.inputValue('#set-sound-musicStyle')) === 'auto' && (await S(page, () => window.__bytetime.music().style())) === 'console8',
    'Music style starts as "Follows the OS version", which is 8-bit in Apricot');
  await page.selectOption('#set-sound-musicStyle', 'original');
  await page.waitForTimeout(200);
  check((await S(page, () => window.__bytetime.music().style())) === 'original' && (await S(page, () => window.__bytetime.prefs.sound.musicStyle)) === 'original',
    'choosing Original switches the music and is saved as a device setting');
  await page.selectOption('#set-sound-musicStyle', 'auto');
  await page.waitForTimeout(200);
  check((await S(page, () => window.__bytetime.music().style())) === 'console8', 'back to Follows the OS version, the music returns to 8-bit');
  await shot(page, '82-music-style.png');
  await page.click('.window[data-app=settings] .tb-close');

  // ---------------------------------------------------------------- an OS Upgrade unlocks the next track
  await S(page, () => {
    const s = window.__bytetime.state;
    s.firmwareTotal = 60;
    if (!s.apps.includes('firmware')) s.apps.push('firmware');
  });
  await answerDialogs(page);
  await page.click('#start-button');
  await page.click('.start-item[data-app=firmware]');
  await page.click('[data-k=osupgrade]');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForSelector('#login:not([hidden])', { timeout: 15000 });
  check((await S(page, () => window.__bytetime.music().state().playing)) === false, 'music stops while the OS reinstalls');
  await page.click('#login-user');
  await page.waitForSelector('.dialog:has-text("Welcome to ByteTime OS")');
  await page.click('.dialog .btn[data-i="0"]');
  await page.waitForTimeout(800);
  const st2 = await S(page, () => window.__bytetime.music().state());
  check(st2.playing && st2.trackId === 'baklava', `the Baklava track plays after the upgrade (${st2.trackId})`);
  await answerDialogs(page);
  await page.dblclick('.desk-icon[data-app=music]');
  check((await page.locator('.mu-track:not(.locked)').count()) === 2, 'two tracks are unlocked now');

  // ---------------------------------------------------------------- log off stops everything
  await page.click('#start-button');
  await page.click('#start-logoff');
  await page.waitForSelector('#login:not([hidden])');
  await page.waitForTimeout(700);
  check((await S(page, () => !window.__bytetime.music().state().playing && !window.__bytetime.ambience().running)) === true, 'logging off stops music and ambience');

  check(errors.length === 0, `no page or console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} check(s) failed` : '\nAll batch 8 checks passed');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
