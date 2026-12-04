// Promise checks: what the game tells the player must match what the rules do.
// Run: node tests/rules.test.mjs
import * as G from '../src/js/game.js';
import { UPGRADES, OVERDRIVE } from '../src/js/data.js';
import { formatBytes, formatCost, formatRate, formatDuration, formatCountdown, formatMult } from '../src/js/format.js';

let failures = 0;
function check(name, ok, detail = '') {
  if (ok) console.log(`PASS ${name}`);
  else {
    failures++;
    console.log(`FAIL ${name}${detail ? ': ' + detail : ''}`);
  }
}
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

// A mid-game install: programs running and both Cache Hits upgrades owned.
function midGame() {
  const s = G.newState();
  s.programs.textpad = 50;
  s.programs.screensaver = 30;
  s.programs.webcrawler = 10;
  s.upgrades.push('cache_hits', 'cache_hits_2');
  return s;
}

// ---- click upgrades multiply the whole click, Cache Hits share included
for (const id of ['mouse_driver', 'double_click', 'gaming_mouse']) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) continue;
  const s = midGame();
  const before = G.clickPower(s);
  s.upgrades.push(id);
  const ratio = G.clickPower(s) / before;
  check(`${u.name} "${u.desc}" gives exactly x${u.effect.mult} with Cache Hits`, near(ratio, u.effect.mult), `x${ratio}`);
}
{
  const s = midGame();
  const before = G.clickPower(s);
  s.fw.turbo_click = 3;
  check('Turbo Clicks level 3 gives exactly x27 with Cache Hits', near(G.clickPower(s) / before, 27), `x${G.clickPower(s) / before}`);
}
{
  const s = midGame();
  const before = G.clickPower(s);
  s.streak = 1;
  s.sinceClick = 0;
  check('a full click streak gives exactly x2 with Cache Hits', near(G.clickPower(s) / before, 2), `x${G.clickPower(s) / before}`);
}
{
  // The OS bonus counts once: base click x3, and Bytes/s already carries it.
  const s = midGame();
  const before = G.clickPower(s);
  s.osVersion = 1;
  check('an OS Upgrade gives clicks exactly x3', near(G.clickPower(s) / before, 3), `x${G.clickPower(s) / before}`);
}

// ---- percent wording is gone from the program upgrades; the shown sizes multiply
for (const id of ['ram_stick', 'dual_core', 'quad_core']) {
  const u = UPGRADES.find((x) => x.id === id);
  check(`${u.name} says x${u.effect.mult}`, u.desc.includes(`x${u.effect.mult}`) && !u.desc.includes('%'), u.desc);
}

// ---- Quick Boot bought in Setup counts for the install about to start
{
  const s = G.newState();
  s.lifetime = 1e9;
  G.reinstall(s);
  s.firmware = 10;
  G.buyFirmware(s, 'quick_boot');
  check('Quick Boot level 1 bought in Setup gives 10 Text Pads and 5 Screensavers now', s.programs.textpad === 10 && s.programs.screensaver === 5, `${s.programs.textpad}/${s.programs.screensaver}`);
  G.buyFirmware(s, 'quick_boot');
  check('Quick Boot level 2 in Setup tops up to 20 and 10', s.programs.textpad === 20 && s.programs.screensaver === 10);
  s.lifetime = 1e9;
  G.reinstall(s);
  check('Quick Boot level 2 gives 20 and 10 on the next reinstall', s.programs.textpad === 20 && s.programs.screensaver === 10);
  const t = G.newState();
  t.lifetime = 500;
  t.programs.textpad = 3;
  t.firmware = 5;
  G.buyFirmware(t, 'quick_boot');
  check('Quick Boot bought mid-install waits for the next install', t.programs.textpad === 3);
}

// ---- a surge caught after buying Lucky Charm refreshes the running one, no stacking
{
  const s = G.newState();
  s.buffs.push({ kind: 'rate', mult: 7, left: 30, total: 60 });
  s.fw.lucky_charm = 1;
  G.claimEvent(s, 'packet', { kind: 'surge', mult: 7, seconds: 60 });
  const rate = s.buffs.filter((b) => b.kind === 'rate');
  check('a x10.5 surge over a running x7 surge leaves one x10.5 boost', rate.length === 1 && rate[0].mult === 10.5 && rate[0].left === 60, JSON.stringify(rate));
  check('their output multiplier is x10.5, not x73.5', near(G.buffMultiplier(s, 'rate'), 10.5));
  s.clicks = 255;
  G.click(s);
  check('Overdrive still runs beside an event boost', s.buffs.some((b) => G.isOverdrive(b)) && near(G.buffMultiplier(s, 'rate'), 10.5 * OVERDRIVE.mult));
}

// ---- Max buy never picks a count the player cannot afford
{
  const s = G.newState();
  s.programs.textpad = 6;
  s.bytes = 670.9;
  const n = G.maxAffordable(s, 'textpad');
  check('Max buy count is affordable after rounding (6 owned, 670.9 B)', G.programCost(s, 'textpad', n) <= s.bytes && n === 11, `n=${n}`);
  s.programs.textpad = 10;
  s.bytes = 78.88;
  const m = G.maxAffordable(s, 'textpad');
  check('Max buy shows 1 when only 1 is affordable', m === 1 && G.programCost(s, 'textpad', 1) <= s.bytes, `n=${m}`);
}

// ---- long away time runs boosts and cooldowns out over the whole time, output is capped
{
  const s = G.newState();
  s.programs.textpad = 10;
  s.buffs.push({ kind: 'rate', mult: 7, left: 9 * 3600, total: 9 * 3600 });
  s.sorter.cooldownLeft = 9 * 3600;
  const o = G.creditAway(s, 20 * 3600);
  check('20 hours away ends a 9 hour boost and cooldown', s.buffs.length === 0 && s.sorter.cooldownLeft === 0);
  check('20 hours away pays only the 8 hour cap', o.seconds === 8 * 3600);
}

// ---- Best output counts clicks, like Current output
{
  const s = G.newState();
  s.programs.textpad = 10;
  s.clickRate = 5;
  G.tick(s, 0.1);
  check('Best output includes click output', s.stats.bestRate >= G.totalRate(s) + 4);
}

// ---- numbers on screen
check('a balance just under a price rounds down (99,999.4 B)', formatBytes(99999.4) === '97.6 KB', formatBytes(99999.4));
check('a price rounds up (100,000 B)', formatCost(100000) === '97.7 KB', formatCost(100000));
check('an exact price is not bumped up (100 KB)', formatCost(100 * 1024) === '100 KB', formatCost(100 * 1024));
check('a price just under 1 MB rounds up to 1.00 MB', formatCost(1024 * 1023.6) === '1.00 MB', formatCost(1024 * 1023.6));
check('small rates keep a decimal (11.97 B/s)', formatRate(11.97) === '11.9 B/s', formatRate(11.97));
check('tiny rates keep two decimals (0.214 B/s)', formatRate(0.214) === '0.21 B/s', formatRate(0.214));
check('whole rates have no decimal', formatRate(12) === '12 B/s' && formatRate(150.7) === '150 B/s');
check('a running countdown never reads 0s', formatCountdown(0.9) === '1s', formatCountdown(0.9));
check('two minutes reads 2m, not 2m 0s', formatDuration(120) === '2m' && formatDuration(125) === '2m 5s');
check('RB and QB follow YB', formatBytes(2 ** 90) === '1.00 RB' && formatBytes(2 ** 100) === '1.00 QB' && formatBytes(1023 * 2 ** 100) === '1023 QB', `${formatBytes(2 ** 90)} ${formatBytes(2 ** 100)}`);
check('1024 QB and up is scientific notation', formatBytes(2 ** 110) === '1.29e33 B', formatBytes(2 ** 110));
check('a price that rounds up to 1024 QB is scientific too', formatCost(1023.9 * 2 ** 100) === '1.30e33 B', formatCost(1023.9 * 2 ** 100));
check('a x10.5 boost shows as x10.5', formatMult(10.5) === '10.5' && formatMult(17.5) === '17.5');

if (failures) {
  console.log(`\n${failures} rule check(s) failed`);
  process.exit(1);
}
console.log('\nAll rule checks passed');
