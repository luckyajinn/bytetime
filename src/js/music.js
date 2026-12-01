// ByteTime OS music: ten original background tracks and a small Web Audio engine.
// Everything is synthesized while it plays. There are no audio files.
//
// How it works:
// - Each track is written as compact data: chord symbols per bar, melodies as note names
//   with lengths in steps, and one-bar patterns for bass, arpeggios, chord stabs and drums.
// - compile() turns a track into a flat, time-sorted list of note events (in seconds).
// - The player runs a lookahead scheduler: every 25 ms it schedules the notes that start
//   in the next 0.15 s on ctx.currentTime. With an OfflineAudioContext it schedules the
//   whole render at once, which is how the tests and the WAV export render audio.
// - Voices are short-lived oscillator graphs with gain envelopes. Every voice stops itself
//   and disconnects its nodes when it ends.
//
// Signal path: voices -> part channel (volume, pan, delay send) -> playback gain (fades)
//   -> music input gain -> analyser -> destination.

// ---------------------------------------------------------------------------------------
// Music theory helpers

const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function pitchClass(name) {
  const base = NOTE_PC[name[0]];
  const acc = name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0;
  return (base + acc + 12) % 12;
}

// 'C4' is 60, 'F#3' is 54, 'Bb4' is 70, 'Fb5' is 76.
function noteToMidi(s) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) return null;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return NOTE_PC[m[1]] + acc + 12 * (Number(m[3]) + 1);
}

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Chord qualities as semitone intervals above the root.
const CHORD_Q = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
  7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 9: [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6], m7b5: [0, 3, 6, 10],
};

const MODES = {
  ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygdom: [0, 1, 4, 5, 7, 8, 10], majpent: [0, 2, 4, 7, 9],
};

function parseChord(name) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name);
  if (!m || !CHORD_Q[m[2]]) throw new Error(`music: unknown chord ${name}`);
  const root = pitchClass(m[1]);
  return { name, root, iv: CHORD_Q[m[2]], bass: m[3] ? pitchClass(m[3]) : root };
}

// The lowest MIDI note at or above `low` with this pitch class.
function wrapUp(pc, low) {
  return low + ((((pc - low) % 12) + 12) % 12);
}

// Chord tones placed in the octave starting at `low`, sorted upward.
function voicing(ch, low) {
  return ch.iv.map((i) => wrapUp((ch.root + i) % 12, low)).sort((a, b) => a - b);
}

// Move a note by `deg` steps of the scale (used for harmony lines in thirds and so on).
function scaleShift(m, deg, scale) {
  const { root, steps } = scale;
  const n = steps.length;
  const rel = m - root;
  const oct = Math.floor(rel / 12);
  const r = rel - oct * 12;
  let i = 0;
  for (let k = 0; k < n; k++) if (steps[k] <= r) i = k;
  const ni = i + deg;
  const o2 = oct + Math.floor(ni / n);
  return root + o2 * 12 + steps[((ni % n) + n) % n];
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------
// Instruments. Each part of a track names a voice and its settings.
// Roles: melody (note string), chords (1, 'hold' or a stab pattern), bass (pattern of
// R 5 3 7 O), arp (pattern of chord tone indexes), drum (pattern of X x o).

const DRUMS = new Set(['kick', 'snare', 'hat', 'shaker', 'rim', 'clap', 'brush', 'doum', 'tek']);

const pad = (o) => ({ role: 'chords', voice: 'pad', wave: 'sawtooth', low: 55, cutoff: 1000, detune: 7, attack: 0.8, release: 1.2, vol: 0.3, ...o });
const keys = (o) => ({ role: 'chords', voice: 'fm', ratio: 1, index: 1.4, idecay: 0.25, decay: 1.6, release: 0.3, low: 55, vol: 0.4, ...o });
const bass = (o) => ({ role: 'bass', voice: 'bass', wave: 'triangle', low: 36, cutoff: 700, vol: 0.6, ...o });
const pluck = (o) => ({ role: 'melody', voice: 'pluck', wave: 'triangle', detune: 0, cutoff: 3000, cutoffEnd: 900, fdecay: 0.12, decay: 0.45, release: 0.1, vol: 0.45, ...o });
const bell = (o) => ({ role: 'melody', voice: 'fm', ratio: 3, index: 1.1, idecay: 0.2, decay: 0.9, release: 0.35, vol: 0.35, ...o });
const mallet = (o) => ({ role: 'melody', voice: 'mallet', partial: 4, decay: 0.3, vol: 0.35, ...o });
const chip = (o) => ({ role: 'melody', voice: 'chip', duty: 0.25, cutoff: 2800, sus: 0.45, release: 0.05, vib: 9, vol: 0.28, ...o });
const flute = (o) => ({ role: 'melody', voice: 'flute', attack: 0.07, release: 0.18, vib: 10, breath: 0.05, vol: 0.35, ...o });
const soft = (o) => ({ role: 'melody', voice: 'soft', cutoff: 1400, attack: 0.03, release: 0.2, vib: 8, vol: 0.35, ...o });
const drum = (voice, vol, o) => ({ role: 'drum', voice, vol, ...o });

// ---------------------------------------------------------------------------------------
// The ten tracks. Melodies are written one bar at a time between bars ('|').
// Note lengths are in steps (`step` beats each); a note without a length is one step.

const DEFS = [
  {
    id: 'apricot', title: 'Apricot Morning', os: 0, bpm: 96, beats: 4, step: 0.5, meter: '4/4',
    key: 'D major', scale: ['D', 'ionian'], level: 1.1,
    mood: 'Bright and hopeful, like the first sun on the desktop.',
    delay: { beats: 0.75, fb: 0.3, mix: 0.28 },
    inst: {
      lead: pluck({ detune: 5, cutoff: 3200, cutoffEnd: 1100, decay: 0.55, vol: 0.5, pan: 0.1, send: 0.25 }),
      counter: bell({ ratio: 2, index: 0.9, decay: 0.8, vol: 0.2, pan: -0.25, send: 0.35 }),
      pad: pad({ low: 57, cutoff: 950, vol: 0.28, send: 0.15 }),
      arp: mallet({ role: 'arp', low: 62, decay: 0.22, vol: 0.22, pan: -0.2, send: 0.3 }),
      bass: bass({ low: 38, vol: 0.55 }),
      kick: drum('kick', 0.5), snare: drum('snare', 0.2), hat: drum('hat', 0.15),
    },
    sections: {
      intro: {
        chords: 'Dadd9 | Gmaj7 | Bm7 | Asus4:2 A:2', vel: 0.9,
        pad: 1, arp: '0.1.2.3.|0.1.2.3.|0.1.2.3.|3.2.1.0.',
        kick: '........|........|x.......|x...x...', hat: '........|........|.x.x.x.x|.x.x.x.x',
      },
      A: {
        chords: 'Dadd9 | F#m7 | Gmaj7 | Asus4:2 A:2 | Bm7 | F#m7 | Gmaj7 | A7sus4:2 A7:2',
        lead: 'r A4 D5 E5 F#5:3 A5 | E5:2 C#5:2 A4:4 | r B4 D5 F#5 G5:3 F#5 | E5:3 D5 C#5:4 | r F#5 A5 B5 A5:2 F#5:2 | E5:2 F#5 E5 C#5:4 | B4:2 D5:2 E5:2 F#5:2 | E5:6 r:2',
        pad: 1, arp: '..0..1..', bass: 'R..R..5.',
        kick: 'x...x...', snare: '..x...x.', hat: '.x.x.x.x', fill: { snare: '..x...xo' },
      },
      A2: {
        like: 'A',
        lead: 'r A4 D5 E5 F#5:3 A5 | E5:2 C#5:2 A4:4 | r B4 D5 F#5 G5:3 F#5 | E5:3 D5 C#5:4 | r F#5 A5 B5 A5:2 F#5:2 | E5:2 F#5 E5 C#5:4 | B4:2 D5:2 G5:2 F#5 E5 | D5:6 r:2',
        counter: { from: 'lead', deg: -2 }, arp: '0.1.2.1.',
      },
      B: {
        chords: 'Gmaj7 | A6 | F#m7 | Bm7 | Em7 | F#m7 | Gmaj7 | Asus4:2 A:2',
        lead: 'D5:2 F#5:2 B5:4 | A5:3 F#5 E5:4 | C#5:2 E5:2 A5:2 B5:2 | A5:4 F#5:4 | G5:2 B5:2 D6:3 B5 | C#6:2 A5:2 E5:4 | F#5:2 G5:2 A5:2 B5:2 | A5:3 G5 E5:4',
        pad: 1, arp: '0.1.2.3.', bass: 'R...5...',
        kick: 'x.....x.', snare: '....x...', hat: '.x.x.x.x', fill: { snare: '....x.xx' },
      },
      outro: {
        chords: 'Gmaj7 | A6 | Dadd9 | Dadd9', vel: 0.85,
        lead: 'B4:2 D5:2 E5:4 | C#5:2 E5:2 F#5:4 | A5:8 | r:8',
        pad: 1, arp: '0.1.2.3.|0.1.2.3.|0.1.2.3.|0.......', bass: 'R.......',
        kick: 'x.......|x.......|x.......|........',
      },
    },
    form: ['intro', 'A', 'A2', 'B', 'A2', 'outro'],
  },

  {
    id: 'baklava', title: 'Honey Layers', os: 1, bpm: 84, beats: 4, step: 0.5, meter: '4/4', swing: 0.06,
    key: 'B flat major', scale: ['Bb', 'ionian'], level: 0.72,
    mood: 'Warm and honeyed, slow layers of soft keys and a mellow horn.',
    delay: { beats: 0.5, fb: 0.25, mix: 0.22 },
    inst: {
      lead: soft({ cutoff: 1500, vol: 0.32, pan: 0.05, send: 0.25 }),
      counter: flute({ breath: 0.02, vib: 6, vol: 0.22, pan: -0.25, send: 0.3 }),
      keys: keys({ low: 55, vol: 0.4, pan: -0.15, send: 0.2 }),
      pad: pad({ wave: 'triangle', low: 58, cutoff: 900, attack: 1.0, vol: 0.3 }),
      bass: bass({ wave: 'sine', low: 34, cutoff: 600, vol: 0.7 }),
      kick: drum('kick', 0.45, { f1: 50 }), brush: drum('brush', 0.3), shaker: drum('shaker', 0.16), rim: drum('rim', 0.12),
    },
    sections: {
      intro: {
        chords: 'Bbmaj7 | Gm9 | Ebmaj9 | F7sus4', vel: 0.9,
        keys: 'x--x--x-', bass: '........|........|R-------|R-------', shaker: '.x.x.x.x',
      },
      A: {
        chords: 'Bbmaj7 | Dm7 | Ebmaj9 | F7sus4 | Gm7 | Ebmaj7 | Cm7 | F7sus4:2 F7:2',
        lead: 'D5:3 C5 Bb4:2 F4:2 | A4:2 C5:2 D5 F5:3 | G5:3 F5 D5:2 Bb4:2 | C5:6 r:2 | Bb4:2 D5:2 F5 G5:3 | Bb5:2 G5:2 F5:2 D5:2 | Eb5:3 D5 C5:2 Bb4:2 | C5:2 Eb5:2 A4:4',
        keys: 'x--x--x-', bass: 'R-.R5-.-',
        kick: 'x.....x.|x...x...', brush: '..x...x.', shaker: '.x.x.x.x', fill: { rim: '.....x.x' },
      },
      A2: { like: 'A', pad: 1, counter: { from: 'lead', deg: -2 } },
      B: {
        chords: 'Ebmaj7 | Dm7 | Cm7 | Bbmaj7 | Ebmaj7 | Am7b5:2 D7:2 | Gm7 | Cm7:2 F7:2',
        lead: 'Bb4 C5 D5 Eb5 G5:4 | F5:3 Eb5 D5:2 A4:2 | G4:2 Bb4:2 C5 Eb5:3 | D5:6 r:2 | G5:2 F5 Eb5 D5:2 Bb4:2 | C5:3 Eb5 F#5:3 D5 | G5:4 D5:2 Bb4:2 | C5:2 Eb5:2 A4:2 F4:2',
        pad: 1, keys: 'x---x---', bass: 'R--5-R-5',
        kick: 'x.......|x...x...', brush: '....x...', shaker: '.x.x.x.x', rim: '......x.',
      },
      outro: {
        chords: 'Ebmaj9 | F7sus4 | Bbmaj9 | Bbmaj9', vel: 0.85,
        lead: 'G5:4 F5:4 | C5:6 r:2 | D5:8 | r:8',
        keys: 'x--x--x-|x--x--x-|x-------|x-------', pad: 1, bass: 'R-------',
        shaker: '.x.x.x.x|.x.x.x.x|........|........',
      },
    },
    form: ['intro', 'A', 'A2', 'B', 'A2', 'outro'],
  },

  {
    id: 'churro', title: 'Churro Hop', os: 2, bpm: 112, beats: 4, step: 0.5, meter: '4/4', swing: 0.1,
    key: 'C Mixolydian', scale: ['C', 'mixolydian'], level: 1.1,
    mood: 'Playful and bouncy, a little shuffle with a toy-like lead.',
    delay: { beats: 0.75, fb: 0.22, mix: 0.18 },
    inst: {
      lead: chip({ duty: 0.25, cutoff: 2600, vol: 0.26, pan: 0.1, send: 0.2 }),
      counter: mallet({ decay: 0.25, vol: 0.28, pan: -0.3, send: 0.25 }),
      arp: mallet({ role: 'arp', low: 60, decay: 0.15, vol: 0.24, pan: -0.25, send: 0.2 }),
      keys: { role: 'chords', voice: 'pluck', wave: 'triangle', detune: 6, cutoff: 2200, cutoffEnd: 600, fdecay: 0.06, decay: 0.2, release: 0.06, low: 55, vol: 0.3, pan: 0.2 },
      bass: bass({ low: 36, cutoff: 900, vol: 0.6 }),
      kick: drum('kick', 0.55), clap: drum('clap', 0.2), hat: drum('hat', 0.14), rim: drum('rim', 0.16),
    },
    sections: {
      intro: {
        chords: 'C | Bb | F | C', vel: 0.9,
        bass: 'R.5.O.5.', keys: '..x...x.', arp: '0.2.1.2.|0.2.1.2.|0.2.1.2.|0.2.1.3.',
        kick: 'x...x...', hat: '.x.x.x.x', rim: '........|........|........|....x.xx',
      },
      A: {
        chords: 'C | Bb | F | C | Dm | Bb | F | Gm:2 C:2',
        lead: 'C5 r E5 G5 r E5 G5 A5 | Bb5:2 A5 G5 F5:2 D5:2 | C5 r F5 A5 r G5 F5 E5 | G5:3 E5 C5:2 r:2 | D5 r F5 A5 r F5 A5 C6 | Bb5:2 A5 G5 F5 G5 F5 D5 | C5 D5 F5 G5 A5:2 G5 F5 | G5:2 Bb5 A5 G5:2 r:2',
        bass: 'R.5.O.5.', keys: '..x...x.',
        kick: 'x...x...', clap: '..x...x.', hat: '.x.x.x.x', fill: { rim: '....x.xx' },
      },
      A2: { like: 'A', counter: { from: 'lead', deg: -2 }, arp: '0...2...' },
      B: {
        chords: 'F | C | Dm | Am | Bb | F | Gm | Bb:2 C:2',
        lead: 'A5:3 G5 F5:2 C5:2 | E5:3 D5 C5:2 G4:2 | F5:2 E5 D5 A5:2 F5:2 | E5:6 r:2 | D5 F5 Bb5:2 A5 F5 D5:2 | C5 F5 A5:2 G5 F5 C5:2 | Bb4 D5 G5:2 F5 D5 Bb4:2 | D5:2 F5:2 E5:2 G5:2',
        arp: '0.1.2.1.', keys: '.x.x.x.x', bass: 'R...5...',
        kick: 'x.......|x...x...', clap: '..x...x.', hat: '.x.x.x.x', fill: { rim: '..x.x.xx' },
      },
      outro: {
        chords: 'F | Bb:2 C:2 | C | C', vel: 0.85,
        lead: 'A5:2 G5:2 F5:2 C5:2 | D5:2 F5:2 E5:2 G5:2 | C5 r E5 G5 C6:2 r:2 | r:8',
        bass: 'R.5.R.5.|R.5.R.5.|R.......|........', keys: '..x...x.|..x...x.|x.......|........',
        kick: 'x...x...|x...x...|x.......|........', hat: '.x.x.x.x|.x.x.x.x|........|........',
      },
    },
    form: ['intro', 'A', 'B', 'A2', 'B', 'A2', 'outro'],
  },

  {
    id: 'dango', title: 'Pastel Dango', os: 3, bpm: 80, beats: 4, step: 0.5, meter: '4/4',
    key: 'E major pentatonic', scale: ['E', 'ionian'], level: 1.1,
    mood: 'Calm and pastel, soft kalimba and a breathy flute in a quiet garden.',
    delay: { beats: 1, fb: 0.33, mix: 0.3 },
    inst: {
      kal: mallet({ partial: 5.4, decay: 0.5, vol: 0.42, pan: 0.05, send: 0.35 }),
      flute: flute({ vol: 0.3, pan: -0.05, send: 0.3 }),
      arp: mallet({ role: 'arp', low: 64, decay: 0.3, vol: 0.2, pan: 0.3, send: 0.3 }),
      pad: pad({ wave: 'triangle', low: 56, cutoff: 1400, attack: 1.2, release: 1.5, vol: 0.32 }),
      bass: bass({ wave: 'sine', low: 40, cutoff: 500, vol: 0.55 }),
      kick: drum('kick', 0.32), rim: drum('rim', 0.12), shaker: drum('shaker', 0.14),
    },
    sections: {
      intro: {
        chords: 'Eadd9 | Aadd9 | Eadd9 | Bsus4', vel: 0.9,
        pad: 1, arp: '0..1..2.', shaker: '........|........|..x...x.|..x...x.',
      },
      A: {
        chords: 'Eadd9 | C#m7 | Aadd9 | Bsus4 | Eadd9 | G#m7 | Aadd9:2 Bsus4:2 | Eadd9',
        kal: 'B4 C#5 E5:2 F#5:2 E5:2 | G#5:3 E5 C#5:4 | B4 C#5 E5:2 B5:2 G#5:2 | F#5:6 r:2 | G#5 F#5 E5:2 C#5:2 B4:2 | B4:2 C#5 B4 G#4:4 | C#5:2 E5:2 F#5:2 B5:2 | E5:6 r:2',
        pad: 1, arp: '0..1..2.', bass: 'R.......|R...5...',
        kick: 'x.......', rim: '....x...', shaker: '..x...x.',
      },
      B: {
        chords: 'Aadd9 | E/G# | F#m7 | Bsus4 | C#m7 | G#m7 | Aadd9 | Bsus4',
        flute: 'C#5:4 E5:4 | B4:6 G#4:2 | F#5:3 E5 C#5:4 | B4:8 | E5:4 G#5:4 | F#5:6 E5:2 | C#5:3 B4 C#5:2 E5:2 | F#5:6 r:2',
        pad: 1, arp: '0.1.2.3.', bass: 'R...R...',
        kick: 'x.......', shaker: '.x.x.x.x',
      },
      C: {
        chords: 'C#m7 | Aadd9 | C#m7 | Bsus4', vel: 0.9,
        pad: 1, arp: '01232101', bass: 'R.......', shaker: '..x...x.',
      },
      A2: { like: 'A', flute: { from: 'kal', oct: -1 } },
      outro: {
        chords: 'Aadd9 | Bsus4 | Eadd9 | Eadd9', vel: 0.85,
        kal: 'C#5:2 B4:2 E5:4 | F#5:6 r:2 | G#5:2 F#5:2 E5:4 | r:8',
        pad: 1, arp: '0..1..2.|0..1..2.|0..1..2.|0.......', bass: 'R.......',
      },
    },
    form: ['intro', 'A', 'B', 'C', 'A2', 'outro'],
  },

  {
    id: 'fudge', title: 'Melted Fudge', os: 4, bpm: 72, beats: 4, step: 0.5, meter: '4/4',
    key: 'C Dorian', scale: ['C', 'dorian'], level: 0.7,
    mood: 'Slow and rich, deep bass, electric piano and lazy half-time drums.',
    delay: { beats: 0.75, fb: 0.3, mix: 0.24 },
    inst: {
      lead: soft({ cutoff: 1200, vol: 0.32, pan: 0.1, send: 0.3 }),
      counter: bell({ ratio: 1, index: 0.8, idecay: 0.4, decay: 1.4, vol: 0.2, pan: -0.25, send: 0.3 }),
      keys: keys({ low: 55, index: 1.8, vol: 0.42, pan: -0.1, send: 0.2 }),
      pad: pad({ low: 52, cutoff: 800, attack: 1.0, release: 1.5, vol: 0.26 }),
      bass: bass({ wave: 'sine', low: 36, cutoff: 450, vol: 0.75 }),
      kick: drum('kick', 0.5, { decay: 0.15 }), snare: drum('snare', 0.18, { tone: 1500 }), hat: drum('hat', 0.11),
    },
    sections: {
      intro: {
        chords: 'Cm9 | F9 | Cm9 | F9', vel: 0.9,
        keys: 'x-----x-|x---x---', pad: 1, bass: 'R-------|R---5---',
        kick: '........|........|x.......|x.....x.', hat: '........|........|..x...x.|..x...x.',
      },
      A: {
        chords: 'Cm9 | F9 | Ebmaj7 | Dm7:2 G7sus4:2 | Cm9 | F9 | Abmaj7 | G7sus4:2 G7:2',
        lead: 'G4:2 Bb4:2 D5:3 C5 | Eb5:4 C5:2 A4:2 | Bb4:2 D5:2 G5:4 | F5:2 D5:2 C5:2 D5:2 | Eb5:3 D5 C5:2 G4:2 | A4:2 C5:2 Eb5:2 G5:2 | G5:3 Eb5 C5:4 | D5:4 B4:4',
        keys: 'x---.x--', pad: 1, bass: 'R---.R5-',
        kick: 'x.....x.', snare: '....x...', hat: 'x.o.x.o.x.o.x.o.', fill: { snare: '....x..o' },
      },
      A2: { like: 'A', counter: { from: 'lead', deg: -2 } },
      B: {
        chords: 'Abmaj7 | Gm7 | Fm9 | Bb9 | Ebmaj9 | Abmaj7 | Dm7b5 | G7sus4:2 G7:2',
        lead: 'C5:2 Eb5:2 G5:3 F5 | F5:2 D5:2 Bb4:4 | Ab4:2 C5:2 Eb5:2 G5:2 | F5:3 D5 C5:4 | Bb4:2 D5:2 F5:2 G5:2 | Eb5:3 C5 G5:4 | Ab5:3 F5 D5:4 | C5:4 B4:4',
        pad: 1, keys: 'x-------', bass: 'R---5---',
        kick: 'x.......|x.....x.', snare: '....x...', hat: '..x...x.',
      },
      outro: {
        chords: 'Abmaj7 | G7sus4 | Cm9 | Cm9', vel: 0.85,
        lead: 'G5:3 Eb5 C5:4 | D5:6 r:2 | Eb5:4 D5:4 | C5:8',
        keys: 'x-------', pad: 1, bass: 'R-------',
        kick: 'x.......|x.......|x.......|........',
      },
    },
    form: ['intro', 'A', 'B', 'A2', 'outro'],
  },

  {
    id: 'gelato', title: 'Gelato Breeze', os: 5, bpm: 104, beats: 4, step: 0.5, meter: '4/4',
    key: 'F Lydian', scale: ['F', 'lydian'], level: 1.0,
    mood: 'Light and cool, glassy bells floating over an airy Lydian pad.',
    delay: { beats: 0.75, fb: 0.35, mix: 0.3 },
    inst: {
      bell: bell({ ratio: 3, index: 1.0, decay: 0.9, vol: 0.34, pan: 0.15, send: 0.4 }),
      lead2: flute({ breath: 0, vib: 7, vol: 0.3, pan: -0.1, send: 0.35 }),
      arp: mallet({ role: 'arp', low: 65, partial: 3, decay: 0.14, vol: 0.18, pan: -0.3, send: 0.4 }),
      pad: pad({ wave: 'triangle', low: 57, cutoff: 1800, attack: 1.0, vol: 0.28, sweep: { freq: 1400, rate: 0.1, depth: 500 } }),
      bass: bass({ wave: 'sine', low: 41, cutoff: 600, vol: 0.55 }),
      kick: drum('kick', 0.42), hat: drum('hat', 0.13), shaker: drum('shaker', 0.13), rim: drum('rim', 0.1),
    },
    sections: {
      intro: {
        chords: 'Fmaj7 | G/F | Fmaj7 | G/F', vel: 0.9,
        pad: 1, arp: '0.21.3.2', shaker: '........|........|.x.x.x.x|.x.x.x.x',
      },
      A: {
        chords: 'Fmaj7 | G/F | Fmaj7 | G/F | Dm7 | Em7 | Fmaj7 | Gsus2:2 G:2',
        bell: 'C5 E5 A5:2 G5 E5 C5:2 | B4 D5 G5:2 A5 B5 G5:2 | A5:2 E5:2 C6:3 A5 | B5:4 G5:2 D5:2 | F5 A5 C6:2 A5 F5 D5:2 | E5 G5 B5:2 A5 G5 E5:2 | A5:2 G5:2 E5:2 C5:2 | D5:4 B4:4',
        pad: 1, arp: '0.21.3.2', bass: 'R...R.5.',
        kick: 'x.....x.|x.......', hat: '.x.x.x.x', rim: '....x...',
      },
      A2: { like: 'A', lead2: { from: 'bell', deg: -2 } },
      B: {
        chords: 'Am7 | Em7 | Dm9 | Fmaj7 | Am7 | Em7 | Dm7 | G',
        lead2: 'C6:3 B5 A5:2 E5:2 | G5:3 A5 B5:4 | A5:3 G5 F5:2 E5:2 | E5:6 r:2 | A5:2 B5:2 C6:4 | B5:2 G5:2 E5:4 | F5:2 A5:2 D6:3 C6 | B5:6 r:2',
        pad: 1, arp: '0.2.1.3.', bass: 'R...5...',
        kick: 'x.......', shaker: '.x.x.x.x',
      },
      B2: { like: 'B', kick: null, shaker: '...x...x', vel: 0.9 },
      outro: {
        chords: 'Dm7 | G/F | Fmaj7 | Fmaj7', vel: 0.85,
        bell: 'F5 A5 C6:2 A5:4 | B5:4 G5:4 | A5:8 | r:8',
        pad: 1, arp: '0.21.3.2|0.21.3.2|0.21.3.2|0.......', bass: 'R.......',
      },
    },
    form: ['intro', 'A', 'B', 'A2', 'B2', 'A', 'outro'],
  },

  {
    id: 'halva', title: 'Golden Halva', os: 6, bpm: 90, beats: 4, step: 0.5, meter: '4/4',
    key: 'D Phrygian dominant', scale: ['D', 'phrygdom'], level: 1.15,
    mood: 'Exotic but gentle, a plucked lute and a breathy reed flute over a warm drone.',
    delay: { beats: 1.5, fb: 0.28, mix: 0.24 },
    inst: {
      flute: flute({ vib: 12, breath: 0.07, vol: 0.34, pan: 0.15, send: 0.35 }),
      oud: pluck({ wave: 'sawtooth', detune: 4, cutoff: 2200, cutoffEnd: 500, fdecay: 0.08, decay: 0.35, vol: 0.32, pan: -0.15, send: 0.25 }),
      qanun: pluck({ role: 'arp', low: 62, cutoff: 3000, cutoffEnd: 800, decay: 0.25, vol: 0.2, pan: 0.3, send: 0.3 }),
      drone: pad({ low: 50, cutoff: 600, attack: 2, release: 2, fixed: 'D5', vol: 0.26 }),
      pad: pad({ wave: 'triangle', low: 57, cutoff: 1000, vol: 0.2 }),
      bass: bass({ wave: 'sine', low: 38, cutoff: 500, vol: 0.5 }),
      doum: drum('doum', 0.5), tek: drum('tek', 0.22), shaker: drum('shaker', 0.11),
    },
    sections: {
      intro: {
        chords: 'D | D | Eb | D', vel: 0.9,
        drone: 'hold', qanun: '0.1.2.1.|0.1.2.1.|0.1.2.1.|0.......',
        doum: 'x.......|x.......|x...x...|x...x...', tek: '........|........|..x..x.x|..x..x.x',
      },
      A: {
        chords: 'D | Eb | D | Cm | Gm | Eb | D | D',
        flute: 'A4:2 Bb4 A4 G4 F#4 G4:2 | Bb4:3 C5 Bb4 G4 Eb4:2 | F#4:2 G4 A4 Bb4:2 A4:2 | G4 F#4 Eb4:2 D4:4 | D5:2 C5 Bb4 A4:2 G4:2 | Bb4:2 C5:2 Eb5:3 D5 | C5 Bb4 A4:2 G4 F#4 Eb4:2 | D4:6 r:2',
        drone: 'hold', pad: 1, bass: 'R.....R.',
        doum: 'x...x.x.', tek: '..x..x.x', fill: { tek: '..x.xxxx' },
      },
      B: {
        chords: 'Gm | Cm | D | D | Gm | Eb | Cm:2 D:2 | D',
        oud: 'G4 A4 Bb4 C5 D5:2 Bb4:2 | C5 D5 Eb5 D5 C5:2 G4:2 | F#4 G4 A4 Bb4 A4 G4 F#4 Eb4 | D4:2 F#4:2 A4:4 | Bb4 A4 G4 A4 Bb4:2 D5:2 | Eb5:2 D5 C5 Bb4:2 G4:2 | Eb5 D5 C5:2 A4 Bb4 F#4:2 | A4:2 F#4:2 D4:4',
        drone: 'hold', pad: 1, bass: 'R...5...', qanun: '....0.2.',
        doum: 'x...x.x.', tek: '..x..x.x', shaker: '.x.x.x.x',
      },
      A2: { like: 'A', oud: { from: 'flute' } },
      outro: {
        chords: 'Gm | Eb | D | D', vel: 0.85,
        flute: 'D5:2 C5 Bb4 A4:4 | G4:2 F#4:2 Eb4:4 | D4:8 | r:8',
        drone: 'hold', pad: 1, qanun: '0.1.2.1.|0.1.2.1.|0.......|........',
        doum: 'x.......|x.......|x.......|........',
      },
    },
    form: ['intro', 'A', 'B', 'A2', 'B', 'outro'],
  },

  {
    id: 'icedbun', title: 'Iced Bun Bakery', os: 7, bpm: 118, beats: 4, step: 0.5, meter: '4/4',
    key: 'A major', scale: ['A', 'ionian'], level: 1.2,
    mood: 'Cheerful and sugary, chiptune arpeggios and a sparkly glockenspiel.',
    delay: { beats: 0.5, fb: 0.22, mix: 0.18 },
    inst: {
      lead: chip({ duty: 0.25, cutoff: 3000, vol: 0.25, pan: 0.05, send: 0.2 }),
      bell: bell({ ratio: 3.5, index: 1.2, decay: 0.5, vol: 0.18, pan: 0.3, send: 0.3 }),
      arp: chip({ role: 'arp', duty: 0.125, low: 64, cutoff: 2400, sus: 0.25, vib: 0, vol: 0.14, pan: -0.3, send: 0.15 }),
      pad: pad({ low: 57, cutoff: 1300, attack: 0.3, release: 0.8, vol: 0.22 }),
      bass: bass({ low: 33, cutoff: 800, vol: 0.55 }),
      kick: drum('kick', 0.52), snare: drum('snare', 0.2), hat: drum('hat', 0.13), shaker: drum('shaker', 0.1),
    },
    sections: {
      intro: {
        chords: 'A | D | A | E', vel: 0.9,
        arp: '01210121', bass: 'R.O.R.O.', kick: 'x...x...',
        hat: '........|........|.x.x.x.x|.x.x.x.x', snare: '........|........|........|..x...xx',
      },
      A: {
        chords: 'A | E | F#m | D | Bm | E | A:2 F#m:2 | Bm7:2 E7:2',
        lead: 'E5 A5 C#6 B5 A5:2 E5:2 | G#5:2 F#5 E5 B4:2 E5:2 | F#5 A5 C#6:2 B5 A5 F#5:2 | A5:3 F#5 D5:2 r:2 | D5 F#5 B5:2 A5 F#5 D5:2 | E5 G#5 B5:2 C#6 B5 G#5:2 | A5:2 C#6:2 B5 A5 F#5:2 | D5:2 F#5:2 G#5:2 B5:2',
        pad: 1, bass: 'R.O.R.O.',
        kick: 'x...x...', snare: '..x...x.', hat: '.x.x.x.x', fill: { snare: '..x...xx' },
      },
      A2: { like: 'A', arp: '01210121', bell: { from: 'lead', deg: -2 } },
      B: {
        chords: 'D | E | C#m7 | F#m7 | Bm7 | E | Dmaj7:2 C#m7:2 | Bm7:2 E:2',
        lead: 'F#5:3 E5 D5:2 A4:2 | G#4:2 B4:2 E5:3 F#5 | G#5:3 E5 C#5:2 E5:2 | A5:4 F#5:2 E5:2 | D5 E5 F#5 A5 B5:2 A5:2 | G#5:2 E5:2 B4:4 | F#5:2 A5:2 G#5:2 E5:2 | F#5:2 D5:2 E5:2 G#5:2',
        bell: { from: 'lead', deg: 2 }, pad: 1, arp: '01210121', bass: 'R.5.R.5.',
        kick: 'x...x...', snare: '..x...x.', hat: '.x.x.x.x', shaker: '.o.o.o.o.o.o.o.o',
      },
      C: {
        chords: 'F#m7 | D | Bm7 | E', vel: 0.9,
        bell: 'C#6:2 A5:2 F#5:4 | D5:2 F#5:2 A5:4 | B5:2 A5:2 F#5:2 D5:2 | E5:4 G#5:4',
        pad: 1, arp: '0.1.2.1.', bass: 'R.......', shaker: '.o.o.o.o.o.o.o.o',
      },
      outro: {
        chords: 'D | E | A | A', vel: 0.85,
        lead: 'F#5:2 A5:2 D6:4 | B5:2 G#5:2 E5:4 | A5 r E5 r A5:4 | r:8',
        pad: 1, arp: '01210121|01210121|0.......|........', bass: 'R.O.R.O.|R.O.R.O.|R.......|........',
        kick: 'x...x...|x...x...|x.......|........', snare: '..x...x.|..x...xx|........|........',
        hat: '.x.x.x.x|.x.x.x.x|........|........',
      },
    },
    form: ['intro', 'A', 'B', 'A2', 'C', 'B', 'A2', 'outro'],
  },

  {
    id: 'jalebi', title: 'Jalebi Spiral', os: 8, bpm: 76, beats: 4, step: 1 / 3, meter: '12/8',
    key: 'E minor (Aeolian)', scale: ['E', 'aeolian'], level: 1.0,
    mood: 'Swirling and sweet, rolling triplet arpeggios that curl around each other.',
    delay: { beats: 2 / 3, fb: 0.3, mix: 0.24 },
    inst: {
      mar: mallet({ decay: 0.3, vol: 0.4, pan: 0.1, send: 0.3 }),
      lead2: flute({ breath: 0.03, vol: 0.3, pan: -0.1, send: 0.3 }),
      arp: pluck({ role: 'arp', low: 59, cutoff: 2500, cutoffEnd: 900, decay: 0.3, vol: 0.22, pan: -0.25, send: 0.3 }),
      pad: pad({ low: 55, cutoff: 900, vol: 0.24, sweep: { freq: 1000, rate: 0.08, depth: 350 } }),
      bass: bass({ low: 40, cutoff: 600, vol: 0.55 }),
      kick: drum('kick', 0.42), rim: drum('rim', 0.12), shaker: drum('shaker', 0.13),
    },
    sections: {
      intro: {
        chords: 'Em | Cmaj7 | Am7 | Bsus4:2 B7:2', vel: 0.9,
        pad: 1, arp: '012321012321', shaker: '............|............|.oo.oo.oo.oo|.oo.oo.oo.oo',
      },
      A: {
        chords: 'Em | Cmaj7 | Am7 | Bm7 | Em | Cmaj7 | Am7:2 D:2 | Bsus4:2 B7:2',
        mar: 'B4 E5 G5 B5:3 A5 G5 F#5 G5:3 | E5 G5 B5 C6:3 B5 G5 E5 D5:3 | C5 E5 A5 G5:3 E5:3 C5:3 | D5:3 F#5:3 A5:3 F#5:3 | G5 F#5 E5 B4:3 E5 F#5 G5 B5:3 | C6 B5 G5 E5:3 D5 E5 G5 B5:3 | A5:3 G5 E5 C5 D5:3 F#5 A5 F#5 | E5:3 F#5:3 D#5:6',
        pad: 1, arp: '0..2..1..2..', bass: 'R-----5-----',
        kick: 'x.....x.....', rim: '...x.....x..', shaker: '.oo.oo.oo.oo',
      },
      B: {
        chords: 'Cmaj7 | D | Bm7 | Em7 | Am7 | D | Gmaj7:2 Cmaj7:2 | Bsus4:2 B7:2',
        lead2: 'G5:6 E5:3 B4:3 | A5:6 F#5:3 D5:3 | F#5:3 A5:3 B5:6 | G5:6 E5:3 D5:3 | C6:6 A5:3 E5:3 | B5:6 A5:3 F#5:3 | G5:3 F#5:3 E5:3 G5:3 | F#5:6 D#5:3 F#5:3',
        pad: 1, arp: '012321012321', bass: 'R-----5-----',
        kick: 'x.....x.....', shaker: '.oo.oo.oo.oo',
      },
      A2: { like: 'A', arp: '012321012321', lead2: { from: 'mar', deg: -2 } },
      outro: {
        chords: 'Am7 | Bsus4:2 B7:2 | Em | Em', vel: 0.85,
        mar: 'A5:3 G5:3 E5:3 C5:3 | B4:3 E5:3 D#5:6 | E5:12 | r:12',
        pad: 1, arp: '012321012321|012321012321|012321012321|0...........',
        bass: 'R-----------|R-----R-----|R-----------|R-----------',
        kick: 'x.....x.....|x.....x.....|x...........|............',
      },
    },
    form: ['intro', 'A', 'B', 'A2', 'outro'],
  },

  {
    id: 'kulfi', title: 'Kulfi at Dusk', os: 9, bpm: 70, beats: 4, step: 0.5, meter: '4/4',
    key: 'A flat major', scale: ['Ab', 'ionian'], level: 0.9,
    mood: 'Dreamy and slow, soft bells and a drifting pad as the sun goes down.',
    delay: { beats: 1, fb: 0.38, mix: 0.32 },
    inst: {
      bell: bell({ ratio: 2, index: 0.9, decay: 1.4, release: 0.5, vol: 0.36, pan: 0.1, send: 0.45 }),
      flute: flute({ breath: 0.04, vib: 8, vol: 0.28, pan: -0.1, send: 0.4 }),
      pad: pad({ low: 53, cutoff: 700, attack: 1.5, release: 2, vol: 0.34, send: 0.3, sweep: { freq: 900, rate: 0.07, depth: 400 } }),
      arp: mallet({ role: 'arp', low: 63, decay: 0.5, vol: 0.16, send: 0.5, pan: -0.2 }),
      bass: bass({ wave: 'sine', low: 32, cutoff: 400, vol: 0.58 }),
      kick: drum('kick', 0.32), brush: drum('brush', 0.16), shaker: drum('shaker', 0.1),
    },
    sections: {
      intro: {
        chords: 'Abmaj9 | Dbmaj9 | Abmaj9 | Dbmaj9', vel: 0.9,
        pad: 1, arp: '0.2...1.',
      },
      A: {
        chords: 'Abmaj9 | Fm9 | Dbmaj9 | Eb7sus4 | Abmaj9 | Cm7 | Dbm6 | Ebsus4:2 Eb:2',
        bell: 'C5:3 Eb5 G5:4 | Ab5:3 G5 Eb5:4 | F5:2 Ab5:2 C6:4 | Bb5:6 r:2 | C6:3 Bb5 G5:2 Eb5:2 | G5:3 Eb5 Bb4:4 | Ab5:3 Fb5 Db5:4 | Ab4:4 G4:4',
        pad: 1, arp: '0.2...1.', bass: 'R-------|R---5---',
        kick: 'x.......|x.....x.', brush: '....x...', shaker: '..x...x.',
      },
      B: {
        chords: 'Dbmaj9 | Cm7 | Bbm9 | Ebsus4 | Dbmaj9 | Cm7 | Fm9 | Ebsus4:2 Eb:2',
        flute: 'Ab5:4 F5:4 | G5:4 Eb5:2 C5:2 | Db5:2 F5:2 C6:4 | Bb5:6 Ab5:2 | F5:3 Eb5 Db5:2 F5:2 | Eb5:3 C5 G4:4 | Ab4:2 C5:2 G5:4 | Ab5:4 G5:4',
        pad: 1, arp: '0.1.2.1.', bass: 'R---R---',
        kick: 'x.......', brush: '....x...',
      },
      A2: { like: 'A', flute: { from: 'bell', deg: -2 } },
      outro: {
        chords: 'Dbm6 | Ebsus4 | Abmaj9 | Abmaj9', vel: 0.85,
        bell: 'Ab5:3 Fb5 Db5:4 | Bb4:6 r:2 | C5:3 Eb5 G5:4 | Ab5:8',
        pad: 1, arp: '0.2...1.|0.2...1.|0.2...1.|0.......', bass: 'R-------',
      },
    },
    form: ['intro', 'A', 'B', 'A2', 'outro'],
  },
];

// ---------------------------------------------------------------------------------------
// Compiling a track into timed events

const TAIL = 1.0; // seconds after the last bar so the final chord can ring out

function resolveSection(def, name) {
  const sec = def.sections[name];
  if (!sec) throw new Error(`music: ${def.id} has no section ${name}`);
  if (!sec.like) return sec;
  const { like, ...rest } = sec;
  return { ...resolveSection(def, like), ...rest };
}

function barPatterns(str) {
  return String(str).split('|').map((s) => s.replace(/\s+/g, '')).filter(Boolean);
}

// Parse a melody into notes with positions in steps. Checks each bar's length.
function parseMelody(str, barSteps, warn) {
  const notes = [];
  let pos = 0;
  const bars = String(str).split('|');
  bars.forEach((bar, bi) => {
    let barLen = 0;
    for (const tok of bar.trim().split(/\s+/)) {
      if (!tok) continue;
      const [n, d] = tok.split(':');
      const len = d ? Number(d) : 1;
      if (!(len > 0)) warn(`bad length in ${tok}`);
      if (n !== 'r') {
        const m = noteToMidi(n);
        if (m == null) warn(`bad note ${tok}`);
        else notes.push({ pos, len, m });
      }
      pos += len;
      barLen += len;
    }
    if (bars.length > 1 && Math.abs(barLen - barSteps) > 1e-6) warn(`bar ${bi + 1} has ${barLen} steps, expected ${barSteps}`);
  });
  return { notes, total: pos };
}

function parseChordLine(str, barBeats) {
  const out = [];
  let pos = 0;
  for (const tok of String(str).split(/[\s|]+/)) {
    if (!tok) continue;
    const [name, d] = tok.split(':');
    const len = d ? Number(d) : barBeats;
    out.push({ pos, len, ...parseChord(name) });
    pos += len;
  }
  return { chords: out, total: pos };
}

function compile(def) {
  const spb = 60 / def.bpm;
  const barBeats = def.beats;
  const barSteps = Math.round(barBeats / def.step);
  const swing = def.swing || 0;
  const scale = { root: pitchClass(def.scale[0]), steps: MODES[def.scale[1]] };
  const rand = rng(1000 + def.os * 7919);
  const events = [];
  const warnings = [];
  const sectionStarts = [];
  let base = 0; // beats from the top of the track

  const swung = (b) => {
    if (!swing) return b;
    const f = b - Math.floor(b);
    return Math.abs(f - 0.5) < 1e-6 ? b + swing : b;
  };

  const push = (beat, lenBeats, part, m, v, sus) => {
    const start = swung(beat);
    const end = swung(beat + lenBeats);
    const role = def.inst[part].role;
    const jitter = role === 'chords' ? 0 : (rand() - 0.5) * 0.006;
    const accent = role === 'melody' || role === 'arp' ? (Math.abs(beat % 1) < 1e-6 ? 1 : 0.86) : 1;
    events.push({
      t: Math.max(0, start * spb + jitter),
      d: Math.max(0.03, (end - start) * spb),
      p: part, m, v: v * accent * (0.93 + rand() * 0.14), s: sus ? 1 : 0,
    });
  };

  for (const name of def.form) {
    const sec = resolveSection(def, name);
    const warn = (msg) => warnings.push(`${def.id} ${name}: ${msg}`);
    const { chords, total } = parseChordLine(sec.chords, barBeats);
    const bars = total / barBeats;
    if (Math.abs(bars - Math.round(bars)) > 1e-6) warn(`chords cover ${total} beats, not whole bars`);
    const nBars = Math.round(bars);
    const chordAt = (b) => chords.find((c) => b >= c.pos - 1e-6 && b < c.pos + c.len - 1e-6) || chords[chords.length - 1];
    const vel = sec.vel || 1;
    sectionStarts.push({ name, t: base * spb });

    // Walk a per-bar pattern: fn(beat in track, char, held length in beats, beat in section).
    const walk = (pats, fn, fillPat) => {
      for (let bar = 0; bar < nBars; bar++) {
        const pat = bar === nBars - 1 && fillPat ? fillPat : pats[bar % pats.length];
        const stepB = barBeats / pat.length;
        for (let i = 0; i < pat.length; i++) {
          const c = pat[i];
          if (c === '.' || c === '-') continue;
          let hold = 1;
          while (i + hold < pat.length && pat[i + hold] === '-') hold++;
          fn(base + bar * barBeats + i * stepB, c, hold * stepB, bar * barBeats + i * stepB);
        }
      }
    };

    const parts = new Set([...Object.keys(sec), ...Object.keys(sec.fill || {})]);
    for (const part of parts) {
      const inst = def.inst[part];
      if (!inst) continue;
      const val = sec[part];
      const fillPat = sec.fill && sec.fill[part] ? barPatterns(sec.fill[part])[0] : null;
      if (!val && !fillPat) continue;

      if (inst.role === 'melody') {
        let notes;
        if (typeof val === 'object') {
          const srcVal = sec[val.from];
          const parsed = parseMelody(srcVal, barSteps, warn);
          notes = parsed.notes.map((n) => ({
            ...n, m: scaleShift(n.m, val.deg || 0, scale) + 12 * (val.oct || 0),
          }));
        } else {
          const parsed = parseMelody(val, barSteps, warn);
          if (Math.abs(parsed.total - nBars * barSteps) > 1e-6) warn(`${part} has ${parsed.total} steps, expected ${nBars * barSteps}`);
          notes = parsed.notes;
        }
        for (const n of notes) push(base + n.pos * def.step, n.len * def.step, part, n.m, vel, false);
      } else if (inst.role === 'chords') {
        if (val === 'hold') {
          const ch = inst.fixed ? parseChord(inst.fixed) : chords[0];
          for (const m of voicing(ch, inst.low)) push(base, total, part, m, vel, true);
        } else if (typeof val === 'string') {
          walk(barPatterns(val), (b, c, hold, rel) => {
            const v = c === 'X' ? 1 : c === 'o' ? 0.5 : 0.85;
            for (const m of voicing(chordAt(rel), inst.low)) push(b, hold, part, m, v * vel, true);
          });
        } else {
          for (const ch of chords) for (const m of voicing(ch, inst.low)) push(base + ch.pos, ch.len, part, m, vel, true);
        }
      } else if (inst.role === 'bass') {
        walk(barPatterns(val), (b, c, hold, rel) => {
          const ch = chordAt(rel);
          const r = wrapUp(ch.root, inst.low);
          let m;
          if (c === 'R') m = wrapUp(ch.bass, inst.low);
          else if (c === 'O') m = wrapUp(ch.bass, inst.low) + 12;
          else if (c === '5') m = r + (ch.iv.includes(7) ? 7 : ch.iv[2] || 7);
          else if (c === '3') m = r + ch.iv[1];
          else if (c === '7') m = r + (ch.iv[3] || 10);
          else return warn(`bad bass step ${c}`);
          push(b, hold, part, m, vel, hold * spb > 0.6);
        });
      } else if (inst.role === 'arp') {
        walk(barPatterns(val), (b, c, hold, rel) => {
          const i = Number(c);
          if (!Number.isInteger(i)) return warn(`bad arp step ${c}`);
          const tones = voicing(chordAt(rel), inst.low);
          const m = tones[i % tones.length] + 12 * Math.floor(i / tones.length);
          push(b, hold, part, m, vel, false);
        });
      } else if (inst.role === 'drum') {
        walk(val ? barPatterns(val) : [fillPat.replace(/./g, '.')], (b, c) => {
          const v = c === 'X' ? 1 : c === 'x' ? 0.78 : c === 'o' ? 0.45 : 0;
          if (v) push(b, 0.1, part, null, v * vel, false);
        }, fillPat);
      }
    }
    base += total;
  }

  events.sort((a, b) => a.t - b.t);
  const length = base * spb;
  return { events, warnings, sectionStarts, bars: base / barBeats, length, duration: length + TAIL, spb };
}

const COMPILED = {};
for (const def of DEFS) COMPILED[def.id] = compile(def);
const BY_ID = Object.fromEntries(DEFS.map((d) => [d.id, d]));

export const TRACKS = DEFS.map((d) => ({
  id: d.id, title: d.title, os: d.os, bpm: d.bpm,
  length: Math.round(COMPILED[d.id].duration),
  mood: d.mood, key: d.key, meter: d.meter,
}));

// ---------------------------------------------------------------------------------------
// Music styles: the same notes played on different sound chips. 'original' is the full
// sound the tracks were written for. The other styles rewrite each track's instruments
// (never its notes) and are compiled the first time they are needed.

export const MUSIC_STYLES = ['console8', 'handheld', 'bit16', 'original'];

// By default the sound chip upgrades with the OS: 8-bit for Apricot to Churro, handheld for
// Dango and Fudge, 16-bit for Gelato to Iced Bun, and the full sound for Jalebi and Kulfi.
export function styleForOs(v) {
  return v <= 2 ? 'console8' : v <= 4 ? 'handheld' : v <= 7 ? 'bit16' : 'original';
}

// Held chords become fast arpeggios, the way chip music fakes chords on one channel.
function chordsToArps(def, opts) {
  const steps = Math.max(1, Math.round(def.beats / def.step));
  const pattern = '0120'.repeat(Math.ceil(steps / 4)).slice(0, steps);
  const parts = [];
  for (const [k, o] of Object.entries(def.inst)) {
    if (o.role !== 'chords') continue;
    parts.push(k);
    def.inst[k] = { role: 'arp', voice: 'chip', vib: 0, low: o.low || 57, send: 0, ...opts };
  }
  for (const sec of Object.values(def.sections)) {
    for (const k of parts) if (sec[k] !== undefined && sec[k] !== 0 && sec[k] !== false) sec[k] = pattern;
  }
}

const STYLE_FX = {
  // 8-bit home console: two pulse channels, a plain triangle bass, noise drums, arpeggios
  // for chords and no echo.
  console8(def) {
    let mel = 0;
    for (const [k, o] of Object.entries(def.inst)) {
      if (o.role === 'melody') {
        const lead = mel++ === 0;
        def.inst[k] = { role: 'melody', voice: 'chip', hard: true, duty: lead ? 0.25 : 0.125, cutoff: 14000, sus: 0.6, release: 0.03, vib: lead ? 6 : 0, vol: lead ? 0.42 : 0.24, pan: lead ? 0.1 : -0.2, send: 0 };
      } else if (o.role === 'arp') {
        def.inst[k] = { role: 'arp', voice: 'chip', hard: true, duty: 0.125, cutoff: 14000, sus: 0.3, release: 0.02, vib: 0, low: o.low || 62, vol: 0.14, pan: 0.2, send: 0 };
      } else if (o.role === 'bass') {
        def.inst[k] = { role: 'bass', voice: 'bass', wave: 'triangle', low: o.low || 36, cutoff: 16000, vol: 0.75, send: 0 };
      } else if (o.role === 'drum') o.send = 0;
    }
    chordsToArps(def, { hard: true, duty: 0.5, cutoff: 14000, sus: 0.35, release: 0.02, vol: 0.13, pan: -0.15 });
    def.delay = { beats: def.delay.beats, fb: 0, mix: 0 };
  },
  // Handheld: a thinner, hollow pocket-console voice, crushed to 4 bits and band-limited.
  handheld(def) {
    let mel = 0;
    for (const [k, o] of Object.entries(def.inst)) {
      if (o.role === 'melody') {
        const lead = mel++ === 0;
        def.inst[k] = { role: 'melody', voice: 'chip', hard: true, duty: lead ? 0.5 : 0.25, cutoff: 9000, sus: 0.55, release: 0.04, vib: lead ? 5 : 0, vol: lead ? 0.4 : 0.22, pan: lead ? 0.3 : -0.3, send: 0 };
      } else if (o.role === 'arp') {
        def.inst[k] = { role: 'arp', voice: 'chip', hard: true, duty: 0.25, cutoff: 9000, sus: 0.25, release: 0.02, vib: 0, low: o.low || 62, vol: 0.12, pan: 0.3, send: 0 };
      } else if (o.role === 'bass') {
        def.inst[k] = { role: 'bass', voice: 'bass', wave: 'triangle', low: o.low || 36, cutoff: 9000, vol: 0.7, send: 0 };
      } else if (o.role === 'drum') o.send = 0;
    }
    chordsToArps(def, { hard: true, duty: 0.125, cutoff: 9000, sus: 0.3, release: 0.02, vol: 0.12, pan: -0.3 });
    def.delay = { beats: def.delay.beats, fb: 0, mix: 0 };
    def.crush = true;
  },
  // 16-bit: a vibrato pulse lead, FM keys and bells, a punchy FM bass and a short echo.
  bit16(def) {
    let mel = 0;
    for (const [k, o] of Object.entries(def.inst)) {
      if (o.role === 'melody') {
        const lead = mel++ === 0;
        def.inst[k] = lead
          ? { role: 'melody', voice: 'chip', duty: 0.25, cutoff: 5200, sus: 0.7, release: 0.12, vib: 12, vol: 0.4, pan: 0.1, send: 0.3 }
          : { role: 'melody', voice: 'fm', ratio: 2, index: 1.3, idecay: 0.18, decay: 0.7, release: 0.25, vol: 0.22, pan: -0.25, send: 0.35 };
      } else if (o.role === 'chords') {
        def.inst[k] = { role: 'chords', voice: 'fm', ratio: 1, index: 0.9, idecay: 0.5, decay: 2.4, release: 0.5, low: o.low || 55, vol: 0.26, send: 0.2 };
      } else if (o.role === 'arp') {
        def.inst[k] = { role: 'arp', voice: 'chip', duty: 0.125, cutoff: 6000, sus: 0.3, release: 0.05, vib: 0, low: o.low || 62, vol: 0.14, pan: 0.25, send: 0.3 };
      } else if (o.role === 'bass') {
        def.inst[k] = { role: 'bass', voice: 'fm', ratio: 1, index: 2.6, idecay: 0.09, decay: 0.5, release: 0.08, low: o.low || 36, vol: 0.55, send: 0 };
      }
    }
    def.delay = { beats: def.delay.beats, fb: 0.2, mix: 0.16 };
  },
};

const VARIANTS = {};
function variant(id, style) {
  if (!STYLE_FX[style] || !BY_ID[id]) return { def: BY_ID[id], comp: COMPILED[id] };
  const key = `${id}|${style}`;
  if (!VARIANTS[key]) {
    const def = structuredClone(BY_ID[id]);
    STYLE_FX[style](def);
    VARIANTS[key] = { def, comp: compile(def) };
  }
  return VARIANTS[key];
}

// Debug and test helper: the compiled note data of a track (copies, safe to change).
export function _debugTrack(id, style = 'original') {
  const c = BY_ID[id] && variant(id, style).comp;
  if (!c) return null;
  return { events: c.events.map((e) => ({ ...e })), warnings: [...c.warnings], sections: c.sectionStarts.map((s) => ({ ...s })), bars: c.bars, duration: c.duration };
}

// ---------------------------------------------------------------------------------------
// The player

const MASTER = 0.5;       // overall music level into the destination
const LOOKAHEAD = 0.15;   // seconds scheduled ahead while visible
const LOOKAHEAD_HIDDEN = 1.2; // longer when the window is hidden and timers are throttled
const LOOKAHEAD_OFFLINE = 1.0; // offline renders step the scheduler every half second
const TICK_MS = 25;

export function createMusic(ctx, destination) {
  const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
  const out = destination || ctx.destination;
  const prand = rng(4242);

  const input = ctx.createGain();
  input.gain.value = MASTER;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.8;
  input.connect(analyser);
  analyser.connect(out);

  // Shared sound sources.
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  {
    const data = noiseBuf.getChannelData(0);
    const r = rng(99);
    for (let i = 0; i < data.length; i++) data[i] = r() * 2 - 1;
  }
  const waves = {};
  // A soft pulse (rolled off, for the original sound) or a hard one with the full set of
  // harmonics, for the chip styles.
  const pulseWave = (duty, hard = false) => {
    const key = (hard ? 'h' : 's') + duty;
    if (!waves[key]) {
      const n = hard ? 120 : 28;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = ((2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty)) * (hard ? 1 : Math.pow(0.9, k));
      waves[key] = ctx.createPeriodicWave(real, imag);
    }
    return waves[key];
  };
  // 4-bit crush for the handheld style.
  let crushCurve = null;
  const crushNodes = () => {
    if (!crushCurve) {
      crushCurve = new Float32Array(65536);
      for (let i = 0; i < crushCurve.length; i++) crushCurve[i] = Math.round(((i / 65535) * 2 - 1) * 7.5) / 7.5;
    }
    const pre = ctx.createGain();
    pre.gain.value = 1.4;
    const ws = ctx.createWaveShaper();
    ws.curve = crushCurve;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    pre.connect(ws).connect(lp);
    return { input: pre, output: lp, nodes: [pre, ws, lp] };
  };

  // Player state.
  let playlist = TRACKS.map((t) => t.id);
  let shuffle = false;
  let repeat = 'all';
  let current = null;   // the playback that is heard now
  let trackId = null;
  let paused = false;
  let pausedPos = 0;
  let disposed = false;
  let timer = null;
  let chain = false; // offline: a suspend step is pending
  let style = 'original';
  const playbacks = new Set(); // includes fading ones
  const listeners = new Set();
  const history = [];

  // --- small node helpers
  const osc = (type, f) => {
    const o = ctx.createOscillator();
    if (type.startsWith('pulseh')) o.setPeriodicWave(pulseWave(Number(type.slice(6)), true));
    else if (type.startsWith('pulse')) o.setPeriodicWave(pulseWave(Number(type.slice(5))));
    else o.type = type;
    o.frequency.value = f;
    return o;
  };
  const gainNode = (v = 0) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const filter = (type, f, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const noiseSrc = (t) => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    s.start(t, prand() * 0.5);
    return s;
  };
  // Attack, decay to sustain, release at t + d. Returns when the sound is finished.
  const adsr = (param, t, d, peak, a, dec, sus, rel) => {
    const at = Math.min(a, Math.max(0.003, d));
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + at);
    if (sus < 1) param.setTargetAtTime(peak * sus, t + at, dec);
    const off = Math.max(t + d, t + at);
    param.setTargetAtTime(0, off, rel / 4);
    return off + rel * 1.6;
  };
  // Remember a voice so it can be stopped early, and clean it up when it ends.
  const register = (pb, srcs, nodes, end) => {
    const voice = { srcs, nodes };
    pb.voices.add(voice);
    for (const s of srcs) s.stop(end);
    srcs[0].onended = () => {
      pb.voices.delete(voice);
      for (const n of srcs) n.disconnect();
      for (const n of nodes) n.disconnect();
    };
  };
  // A slow vibrato into one or more detune params (cents).
  const vibrato = (t, end, cents, targets, srcs, nodes, rate = 5.2) => {
    if (!cents || end - t < 0.45) return;
    const lfo = osc('sine', rate);
    const depth = gainNode(0);
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(0, t + 0.22);
    depth.gain.linearRampToValueAtTime(cents, t + 0.6);
    lfo.connect(depth);
    for (const p of targets) depth.connect(p);
    lfo.start(t);
    srcs.push(lfo);
    nodes.push(depth);
  };

  // --- voices: (pb, channel, time, frequency, duration, velocity, settings)
  const VOICES = {
    pad(pb, ch, t, f, d, v, o) {
      const flt = filter('lowpass', o.cutoff, 0.5);
      const g = gainNode();
      const srcs = [-o.detune, o.detune].map((c) => {
        const s = osc(o.wave, f);
        s.detune.value = c;
        s.connect(flt);
        s.start(t);
        return s;
      });
      flt.connect(g).connect(ch);
      const end = adsr(g.gain, t, d, 0.075 * v, o.attack, 0.5, 1, o.release);
      register(pb, srcs, [flt, g], end);
    },
    pluck(pb, ch, t, f, d, v, o) {
      const flt = filter('lowpass', o.cutoff, 0.8);
      flt.frequency.setValueAtTime(o.cutoff, t);
      flt.frequency.setTargetAtTime(Math.max(o.cutoffEnd, f * 1.2), t, o.fdecay);
      const g = gainNode();
      const srcs = [osc(o.wave, f)];
      if (o.detune) {
        const s2 = osc(o.wave, f);
        s2.detune.value = o.detune;
        srcs[0].detune.value = -o.detune;
        srcs.push(s2);
      }
      const peak = (o.wave === 'sawtooth' || o.wave === 'square' ? 0.16 : 0.3) * v / srcs.length;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.004, o.decay);
      g.gain.setTargetAtTime(0, t + d, o.release / 4);
      const end = Math.min(t + 0.004 + o.decay * 6, t + d + o.release * 1.6);
      for (const s of srcs) { s.connect(flt); s.start(t); }
      flt.connect(g).connect(ch);
      register(pb, srcs, [flt, g], end);
    },
    fm(pb, ch, t, f, d, v, o) {
      const car = osc('sine', f);
      const mod = osc('sine', f * o.ratio);
      const mg = gainNode();
      mg.gain.setValueAtTime(f * o.index, t);
      mg.gain.setTargetAtTime(f * o.index * 0.08, t, o.idecay);
      mod.connect(mg).connect(car.frequency);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.28 * v, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.004, o.decay);
      g.gain.setTargetAtTime(0, t + d, o.release / 4);
      const end = Math.min(t + o.decay * 6, t + d + o.release * 1.6);
      car.connect(g).connect(ch);
      car.start(t);
      mod.start(t);
      register(pb, [car, mod], [mg, g], end);
    },
    mallet(pb, ch, t, f, d, v, o) {
      const a = osc('sine', f);
      const b = osc('sine', f * o.partial);
      const gb = gainNode();
      gb.gain.setValueAtTime(0.3, t);
      gb.gain.setTargetAtTime(0, t, 0.025);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.34 * v, t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.003, o.decay);
      g.gain.setTargetAtTime(0, t + d + 0.05, 0.08);
      const end = Math.min(t + o.decay * 6, t + d + 0.4);
      a.connect(g);
      b.connect(gb).connect(g);
      g.connect(ch);
      a.start(t);
      b.start(t);
      register(pb, [a, b], [gb, g], end);
    },
    chip(pb, ch, t, f, d, v, o) {
      const s = osc(`${o.hard ? 'pulseh' : 'pulse'}${o.duty}`, f);
      const flt = filter('lowpass', o.cutoff, 0.3);
      const g = gainNode();
      const end = adsr(g.gain, t, d, 0.17 * v, 0.004, 0.12, o.sus, o.release + 0.02);
      s.connect(flt).connect(g).connect(ch);
      s.start(t);
      const srcs = [s];
      const nodes = [flt, g];
      vibrato(t, end, o.vib, [s.detune], srcs, nodes, 5.6);
      register(pb, srcs, nodes, end);
    },
    flute(pb, ch, t, f, d, v, o) {
      const s = osc('triangle', f);
      const s2 = osc('sine', f * 2);
      const g2 = gainNode(0.12);
      const flt = filter('lowpass', 2600, 0.5);
      const g = gainNode();
      const end = adsr(g.gain, t, d, 0.3 * v, o.attack, 0.3, 0.82, o.release);
      s.connect(flt);
      s2.connect(g2).connect(flt);
      flt.connect(g).connect(ch);
      s.start(t);
      s2.start(t);
      const srcs = [s, s2];
      const nodes = [g2, flt, g];
      if (o.breath) {
        const n = noiseSrc(t);
        const bp = filter('bandpass', Math.min(f * 2, 5000), 1.5);
        const bg = gainNode();
        bg.gain.setValueAtTime(0, t);
        bg.gain.linearRampToValueAtTime(o.breath * v, t + 0.02);
        bg.gain.setTargetAtTime(o.breath * v * 0.25, t + 0.02, 0.08);
        bg.gain.setTargetAtTime(0, t + d, 0.05);
        n.connect(bp).connect(bg).connect(ch);
        srcs.push(n);
        nodes.push(bp, bg);
      }
      vibrato(t, end, o.vib, [s.detune, s2.detune], srcs, nodes, 5);
      register(pb, srcs, nodes, end);
    },
    soft(pb, ch, t, f, d, v, o) {
      const flt = filter('lowpass', o.cutoff, 0.6);
      flt.frequency.setValueAtTime(o.cutoff * 1.5, t);
      flt.frequency.setTargetAtTime(o.cutoff, t, 0.15);
      const g = gainNode();
      const srcs = [-6, 6].map((c) => {
        const s = osc('sawtooth', f);
        s.detune.value = c;
        s.connect(flt);
        s.start(t);
        return s;
      });
      flt.connect(g).connect(ch);
      const end = adsr(g.gain, t, d, 0.12 * v, o.attack, 0.3, 0.75, o.release);
      const nodes = [flt, g];
      vibrato(t, end, o.vib, srcs.map((s) => s.detune), srcs, nodes, 4.8);
      register(pb, srcs, nodes, end);
    },
    bass(pb, ch, t, f, d, v, o) {
      const s = osc(o.wave, f);
      const flt = filter('lowpass', o.cutoff, 0.6);
      const g = gainNode();
      const end = adsr(g.gain, t, d, 0.38 * v, 0.008, 0.25, 0.7, 0.08);
      s.connect(flt).connect(g).connect(ch);
      s.start(t);
      const srcs = [s];
      const nodes = [flt, g];
      if (o.wave === 'sine') {
        // A quiet second harmonic so the bass is heard on small speakers.
        const h = osc('sine', f * 2);
        const hg = gainNode(0.18);
        h.connect(hg).connect(flt);
        h.start(t);
        srcs.push(h);
        nodes.push(hg);
      }
      register(pb, srcs, nodes, end);
    },

    // Drums
    kick(pb, ch, t, f, d, v, o) {
      const s = osc('sine', o.f0 || 115);
      s.frequency.setValueAtTime(o.f0 || 115, t);
      s.frequency.exponentialRampToValueAtTime(o.f1 || 46, t + 0.09);
      const g = gainNode();
      const dec = o.decay || 0.11;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.6 * v, t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.003, dec);
      s.connect(g).connect(ch);
      s.start(t);
      register(pb, [s], [g], t + dec * 7);
    },
    snare(pb, ch, t, f, d, v, o) {
      const n = noiseSrc(t);
      const bp = filter('bandpass', o.tone || 1800, 0.9);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.4 * v, t + 0.002);
      g.gain.setTargetAtTime(0, t + 0.002, 0.05);
      n.connect(bp).connect(g).connect(ch);
      const b = osc('triangle', 185);
      const bg = gainNode();
      bg.gain.setValueAtTime(0.25 * v, t);
      bg.gain.setTargetAtTime(0, t, 0.035);
      b.connect(bg).connect(ch);
      b.start(t);
      register(pb, [n, b], [bp, g, bg], t + 0.35);
    },
    hat(pb, ch, t, f, d, v, o) {
      const n = noiseSrc(t);
      const hp = filter('highpass', 7000, 0.7);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2 * v, t + 0.002);
      g.gain.setTargetAtTime(0, t + 0.002, o.decay || 0.022);
      n.connect(hp).connect(g).connect(ch);
      register(pb, [n], [hp, g], t + 0.2);
    },
    shaker(pb, ch, t, f, d, v) {
      const n = noiseSrc(t);
      const bp = filter('bandpass', 5200, 1.0);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2 * v, t + 0.014);
      g.gain.setTargetAtTime(0, t + 0.014, 0.03);
      n.connect(bp).connect(g).connect(ch);
      register(pb, [n], [bp, g], t + 0.22);
    },
    rim(pb, ch, t, f, d, v) {
      const s = osc('triangle', 1050);
      s.frequency.setValueAtTime(1050, t);
      s.frequency.exponentialRampToValueAtTime(780, t + 0.03);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3 * v, t + 0.001);
      g.gain.setTargetAtTime(0, t + 0.001, 0.018);
      s.connect(g).connect(ch);
      s.start(t);
      register(pb, [s], [g], t + 0.15);
    },
    clap(pb, ch, t, f, d, v) {
      const n = noiseSrc(t);
      const bp = filter('bandpass', 1300, 1.1);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      for (let k = 0; k < 3; k++) {
        g.gain.linearRampToValueAtTime(0.35 * v, t + k * 0.011 + 0.001);
        g.gain.linearRampToValueAtTime(0.06 * v, t + k * 0.011 + 0.009);
      }
      g.gain.setTargetAtTime(0, t + 0.033, 0.05);
      n.connect(bp).connect(g).connect(ch);
      register(pb, [n], [bp, g], t + 0.4);
    },
    brush(pb, ch, t, f, d, v) {
      const n = noiseSrc(t);
      const lp = filter('lowpass', 3200, 0.5);
      const hp = filter('highpass', 500, 0.5);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22 * v, t + 0.02);
      g.gain.setTargetAtTime(0, t + 0.02, 0.08);
      n.connect(lp).connect(hp).connect(g).connect(ch);
      register(pb, [n], [lp, hp, g], t + 0.6);
    },
    doum(pb, ch, t, f, d, v) {
      const s = osc('sine', 98);
      s.frequency.setValueAtTime(98, t);
      s.frequency.exponentialRampToValueAtTime(62, t + 0.14);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.55 * v, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.004, 0.2);
      s.connect(g).connect(ch);
      s.start(t);
      register(pb, [s], [g], t + 1.3);
    },
    tek(pb, ch, t, f, d, v) {
      const n = noiseSrc(t);
      const bp = filter('bandpass', 1150, 2.5);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.4 * v, t + 0.002);
      g.gain.setTargetAtTime(0, t + 0.002, 0.025);
      n.connect(bp).connect(g).connect(ch);
      const s = osc('sine', 400);
      const sg = gainNode();
      sg.gain.setValueAtTime(0.22 * v, t);
      sg.gain.setTargetAtTime(0, t, 0.025);
      s.connect(sg).connect(ch);
      s.start(t);
      register(pb, [n, s], [bp, g, sg], t + 0.2);
    },
  };

  // --- playbacks: one per started track, each with its own fade gain and delay
  function makePlayback(id, startAt, fromPos, fadeIn) {
    const { def, comp } = variant(id, style);
    const pb = {
      id, def, comp, start: startAt - fromPos, idx: 0, voices: new Set(), channels: {},
      nodes: [], lfos: [], fading: false, killAt: Infinity,
    };
    const level = gainNode(def.level || 1);
    pb.out = gainNode(0);
    if (fadeIn > 0) {
      pb.out.gain.setValueAtTime(0, startAt);
      pb.out.gain.linearRampToValueAtTime(1, startAt + fadeIn);
    } else {
      pb.out.gain.value = 1;
    }
    if (def.crush) {
      const cr = crushNodes();
      level.connect(cr.input);
      cr.output.connect(pb.out).connect(input);
      pb.nodes.push(...cr.nodes);
    } else level.connect(pb.out).connect(input);
    pb.bus = level;
    pb.nodes.push(level, pb.out);

    // Two soft feedback delays panned apart, with a low-pass in each loop.
    const dl = def.delay;
    pb.send = gainNode(dl.mix);
    [[1, -0.45], [1.5, 0.45]].forEach(([mult, pan]) => {
      const delay = ctx.createDelay(4);
      delay.delayTime.value = Math.min(3.9, dl.beats * comp.spb * mult);
      const lp = filter('lowpass', 2200, 0.5);
      const fb = gainNode(dl.fb);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      pb.send.connect(delay).connect(lp).connect(fb).connect(delay);
      lp.connect(p).connect(level);
      pb.nodes.push(delay, lp, fb, p);
    });
    pb.nodes.push(pb.send);

    // Start partway through (resume or seek): find the first event and carry held notes.
    const ev = comp.events;
    let lo = 0;
    let hi = ev.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ev[mid].t < fromPos) lo = mid + 1;
      else hi = mid;
    }
    pb.idx = lo;
    if (fromPos > 0) {
      for (let i = 0; i < lo; i++) {
        const e = ev[i];
        const left = e.t + e.d - fromPos;
        if (e.s && left > 0.3) playEvent(pb, e, startAt, left);
      }
    }
    playbacks.add(pb);
    return pb;
  }

  function channel(pb, part) {
    if (pb.channels[part]) return pb.channels[part];
    const inst = pb.def.inst[part];
    const g = gainNode(inst.vol);
    let head = g;
    if (inst.sweep) {
      // A slow filter sweep shared by all notes of this part, so pads drift gently.
      const lp = filter('lowpass', inst.sweep.freq, 0.4);
      const lfo = osc('sine', inst.sweep.rate);
      const depth = gainNode(inst.sweep.depth);
      lfo.connect(depth).connect(lp.frequency);
      lfo.start();
      pb.lfos.push(lfo);
      pb.nodes.push(lp, depth);
      lp.connect(g);
      head = lp;
    }
    const p = ctx.createStereoPanner();
    p.pan.value = inst.pan || 0;
    g.connect(p).connect(pb.bus);
    if (inst.send) {
      const s = gainNode(inst.send);
      p.connect(s).connect(pb.send);
      pb.nodes.push(s);
    }
    pb.nodes.push(g, p);
    pb.channels[part] = head;
    return head;
  }

  function playEvent(pb, e, when, dur) {
    const inst = pb.def.inst[e.p];
    const fn = VOICES[inst.voice];
    if (!fn) return;
    fn(pb, channel(pb, e.p), when, e.m == null ? 0 : mtof(e.m), dur, e.v, inst);
  }

  // Schedule the events of a playback that start before `horizon`.
  function pump(pb, horizon) {
    const ev = pb.comp.events;
    const now = ctx.currentTime;
    while (pb.idx < ev.length) {
      const e = ev[pb.idx];
      const when = pb.start + e.t;
      if (when >= horizon) break;
      pb.idx++;
      if (when < now - 0.08) {
        // Late (for example after the window was hidden): keep long notes, drop short ones.
        const left = when + e.d - now;
        if (e.s && left > 0.3) playEvent(pb, e, now, left);
        continue;
      }
      playEvent(pb, e, Math.max(when, now), e.d);
    }
  }

  function fadeOut(pb, secs) {
    if (pb.fading && pb.killAt <= ctx.currentTime + secs) return;
    const now = ctx.currentTime;
    const g = pb.out.gain;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now);
    else {
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
    }
    g.linearRampToValueAtTime(0, now + secs);
    pb.fading = true;
    pb.killAt = now + secs + 0.05;
  }

  function kill(pb) {
    playbacks.delete(pb);
    const now = ctx.currentTime;
    for (const v of pb.voices) {
      for (const s of v.srcs) {
        try { s.stop(now); } catch { /* already stopped */ }
      }
    }
    for (const l of pb.lfos) {
      try { l.stop(now); } catch { /* already stopped */ }
      l.disconnect();
    }
    for (const n of pb.nodes) n.disconnect();
    if (current === pb) current = null;
  }

  function lookahead() {
    if (offline) return LOOKAHEAD_OFFLINE;
    return typeof document !== 'undefined' && document.hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD;
  }

  function tick() {
    if (disposed) return;
    const now = ctx.currentTime;
    const horizon = now + lookahead();
    for (const pb of [...playbacks]) {
      if (pb.fading && now >= pb.killAt) {
        kill(pb);
        continue;
      }
      pump(pb, horizon);
    }
    if (current && !current.fading) {
      const endAt = current.start + current.comp.duration;
      if (now >= endAt - 0.1) trackEnded(endAt);
    }
    if (!playbacks.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function ensureTimer() {
    if (disposed) return;
    if (offline) {
      if (!chain) {
        chain = true;
        offlineStep(ctx.currentTime);
      }
      return;
    }
    if (timer) return;
    timer = setInterval(() => {
      try { tick(); } catch (err) { console.error(err); }
    }, TICK_MS);
  }

  // Offline renders have no clock to poll, so the render suspends itself every half
  // second, runs the same scheduler tick, and resumes.
  function offlineStep(t) {
    tick();
    const next = t + 0.5;
    if (disposed || !playbacks.size || next >= ctx.length / ctx.sampleRate) {
      chain = false;
      return;
    }
    ctx.suspend(next).then(() => {
      offlineStep(next);
      ctx.resume();
    }, () => { chain = false; });
  }

  // Schedule the first notes of a new playback right away instead of on the next tick.
  function startNow(pb) {
    pump(pb, ctx.currentTime + lookahead());
    ensureTimer();
  }

  function emit() {
    const s = state();
    for (const fn of [...listeners]) {
      try { fn(s); } catch (err) { console.error(err); }
    }
  }

  // Begin a playback of `id`. A track that is still playing crossfades out over 1 s.
  function begin(id, { at = ctx.currentTime + 0.03, fadeIn = 0.5, fromHistory = false } = {}) {
    if (current) {
      fadeOut(current, 1.0);
      fadeIn = Math.max(fadeIn, 1.0);
    }
    trackId = id;
    paused = false;
    pausedPos = 0;
    current = makePlayback(id, at, 0, fadeIn);
    if (!fromHistory && history[history.length - 1] !== id) {
      history.push(id);
      if (history.length > 50) history.shift();
    }
    startNow(current);
  }

  // The current track reached its end: repeat it, move on, or stop.
  function trackEnded(endAt) {
    const old = current;
    old.fading = true;
    old.killAt = endAt + 3; // let the last notes and echoes ring out
    current = null;
    const at = Math.max(endAt, ctx.currentTime + 0.01);
    if (repeat === 'one') begin(trackId, { at, fadeIn: 0.02 });
    else if (repeat === 'all') {
      const nextId = pick(1);
      if (nextId) begin(nextId, { at, fadeIn: 0.02 });
      else stopState();
    } else stopState();
    emit();
  }

  function stopState() {
    paused = false;
    pausedPos = 0;
  }

  // The next (dir 1) or previous (dir -1) track in the playlist.
  function pick(dir) {
    const list = playlist;
    if (!list.length) return null;
    if (shuffle && dir > 0) {
      const options = list.filter((id) => id !== trackId);
      if (!options.length) return list[0];
      return options[Math.floor(Math.random() * options.length)];
    }
    const i = list.indexOf(trackId);
    if (i >= 0) return list[(i + dir + list.length) % list.length];
    // The current track is not in the list: go by the order of TRACKS.
    const order = (id) => BY_ID[id].os;
    const cur = trackId ? order(trackId) : -1;
    const sorted = [...list].sort((a, b) => order(a) - order(b));
    if (dir > 0) return sorted.find((id) => order(id) > cur) || sorted[0];
    return [...sorted].reverse().find((id) => order(id) < cur) || sorted[sorted.length - 1];
  }

  function position() {
    if (current && !current.fading) {
      return Math.min(current.comp.duration, Math.max(0, ctx.currentTime - current.start));
    }
    if (paused) return pausedPos;
    return 0;
  }

  function state() {
    return {
      trackId,
      playing: !!current && !paused && !disposed,
      paused,
      position: position(),
      duration: trackId ? COMPILED[trackId].duration : 0,
    };
  }

  const api = {
    analyser,

    play(id) {
      if (disposed || !BY_ID[id]) return false;
      begin(id);
      emit();
      return true;
    },

    pause() {
      if (disposed || !current || paused) return;
      pausedPos = position();
      for (const pb of playbacks) fadeOut(pb, 0.08);
      current = null;
      paused = true;
      emit();
    },

    resume() {
      if (disposed) return;
      if (!paused) {
        if (!current && trackId) api.play(trackId);
        return;
      }
      paused = false;
      current = makePlayback(trackId, ctx.currentTime + 0.03, pausedPos, 0.25);
      startNow(current);
      emit();
    },

    stop() {
      if (disposed) return;
      const was = !!current || paused;
      for (const pb of playbacks) fadeOut(pb, 0.5);
      current = null;
      stopState();
      if (was) emit();
    },

    next() {
      if (disposed) return;
      const id = pick(1);
      if (id) api.play(id);
    },

    prev() {
      if (disposed) return;
      if (shuffle && history.length > 1) {
        history.pop();
        const id = history[history.length - 1];
        if (BY_ID[id]) {
          begin(id, { fromHistory: true });
          emit();
          return;
        }
      }
      const id = pick(-1);
      if (id) api.play(id);
    },

    setPlaylist(ids) {
      if (!Array.isArray(ids)) ids = TRACKS.map((t) => t.id);
      playlist = [...new Set(ids)].filter((id) => BY_ID[id]);
    },

    setShuffle(on) {
      shuffle = !!on;
    },

    // Change the sound chip. A playing track crossfades to the new style where it is.
    setStyle(s) {
      if (!MUSIC_STYLES.includes(s) || s === style) return;
      style = s;
      if (disposed || !current || paused || !trackId) return;
      const pos = position();
      fadeOut(current, 0.6);
      current = makePlayback(trackId, ctx.currentTime + 0.03, pos, 0.6);
      startNow(current);
    },

    style() {
      return style;
    },

    setRepeat(mode) {
      if (mode === 'all' || mode === 'one' || mode === 'off') repeat = mode;
    },

    state,

    onChange(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (timer) clearInterval(timer);
      timer = null;
      for (const pb of [...playbacks]) kill(pb);
      current = null;
      listeners.clear();
      input.disconnect();
      analyser.disconnect();
    },

    // Debug and test helpers.
    _seek(seconds) {
      if (disposed || !trackId) return;
      const pos = Math.max(0, Math.min(seconds, COMPILED[trackId].duration));
      if (paused) {
        pausedPos = pos;
        return;
      }
      if (!current) return;
      fadeOut(current, 0.03);
      current = makePlayback(trackId, ctx.currentTime + 0.03, pos, 0.03);
      startNow(current);
    },
    _stats() {
      let voices = 0;
      for (const pb of playbacks) voices += pb.voices.size;
      return { playbacks: playbacks.size, voices, timer: !!timer, playlist: [...playlist], shuffle, repeat };
    },
  };
  return api;
}
