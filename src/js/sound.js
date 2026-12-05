// Sound effects, synthesized with Web Audio at play time. No audio files are used.
// On the chip music styles the effects play on the same chip (chipsfx.js); the 'original'
// style and the Soft and Chiptune sound packs keep the tone sounds below.
import { prefs } from './prefs.js';
import { CHIP_STYLES, SR, TONE_SOUNDS, CLASSIC_ALIAS, chipVoice } from './chipsfx.js';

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

const SOUNDS = TONE_SOUNDS;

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

// Chip buffers are made the first time each sound plays in a style (chipVoice sets the level).
const chipCache = new Map();
function chipSound(ac, st, name) {
  const key = `${st}|${name}`;
  if (chipCache.has(key)) return chipCache.get(key);
  let entry = null;
  const v = chipVoice(st, name);
  if (v) {
    const buffer = ac.createBuffer(1, v.data.length, SR);
    buffer.copyToChannel(v.data, 0);
    entry = { buffer, level: v.level };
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
  const st = sfxStyle();
  // The trailer recorder listens here to put the same sounds in the video.
  if (typeof window !== 'undefined' && typeof window.__sfxHook === 'function') {
    try {
      window.__sfxHook(name, st);
    } catch {}
  }
  if (volume() <= 0) return;
  const ac = audio();
  if (!ac) return;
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
