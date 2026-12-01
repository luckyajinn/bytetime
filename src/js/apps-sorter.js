// Packet Sorter mini-game. Packets ride a conveyor belt to the sort point and the
// player drops each one into the matching bin before the round runs out. Sorts can be
// keyed ahead: each press is tagged on the next packet and drops it when it reaches the
// sort point. Correct sorts in a row (the combo) speed the belt up and are worth more;
// a wrong bin ends the combo and clears the queue (numbers in data.js SORTER).
import { SORTER } from './data.js';
import * as G from './game.js';
import { formatBytes, formatDuration, formatCountdown } from './format.js';
import { play } from './sound.js';
import { $, setText } from './apps.js';

const DEBUG = new URLSearchParams(location.search).has('debug');

// Each bin has a color, a shape (so the game does not rely on color alone) and keys.
const BIN_INFO = {
  red: { label: 'Red', shape: 'square', keys: ['1', 'ArrowLeft'], hint: '1 or Left' },
  green: { label: 'Green', shape: 'circle', keys: ['2', 'ArrowDown'], hint: '2 or Down' },
  blue: { label: 'Blue', shape: 'triangle', keys: ['3', 'ArrowRight'], hint: '3 or Right' },
};
const BINS = SORTER.bins.filter((c) => BIN_INFO[c]);
const KEY_TO_BIN = {};
for (const c of BINS) for (const k of BIN_INFO[c].keys) KEY_TO_BIN[k] = c;

const GLYPHS = {
  square: '<rect x="5.5" y="5.5" width="9" height="9" rx="1"/>',
  circle: '<circle cx="10" cy="10" r="5"/>',
  triangle: '<path d="M10 4.5l5.5 10h-11z" stroke-linejoin="round"/>',
};
const glyph = (color) => `<svg class="sorter-glyph" viewBox="0 0 20 20" aria-hidden="true">${GLYPHS[BIN_INFO[color].shape]}</svg>`;

// Belt tuning. Distances are fractions of the belt width, so resizing mid-round is fine.
const PACKET_PX = 30;
const GAP_PX = 8;
const GATE = 0.5; // the sort point sits in the middle of the belt, above the middle bin
const SPEED_START = 0.32; // belt widths per second with no combo (times G.sorterSpeed)
const SPAWN_START = 0.78; // seconds between new packets with no combo (divided by it)
const READY_PX = 6; // how close to the sort point a packet must be to count as waiting

const cooldownOf = (s) => Math.max(0, Number(s?.sorter?.cooldownLeft) || 0);
const bestOf = (s) => Number(s?.stats?.bestSorter) || 0;

const sorter = {
  id: 'sorter',
  title: 'Packet Sorter',
  width: 560,
  height: 440,
  round: null,
  body: null,
  onKey: null,
  resizer: null,
  beltW: 0,

  mount(body, ctx) {
    this.body = body;
    this.round = null;
    this.last = null;
    body.classList.add('app-sorter');
    body.innerHTML = `
      <div class="sorter-head">
        <div class="sorter-head-text">
          <div class="sorter-status" data-k="status"></div>
          <div class="sorter-sub muted" data-k="sub"></div>
        </div>
        <button class="btn default" data-k="start">Start Sorting</button>
      </div>
      <div class="sorter-stats">
        <div><span>Time left</span><b data-k="time"></b></div>
        <div><span>Sorted</span><b data-k="correct"></b></div>
        <div><span>Mistakes</span><b data-k="mistakes"></b></div>
        <div><span>Combo</span><b data-k="combo"></b></div>
        <div><span>Reward</span><b data-k="reward"></b></div>
      </div>
      <div class="sorter-bar"><div class="sorter-bar-fill" data-k="bar"></div></div>
      <div class="sorter-stage" data-k="stage">
        <div class="sorter-belt-frame">
          <div class="sorter-belt" data-k="belt">
            <div class="sorter-gate" aria-hidden="true"><span>SORT</span></div>
            <div class="sorter-packets" data-k="packets"></div>
            <div class="sorter-idle" data-k="idle"><span>Press Start Sorting. Each packet waits at the sort point until you pick its bin. You can key ahead: sorts queue up for the next packets.</span></div>
          </div>
          <div class="sorter-rollers" aria-hidden="true"></div>
        </div>
        <div class="sorter-chute" aria-hidden="true"></div>
        <div class="sorter-bins" data-k="bins">
          ${BINS.map((c, i) => `
            <button class="sorter-bin bin-${c}" data-bin="${c}" aria-label="${BIN_INFO[c].label} ${BIN_INFO[c].shape} bin (key ${BIN_INFO[c].hint})">
              <span class="sorter-bin-mouth"></span>
              <span class="sorter-bin-box">
                <span class="sorter-bin-icon">${glyph(c)}</span>
                <span class="sorter-bin-name"><span class="bin-color-name">${BIN_INFO[c].label}</span><span class="bin-shape-name">${BIN_INFO[c].shape[0].toUpperCase() + BIN_INFO[c].shape.slice(1)}</span></span>
                <span class="sorter-bin-count" data-count="${c}">0</span>
              </span>
              <span class="sorter-bin-key"><kbd>${i + 1}</kbd> or <kbd>${BIN_INFO[c].keys[1].replace('Arrow', '')}</kbd></span>
            </button>`).join('')}
        </div>
      </div>
      <div class="statusbar">Correct sorts in a row speed the belt up and score more (x2 from ${SORTER.comboTiers[0]}, x3 from ${SORTER.comboTiers[1]}). A wrong bin costs a point and resets it. Keys: 1 2 3 or Left Down Right.</div>`;

    $(body, '[data-k=start]').addEventListener('click', () => this.start(body, ctx));
    $(body, '[data-k=bins]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-bin]');
      if (b) this.sort(b.dataset.bin);
    });

    this.onKey = (e) => {
      if (!this.round || e.ctrlKey || e.altKey || e.metaKey) return;
      const bin = KEY_TO_BIN[e.key];
      if (!bin) return;
      const win = body.closest('.window');
      if (!win || !win.classList.contains('active') || document.querySelector('.modal-overlay')) return;
      e.preventDefault();
      if (!e.repeat) this.sort(bin);
    };
    document.addEventListener('keydown', this.onKey);

    const belt = $(body, '[data-k=belt]');
    this.beltW = belt.clientWidth;
    if (typeof ResizeObserver === 'function') {
      this.resizer = new ResizeObserver(() => (this.beltW = belt.clientWidth));
      this.resizer.observe(belt);
    }
  },

  start(body, ctx) {
    if (this.round || cooldownOf(ctx.state) > 0 || !G.sorterReady(ctx.state)) return;
    const roundSec = DEBUG ? 6 : SORTER.roundSec;
    const now = performance.now();
    $(body, '[data-k=packets]').innerHTML = '';
    for (const c of BINS) setText($(body, `[data-count=${c}]`), '0');
    this.round = {
      ctx, roundSec, correct: 0, mistakes: 0, points: 0, combo: 0, bestCombo: 0,
      startAt: now, endsAt: now + roundSec * 1000, last: now,
      packets: [], spawnIn: 0.15, beltOffset: 0, lastColor: null, streak: 0,
    };
    body.classList.add('running');
    this.round.raf = requestAnimationFrame((t) => this.step(t));
    // Backup in case animation frames are paused (a hidden window): the round still ends on time.
    this.round.timeout = setTimeout(() => this.round && this.finish(body, ctx), roundSec * 1000 + 250);
    this.update(body, ctx);
  },

  progress(now = performance.now()) {
    const r = this.round;
    return Math.min(1, Math.max(0, (now - r.startAt) / (r.roundSec * 1000)));
  },


  spawn() {
    const r = this.round;
    // Mostly random, but never four of the same color in a row.
    let color = BINS[Math.floor(Math.random() * BINS.length)];
    if (color === r.lastColor && r.streak >= 3) color = BINS[(BINS.indexOf(color) + 1 + Math.floor(Math.random() * (BINS.length - 1))) % BINS.length];
    r.streak = color === r.lastColor ? r.streak + 1 : 1;
    r.lastColor = color;
    const node = document.createElement('div');
    node.className = `sorter-packet pk-${color}`;
    node.dataset.color = color;
    node.innerHTML = glyph(color);
    $(this.body, '[data-k=packets]').appendChild(node);
    r.packets.push({ color, x: 0, node, bin: null }); // starts under the intake hatch
  },

  step(t) {
    const r = this.round;
    if (!r) return;
    const body = this.body;
    if (t >= r.endsAt) {
      this.finish(body, r.ctx);
      return;
    }
    const dt = Math.min(0.1, Math.max(0, (t - r.last) / 1000));
    r.last = t;
    const mult = G.sorterSpeed(r.combo);
    const w = Math.max(1, this.beltW);
    const size = PACKET_PX / w;
    const spacing = (PACKET_PX + GAP_PX) / w;
    const gate = GATE - size / 2; // left edge of a packet sitting at the sort point
    const speed = SPEED_START * mult;

    r.spawnIn -= dt;
    const tail = r.packets[r.packets.length - 1];
    if (r.spawnIn <= 0 && (!tail || tail.x >= spacing)) {
      this.spawn();
      r.spawnIn = SPAWN_START / mult;
    }

    let limit = gate;
    r.packets.forEach((pk, i) => {
      pk.x = Math.min(pk.x + speed * dt, limit);
      limit = pk.x - spacing;
      pk.node.style.transform = `translateX(${(pk.x * w).toFixed(1)}px)`;
      const ready = i === 0 && (gate - pk.x) * w <= READY_PX;
      if (pk.ready !== ready) {
        pk.ready = ready;
        pk.node.classList.toggle('at-gate', ready);
      }
    });

    // A packet with a queued sort drops as soon as it reaches the sort point.
    const front = r.packets[0];
    if (front && front.ready && front.bin) this.resolve(front);

    r.beltOffset = (r.beltOffset + speed * dt * w) % 24;
    $(body, '[data-k=belt]').style.backgroundPositionX = r.beltOffset.toFixed(1) + 'px';
    r.raf = requestAnimationFrame((n) => this.step(n));
  },

  // Tag the next untagged packet with a bin. The packet at the sort point drops at once;
  // packets still riding the belt drop when they get there. Up to SORTER.queueMax ahead.
  sort(bin) {
    const r = this.round;
    if (!r || !BIN_INFO[bin]) return;
    const pk = r.packets.find((x) => !x.bin);
    if (!pk || r.packets.filter((x) => x.bin).length >= SORTER.queueMax) return;
    pk.bin = bin;
    const tag = document.createElement('span');
    tag.className = `pk-tag bin-${bin}`;
    tag.innerHTML = glyph(bin);
    pk.node.appendChild(tag);
    pk.node.classList.add('queued');
    const w = Math.max(1, this.beltW);
    if (pk === r.packets[0] && (GATE - PACKET_PX / w / 2 - pk.x) * w <= READY_PX * 3) this.resolve(pk);
    else this.renderLive(this.body, r.ctx);
  },

  // Drop the front packet into its tagged bin and score it.
  resolve(front) {
    const r = this.round;
    const bin = front.bin;
    r.packets.shift();
    const ok = front.color === bin;
    if (ok) {
      r.correct++;
      r.combo++;
      r.bestCombo = Math.max(r.bestCombo, r.combo);
      r.points += G.sorterComboPoints(r.combo);
    } else {
      r.mistakes++;
      r.points = Math.max(0, r.points - SORTER.mistakePenalty);
      r.combo = 0;
      // A wrong bin clears every sort keyed ahead.
      for (const pk of r.packets) {
        if (!pk.bin) continue;
        pk.bin = null;
        pk.node.classList.remove('queued');
        pk.node.querySelector('.pk-tag')?.remove();
      }
    }
    play(ok ? 'fix' : 'error');

    const body = this.body;
    const binEl = $(body, `[data-bin=${bin}]`);
    if (ok) setText($(body, `[data-count=${bin}]`), String(Number($(body, `[data-count=${bin}]`).textContent) + 1));
    binEl.classList.remove('ok', 'bad');
    void binEl.offsetWidth; // restart the flash animation
    binEl.classList.add(ok ? 'ok' : 'bad');
    clearTimeout(binEl._flash);
    binEl._flash = setTimeout(() => binEl.classList.remove('ok', 'bad'), 420);

    // The packet drops from the sort point into the chosen bin, then goes away.
    const node = front.node;
    const packets = $(body, '[data-k=packets]');
    const sr = packets.getBoundingClientRect();
    const br = binEl.querySelector('.sorter-bin-mouth').getBoundingClientRect();
    const zoom = sr.width / (packets.offsetWidth || 1) || 1;
    const dx = (br.left + br.width / 2 - sr.left) / zoom - PACKET_PX / 2;
    const dy = (br.top - sr.top) / zoom - PACKET_PX / 2;
    node.classList.remove('at-gate');
    node.classList.add('dropping', ok ? 'drop-ok' : 'drop-bad');
    node.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(.55)`;
    setTimeout(() => node.remove(), 260);
    this.renderLive(body, r.ctx);
  },

  finish(body, ctx) {
    const r = this.round;
    if (!r) return;
    cancelAnimationFrame(r.raf);
    clearTimeout(r.timeout);
    this.round = null;
    body.classList.remove('running');
    $(body, '[data-k=packets]').innerHTML = '';
    const before = bestOf(ctx.state); // a tie with the old best is not "best yet"
    const res = G.finishSorter(ctx.state, r.correct, r.mistakes, r.points);
    const points = res ? res.points : r.points;
    const gain = res ? res.gain : 0;
    this.last = { correct: r.correct, mistakes: r.mistakes, gain, combo: r.bestCombo };
    play(points > 0 ? 'upgrade' : 'error');
    this.update(body, ctx);
    ctx.wm.dialog({
      title: 'Sorting complete',
      icon: 'info',
      html: true,
      message: `Sorted <b>${r.correct}</b> packet${r.correct === 1 ? '' : 's'} with <b>${r.mistakes}</b> mistake${r.mistakes === 1 ? '' : 's'}.<br>` +
        (r.bestCombo > 1 ? `Best combo: <b>${r.bestCombo}</b> in a row.<br>` : '') +
        `Score: <b>${points}</b> point${points === 1 ? '' : 's'}${points > 0 && points > before ? ' (best yet)' : ''}.<br>` +
        (gain > 0 ? `You earned <b>${formatBytes(gain)}</b>.` : 'No Bytes this time. Sort a few packets correctly to score.'),
    });
  },

  unmount() {
    // Closing the window mid-round cancels it with no reward and no cooldown.
    if (this.round) {
      cancelAnimationFrame(this.round.raf);
      clearTimeout(this.round.timeout);
    }
    this.round = null;
    if (this.onKey) document.removeEventListener('keydown', this.onKey);
    this.onKey = null;
    this.resizer?.disconnect();
    this.resizer = null;
    this.body = null;
  },

  // Numbers that change on every sort. When idle they show the last round.
  renderLive(body, ctx) {
    const r = this.round || this.last;
    setText($(body, '[data-k=correct]'), String(r ? r.correct : 0));
    setText($(body, '[data-k=mistakes]'), String(r ? r.mistakes : 0));
    setText($(body, '[data-k=combo]'), this.round ? (r.combo > 0 ? `${r.combo} (x${G.sorterComboPoints(r.combo)})` : '0') : r && r.combo ? `best ${r.combo}` : '0');
    let reward = '-';
    if (this.round) reward = formatBytes(G.sorterReward(ctx.state, r.points));
    else if (r) reward = formatBytes(r.gain);
    setText($(body, '[data-k=reward]'), reward);
  },

  update(body, ctx) {
    const s = ctx.state;
    const btn = $(body, '[data-k=start]');
    const bar = $(body, '[data-k=bar]');
    const r = this.round;
    $(body, '[data-k=idle]').hidden = !!r;
    if (r) {
      const now = performance.now();
      const left = Math.max(0, (r.endsAt - now) / 1000);
      const p = this.progress(now);
      setText($(body, '[data-k=status]'), 'Sorting packets...');
      const queued = r.packets.filter((x) => x.bin).length;
      setText($(body, '[data-k=sub]'), `Score so far: ${r.points} points. Belt speed x${G.sorterSpeed(r.combo).toFixed(1)}${queued ? `, ${queued} queued` : ''}`);
      setText($(body, '[data-k=time]'), `${Math.ceil(left)}s`);
      bar.style.width = (p * 100).toFixed(1) + '%';
      btn.disabled = true;
      this.renderLive(body, ctx);
      return;
    }
    const cd = cooldownOf(s);
    const ready = cd <= 0 && G.sorterReady(s);
    btn.disabled = !ready;
    bar.style.width = '0%';
    setText($(body, '[data-k=time]'), `${DEBUG ? 6 : SORTER.roundSec}s`);
    this.renderLive(body, ctx);
    setText($(body, '[data-k=status]'), ready ? 'The belt is ready.' : `Cooling down: ${formatCountdown(cd)}.`);
    const best = bestOf(s);
    setText($(body, '[data-k=sub]'), best > 0 ? `Best score: ${best} points` : 'No rounds played yet.');
  },
};

export const SORTER_APPS = { sorter };
