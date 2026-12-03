// Chip sound effects (src/js/chipsfx.js), checked in Node.
// Run: node tests/chipsfx.test.mjs
//
// tests/chipsfx-approved.json holds a fingerprint of every approved sound in every style.
// They were made after the JavaScript port matched the lead's original Python render to
// within 3e-8 per sample, so a change here means the approved sounds changed. If that is
// on purpose (the owner asked for it), regenerate the file and say so in the report.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as C from '../src/js/chipsfx.js';

let failures = 0;
function check(name, ok, detail = '') {
  if (ok) console.log(`PASS ${name}`);
  else {
    failures++;
    console.log(`FAIL ${name}${detail ? ': ' + detail : ''}`);
  }
}

const approved = JSON.parse(readFileSync(new URL('./chipsfx-approved.json', import.meta.url), 'utf8'));
const fingerprint = (b) => createHash('sha1').update(Buffer.from(Int16Array.from(b, (v) => Math.round(v * 32767)).buffer)).digest('hex').slice(0, 16);

check('12 approved sounds', C.APPROVED_SOUNDS.length === 12, C.APPROVED_SOUNDS.join(', '));
for (const st of C.CHIP_STYLES) {
  let changed = [];
  let bad = [];
  for (const n of C.APPROVED_SOUNDS) {
    const b = C.renderChip(st, n);
    let peak = 0;
    for (const v of b) peak = Math.max(peak, Math.abs(v));
    if (!b.every(Number.isFinite) || Math.abs(peak - 1) > 1e-6 || b.length < C.SR * 0.03 || b.length > C.SR * 2) bad.push(n);
    if (fingerprint(b) !== approved[`${st}/${n}`]) changed.push(n);
  }
  check(`${st}: every sound renders, peak 1, 30 ms to 2 s long`, bad.length === 0, bad.join(', '));
  check(`${st}: every sound matches the approved render`, changed.length === 0, changed.join(', '));
}

// Rendering twice gives the same samples (the noise is a fixed shift register, not random).
check('renders are repeatable', fingerprint(C.renderChip('console8', 'modem')) === fingerprint(C.renderChip('console8', 'modem')));

// Styles differ the way the chips do.
const peakFreqHint = (b) => {
  let flips = 0;
  for (let i = 1; i < b.length; i++) if (Math.sign(b[i]) !== Math.sign(b[i - 1])) flips++;
  return flips / b.length;
};
const levels = (b) => new Set(Array.from(b.slice(0, 2000), (v) => Math.round(v * 1e4))).size;
check('console8 pulse is stepped (few distinct levels)', levels(C.renderChip('console8', 'buy')) < 40);
check('bit16 adds an echo tail (longer than console8)', C.renderChip('bit16', 'buy').length > C.renderChip('console8', 'buy').length + C.SR * 0.2);
check('handheld is smoothed by its low-pass (fewer sign flips than console8 on the click)', peakFreqHint(C.renderChip('handheld', 'click')) <= peakFreqHint(C.renderChip('console8', 'click')));

// Sounds without an approved version play the tone notes on the chip.
const classic = {
  upgrade: [{ freq: 523, dur: 0.08, gain: 0.25 }, { freq: 659, start: 0.08, dur: 0.08, gain: 0.25 }, { freq: 784, start: 0.16, dur: 0.16, gain: 0.25 }],
  reinstall: [{ freq: 196, to: 784, dur: 0.9, type: 'triangle', gain: 0.25 }],
};
for (const st of C.CHIP_STYLES) {
  const up = C.renderChip(st, 'upgrade', classic.upgrade);
  const re = C.renderChip(st, 'reinstall', classic.reinstall);
  check(`${st}: tone sounds convert to the chip`, up && re && up.every(Number.isFinite) && re.length >= C.SR * 0.9);
}
check('an unknown sound with no tone version renders nothing', C.renderChip('console8', 'nope') === null);

// Loudness matching: the reference renderer and the meter agree on simple cases.
const steady = Float64Array.from({ length: C.SR / 2 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / C.SR));
const l = C.loudness(steady);
check('loudness of a steady 0.5 sine is its RMS, 0.354', Math.abs(l - 0.5 / Math.SQRT2) < 0.005, l.toFixed(3));
const tone = C.renderClassic([{ freq: 440, dur: 0.5, gain: 0.5 }]);
let tp = 0;
for (const v of tone) tp = Math.max(tp, Math.abs(v));
check('a tone sound peaks at its gain and then fades', tp > 0.48 && tp <= 0.5 && Math.abs(tone[tone.length - 1]) < 0.01, tp.toFixed(3));

if (failures) {
  console.log(`\n${failures} chip sound check(s) failed`);
  process.exit(1);
}
console.log('\nAll chip sound checks passed');
