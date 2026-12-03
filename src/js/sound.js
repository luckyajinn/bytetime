// Sound effects, synthesized with Web Audio at play time. No audio files are used.
// On the chip music styles the effects play on the same chip (chipsfx.js); the 'original'
// style and the Soft and Chiptune sound packs keep the tone sounds below.
import { prefs } from './prefs.js';
import { CHIP_STYLES, SR, renderChip, renderClassic, loudness } from './chipsfx.js';

let ctx = null;
let bus = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Three channels, each with its own volume, into one master: effects, music, ambience.
// Effects keep their own per-sound volume (below); music and ambience use the bus gains.
export function audioBus() {
  const ac = audio();
  if (!ac) return null;
  if (!bus) {
    const master = ac.createGain();
    master.connect(ac.destination);
    const music = ac.createGain();
    const ambience = ac.createGain();
    music.connect(master);
    ambience.connect(master);
    bus = { ctx: ac, master, music, ambience };
    updateBus();
  }
  return bus;
}

// Call when sound prefs change. Ramps avoid clicks.
export function updateBus() {
  if (!bus) return;
  const t = bus.ctx.currentTime;
  const on = prefs.sound.muted ? 0 : prefs.sound.master / 100;
  bus.master.gain.setTargetAtTime(on, t, 0.05);
  bus.music.gain.setTargetAtTime((prefs.sound.music ?? 60) / 100, t, 0.05);
  bus.ambience.gain.setTargetAtTime((prefs.sound.ambience ?? 40) / 100, t, 0.05);
}

function volume() {
  if (prefs.sound.muted) return 0;
  return (prefs.sound.master / 100) * (prefs.sound.effects / 100);
}

// One tone with a quick attack and decay.
function tone(ac, { freq, to = freq, start = 0, dur = 0.08, type = 'sine', gain = 0.3 }) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain * volume(), t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const SOUNDS = {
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

// Sound packs reshape the same effects: soft is rounder and lower, chiptune is square and higher.
let pack = 'classic';
export function setSoundPack(name) {
  pack = name;
}

function shape(p) {
  if (pack === 'soft') return { ...p, type: 'sine', freq: p.freq * 0.75, to: (p.to || p.freq) * 0.75, gain: (p.gain || 0.3) * 0.8, dur: (p.dur || 0.08) * 1.4 };
  if (pack === 'chiptune') return { ...p, type: 'square', freq: p.freq * 1.5, to: (p.to || p.freq) * 1.5, gain: (p.gain || 0.3) * 0.45 };
  return p;
}

// New sounds with no tone version: the OS Upgrade uses the reinstall sweep, and window open
// and close are silent outside the chip styles.
const CLASSIC_ALIAS = { osupgrade: 'reinstall' };

// Which chip the effects use: main.js passes a function that returns the current music style.
let styleOf = () => 'original';
export function setSfxStyle(fn) {
  styleOf = typeof fn === 'function' ? fn : () => fn;
}
function sfxStyle() {
  if (pack !== 'classic') return 'original'; // a bought sound pack wins
  try {
    const st = styleOf();
    return CHIP_STYLES.includes(st) ? st : 'original';
  } catch {
    return 'original';
  }
}

// Chip buffers are made the first time each sound plays in a style. Each one is set to the
// loudness of the tone sound it replaces (pulse waves sound brighter, so a little under it).
// The click plays constantly, so window sounds sit at the click's level.
const CHIP_TRIM = 0.8;
const LEVEL_LIKE = { winopen: 'click', winclose: 'click' };
const chipCache = new Map();
function chipSound(ac, st, name) {
  const key = `${st}|${name}`;
  if (chipCache.has(key)) return chipCache.get(key);
  let entry = null;
  const classic = SOUNDS[name] || SOUNDS[CLASSIC_ALIAS[name]];
  const data = renderChip(st, name, classic);
  if (data) {
    const ref = SOUNDS[LEVEL_LIKE[name]] || classic;
    const target = ref ? loudness(renderClassic(ref)) * (LEVEL_LIKE[name] ? 0.7 : 1) : 0.1;
    const level = Math.min(0.9, (target / Math.max(1e-6, loudness(data))) * CHIP_TRIM);
    const buffer = ac.createBuffer(1, data.length, SR);
    buffer.copyToChannel(data, 0);
    entry = { buffer, level };
  }
  chipCache.set(key, entry);
  return entry;
}

// For tests: the last sound played and how.
let last = null;
export function lastSound() {
  return last;
}

export function play(name) {
  if (volume() <= 0) return;
  const ac = audio();
  if (!ac) return;
  const st = sfxStyle();
  if (st !== 'original') {
    const chip = chipSound(ac, st, name);
    if (chip) {
      const src = ac.createBufferSource();
      src.buffer = chip.buffer;
      const amp = ac.createGain();
      amp.gain.value = chip.level * volume();
      src.connect(amp).connect(ac.destination);
      src.start();
      last = { name, style: st, level: chip.level, seconds: chip.buffer.duration };
      return;
    }
  }
  const parts = SOUNDS[name] || SOUNDS[CLASSIC_ALIAS[name]];
  if (!parts) return;
  for (const p of parts) tone(ac, shape(p));
  last = { name, style: 'original', pack };
}
