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
  { id: 'compiler', name: 'Compiler', desc: 'Builds builds that build more builds.', baseCost: 220000, rate: 700 },
  { id: 'serverrack', name: 'Server Rack', desc: 'Loud, hot, and extremely productive.', baseCost: 3000000, rate: 5500 },
  { id: 'renderfarm', name: 'Render Farm', desc: 'Renders one teapot in very high detail, forever.', baseCost: 45000000, rate: 48000 },
  { id: 'quantumdrive', name: 'Quantum Drive', desc: 'Stores every bit as both 0 and 1. Twice the data.', baseCost: 700000000, rate: 420000 },
  // Two new programs arrive with each OS version from Baklava on. They continue the
  // price ladder (x15 cost, x9 output per step) so later versions keep growing.
  ...[
    ['cloudsync', 'Cloud Sync', 'Keeps a copy of everything in the sky. The sky is getting full.', 1],
    ['neuralnet', 'Neural Net', 'Guesses what data you want and makes it early.', 1],
    ['datalake', 'Data Lake', 'So much data it has tides. Do not swim after eating.', 2],
    ['fractalengine', 'Fractal Engine', 'Zooms into a byte and finds more bytes inside.', 2],
    ['hologramserver', 'Hologram Server', 'Serves pages that are not quite there.', 3],
    ['satelliteuplink', 'Satellite Uplink', 'Beams data in from orbit, with a short delay.', 3],
    ['fusioncore', 'Fusion Core', 'Smashes small bytes together into big ones.', 4],
    ['swarmbots', 'Swarm Bots', 'Tiny robots that each carry one bit, very fast.', 4],
    ['dysonarray', 'Dyson Array', 'Wraps a star in solar panels to run one spreadsheet.', 5],
    ['wormholerouter', 'Wormhole Router', 'Sends packets before you click send.', 5],
    ['starforge', 'Star Forge', 'Hammers raw stardust into fresh data.', 6],
    ['dreamcompiler', 'Dream Compiler', 'Turns your naps into usable files.', 6],
    ['galaxycluster', 'Galaxy Cluster', 'A server farm where every server is a galaxy.', 7],
    ['entropyreverser', 'Entropy Reverser', 'Unshuffles the universe, one byte at a time.', 7],
    ['multiversemirror', 'Multiverse Mirror', 'Borrows bytes from every version of you.', 8],
    ['realitykernel', 'Reality Kernel', 'The low-level driver that runs everything.', 8],
    ['infiniteloop', 'Infinite Loop', 'Never ends. Never stops. Never asks why.', 9],
    ['bigbyte', 'The Big Byte', 'Where all data began, and where it all ends up.', 9],
  ].map(([id, name, desc, os], k) => ({ id, name, desc, os, baseCost: 700000000 * Math.pow(15, k + 1), rate: 420000 * Math.pow(9, k + 1) })),
];

// Programs that exist from the start (used for "own n of every program").
export const BASE_PROGRAMS = PROGRAMS.filter((p) => !p.os);

// Upgrade effects:
//   click: multiplies click power
//   program: multiplies one program's output
//   global: multiplies all program output
//   clickFromRate: adds a share of Bytes/s to each click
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
  { id: 'cache_hits', name: 'Cache Hits', desc: 'Each click also adds 2% of your Bytes/s.', cost: 40000,
    effect: { type: 'clickFromRate', share: 0.02 }, unlock: { lifetime: 25 * KB } },
  { id: 'ram_stick', name: 'Extra RAM Stick', desc: 'All programs +25%.', cost: 100000,
    effect: { type: 'global', mult: 1.25 }, unlock: { lifetime: 60 * KB } },
  // Tier 2
  { id: 'dual_core', name: 'Dual Core CPU', desc: 'All programs +50%.', cost: 2 * MB,
    effect: { type: 'global', mult: 1.5 }, unlock: { lifetime: 1 * MB } },
  { id: 'gaming_mouse', name: 'Gaming Mouse', desc: 'Click power x3.', cost: 600 * KB,
    effect: { type: 'click', mult: 3 }, unlock: { clicksInstall: 1000, lifetime: 300 * KB } },
  { id: 'cache_hits_2', name: 'Bigger Cache', desc: 'Each click also adds 3% more of your Bytes/s.', cost: 6 * MB,
    effect: { type: 'clickFromRate', share: 0.03 }, unlock: { lifetime: 4 * MB } },
  { id: 'defrag_scheduler', name: 'Defrag Scheduler', desc: 'Defrag boosts last 60 seconds longer.', cost: 3 * MB,
    effect: { type: 'defragTime', seconds: 60 }, unlock: { app: 'defrag', lifetime: 2 * MB } },
  { id: 'quad_core', name: 'Quad Core CPU', desc: 'All programs +50%.', cost: 40 * MB,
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
];

// New mouse: in an account's very first install, clicks count x2 for the first 10 minutes
// of play, then ease back to x1 by minute 15. Clicks only (programs are not boosted, so the
// economy and the first reinstall barely move). Play time only, so it waits while away.
export const FRESH = { mult: 2, fullSec: 600, endSec: 900 };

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
};

// Packet Sorter mini-game: sort packets into the right bins before time runs out.
export const SORTER = {
  roundSec: 30,
  cooldownSec: 240,
  rewardSecPerPoint: 6, // each correct sort is worth 6 seconds of output
  minClicksPerPoint: 3, // and never less than 3 clicks worth per point
  mistakePenalty: 1, // points lost per wrong bin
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
  { id: 'perfmon', name: 'Performance Monitor', unlock: { lifetime: 2 * MB }, hint: 'Process 2 MB' },
  { id: 'music', name: 'Music', unlock: null, hint: '' },
  { id: 'help', name: 'Help and Controls', unlock: null, hint: '' },
  { id: 'settings', name: 'Settings', unlock: null, hint: '' },
];

// Mail arrives when its trigger is met. Senders are made up.
export const MAILS = [
  { id: 'welcome', from: 'ByteTime Support', subject: 'Welcome to ByteTime OS', trigger: { lifetime: KB }, body: [
    'Thanks for installing ByteTime OS, version Apricot.',
    'Your first kilobyte is processed. That is a real milestone. Most users never get this far, mainly because they never turn the computer on.',
    'Tip: programs keep working while you are away. Leave them running and come back later.',
  ] },
  // Rex sets a rate to beat, five times, in an account's first install only.
  { id: 'rex_1', from: 'Rex (across the street)', subject: 'new computer?', trigger: { lifetime: 2 * KB, firstInstall: true, playTimeUnder: 3600 }, body: [
    'Saw the box in your recycling. Nice. Mine does 20 B/s. Just so you know.',
  ] },
  { id: 'rex_2', from: 'Rex (across the street)', subject: 're: new computer?', trigger: { rate: 20, firstInstall: true, playTimeUnder: 3600 }, body: [
    '20 B/s, Dot says. Cute. I bought another Screensaver. Mine does 80 B/s now.',
  ] },
  { id: 'rex_3', from: 'Rex (across the street)', subject: 'ok', trigger: { rate: 80, firstInstall: true, playTimeUnder: 3600 }, body: [
    'Fine. 80. I have been up all night. 300 B/s. Your move.',
  ] },
  { id: 'rex_4', from: 'Rex (across the street)', subject: 'whatever', trigger: { rate: 300, firstInstall: true, playTimeUnder: 3600 }, body: [
    'I am not mad. I am just letting you know my machine does 1 KB/s and has a racing stripe now.',
  ] },
  { id: 'rex_5', from: 'Rex (across the street)', subject: 'brb', trigger: { rate: KB, firstInstall: true, playTimeUnder: 3600 }, body: [
    'My computer is making a noise like a kettle. Taking a short break. This is not over.',
  ] },
  // Rex again, after reinstalls: a short second arc.
  { id: 'rex_6', from: 'Rex (across the street)', subject: 'wait what', trigger: { reinstalls: 1, lifetime: MB, osVersionBelow: 1 }, body: [
    'Dot says you wiped your whole computer on purpose and it came back faster. That is not how computers work.',
    'I am going to try it. If mine catches fire I am sending you the bill.',
  ] },
  { id: 'rex_7', from: 'Rex (across the street)', subject: 'reinstall number three', trigger: { reinstalls: 3, osVersionBelow: 1 }, body: [
    'Okay, it worked. My machine is faster too. I timed my last install. Beat that.',
    'You cannot see my times. That is the point.',
  ] },
  { id: 'rex_8', from: 'Rex (across the street)', subject: 'truce?', trigger: { reinstalls: 5, osVersionBelow: 1 }, body: [
    'Five reinstalls. Respect. I heard there is a whole new version of the OS coming. Baklava. Sounds delicious.',
  ] },
  // Pip teases the next version while Firmware builds up in Apricot.
  { id: 'pip_baklava_1', from: 'Pip (OS Team)', subject: 'Psst: Baklava', trigger: { firmwareTotal: 10, osVersionBelow: 1 }, body: [
    'Hi, Pip here. You have earned 10 Firmware. At 50 Firmware you can upgrade to ByteTime OS Baklava.',
    'It is a proper new version: new colors, a new wallpaper, its own music, two new programs, and everything runs three times faster.',
  ] },
  { id: 'pip_baklava_2', from: 'Pip (OS Team)', subject: 'Halfway to Baklava', trigger: { firmwareTotal: 25, osVersionBelow: 1 }, body: [
    'Halfway to 50 Firmware. Tip: before you upgrade, spend any spare Firmware on cosmetics in Setup. Cosmetics stay forever.',
  ] },
  { id: 'pip_baklava_3', from: 'Pip (OS Team)', subject: 'Almost there', trigger: { firmwareTotal: 40, osVersionBelow: 1 }, body: [
    '40 Firmware. One or two more reinstalls and Baklava is yours. The upgrade button is in the Firmware app, right under Reinstall.',
  ] },
  { id: 'settling', from: 'ByteTime Support', subject: 'Your new machine is settling in', trigger: { playTime: 600, firstInstall: true, playTimeUnder: 1200 }, body: [
    'A new ByteTime machine comes with a new mouse. For your first ten minutes of play its ball is perfectly clean, so every click counts double.',
    'Over the next five minutes it picks up a little dust and eases back to normal. Nothing is lost, and your programs are not affected.',
  ] },
  { id: 'recycle_tip', from: 'ByteTime Support', subject: 'Your Recycle Bin is filling up', trigger: { lifetime: 4 * KB }, body: [
    'Old files pile up in the Recycle Bin over time.',
    'Deleting them for good frees up space, and somehow that turns into Bytes. We do not fully understand it either.',
  ] },
  { id: 'neighbor', from: 'Dot (next door)', subject: 'is that your fan?', trigger: { owned: ['screensaver', 5] }, body: [
    'Hi, I can hear your computer fan through the wall.',
    'Not complaining. It is kind of relaxing. Whatever you are doing in there, keep it up.',
  ] },
  { id: 'taskmgr_tip', from: 'ByteTime Support', subject: 'New tool: Task Manager', trigger: { lifetime: 20 * KB }, body: [
    'You have processed 20 KB. Task Manager is now on your desktop.',
    'Use it to see which programs are pulling their weight.',
  ] },
  { id: 'defrag_tip', from: 'ByteTime Support', subject: 'Your drive is fragmented', trigger: { lifetime: 64 * KB }, body: [
    'Our scan found fragmented blocks on your drive. Run Defrag and click the red blocks to fix them.',
    'The more you fix in one run, the bigger the speed boost. Defrag needs a few minutes to cool down between runs.',
  ] },
  { id: 'crawler', from: 'Dot (next door)', subject: 'my internet is slow', trigger: { owned: ['webcrawler', 1] }, body: [
    'Weird question, but are you downloading the entire internet?',
    'My video keeps buffering. Just asking.',
  ] },
  { id: 'megabyte', from: 'ByteTime Support', subject: 'One megabyte!', trigger: { lifetime: MB }, body: [
    'One whole megabyte. Our records show your machine is now the busiest one on the street.',
    'Rumor has it that users who reach a lot more than this start thinking about a fresh reinstall. We cannot imagine why.',
  ] },
  { id: 'firmware_tip', from: 'ByteTime Support', subject: 'About reinstalling', trigger: { lifetime: MB }, body: [
    'A fresh install wipes your Bytes, programs and upgrades. In return, your machine keeps Firmware.',
    'Firmware never goes away. Every point makes your programs faster, and you can spend it on permanent upgrades.',
    'Open the Firmware app to see how much a reinstall would give you right now. The first point comes at 16 MB.',
  ] },
  ...OS_VERSIONS.slice(1).map((v, i) => {
    const news = PROGRAMS.filter((p) => p.os === i + 1).map((p) => p.name);
    return { id: `os_programs_${i + 1}`, from: 'Pip (OS Team)', subject: `New in ${v}: ${news.join(' and ')}`, trigger: { osVersion: i + 1 }, body: [
      `Welcome to ByteTime OS ${v}! This version ships with two new programs in the Program Store: ${news.join(' and ')}.`,
      'They are expensive, but they are built for the bigger numbers this version can handle. Save up and give them a try.',
    ] };
  }),
  { id: 'reinstalled', from: 'Dot (next door)', subject: 'did you just reset everything?', trigger: { reinstalls: 1 }, body: [
    'The fan went quiet for a second, then got louder than ever.',
    'I am starting to think you know what you are doing.',
  ] },
];
