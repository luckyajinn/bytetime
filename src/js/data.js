// Static game content: programs, upgrades, apps, mail, firmware.
// Balance numbers live here so they are easy to tune in one place.

export const KB = 1024;
export const MB = KB * 1024;
export const GB = MB * 1024;

export const COST_GROWTH = 1.15;
export const OFFLINE_CAP_SEC = 8 * 3600;

export const OS_VERSIONS = [
  'Apricot', 'Baklava', 'Churro', 'Dango', 'Fudge',
  'Gelato', 'Halva', 'Iced Bun', 'Jalebi', 'Kulfi',
];

export const PROGRAMS = [
  { id: 'textpad', name: 'Text Pad', desc: 'Types out bytes one keystroke at a time.', baseCost: 10, rate: 0.2 },
  { id: 'screensaver', name: 'Screensaver', desc: 'Bouncing shapes that somehow produce data.', baseCost: 120, rate: 1.5 },
  { id: 'mediaplayer', name: 'Media Player', desc: 'Streams endless elevator music. Very large files.', baseCost: 1500, rate: 12 },
  { id: 'webcrawler', name: 'Web Crawler', desc: 'Downloads the whole web, one page at a time.', baseCost: 18000, rate: 90 },
  { id: 'compiler', name: 'Compiler', desc: 'Has been compiling since Tuesday. Nearly done.', baseCost: 220000, rate: 700 },
  { id: 'serverrack', name: 'Server Rack', desc: 'Loud and hot. Keep it away from the curtains.', baseCost: 3000000, rate: 5500 },
  { id: 'renderfarm', name: 'Render Farm', desc: 'Renders one teapot in very high detail, forever.', baseCost: 45000000, rate: 48000 },
  { id: 'quantumdrive', name: 'Quantum Drive', desc: 'Stores every bit as both 0 and 1. Twice the data.', baseCost: 700000000, rate: 420000 },
  // Two new programs arrive with each OS version from Baklava on. They continue the
  // price ladder (x15 cost, x9 output per step) so later versions keep growing.
  ...[
    ['cloudsync', 'Cloud Sync', 'Keeps a copy of everything in the sky. The sky is getting full.', 1],
    ['neuralnet', 'Neural Net', 'Guesses what data you want and makes it early.', 1],
    ['datalake', 'Data Lake', 'So much data it has tides.', 2],
    ['fractalengine', 'Fractal Engine', 'Zooms into a byte and finds more bytes inside.', 2],
    ['hologramserver', 'Hologram Server', 'Serves pages that are not quite there.', 3],
    ['satelliteuplink', 'Satellite Uplink', 'Beams data in from orbit, with a short delay.', 3],
    ['fusioncore', 'Fusion Core', 'Smashes small bytes together into big ones.', 4],
    ['swarmbots', 'Swarm Bots', 'Tiny robots that each carry one bit, very fast.', 4],
    ['dysonarray', 'Dyson Array', 'Wraps a star in solar panels to run one spreadsheet.', 5],
    ['wormholerouter', 'Wormhole Router', 'Sends packets before you click send.', 5],
    ['starforge', 'Star Forge', 'Makes data the old way, out of stars.', 6],
    ['dreamcompiler', 'Dream Compiler', 'Turns your naps into usable files.', 6],
    ['galaxycluster', 'Galaxy Cluster', 'A server farm where every server is a galaxy.', 7],
    ['entropyreverser', 'Entropy Reverser', 'Puts the universe back in order. Slowly.', 7],
    ['multiversemirror', 'Multiverse Mirror', 'Borrows bytes from every version of you.', 8],
    ['realitykernel', 'Reality Kernel', 'The driver everything else runs on. Do not uninstall.', 8],
    ['infiniteloop', 'Infinite Loop', 'It was only supposed to run once.', 9],
    ['bigbyte', 'The Big Byte', 'The first byte. All the others came from it.', 9],
  ].map(([id, name, desc, os], k) => ({ id, name, desc, os, baseCost: 700000000 * Math.pow(15, k + 1), rate: 420000 * Math.pow(9, k + 1) })),
];

// Programs that exist from the start (used for "own n of every program").
export const BASE_PROGRAMS = PROGRAMS.filter((p) => !p.os);

// Upgrade effects:
//   click: multiplies click power
//   program: multiplies one program's output
//   global: multiplies all program output
//   clickFromRate: adds a share of Bytes/s to each click (click upgrades and boosts multiply it)
//   defragTime: adds seconds to the Defrag boost
const PROGRAM_TIERS = [
  { suffix: 'v2', label: '2.0', owned: 5, costMult: 12, mult: 2 },
  { suffix: 'v3', label: 'Pro', owned: 25, costMult: 150, mult: 2 },
  { suffix: 'v4', label: 'Ultra', owned: 50, costMult: 2500, mult: 2 },
  { suffix: 'v5', label: 'Max', owned: 100, costMult: 80000, mult: 3 },
];

const programUpgrades = PROGRAMS.flatMap((p, i) =>
  PROGRAM_TIERS.map((t) => ({
    id: `${p.id}_${t.suffix}`,
    name: `${p.name} ${t.label}`,
    desc: `${p.name} output x${t.mult}.`,
    cost: p.baseCost * t.costMult,
    effect: { type: 'program', target: p.id, mult: t.mult },
    unlock: { owned: [p.id, t.owned] },
    icon: i,
  }))
);

export const UPGRADES = [
  { id: 'mouse_driver', name: 'Better Mouse Driver', desc: 'Click power x2.', cost: 50,
    effect: { type: 'click', mult: 2 }, unlock: { lifetime: 20 } },
  { id: 'double_click', name: 'Double Click Macro', desc: 'Click power x2.', cost: 2500,
    effect: { type: 'click', mult: 2 }, unlock: { clicksInstall: 200 } },
  { id: 'cache_hits', name: 'Cache Hits', desc: 'Each click also adds 0.004% of your Bytes/s. Click upgrades multiply it too.', cost: 40000,
    effect: { type: 'clickFromRate', share: 0.00004 }, unlock: { lifetime: 25 * KB } },
  { id: 'ram_stick', name: 'Extra RAM Stick', desc: 'All programs x1.25.', cost: 100000,
    effect: { type: 'global', mult: 1.25 }, unlock: { lifetime: 60 * KB } },
  // Tier 2
  { id: 'dual_core', name: 'Dual Core CPU', desc: 'All programs x1.5.', cost: 2 * MB,
    effect: { type: 'global', mult: 1.5 }, unlock: { lifetime: 1 * MB } },
  { id: 'gaming_mouse', name: 'Gaming Mouse', desc: 'Click power x3.', cost: 600 * KB,
    effect: { type: 'click', mult: 3 }, unlock: { clicksInstall: 1000, lifetime: 300 * KB } },
  { id: 'cache_hits_2', name: 'Bigger Cache', desc: 'Each click adds another 0.006% of your Bytes/s (0.01% with Cache Hits).', cost: 6 * MB,
    effect: { type: 'clickFromRate', share: 0.00006 }, unlock: { lifetime: 4 * MB } },
  { id: 'defrag_scheduler', name: 'Defrag Scheduler', desc: 'Defrag boosts last 60 seconds longer.', cost: 3 * MB,
    effect: { type: 'defragTime', seconds: 60 }, unlock: { app: 'defrag', lifetime: 2 * MB } },
  { id: 'quad_core', name: 'Quad Core CPU', desc: 'All programs x1.5.', cost: 40 * MB,
    effect: { type: 'global', mult: 1.5 }, unlock: { lifetime: 24 * MB } },
  { id: 'ssd', name: 'Solid State Drive', desc: 'All programs x2.', cost: 600 * MB,
    effect: { type: 'global', mult: 2 }, unlock: { lifetime: 300 * MB } },
  ...programUpgrades,
];

// Firmware: earned by reinstalling, kept forever (until a later OS upgrade).
// Gain is based on bytes processed this install.
export const FIRMWARE_BASE = 16 * MB;

// Per OS version (index 0 is Apricot): how many times more data a Firmware point needs
// than in Apricot, and the Firmware earned in that version an OS Upgrade costs. Tuned with
// a balance sim so every version, Kulfi included, is reachable. See README, Balance.
export const BALANCE = {
  // x300 a version up to Fudge, then x225 a version.
  firmwareScale: [1, 300, 9e4, 2.7e7, 8.1e9, 1.8225e12, 4.100625e14, 9.22640625e16, 2.07594140625e19, 4.6708681640625e21],
  // x3 a version up to Fudge, then x1.5 a version.
  osCost: [50, 150, 450, 1350, 4050, 6075, 9112, 13668, 20502],
};
export const FIRMWARE_BONUS_EACH = 0.03; // every Firmware ever earned adds +3% to programs

// Permanent upgrades bought with Firmware. Cost of level n is cost[n].
export const FIRMWARE_UPGRADES = [
  { id: 'overclock', name: 'Overclock', desc: 'All programs x1.5 per level.', cost: [1, 3, 6, 12, 25] },
  { id: 'turbo_click', name: 'Turbo Clicks', desc: 'Click power x3 per level.', cost: [1, 4, 10] },
  { id: 'quick_boot', name: 'Quick Boot', desc: 'Start each install with 10 Text Pads and 5 Screensavers per level.', cost: [2, 6] },
  { id: 'long_sleep', name: 'Long Sleep', desc: 'Offline progress cap +4 hours per level.', cost: [2, 5, 10] },
  { id: 'bulk_buy', name: 'Bulk Licensing', desc: 'Adds x100 and Max buttons to the Program Store. Kept through OS Upgrades.', cost: [3] },
  { id: 'cheap_licenses', name: 'Cheap Licenses', desc: 'Programs cost 5% less per level.', cost: [4, 9, 18] },
  { id: 'defrag_pro', name: 'Defrag Pro', desc: 'Each block fixed in Defrag is worth 50% more boost.', cost: [3] },
  { id: 'defrag_sweep', name: 'Defrag Sweep', desc: 'Each fix in Defrag also fixes 1 more nearby fragmented block per level (up to 3).', cost: [2, 5] },
  { id: 'lucky_charm', name: 'Lucky Charm', desc: 'Lucky Packet and pop-up prizes are 50% stronger per level: more Bytes, and bigger output and click boosts.', cost: [2, 5, 10] },
  { id: 'packet_radar', name: 'Packet Radar', desc: 'Lucky Packets and pop-ups come 25% more often per level.', cost: [2, 5, 10] },
];

// Click streak: steady clicking on PROCESS builds the click bonus from x1 up to x2 over about
// 10 seconds of play, however fast the clicks come. After 2 seconds without a click it drains
// back to x1 over about 2 seconds. Clicks only; programs are not boosted.
export const STREAK = { mult: 2, buildSec: 10, gapSec: 2, drainSec: 2 };

// Overdrive: every completed byte (each 256th click lights all eight lamps) runs programs
// x2 for 8 seconds, one second per bit. A new byte during Overdrive restarts the 8 seconds.
export const OVERDRIVE = { mult: 2, seconds: 8 };

// Biscuit, Dot's cat, visits now and then (once her intro mail has arrived) and sits on a
// window. Petting her makes programs purr along x1.5 for 30 seconds. On her way out she
// sometimes knocks a junk file into the Recycle Bin. Visits only happen while playing.
export const BISCUIT = { mult: 1.5, seconds: 30, firstSec: 60, gapSec: [480, 900], staySec: 30, junkChance: 0.35 };

// Daily update: three small goals a day, picked from the list below by the local date.
// Finishing all three gives programs x3 for 10 minutes and one piece of a wallpaper (7 pieces
// complete it). Missing a day costs nothing; the streak just starts over.
// counter: which running count the goal follows (game.js dailyCounter). need: an app that
// must be installed, or 'events' for random events.
export const DAILY = {
  mult: 3, seconds: 600, pieces: 7,
  goals: [
    { id: 'clicks', text: 'Click PROCESS {n} times', sizes: [300, 600, 1000] },
    { id: 'bytes', text: 'Complete {n} bytes on the PROCESS lamps', sizes: [2, 3, 4] },
    { id: 'programs', text: 'Buy {n} programs', sizes: [25, 50, 100] },
    { id: 'upgrades', text: 'Install {n} Control Center upgrades', sizes: [3, 5], need: 'control' },
    { id: 'junk', text: 'Delete {n} junk files', sizes: [10, 20], need: 'recycle' },
    { id: 'packets', text: 'Catch {n} Lucky Packets or pop-up prizes', sizes: [2, 3, 5], need: 'events' },
    { id: 'defragRuns', text: 'Run Defrag {n} times', sizes: [2, 3], need: 'defrag' },
    { id: 'defragBest', text: 'Fix {n} blocks in one Defrag run', sizes: [20, 30, 40], need: 'defrag' },
    { id: 'sorterCorrect', text: 'Sort {n} packets correctly', sizes: [25, 40, 60], need: 'sorter' },
    { id: 'sorterRuns', text: 'Play {n} rounds of Packet Sorter', sizes: [2, 3], need: 'sorter' },
  ],
};

// Challenge installs: a reinstall with a rule, found in the Firmware app from Fudge on. The
// goal is Firmware earned in that install, a share of the Firmware earned in this version so
// far (at least min). A finished challenge keeps its reward until the next OS Upgrade, when
// all of them can be done again.
// Shares were tuned with a greedy 3 clicks/s player across Fudge: each takes about 2 to 40 minutes, and
// Speedrun about 1 to 10 minutes of its 15. Without upgrades output falls far behind late in a
// version, so Offline Control asks for much less.
export const CHALLENGES = {
  unlockOs: 4,
  list: [
    { id: 'unplugged', name: 'Unplugged', rule: 'No clicking PROCESS.', share: 0.25, min: 5, reward: { type: 'click', mult: 2 }, rewardText: 'Clicks x2' },
    { id: 'newest', name: 'Cutting Edge', rule: 'Only the newest program you have found is for sale.', share: 0.25, min: 5, reward: { type: 'global', mult: 1.1 }, rewardText: 'All programs x1.1' },
    { id: 'speedrun', name: 'Speedrun', rule: 'Reach the goal within 15 minutes of the install.', share: 0.12, min: 3, timeSec: 900, reward: { type: 'global', mult: 1.1 }, rewardText: 'All programs x1.1' },
    { id: 'offline', name: 'Offline Control', rule: 'The Control Center is offline: no upgrades.', share: 0.04, min: 3, reward: { type: 'global', mult: 1.15 }, rewardText: 'All programs x1.15' },
  ],
};

// Hall of Fame boards. stat is the personal best in state.stats; steam is the leaderboard
// name in Steamworks (the game creates it if it is missing). low: a smaller score is better.
export const LEADERBOARDS = [
  { id: 'sorter', name: 'Packet Sorter', stat: 'bestSorter', steam: 'PACKET_SORTER_BEST', unit: 'points' },
  { id: 'defrag', name: 'Defrag', stat: 'bestDefrag', steam: 'DEFRAG_BEST_RUN', unit: 'blocks' },
  { id: 'kulfi', name: 'Fastest to Kulfi', stat: 'kulfiTime', steam: 'FASTEST_TO_KULFI', unit: 'time', low: true },
];

// Defrag mini-game
export const DEFRAG = {
  cols: 16,
  rows: 9,
  roundSec: 20,
  boostSec: 120,
  cooldownSec: 180,
  boostPerBlock: 0.03,
  maxBoost: 2.5,
  fullBoost: 5, // fixing every block on the grid in one round (the round ends at once)
  spawnPerTick: 3, // new red blocks every 0.35 s, enough that the whole grid can turn red in time
  missPenalty: 3, // clicking a block that is not fragmented takes this many off the score
  chain: 1, // a fix also repairs this many fragmented blocks nearby (more with Defrag Sweep)
  chainRange: 2, // "nearby": up to this many cells away, closest first
};

// Random events: a Lucky Packet floating across the desktop, or a pop-up offer window.
export const EVENTS = {
  unlockLifetime: 1 * KB, // events start after this much data in the first install
  // An account's first events come sooner: the first is always a Lucky Packet with a
  // Burst (about a minute after 1 KB), a missed first packet comes back soon, and the
  // second event is a click Frenzy. After that, the normal timing below.
  first: { delaySec: 60, missedGap: [45, 75], earlyGap: [70, 110], earlyCount: 2, minClicks: 60, burstSec: 240 },
  minGapSec: 150,
  maxGapSec: 420,
  packetSec: 13, // how long a packet stays on screen
  popupSec: 45, // pop-up windows close themselves after this
  popupChance: 0.3,
  rewards: [
    { kind: 'burst', weight: 50 }, // instant Bytes
    { kind: 'surge', weight: 32, mult: 7, seconds: 60 }, // program output boost
    { kind: 'frenzy', weight: 18, mult: 50, seconds: 15 }, // click power boost
  ],
  burstRateSec: 240, // a burst pays 4 minutes of output...
  burstMinClicks: 30, // ...but never less than 30 clicks worth
  charmPerLevel: 0.5, // Lucky Charm Firmware upgrade: every prize +50% per level
  radarPerLevel: 0.25, // Packet Radar Firmware upgrade: events 25% more often per level
};

// Packet Sorter mini-game: sort packets into the right bins before time runs out.
export const SORTER = {
  roundSec: 30,
  cooldownSec: 240,
  rewardSecPerPoint: 6, // each correct sort is worth 6 seconds of output
  minClicksPerPoint: 3, // and never less than 3 clicks worth per point
  mistakePenalty: 1, // points lost per wrong bin
  // Combos (owner request): every correct sort in a row speeds the belt and the packet flow
  // up 8%, to at most x2.5, and is worth more: 1 point, 2 from the 10th in a row, 3 from the
  // 20th. A wrong bin costs a point, ends the combo (back to starting speed) and clears the
  // sorts you keyed ahead.
  queueMax: 5, // sorts you can key ahead for packets still riding the belt
  comboSpeedStep: 0.08,
  comboSpeedMax: 2.5,
  comboTiers: [10, 20],
  bins: ['red', 'green', 'blue'], // three packet types, one bin each
};

// Recycle Bin junk
export const JUNK = {
  minGapSec: 45,
  maxGapSec: 110,
  max: 6,
  rewardSec: 25, // each file is worth this many seconds of production
  minReward: 8,
  names: [
    'old_homework.txt', 'temp_0042.tmp', 'cat_photo (3).bmp', 'untitled.doc', 'setup_log.log',
    'backup_backup.bak', 'screenshot_final_v2.png', 'driver_old.sys.bak', 'notes (copy).txt',
    'readme_dont.txt', 'music_mix_07.wav', 'cache_7f3a.dat', 'thumbs.db', 'resume_2003.doc',
    'new folder (5).zip', 'error_report.txt', 'game_save_old.sav', 'banner_ad.gif',
  ],
};

// Desktop apps and what unlocks them.
export const APPS = [
  { id: 'processor', name: 'Byte Processor', unlock: null, hint: '' },
  { id: 'store', name: 'Program Store', unlock: null, hint: '' },
  { id: 'control', name: 'Control Center', unlock: { anyProgram: true }, hint: 'Buy your first program' },
  { id: 'mail', name: 'Mail', unlock: { lifetime: KB }, hint: 'Process 1 KB' },
  // Spaced so something new arrives every minute or two in the first install.
  { id: 'recycle', name: 'Recycle Bin', unlock: { lifetime: 4 * KB }, hint: 'Process 4 KB' },
  { id: 'taskmgr', name: 'Task Manager', unlock: { lifetime: 20 * KB }, hint: 'Process 20 KB' },
  { id: 'defrag', name: 'Defrag', unlock: { lifetime: 64 * KB }, hint: 'Process 64 KB' },
  { id: 'sorter', name: 'Packet Sorter', unlock: { lifetime: 4 * MB }, hint: 'Process 4 MB' },
  { id: 'firmware', name: 'Firmware', unlock: { lifetime: MB }, hint: 'Process 1 MB' },
  { id: 'achievements', name: 'Achievements', unlock: { achievements: 4 }, hint: 'Earn 4 achievements' },
  { id: 'update', name: 'ByteTime Update', unlock: { lifetime: 256 * KB }, hint: 'Process 256 KB' },
  { id: 'music', name: 'Music', unlock: null, hint: '' },
  { id: 'help', name: 'Help and Controls', unlock: null, hint: '' },
  { id: 'settings', name: 'Settings', unlock: null, hint: '' },
];

// Mail arrives when its trigger is met. Senders are made up.
export const MAILS = [
  { id: 'welcome', from: 'ByteTime Support', subject: 'Welcome to ByteTime OS', trigger: { lifetime: KB }, body: [
    'Thanks for installing ByteTime OS, version Apricot.',
    'Your first kilobyte has been processed. Most of our users never turn the computer on.',
    'Programs keep working while you are away.',
  ] },
  // Rex sets a rate to beat, five times, in an account's first install only.
  { id: 'rex_1', from: 'Rex (across the street)', subject: 'new computer?', trigger: { lifetime: 2 * KB, firstInstall: true, playTimeUnder: 3600 }, body: [
    'Saw the box in your recycling. Nice. Mine does 20 B/s. Just so you know.',
  ] },
  { id: 'rex_2', from: 'Rex (across the street)', subject: 're: new computer?', trigger: { rate: 20, firstInstall: true, playTimeUnder: 3600 }, body: [
    '20 B/s, Dot says. Cute. I bought another Screensaver. Mine does 80 B/s now.',
  ] },
  { id: 'rex_3', from: 'Rex (across the street)', subject: 'ok', trigger: { rate: 80, firstInstall: true, playTimeUnder: 3600 }, body: [
    "Fine. 80. I've been up all night. 300 B/s. Your move.",
  ] },
  { id: 'rex_4', from: 'Rex (across the street)', subject: 'whatever', trigger: { rate: 300, firstInstall: true, playTimeUnder: 3600 }, body: [
    'Not mad. My machine does 1 KB/s now. It also has a racing stripe.',
  ] },
  { id: 'rex_5', from: 'Rex (across the street)', subject: 'brb', trigger: { rate: KB, firstInstall: true, playTimeUnder: 3600 }, body: [
    'My computer is making a noise like a kettle. Taking a short break. This is not over.',
  ] },
  // Rex again, after reinstalls: a short second arc.
  { id: 'rex_6', from: 'Rex (across the street)', subject: 'wait what', trigger: { reinstalls: 1, lifetime: MB, osVersionBelow: 1 }, body: [
    "Dot says you wiped your whole computer on purpose and it came back faster. That's not how computers work.",
    "I'm going to try it. If mine catches fire I'm sending you the bill.",
  ] },
  { id: 'rex_7', from: 'Rex (across the street)', subject: 'reinstall number three', trigger: { reinstalls: 3, osVersionBelow: 1 }, body: [
    'Okay, it worked. My machine is faster too. I timed my last install. Beat that.',
    "You can't see my times. That's the point.",
  ] },
  { id: 'rex_8', from: 'Rex (across the street)', subject: 'truce?', trigger: { reinstalls: 5, osVersionBelow: 1 }, body: [
    "Five reinstalls. Fine. Respect. I heard a new OS version is coming. Baklava. I'm getting it first.",
  ] },
  // Pip teases the next version while Firmware builds up in Apricot.
  { id: 'pip_baklava_1', from: 'Pip (OS Team)', subject: 'Psst: Baklava', trigger: { firmwareTotal: 10, osVersionBelow: 1 }, body: [
    'Hi, Pip here. You have earned 10 Firmware. At 50 Firmware you can upgrade to ByteTime OS Baklava.',
    'It is a whole new version. New colors, a new wallpaper, its own music and two new programs. Programs and clicks get a permanent x3, though your Firmware starts over.',
  ] },
  { id: 'pip_baklava_2', from: 'Pip (OS Team)', subject: 'Halfway to Baklava', trigger: { firmwareTotal: 25, osVersionBelow: 1 }, body: [
    'Halfway to 50 Firmware. Before you upgrade, spend any spare Firmware on cosmetics in Setup. Cosmetics stay forever.',
  ] },
  { id: 'pip_baklava_3', from: 'Pip (OS Team)', subject: 'Almost there', trigger: { firmwareTotal: 40, osVersionBelow: 1 }, body: [
    '40 Firmware. One or two more reinstalls and Baklava is yours. The upgrade button is in the Firmware app, right under Reinstall.',
  ] },
  { id: 'settling', from: 'ByteTime Support', subject: 'Your mouse warms up', trigger: { playTime: 600, firstInstall: true, playTimeUnder: 1200 }, body: [
    'Click PROCESS steadily and your mouse warms up. The meter under the lamps fills, and clicks build up to double.',
    'Stop for a couple of seconds and it cools back down. Your programs are not affected either way.',
  ] },
  { id: 'recycle_tip', from: 'ByteTime Support', subject: 'Your Recycle Bin is filling up', trigger: { lifetime: 4 * KB }, body: [
    'Old files pile up in the Recycle Bin over time.',
    'Deleting them for good frees up space, and the space comes back as Bytes. Engineering is looking into it.',
  ] },
  { id: 'biscuit_home', from: 'Dot (next door)', subject: 'was Biscuit at yours?', trigger: { biscuitPets: 1 }, body: [
    'Biscuit came home purring and smelling like warm electronics. I think she was at your place.',
    "She sleeps better near a busy fan. Let her in whenever she turns up, she won't touch the cables. Much.",
  ] },
  { id: 'daily_intro', from: 'Pip (OS Team)', subject: 'Daily updates', trigger: { app: 'update' }, body: [
    'Hi, Pip again. We ship a small ByteTime update every day: three little goals in the ByteTime Update app.',
    'Finish all three for a 10 minute speed boost and a piece of a wallpaper. Skip a day and nothing breaks. I promise.',
  ] },
  { id: 'challenge_intro', from: 'Pip (OS Team)', subject: 'Challenge installs', trigger: { osVersion: 4 }, body: [
    'Fudge comes with challenge installs. Open the Firmware app: a challenge is a reinstall with one rule, like no clicking.',
    'Finish one and its reward lasts until your next OS Upgrade. Then you can do them all again on the new version.',
  ] },
  { id: 'neighbor', from: 'Dot (next door)', subject: 'is that your fan?', trigger: { owned: ['screensaver', 5] }, body: [
    "Hi, it's Dot from next door. I can hear your computer fan through the wall.",
    "Not complaining. It's kind of relaxing. I fell asleep to it last night.",
  ] },
  { id: 'taskmgr_tip', from: 'ByteTime Support', subject: 'New tool: Task Manager', trigger: { lifetime: 20 * KB }, body: [
    'You have processed 20 KB. Task Manager is now on your desktop.',
    'Processes shows which programs are pulling their weight. Performance graphs your output over time.',
  ] },
  { id: 'defrag_tip', from: 'ByteTime Support', subject: 'Your drive is fragmented', trigger: { lifetime: 64 * KB }, body: [
    'Our scan found fragmented blocks on your drive. Run Defrag and click the red blocks to fix them.',
    'The more you fix in one run, the bigger the speed boost. Defrag needs a few minutes to cool down between runs.',
  ] },
  { id: 'crawler', from: 'Dot (next door)', subject: 'my internet is slow', trigger: { owned: ['webcrawler', 1] }, body: [
    'Weird question, but are you downloading the entire internet?',
    'My video keeps buffering. Just asking.',
  ] },
  { id: 'megabyte', from: 'ByteTime Support', subject: 'One megabyte', trigger: { lifetime: MB }, body: [
    'You have processed one megabyte. Our records show your machine is now the busiest on the street.',
    'Users who get well past this point tend to reinstall the OS. We cannot imagine why.',
  ] },
  { id: 'firmware_tip', from: 'ByteTime Support', subject: 'About reinstalling', trigger: { lifetime: MB }, body: [
    'A fresh install wipes your Bytes, programs and upgrades. In return, your machine keeps Firmware.',
    'Firmware stays through reinstalls and only starts over at an OS Upgrade. Every point makes your programs faster, and you can spend it on upgrades that last until then.',
    'Open the Firmware app to see how much a reinstall would give you right now. The first point comes at 16 MB.',
  ] },
  ...OS_VERSIONS.slice(1).map((v, i) => {
    const news = PROGRAMS.filter((p) => p.os === i + 1).map((p) => p.name);
    return { id: `os_programs_${i + 1}`, from: 'Pip (OS Team)', subject: `New in ${v}: ${news.join(' and ')}`, trigger: { osVersion: i + 1 }, body: [
      `${v} is installed! It adds two programs to the Program Store: ${news.join(' and ')}.`,
      'They are priced for the bigger numbers this version runs at, so expect to save up.',
    ] };
  }),
  { id: 'reinstalled', from: 'Dot (next door)', subject: 'did you just reset everything?', trigger: { reinstalls: 1 }, body: [
    'The fan went quiet for a second, then got louder than ever.',
    "I'm starting to think you know what you're doing.",
  ] },
];
