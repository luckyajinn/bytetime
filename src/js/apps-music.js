// Music app: plays the game's own tracks (src/js/music.js). Each OS version reached
// unlocks its track. The player itself lives in main.js (ctx.shell.music()), so music
// keeps playing when this window is closed.
import { OS_VERSIONS } from './data.js';
import { TRACKS } from './music.js';
import { prefs, setPref } from './prefs.js';
import { $, esc, setText } from './apps.js';
import { NOTE_GLYPH } from './icons.js';

// Transport glyphs drawn as SVG, so no system draws them as color emoji.
const GLYPH = (d) => `<svg class="mu-glyph" viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
const GLYPHS = {
  prev: GLYPH('M2 2h2v8H2zM10 2v8L4.5 6z'),
  play: GLYPH('M3 1.5v9L10.5 6z'),
  pause: GLYPH('M2.5 2h2.5v8H2.5zM7 2h2.5v8H7z'),
  stop: GLYPH('M2.5 2.5h7v7h-7z'),
  next: GLYPH('M8 2h2v8H8zM2 2v8L7.5 6z'),
};

const fmt = (sec) => {
  sec = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

const REPEAT_LABEL = { all: 'Repeat all', one: 'Repeat one', off: 'Repeat off' };
const REPEAT_NEXT = { all: 'one', one: 'off', off: 'all' };

const music = {
  id: 'music',
  title: 'Music',
  width: 460,
  height: 470,
  raf: null,
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-music');
    this.sig = '';
    body.innerHTML = `
      <div class="mu-screen">
        <div class="mu-info">
          <div class="mu-title" data-k="title">No track</div>
          <div class="mu-sub" data-k="sub">Pick a track below.</div>
          <div class="mu-time" data-k="time">0:00 / 0:00</div>
        </div>
        <canvas class="mu-vis" data-k="vis" width="160" height="56"></canvas>
      </div>
      <div class="mu-seek"><div class="mu-seek-fill" data-k="seek"></div></div>
      <div class="mu-controls">
        <button class="btn mu-btn" data-act="prev" title="Previous track" aria-label="Previous track">${GLYPHS.prev}</button>
        <button class="btn mu-btn mu-play" data-act="play" title="Play or pause" aria-label="Play or pause">${GLYPHS.play}</button>
        <button class="btn mu-btn" data-act="stop" title="Stop" aria-label="Stop">${GLYPHS.stop}</button>
        <button class="btn mu-btn" data-act="next" title="Next track" aria-label="Next track">${GLYPHS.next}</button>
        <span class="toolbar-spacer"></span>
        <button class="btn small-btn mu-toggle" data-act="shuffle">Shuffle</button>
        <button class="btn small-btn mu-toggle" data-act="repeat"></button>
      </div>
      <div class="mu-volume">
        <label for="mu-vol">Music volume</label>
        <input type="range" id="mu-vol" min="0" max="100" step="5" data-k="vol">
        <label class="mu-autoplay"><input type="checkbox" data-k="auto"> Play music</label>
      </div>
      <div class="list mu-list" data-k="list"></div>`;
    $(body, '[data-k=vol]').value = prefs.sound.music;
    $(body, '[data-k=auto]').checked = prefs.sound.musicOn;
    $(body, '[data-k=vol]').addEventListener('input', (e) => setPref('sound', 'music', Number(e.target.value)));
    $(body, '[data-k=auto]').addEventListener('change', (e) => setPref('sound', 'musicOn', e.target.checked));
    body.addEventListener('click', (e) => {
      const p = ctx.shell.music();
      const act = e.target.closest('[data-act]')?.dataset.act;
      const row = e.target.closest('.mu-track:not(.locked)');
      if (row && p) {
        setPref('sound', 'musicOn', true);
        setPref('music', 'track', row.dataset.id);
        p.play(row.dataset.id);
      }
      if (!act || !p) return;
      const st = p.state();
      if (act === 'play') {
        setPref('sound', 'musicOn', true);
        if (st.playing) p.pause();
        else if (st.paused) p.resume();
        else p.play(prefs.music.track || ctx.shell.defaultTrack());
      }
      if (act === 'stop') p.stop();
      if (act === 'next') p.next();
      if (act === 'prev') p.prev();
      if (act === 'shuffle') {
        setPref('music', 'shuffle', !prefs.music.shuffle);
        p.setShuffle(prefs.music.shuffle);
      }
      if (act === 'repeat') {
        setPref('music', 'repeat', REPEAT_NEXT[prefs.music.repeat] || 'all');
        p.setRepeat(prefs.music.repeat);
      }
      this.sig = '';
      this.update(body, ctx);
    });
    this.startVisualizer(body, ctx);
  },
  startVisualizer(body, ctx) {
    const canvas = $(body, '[data-k=vis]');
    const g = canvas.getContext('2d');
    let data = null;
    const draw = () => {
      this.raf = requestAnimationFrame(draw);
      const p = ctx.shell.music();
      g.fillStyle = '#0b1a0d';
      g.fillRect(0, 0, canvas.width, canvas.height);
      const bars = 20;
      const w = canvas.width / bars;
      let levels = new Array(bars).fill(0);
      if (p?.analyser && p.state().playing) {
        data = data || new Uint8Array(p.analyser.frequencyBinCount);
        p.analyser.getByteFrequencyData(data);
        const per = Math.max(1, Math.floor(data.length / 2 / bars));
        levels = levels.map((_, i) => {
          let sum = 0;
          for (let j = 0; j < per; j++) sum += data[i * per + j] || 0;
          return sum / per / 255;
        });
      }
      for (let i = 0; i < bars; i++) {
        const h = Math.round(levels[i] * (canvas.height - 4));
        for (let y = 0; y < h; y += 4) {
          g.fillStyle = y > canvas.height * 0.7 ? '#ffd23a' : '#4ee66b';
          g.fillRect(i * w + 1, canvas.height - 2 - y - 3, w - 2, 3);
        }
      }
    };
    draw();
  },
  unmount() {
    cancelAnimationFrame(this.raf);
  },
  update(body, ctx) {
    const s = ctx.state;
    const p = ctx.shell.music();
    const st = p ? p.state() : { trackId: null, playing: false, paused: false, position: 0, duration: 0 };
    const t = TRACKS.find((x) => x.id === st.trackId);
    setText($(body, '[data-k=title]'), t ? t.title : 'No track');
    setText($(body, '[data-k=sub]'), t ? `ByteTime OS ${OS_VERSIONS[t.os]}${st.paused ? ', paused' : st.playing ? '' : ', stopped'}` : p ? 'Pick a track below.' : 'Sound is not available.');
    setText($(body, '[data-k=time]'), `${fmt(st.position)} / ${fmt(st.duration)}`);
    $(body, '[data-k=seek]').style.width = st.duration ? Math.min(100, (st.position / st.duration) * 100).toFixed(1) + '%' : '0%';
    const play = $(body, '[data-act=play]');
    const icon = st.playing ? 'pause' : 'play';
    if (play.dataset.icon !== icon) {
      play.dataset.icon = icon;
      play.innerHTML = GLYPHS[icon];
    }
    $(body, '[data-act=shuffle]').classList.toggle('on', !!prefs.music.shuffle);
    setText($(body, '[data-act=repeat]'), REPEAT_LABEL[prefs.music.repeat] || REPEAT_LABEL.all);
    const sig = s.osVersion + '|' + st.trackId + '|' + st.playing;
    if (sig === this.sig) return;
    this.sig = sig;
    $(body, '[data-k=list]').innerHTML = TRACKS.map((tr, i) => {
      const open = tr.os <= s.osVersion;
      const now = tr.id === st.trackId;
      return `<div class="row mu-track${open ? '' : ' locked'}${now ? ' now' : ''}" data-id="${tr.id}" ${open ? 'tabindex="0"' : ''}>
        <span class="mu-num">${now && st.playing ? NOTE_GLYPH : i + 1}</span>
        <span class="mu-name">${open ? esc(tr.title) : 'Locked track'}</span>
        <span class="mu-ver">${open ? esc(OS_VERSIONS[tr.os]) : `Reach ${esc(OS_VERSIONS[tr.os])}`}</span>
        <span class="mu-len">${open ? fmt(tr.length) : ''}</span></div>`;
    }).join('');
  },
};

export const MUSIC_APPS = { music };
