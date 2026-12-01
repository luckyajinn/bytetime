// Balance simulation. Plays the real game rules with a simple greedy player and prints
// how long milestones take. Run: node tests/sim.mjs [clicksPerSecond]
import * as G from '../src/js/game.js';
import { PROGRAMS, UPGRADES, FIRMWARE_UPGRADES, KB, MB, GB } from '../src/js/data.js';
import { formatBytes, formatDuration } from '../src/js/format.js';

const CPS = Number(process.argv[2] || 3);
const DEFRAG_FIXED = 25;
const s = G.newState();
s.apps.push('recycle', 'defrag'); // assume the player opens these as they unlock
const marks = [KB, 50 * KB, MB, 8 * MB, 32 * MB, 128 * MB, GB];
let next = 0;
let installStart = 0;
const log = [];
const NO_EVENTS = new Set(['lucky_charm', 'packet_radar']);

function buyStuff() {
  for (const u of G.visibleUpgrades(s).sort((a, b) => a.cost - b.cost)) G.buyUpgrade(s, u.id);
  // Firmware upgrades, cheapest first. The sim has no random events, so it skips the two
  // event upgrades (Lucky Charm, Packet Radar) that would do nothing here.
  for (;;) {
    const opts = FIRMWARE_UPGRADES.filter((u) => !NO_EVENTS.has(u.id)).map((u) => [u.id, G.fwNextCost(s, u.id)]).filter(([, c]) => c !== null && c <= s.firmware);
    if (!opts.length) break;
    opts.sort((a, b) => a[1] - b[1]);
    G.buyFirmware(s, opts[0][0]);
  }
  // Programs: best payback first
  for (let guard = 0; guard < 200; guard++) {
    let best = null;
    for (const p of G.availablePrograms(s)) {
      const cost = G.programCost(s, p.id);
      const gain = p.rate * G.programMultiplier(s, p.id);
      const score = cost / gain;
      if (!best || score < best.score) best = { id: p.id, cost, score };
    }
    if (best.cost > s.bytes) break;
    G.buyProgram(s, best.id);
  }
}

const DT = 1;
const LONG = process.argv[3] !== undefined;
const HOURS = Number(process.argv[3] || 6);
let t = 0;
for (; t < HOURS * 3600; t += DT) {
  for (let c = 0; c < CPS * DT; c++) G.click(s);
  G.tick(s, DT);
  G.checkUnlocks(s);
  if (s.recycle.length) G.emptyBin(s);
  if (G.defragReady(s) && s.lifetime > 256 * KB) G.finishDefrag(s, DEFRAG_FIXED);
  buyStuff();
  while (next < marks.length && s.lifetime >= marks[next]) {
    log.push(`install ${s.reinstalls + 1}: ${formatBytes(marks[next]).padEnd(8)} at ${formatDuration(t - installStart).padStart(8)}  rate ${formatBytes(G.totalRate(s))}/s`);
    next++;
  }
  // Reinstall once a reinstall would add at least half the Firmware total (or give the first 2).
  const gain = G.firmwareGain(s);
  if (gain >= Math.max(2, s.firmwareTotal * 0.5)) {
    log.push(`  -> reinstall at ${formatDuration(t - installStart)} for ${gain} Firmware (total ${s.firmwareTotal + gain})`);
    G.reinstall(s);
    installStart = t;
    next = 0;
    if (!LONG && s.reinstalls >= 5) break;
  }
  if (G.canOsUpgrade(s)) {
    log.push(`== OS upgrade to version ${s.osVersion + 1} at ${formatDuration(t)} total (Firmware ${s.firmwareTotal}, ${s.reinstalls} reinstalls so far)`);
    G.osUpgrade(s);
    installStart = t;
    next = 0;
  }
}
log.push(`\nEnd at ${formatDuration(t)}: OS version ${s.osVersion}, ${s.reinstalls} reinstalls, total processed ${formatBytes(s.totalLifetime)}, rate ${formatBytes(G.totalRate(s))}/s`);
console.log(`Greedy player, ${CPS} clicks/s, Defrag ${DEFRAG_FIXED} blocks per run\n`);
console.log(LONG ? log.filter((l) => !l.startsWith('install')).join('\n') : log.join('\n'));
console.log(`\nUpgrades bought this install: ${s.upgrades.length}/${UPGRADES.length}. Firmware levels: ${JSON.stringify(s.fw)}`);
