// Chip-style sound effects, rendered once per style into sample buffers. Pure math, no Web
// Audio here, so tests can run it in Node. sound.js turns the buffers into AudioBuffers.
//
// Styles match the music chips (music.js MUSIC_STYLES): console8 and handheld share pulse,
// stepped triangle and LFSR noise voices with 15-step envelopes and stepped sweeps; handheld
// then gets 22 kHz sample-and-hold, a 4-bit crush and a 7 kHz low-pass. bit16 uses
// two-operator FM with a decaying index and a short double echo. 'original' has no chip
// version: sound.js plays its classic tones.
//
// The twelve main sounds are the set the owner approved (rendered by the project lead);
// the rest play the classic tones' notes on the same chip (chipFromClassic).

export const SR = 44100;
export const CHIP_STYLES = ['console8', 'handheld', 'bit16'];

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function hz(n) {
  const o = Number(n.slice(-1));
  return 440 * Math.pow(2, (NOTE[n.slice(0, -1)] + 12 * (o - 4) - 9) / 12);
}

// numpy's round: halves go to the even neighbour.
function rint(x) {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}
const len = (d) => Math.trunc(SR * d);

function env(n, a = 0.002, dcy = null, steps = null) {
  const e = new Float64Array(n).fill(1);
  const na = Math.max(1, Math.trunc(a * SR));
  for (let i = 0; i < Math.min(na, n); i++) e[i] = na === 1 ? 0 : i / (na - 1);
  if (dcy) for (let i = 0; i < n; i++) e[i] *= Math.exp(-i / SR / dcy);
  const m = Math.min(n, 200);
  for (let i = 0; i < m; i++) e[n - m + i] *= m === 1 ? 0 : 1 - i / (m - 1);
  if (steps) for (let i = 0; i < n; i++) e[i] = rint(e[i] * steps) / steps;
  return e;
}

// Running phase in cycles for a constant frequency or a per-sample frequency array.
function phase(f, n) {
  const p = new Float64Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += typeof f === 'number' ? f : f[i];
    p[i] = acc / SR;
  }
  return p;
}
const frac = (x) => x - Math.floor(x);

function pulse(f, n, duty = 0.5) {
  const p = phase(f, n);
  return p.map((v) => (frac(v) < duty ? 1 : -1));
}
function tri(f, n) {
  const p = phase(f, n);
  return p.map((v) => rint((4 * Math.abs(frac(v) - 0.5) - 1) * 8) / 8);
}
function noise(n, rate = 8000) {
  const out = new Float64Array(n);
  const step = SR / rate;
  let reg = 1, cur = 1, acc = 0;
  for (let i = 0; i < n; i++) {
    acc += 1;
    if (acc >= step) {
      acc -= step;
      const bit = (reg ^ (reg >> 1)) & 1;
      reg = (reg >> 1) | (bit << 14);
      cur = reg & 1 ? 1 : -1;
    }
    out[i] = cur;
  }
  return out;
}
function fm(f, n, ratio = 2, idx = 3, idxDecay = 0.15) {
  const ph = phase(f, n);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const I = idx * Math.exp(-i / SR / idxDecay);
    out[i] = Math.sin(2 * Math.PI * ph[i] + I * Math.sin(2 * Math.PI * ph[i] * ratio));
  }
  return out;
}
const times = (a, b) => a.map((v, i) => v * b[i]);
const scale = (a, g) => a.map((v) => v * g);

function voice(style, f, d, kind = 'lead', dcy = null, duty = 0.25) {
  const n = len(d);
  let s;
  if (style === 'bit16') {
    if (kind === 'bass') s = fm(f, n, 1, 2, 0.1);
    else if (kind === 'noise') s = scale(noise(n, 16000), 0.6);
    else s = fm(f, n, kind === 'lead' ? 2 : 3.5, kind === 'lead' ? 2.5 : 4, 0.12);
    return times(s, env(n, 0.003, dcy));
  }
  if (kind === 'bass') s = tri(f, n);
  else if (kind === 'noise') s = noise(n, f > 100 ? f : 8000);
  else s = pulse(f, n, duty);
  return times(s, env(n, 0.001, dcy, 15));
}

function concat(...parts) {
  const out = new Float64Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
const zeros = (d) => new Float64Array(len(d));

function seq(style, notes, { kind = 'lead', dur = 0.06, dcy = null, duty = 0.25, gap = 0 } = {}) {
  const parts = [];
  for (const nt of notes) {
    parts.push(voice(style, typeof nt === 'string' ? hz(nt) : nt, dur, kind, dcy, duty));
    if (gap) parts.push(zeros(gap));
  }
  return concat(...parts);
}

function sweep(style, f0, f1, d, { kind = 'lead', duty = 0.5, dcy = null } = {}) {
  const n = len(d);
  const f = new Float64Array(n);
  for (let i = 0; i < n; i++) f[i] = f0 * Math.pow(f1 / f0, n === 1 ? 0 : i / (n - 1));
  if (style === 'bit16') {
    const p1 = phase(f, n);
    const p2 = phase(f.map((v) => v * 2), n);
    const s = p1.map((v, i) => Math.sin(2 * Math.PI * v + 1.5 * Math.sin(2 * Math.PI * p2[i])));
    return times(s, env(n, 0.002, dcy));
  }
  const unit = f0 / 16; // stepped pitch, like a chip's sweep unit
  const fs = f.map((v) => rint(v / unit) * unit);
  const s = kind === 'lead' ? phase(fs, n).map((v) => (frac(v) < duty ? 1 : -1)) : tri(fs, n);
  return times(s, env(n, 0.001, dcy, 15));
}

function mix(...layers) {
  const out = new Float64Array(Math.max(...layers.map((l) => l.length)));
  for (const l of layers) for (let i = 0; i < l.length; i++) out[i] += l[i];
  return out;
}
const pad = (x, d) => concat(zeros(d), x);

// The approved set, keyed by the game's sound names.
const APPROVED = {
  click: (st) => scale(sweep(st, 1400, 700, 0.035, { duty: 0.125, dcy: 0.02 }), 0.8),
  buy: (st) => seq(st, ['B5', 'E6'], { dur: 0.07, dcy: 0.12, duty: 0.5 }),
  firstcopy: (st) => seq(st, ['C6', 'E6', 'G6', 'C7'], { dur: 0.07, dcy: 0.15, duty: 0.25 }),
  byte: (st) => {
    const chase = seq(st, ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'], { dur: 0.035, duty: 0.125 });
    return concat(chase, mix(seq(st, ['C6', 'G6'], { dur: 0.12, dcy: 0.25, duty: 0.5 }), scale(pad(seq(st, ['E6'], { dur: 0.2, dcy: 0.3, duty: 0.25 }), 0.06), 0.7)));
  },
  packet: (st) => mix(scale(seq(st, ['E7', 'B6', 'G#7', 'E7', 'B7', 'G#7'], { dur: 0.045, dcy: 0.08, duty: 0.125 }), 0.8), scale(seq(st, ['E5'], { kind: 'bass', dur: 0.3, dcy: 0.3 }), 0.6)),
  error: (st) => scale(seq(st, ['A#3', 'E3'], { dur: 0.14, dcy: 0.4, duty: 0.5, gap: 0.02 }), 0.9),
  fanfare: (st) => {
    const lead = concat(seq(st, ['G5', 'G5', 'G5'], { dur: 0.08, duty: 0.5, gap: 0.02 }), seq(st, ['C6'], { dur: 0.45, dcy: 0.6, duty: 0.5 }));
    const bass = concat(seq(st, ['C4', 'C4', 'C4'], { kind: 'bass', dur: 0.08, gap: 0.02 }), seq(st, ['C4'], { kind: 'bass', dur: 0.45, dcy: 0.6 }));
    const harm = concat(zeros(0.3), seq(st, ['E6'], { dur: 0.45, dcy: 0.6, duty: 0.25 }));
    return mix(scale(lead, 0.7), scale(bass, 0.7), scale(harm, 0.45));
  },
  osupgrade: (st) => {
    const up = sweep(st, 200, 1600, 0.5, { duty: 0.25 });
    const chord = mix(
      scale(seq(st, ['C6'], { dur: 0.6, dcy: 0.6, duty: 0.5 }), 0.5),
      scale(seq(st, ['E6'], { dur: 0.6, dcy: 0.6, duty: 0.25 }), 0.4),
      scale(seq(st, ['G6'], { dur: 0.6, dcy: 0.6, duty: 0.125 }), 0.4),
      scale(seq(st, ['C4'], { kind: 'bass', dur: 0.6, dcy: 0.6 }), 0.7),
    );
    return concat(scale(up, 0.6), chord);
  },
  modem: (st) => {
    const tones = concat(scale(voice(st, 1200, 0.12, 'lead', null, 0.5), 0.4), scale(voice(st, 2100, 0.12, 'lead', null, 0.5), 0.4));
    return concat(tones, mix(scale(voice(st, 4000, 0.35, 'noise'), 0.35), scale(sweep(st, 900, 2400, 0.35, { duty: 0.5 }), 0.25)));
  },
  winopen: (st) => scale(sweep(st, 500, 1500, 0.08, { duty: 0.25, dcy: 0.1 }), 0.6),
  winclose: (st) => scale(sweep(st, 1500, 500, 0.08, { duty: 0.25, dcy: 0.1 }), 0.6),
  notify: (st) => seq(st, ['A6', 'D7'], { dur: 0.09, dcy: 0.15, duty: 0.25, gap: 0.03 }),
};
export const APPROVED_SOUNDS = Object.keys(APPROVED);

// Sounds without an approved chip version: the classic tones' notes on the same chip.
// A sine becomes a 25% pulse, square and sawtooth a 50% pulse, a triangle the chip's bass
// voice; a pitch glide becomes a stepped sweep. Each part keeps its start, length and gain.
export function chipFromClassic(st, parts) {
  const layers = parts.map((p) => {
    const dur = p.dur || 0.08;
    const duty = p.type === 'square' || p.type === 'sawtooth' ? 0.5 : 0.25;
    const kind = p.type === 'triangle' ? 'bass' : 'lead';
    const dcy = dur / 3;
    const s = p.to && p.to !== p.freq ? sweep(st, p.freq, p.to, dur, { kind, duty, dcy }) : voice(st, p.freq, dur, kind, dcy, duty);
    return pad(scale(s, (p.gain || 0.3) / 0.3), p.start || 0);
  });
  return mix(...layers);
}

function post(st, x) {
  if (st === 'handheld') {
    const y = new Float64Array(x.length);
    const a = Math.exp((-2 * Math.PI * 7000) / SR);
    let p = 0;
    for (let i = 0; i < x.length; i++) {
      const v = rint(x[i - (i % 2)] * 7) / 7; // 22 kHz sample-and-hold, then 4-bit crush
      p = (1 - a) * v + a * p; // 7 kHz one-pole low-pass
      y[i] = p;
    }
    return y;
  }
  if (st === 'bit16') {
    const d = len(0.09);
    const y = new Float64Array(x.length + d * 3);
    y.set(x);
    for (const [k, g] of [[1, 0.3], [2, 0.12]]) for (let i = 0; i < x.length; i++) y[d * k + i] += x[i] * g;
    return y;
  }
  return x;
}

// Loudness of the loudest 100 ms, for matching a chip sound to the classic one it replaces.
export function loudness(x) {
  const w = Math.min(x.length, len(0.1));
  let sum = 0;
  let best = 0;
  for (let i = 0; i < x.length; i++) {
    sum += x[i] * x[i];
    if (i >= w) sum -= x[i - w] * x[i - w];
    if (i >= w - 1) best = Math.max(best, sum);
  }
  return Math.sqrt(best / Math.max(1, w));
}

// Renders one sound in one style, peak-normalized to 1 (levels are set by the caller).
export function renderChip(st, name, classicParts = null) {
  let x;
  if (APPROVED[name]) x = APPROVED[name](st);
  else if (classicParts) x = chipFromClassic(st, classicParts);
  else return null;
  x = post(st, x);
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const out = new Float32Array(x.length);
  if (peak > 0) for (let i = 0; i < x.length; i++) out[i] = x[i] / peak;
  return out;
}

// Today's tone sounds (sound.js tone()) rendered offline, only to measure their loudness:
// an oscillator with an exponential pitch glide and an 8 ms exponential attack, then an
// exponential fall to silence at the end of each part.
export function renderClassic(parts) {
  const end = Math.max(...parts.map((p) => (p.start || 0) + (p.dur || 0.08)));
  const out = new Float64Array(len(end + 0.02));
  for (const p of parts) {
    const dur = p.dur || 0.08;
    const gain = p.gain ?? 0.3;
    const to = p.to || p.freq;
    const n = len(dur);
    const s0 = len(p.start || 0);
    let ph = 0;
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      const tt = i / SR;
      ph += (p.freq * Math.pow(to / p.freq, tt / dur)) / SR;
      const c = frac(ph);
      const w = p.type === 'square' ? (c < 0.5 ? 1 : -1) : p.type === 'triangle' ? 4 * Math.abs(c - 0.5) - 1 : p.type === 'sawtooth' ? 2 * c - 1 : Math.sin(2 * Math.PI * c);
      const a = tt < 0.008 ? 0.0001 * Math.pow(gain / 0.0001, tt / 0.008) : gain * Math.pow(0.0001 / gain, (tt - 0.008) / (dur - 0.008));
      out[s0 + i] += w * a;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// The tone sounds (played by sound.js for the 'original' style and the sound packs), and the
// level each chip sound gets.

// Each part: one oscillator tone with a quick attack and decay.
export const TONE_SOUNDS = {
  // Biscuit: a short meow when she arrives and a low purr when petted.
  meow: [{ freq: 620, to: 980, dur: 0.14, gain: 0.16 }, { freq: 980, to: 560, start: 0.13, dur: 0.26, gain: 0.16 }],
  purr: [{ freq: 110, to: 95, dur: 0.35, type: 'triangle', gain: 0.14 }, { freq: 95, to: 112, start: 0.32, dur: 0.35, type: 'triangle', gain: 0.12 }],
  click: [{ freq: 620, to: 520, dur: 0.05, type: 'triangle', gain: 0.25 }],
  buy: [{ freq: 520, dur: 0.07, type: 'square', gain: 0.12 }, { freq: 780, start: 0.07, dur: 0.1, type: 'square', gain: 0.12 }],
  upgrade: [{ freq: 523, dur: 0.08, gain: 0.25 }, { freq: 659, start: 0.08, dur: 0.08, gain: 0.25 }, { freq: 784, start: 0.16, dur: 0.16, gain: 0.25 }],
  unlock: [{ freq: 659, dur: 0.12, type: 'triangle', gain: 0.3 }, { freq: 988, start: 0.1, dur: 0.25, type: 'triangle', gain: 0.3 }],
  notify: [{ freq: 880, dur: 0.12, gain: 0.2 }, { freq: 1175, start: 0.09, dur: 0.18, gain: 0.18 }],
  error: [{ freq: 220, dur: 0.18, type: 'square', gain: 0.12 }],
  fix: [{ freq: 900, to: 1300, dur: 0.05, type: 'triangle', gain: 0.18 }],
  delete: [{ freq: 400, to: 140, dur: 0.16, type: 'sawtooth', gain: 0.1 }],
  reinstall: [{ freq: 196, to: 784, dur: 0.9, type: 'triangle', gain: 0.25 }],
  // The opening's little moments: a Lucky Packet arriving, a full byte of clicks, the first
  // copy of a program (a jingle for Media Player, a dial-up handshake for Web Crawler), and
  // a fanfare for the 1 KB/s milestone.
  packet: [{ freq: 1568, dur: 0.06, gain: 0.12 }, { freq: 2093, start: 0.07, dur: 0.06, gain: 0.1 }, { freq: 2637, start: 0.14, dur: 0.12, gain: 0.08 }],
  byte: [523, 659, 784, 1047].map((f, i) => ({ freq: f, start: i * 0.05, dur: 0.07, type: 'square', gain: 0.07 })),
  firstcopy: [{ freq: 660, dur: 0.07, type: 'square', gain: 0.12 }, { freq: 880, start: 0.07, dur: 0.07, type: 'square', gain: 0.12 }, { freq: 1320, start: 0.14, dur: 0.16, type: 'triangle', gain: 0.18 }],
  jingle: [392, 494, 587, 494, 659].map((f, i) => ({ freq: f, start: i * 0.16, dur: 0.18, type: 'sine', gain: 0.16 })),
  modem: [
    { freq: 1270, dur: 0.25, type: 'sine', gain: 0.08 }, { freq: 2100, start: 0.27, dur: 0.2, type: 'sine', gain: 0.08 },
    { freq: 980, to: 1650, start: 0.5, dur: 0.35, type: 'sawtooth', gain: 0.04 }, { freq: 2400, to: 1200, start: 0.9, dur: 0.4, type: 'square', gain: 0.03 },
    { freq: 1800, start: 1.35, dur: 0.3, type: 'triangle', gain: 0.05 },
  ],
  fanfare: [523, 659, 784, 1047, 784, 1047].map((f, i) => ({ freq: f, start: [0, 0.1, 0.2, 0.3, 0.5, 0.62][i], dur: i === 5 ? 0.5 : 0.12, type: 'triangle', gain: 0.22 })),
};

// New sounds with no tone version: the OS Upgrade uses the reinstall sweep, and window open
// and close are silent outside the chip styles.
export const CLASSIC_ALIAS = { osupgrade: 'reinstall' };

// Each chip sound is set to the loudness of the tone sound it replaces (pulse waves sound
// brighter, so a little under it). The click plays constantly, so window sounds sit under
// the click.
const CHIP_TRIM = 0.8;
const LEVEL_LIKE = { winopen: 'click', winclose: 'click' };

// A chip sound in one style: { data (peak 1), level (gain before the player's volume) }.
export function chipVoice(st, name) {
  const classic = TONE_SOUNDS[name] || TONE_SOUNDS[CLASSIC_ALIAS[name]];
  const data = renderChip(st, name, classic);
  if (!data) return null;
  const ref = TONE_SOUNDS[LEVEL_LIKE[name]] || classic;
  const target = ref ? loudness(renderClassic(ref)) * (LEVEL_LIKE[name] ? 0.7 : 1) : 0.1;
  const level = Math.min(0.9, (target / Math.max(1e-6, loudness(data))) * CHIP_TRIM);
  return { data, level };
}
