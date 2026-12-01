// Music engine in headless Chromium: the ten tracks render offline without silence or
// clipping, every track is its own piece, and the player controls behave as documented.
// Run: node tests/music.test.js
const { chromium } = require('playwright');
const { serve, check, results } = require('./helpers');

const IDS = ['apricot', 'baklava', 'churro', 'dango', 'fudge', 'gelato', 'halva', 'icedbun', 'jalebi', 'kulfi'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // A blank page on the same origin, so /js/music.js can be imported as a module.
  await page.route(`${base}/music-test.html`, (r) => r.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><meta charset="utf-8"><title>Music test</title><button id="go">Start audio</button>',
  }));
  await page.goto(`${base}/music-test.html`);
  await page.evaluate(async () => { window.M = await import('/js/music.js'); });
  const S = (fn, arg) => page.evaluate(fn, arg);

  // --- Track list
  const tracks = await S(() => M.TRACKS);
  check(tracks.length === 10, 'there are exactly 10 tracks');
  check(tracks.map((t) => t.id).join() === IDS.join(), 'track ids are in OS order, one per version');
  check(tracks.every((t, i) => t.os === i), 'track os numbers run 0 to 9');
  check(tracks.every((t) => t.bpm >= 70 && t.bpm <= 120), 'every tempo is between 70 and 120 BPM');
  check(tracks.every((t) => t.length >= 90 && t.length <= 180), `every track is 1.5 to 3 minutes (${tracks.map((t) => t.length).join(', ')} s)`);
  check(new Set(tracks.map((t) => t.title)).size === 10, 'every title is different');
  const plain = (s) => typeof s === 'string' && s.length > 0 && !/[\u2013\u2014]/.test(s) && !/\p{Extended_Pictographic}/u.test(s);
  check(tracks.every((t) => plain(t.title) && plain(t.mood)), 'titles and moods are plain text without dashes or emojis');

  // --- Note data: valid bars, and each track a different piece
  const notes = await S(() => M.TRACKS.map((t) => {
    const d = M._debugTrack(t.id);
    const melodic = d.events.filter((e) => e.m != null);
    // The first melody line of the first full section: intervals and rhythm.
    const firstA = d.sections[1].t;
    const leadPart = melodic.find((e) => e.t >= firstA - 0.01 && ['lead', 'kal', 'mar', 'bell', 'flute'].includes(e.p)).p;
    const lead = melodic.filter((e) => e.p === leadPart && e.t >= firstA - 0.01).slice(0, 16);
    const shape = lead.slice(1).map((e, i) => `${e.m - lead[i].m}/${Math.round((e.t - lead[i].t) * 8)}`).join(' ');
    const chroma = new Array(12).fill(0);
    for (const e of melodic) chroma[e.m % 12] += e.d;
    return { id: t.id, warnings: d.warnings, shape, chroma, count: d.events.length, pitches: lead.map((e) => e.m).join() };
  }));
  check(notes.every((n) => n.warnings.length === 0), `every bar of every part has the right length ${notes.flatMap((n) => n.warnings).slice(0, 3).join('; ')}`);
  check(notes.every((n) => n.count > 300), 'every track has a full set of notes');
  check(new Set(notes.map((n) => n.shape)).size === 10, 'every main melody has its own intervals and rhythm');
  check(new Set(notes.map((n) => n.pitches)).size === 10, 'every main melody has its own notes');
  const cos = (a, b) => {
    let ab = 0; let aa = 0; let bb = 0;
    for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
    return ab / Math.sqrt(aa * bb);
  };
  let chromaMax = 0;
  for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) chromaMax = Math.max(chromaMax, cos(notes[i].chroma, notes[j].chroma));
  check(chromaMax < 0.97, `no two tracks use the same notes in the same amounts (closest pair ${chromaMax.toFixed(3)})`);

  // --- Offline renders: 10 s of each track, not silent, not clipping, own spectrum
  const renders = [];
  for (const id of IDS) {
    renders.push(await S(async (trackId) => {
      const sr = 44100;
      const ctx = new OfflineAudioContext(2, 10 * sr, sr);
      const dest = ctx.createGain();
      dest.gain.value = 1;
      dest.connect(ctx.destination);
      const player = M.createMusic(ctx, dest);
      player.play(trackId);
      const buf = await ctx.startRendering();
      const L = buf.getChannelData(0);
      const R = buf.getChannelData(1);
      let peak = 0; let sum = 0; let bad = 0;
      for (let i = 0; i < L.length; i++) {
        if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) bad++;
        peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
        if (i > 3 * sr) sum += L[i] * L[i] + R[i] * R[i];
      }
      const rms = Math.sqrt(sum / ((L.length - 3 * sr) * 2));

      // Average magnitude spectrum of 2048-sample frames from 3 s on (radix-2 FFT).
      const N = 2048;
      const mag = new Float64Array(N / 2);
      const re = new Float64Array(N); const im = new Float64Array(N);
      let frames = 0;
      for (let start = 3 * sr; start + N <= L.length; start += 4 * N) {
        for (let i = 0; i < N; i++) {
          const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
          re[i] = (L[start + i] + R[start + i]) * 0.5 * w;
          im[i] = 0;
        }
        for (let i = 1, j = 0; i < N; i++) {
          let bit = N >> 1;
          for (; j & bit; bit >>= 1) j ^= bit;
          j ^= bit;
          if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
        }
        for (let len = 2; len <= N; len <<= 1) {
          const ang = (-2 * Math.PI) / len;
          for (let i = 0; i < N; i += len) {
            for (let k = 0; k < len / 2; k++) {
              const wr = Math.cos(ang * k); const wi = Math.sin(ang * k);
              const ar = re[i + k + len / 2]; const ai = im[i + k + len / 2];
              const xr = ar * wr - ai * wi; const xi = ar * wi + ai * wr;
              re[i + k + len / 2] = re[i + k] - xr; im[i + k + len / 2] = im[i + k] - xi;
              re[i + k] += xr; im[i + k] += xi;
            }
          }
        }
        for (let k = 0; k < N / 2; k++) mag[k] += Math.hypot(re[k], im[k]);
        frames++;
      }
      // 36 log-spaced bands from 50 Hz to 12 kHz, plus the share of energy above 6 kHz.
      const bands = new Array(36).fill(0);
      let total = 0; let high = 0;
      for (let k = 1; k < N / 2; k++) {
        const f = (k * sr) / N;
        const e = (mag[k] / frames) ** 2;
        total += e;
        if (f > 6000) high += e;
        if (f < 50 || f >= 12000) continue;
        bands[Math.floor((Math.log(f / 50) / Math.log(12000 / 50)) * 36)] += e;
      }
      const spec = bands.map((b) => Math.sqrt(b));
      player.dispose();
      return { id: trackId, peak, rms, bad, spec, highShare: high / total };
    }, id));
  }
  for (const r of renders) {
    check(r.bad === 0, `${r.id}: rendered samples are all finite`);
    check(r.rms > 0.01, `${r.id}: 10 s render is not silent (rms ${r.rms.toFixed(4)})`);
    check(r.peak < 0.5, `${r.id}: no clipping, peak ${r.peak.toFixed(3)} (${(20 * Math.log10(r.peak)).toFixed(1)} dBFS)`);
    check(r.highShare < 0.03, `${r.id}: soft highs, ${(r.highShare * 100).toFixed(2)}% of energy above 6 kHz`);
  }
  let specMax = 0; let pair = '';
  for (let i = 0; i < 10; i++) {
    for (let j = i + 1; j < 10; j++) {
      const c = cos(renders[i].spec, renders[j].spec);
      if (c > specMax) { specMax = c; pair = `${IDS[i]} and ${IDS[j]}`; }
    }
  }
  check(specMax < 0.99, `every track has its own spectrum (closest: ${pair}, ${specMax.toFixed(3)})`);

  // --- Before a user gesture: the context may be suspended, nothing must throw
  const early = await S(() => {
    try {
      const ac = new AudioContext();
      const p = M.createMusic(ac, ac.destination);
      const ok = p.play('kulfi');
      const s = p.state();
      p.pause(); p.resume(); p.next(); p.stop();
      p.dispose();
      const after = p._stats();
      ac.close();
      return { ok, s, ctxState: ac.state, timer: after.timer, threw: null };
    } catch (e) {
      return { threw: e.message };
    }
  });
  check(early.threw === null, `play before a user gesture does not throw ${early.threw || ''}`);
  check(early.ok && early.s.trackId === 'kulfi' && early.s.playing, 'play before a gesture still reports the track as playing');
  check(early.timer === false, 'dispose clears the scheduler timer');

  // --- Real AudioContext started by a click
  await S(() => {
    document.getElementById('go').addEventListener('click', () => {
      window.ac = new AudioContext();
      window.ac.resume();
    });
  });
  await page.click('#go');
  await page.waitForFunction(() => window.ac && window.ac.state === 'running' && window.ac.currentTime > 0.05, null, { timeout: 5000 });
  await S(() => {
    const dest = ac.createGain();
    dest.connect(ac.destination);
    window.p = M.createMusic(ac, dest);
    window.changes = [];
    window.unsub = p.onChange((s) => changes.push(s));
  });
  const st = () => S(() => p.state());
  const changeCount = () => S(() => changes.length);

  let s = await st();
  check(s.trackId === null && !s.playing && !s.paused && s.position === 0 && s.duration === 0, 'a new player is idle');
  check(await S(() => p.analyser instanceof AnalyserNode), 'analyser is an AnalyserNode');

  await S(() => { p.setPlaylist(['apricot', 'churro', 'fudge', 'kulfi']); p.setRepeat('all'); p.setShuffle(false); });
  await S(() => p.play('apricot'));
  s = await st();
  check(s.trackId === 'apricot' && s.playing && !s.paused, 'play starts the track');
  check(Math.abs(s.duration - tracks[0].length) < 1, `duration matches the track length (${s.duration.toFixed(1)} s)`);
  check(await S(() => changes.length === 1 && changes[0].trackId === 'apricot' && changes[0].playing), 'onChange fires on play');
  await wait(1500);
  s = await st();
  check(s.position > 1.0 && s.position < 2.5, `position advances while playing (${s.position.toFixed(2)} s)`);
  const level = await S(() => {
    const a = new Float32Array(p.analyser.fftSize);
    p.analyser.getFloatTimeDomainData(a);
    return Math.max(...a.map(Math.abs));
  });
  check(level > 0.001 && level < 0.5, `the analyser sees the music (${level.toFixed(4)})`);
  const stats = await S(() => p._stats());
  check(stats.voices > 0 && stats.voices < 80, `a modest number of voices are alive (${stats.voices})`);

  let n = await changeCount();
  await S(() => p.pause());
  s = await st();
  const pausedAt = s.position;
  check(!s.playing && s.paused && s.trackId === 'apricot', 'pause stops playback and keeps the track');
  check((await changeCount()) === n + 1, 'onChange fires on pause');
  await wait(400);
  s = await st();
  check(Math.abs(s.position - pausedAt) < 1e-6, 'position holds while paused');
  check((await S(() => p._stats())).playbacks === 0, 'paused audio is released after its short fade');

  await S(() => p.resume());
  s = await st();
  check(s.playing && !s.paused, 'resume plays again');
  check((await changeCount()) === n + 2, 'onChange fires on resume');
  await wait(400);
  s = await st();
  check(s.position > pausedAt + 0.2 && s.position < pausedAt + 1, `resume continues from the paused position (${pausedAt.toFixed(2)} to ${s.position.toFixed(2)})`);

  await S(() => p.next());
  s = await st();
  check(s.trackId === 'churro' && s.playing && s.position < 0.5, 'next moves to the next playlist track');
  check((await S(() => p._stats())).playbacks === 2, 'the old track crossfades out under the new one');
  await wait(1400);
  check((await S(() => p._stats())).playbacks === 1, 'the crossfade ends after about a second');
  await S(() => p.next());
  check((await st()).trackId === 'fudge', 'next again moves on');
  await S(() => p.next());
  check((await st()).trackId === 'kulfi', 'next reaches the end of the list');
  await S(() => p.next());
  check((await st()).trackId === 'apricot', 'next wraps around to the start');
  await S(() => p.prev());
  check((await st()).trackId === 'kulfi', 'prev wraps back to the end');
  await S(() => p.prev());
  check((await st()).trackId === 'fudge', 'prev moves back one track');

  // Jumping close to the end of a track uses the debug-only _seek helper.
  const toEnd = async (lead = 0.35) => {
    await S((l) => p._seek(p.state().duration - l), lead);
    await wait(lead * 1000 + 450);
    return st();
  };
  n = await changeCount();
  s = await toEnd();
  check(s.trackId === 'kulfi' && s.playing && s.position < 1.5, 'with repeat all, the next playlist track follows when a track ends');
  check((await changeCount()) > n && (await S(() => changes[changes.length - 1].trackId)) === 'kulfi', 'onChange fires at the end of a track');

  await S(() => p.setRepeat('one'));
  s = await toEnd();
  check(s.trackId === 'kulfi' && s.playing && s.position < 1.5, 'with repeat one, the same track starts again');

  await S(() => { p.setRepeat('all'); p.setShuffle(true); });
  let prevId = (await st()).trackId;
  let shuffleOk = true;
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    s = await toEnd();
    if (s.trackId === prevId || !['apricot', 'churro', 'fudge', 'kulfi'].includes(s.trackId) || !s.playing) shuffleOk = false;
    seen.add(s.trackId);
    prevId = s.trackId;
  }
  check(shuffleOk, 'with shuffle, a track end picks another playlist track, never the same twice in a row');
  for (let i = 0; i < 6; i++) {
    await S(() => p.next());
    s = await st();
    if (s.trackId === prevId) shuffleOk = false;
    seen.add(s.trackId);
    prevId = s.trackId;
  }
  check(shuffleOk && seen.size >= 3, `with shuffle, next also never repeats a track (${seen.size} tracks seen)`);
  await wait(1200);

  await S(() => { p.setShuffle(false); p.setRepeat('off'); });
  n = await changeCount();
  s = await toEnd();
  check(!s.playing && !s.paused, 'with repeat off, playback stops when the track ends');
  check((await changeCount()) === n + 1 && (await S(() => changes[changes.length - 1].playing)) === false, 'onChange reports the stop at the end of the track');

  await S(() => p.play('churro'));
  await wait(300);
  n = await changeCount();
  await S(() => p.stop());
  s = await st();
  check(!s.playing && !s.paused && s.position === 0, 'stop ends playback');
  check((await changeCount()) === n + 1, 'onChange fires on stop');
  await wait(800);
  const idle = await S(() => p._stats());
  check(idle.playbacks === 0 && idle.voices === 0 && !idle.timer, `after the stop fade, all voices and the timer are gone (${JSON.stringify(idle)})`);

  await S(() => { p.setPlaylist([]); p.next(); p.prev(); });
  check(!(await st()).playing, 'next with an empty playlist does nothing');
  await S(() => p.setPlaylist(['churro', 'nope', 'churro']));
  check((await S(() => p._stats().playlist)).join() === 'churro', 'setPlaylist drops unknown and repeated ids');

  await S(() => p.play('gelato'));
  await wait(200);
  const disposed = await S(() => {
    p.dispose();
    const a = p._stats();
    let threw = false;
    try { p.play('apricot'); p.pause(); p.resume(); p.next(); p.stop(); p.dispose(); } catch { threw = true; }
    return { a, threw, playing: p.state().playing };
  });
  check(disposed.a.playbacks === 0 && !disposed.a.timer, 'dispose stops everything and clears the timer');
  check(!disposed.threw && !disposed.playing, 'calls after dispose are ignored');

  // --- Music styles: the same notes on different sound chips
  const styles = await S(() => ({
    list: M.MUSIC_STYLES,
    byOs: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(M.styleForOs),
    compiled: M.TRACKS.flatMap((t) => M.MUSIC_STYLES.map((s) => {
      const d = M._debugTrack(t.id, s);
      return { id: t.id, s, warnings: d.warnings.length, same: Math.abs(d.duration - M._debugTrack(t.id).duration) < 0.01, notes: d.events.length };
    })),
  }));
  check(styles.list.join() === 'console8,handheld,bit16,original', 'four music styles: 8-bit, handheld, 16-bit and original');
  check(styles.byOs.join() === 'console8,console8,console8,handheld,handheld,bit16,bit16,bit16,original,original',
    `by default the sound chip upgrades with the OS (${styles.byOs.join(', ')})`);
  check(styles.compiled.every((c) => c.warnings === 0), 'every track compiles in every style with no warnings');
  check(styles.compiled.every((c) => c.same && c.notes > 300), 'every style keeps the track length and a full set of notes');

  const styleRenders = await S(async () => {
    const out = {};
    for (const style of M.MUSIC_STYLES) {
      const sr = 44100;
      const ctx = new OfflineAudioContext(2, 8 * sr, sr);
      const player = M.createMusic(ctx, ctx.destination);
      player.setStyle(style);
      player.play('apricot');
      const buf = await ctx.startRendering();
      const L = buf.getChannelData(0); const R = buf.getChannelData(1);
      let peak = 0; let sum = 0; let bad = 0; let diff = 0; let prev = 0;
      for (let i = 0; i < L.length; i++) {
        if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) bad++;
        peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
        if (i > 3 * sr) { const m = (L[i] + R[i]) / 2; sum += m * m; diff += (m - prev) ** 2; prev = m; }
      }
      // diff / sum rises with high-frequency content: a cheap brightness measure.
      out[style] = { peak, bad, rms: Math.sqrt(sum / (L.length - 3 * sr)), bright: diff / sum, style: player.style() };
      player.dispose();
    }
    return out;
  });
  for (const [s, r] of Object.entries(styleRenders)) {
    check(r.style === s && r.bad === 0 && r.rms > 0.005 && r.peak < 0.9, `${s}: Apricot renders, not silent and not clipping (rms ${r.rms.toFixed(4)}, peak ${r.peak.toFixed(3)})`);
  }
  check(styleRenders.console8.bright > styleRenders.original.bright * 1.5, `8-bit sounds brighter than the original (${styleRenders.console8.bright.toFixed(4)} vs ${styleRenders.original.bright.toFixed(4)})`);

  const live = await S(async () => {
    const p2 = M.createMusic(window.ac || (window.ac = new AudioContext()));
    p2.play('apricot');
    await new Promise((r) => setTimeout(r, 900));
    const before = p2.state().position;
    p2.setStyle('console8');
    const during = p2._stats().playbacks;
    const after = p2.state();
    p2.setStyle('console8');
    const again = p2._stats().playbacks;
    p2.dispose();
    return { before, during, after, again, style: p2.style() };
  });
  check(live.style === 'console8' && live.during === 2, 'changing the style crossfades the playing track to the new chip');
  check(live.after.playing && Math.abs(live.after.position - live.before) < 0.3, `the track keeps its place when the style changes (${live.before.toFixed(2)} to ${live.after.position.toFixed(2)} s)`);
  check(live.again === 2, 'setting the same style again does nothing');

  check(errors.length === 0, `no page errors ${errors.slice(0, 3).join(' | ')}`);

  await browser.close();
  server.close();
  console.log(results.failures ? `\n${results.failures} FAILED` : '\nALL PASSED');
  process.exit(results.failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
