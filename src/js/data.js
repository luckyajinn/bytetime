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
  missPenalty: 3, // clicking a block that is not fragmented undoes this many fixed blocks
};

// Random events: a Lucky Packet floating across the desktop, or a pop-up offer window.
export const EVENTS = {
  unlockLifetime: 4 * KB, // events start after this much data in the first install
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
  { id: 'recycle', name: 'Recycle Bin', unlock: { lifetime: 8 * KB }, hint: 'Process 8 KB' },
  { id: 'taskmgr', name: 'Task Manager', unlock: { lifetime: 50 * KB }, hint: 'Process 50 KB' },
  { id: 'defrag', name: 'Defrag', unlock: { lifetime: 256 * KB }, hint: 'Process 256 KB' },
  { id: 'sorter', name: 'Packet Sorter', unlock: { lifetime: 4 * MB }, hint: 'Process 4 MB' },
  { id: 'firmware', name: 'Firmware', unlock: { lifetime: 8 * MB }, hint: 'Process 8 MB' },
  { id: 'achievements', name: 'Achievements', unlock: { lifetime: KB }, hint: 'Process 1 KB' },
  { id: 'perfmon', name: 'Performance Monitor', unlock: { lifetime: MB }, hint: 'Process 1 MB' },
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
  { id: 'recycle_tip', from: 'ByteTime Support', subject: 'Your Recycle Bin is filling up', trigger: { lifetime: 8 * KB }, body: [
    'Old files pile up in the Recycle Bin over time.',
    'Deleting them for good frees up space, and somehow that turns into Bytes. We do not fully understand it either.',
  ] },
  { id: 'neighbor', from: 'Dot (next door)', subject: 'is that your fan?', trigger: { owned: ['screensaver', 5] }, body: [
    'Hi, I can hear your computer fan through the wall.',
    'Not complaining. It is kind of relaxing. Whatever you are doing in there, keep it up.',
  ] },
  { id: 'taskmgr_tip', from: 'ByteTime Support', subject: 'New tool: Task Manager', trigger: { lifetime: 50 * KB }, body: [
    'You have processed 50 KB. Task Manager is now on your desktop.',
    'Use it to see which programs are pulling their weight.',
  ] },
  { id: 'defrag_tip', from: 'ByteTime Support', subject: 'Your drive is fragmented', trigger: { lifetime: 256 * KB }, body: [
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
  { id: 'firmware_tip', from: 'ByteTime Support', subject: 'About reinstalling', trigger: { lifetime: 8 * MB }, body: [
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
