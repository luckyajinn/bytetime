// Static game content: programs, upgrades, apps, mail.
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
];

// Upgrade effects:
//   click: multiplies click power
//   program: multiplies one program's output
//   global: multiplies all program output
//   clickFromRate: adds a share of Bytes/s to each click
const programUpgrades = PROGRAMS.flatMap((p, i) => [
  {
    id: `${p.id}_v2`,
    name: `${p.name} 2.0`,
    desc: `${p.name} output x2.`,
    cost: p.baseCost * 12,
    effect: { type: 'program', target: p.id, mult: 2 },
    unlock: { owned: [p.id, 5] },
    icon: i,
  },
  {
    id: `${p.id}_v3`,
    name: `${p.name} Pro`,
    desc: `${p.name} output x2.`,
    cost: p.baseCost * 150,
    effect: { type: 'program', target: p.id, mult: 2 },
    unlock: { owned: [p.id, 25] },
    icon: i,
  },
]);

export const UPGRADES = [
  {
    id: 'mouse_driver',
    name: 'Better Mouse Driver',
    desc: 'Click power x2.',
    cost: 50,
    effect: { type: 'click', mult: 2 },
    unlock: { lifetime: 20 },
  },
  {
    id: 'double_click',
    name: 'Double Click Macro',
    desc: 'Click power x2.',
    cost: 2500,
    effect: { type: 'click', mult: 2 },
    unlock: { clicks: 200 },
  },
  {
    id: 'cache_hits',
    name: 'Cache Hits',
    desc: 'Each click also adds 2% of your Bytes/s.',
    cost: 40000,
    effect: { type: 'clickFromRate', share: 0.02 },
    unlock: { lifetime: 25 * KB },
  },
  {
    id: 'ram_stick',
    name: 'Extra RAM Stick',
    desc: 'All programs +25%.',
    cost: 100000,
    effect: { type: 'global', mult: 1.25 },
    unlock: { lifetime: 60 * KB },
  },
  ...programUpgrades,
];

// Desktop apps and what unlocks them.
export const APPS = [
  { id: 'processor', name: 'Byte Processor', unlock: null, hint: '' },
  { id: 'store', name: 'Program Store', unlock: null, hint: '' },
  { id: 'control', name: 'Control Center', unlock: { anyProgram: true }, hint: 'Buy your first program' },
  { id: 'mail', name: 'Mail', unlock: { lifetime: KB }, hint: 'Process 1 KB' },
  { id: 'taskmgr', name: 'Task Manager', unlock: { lifetime: 50 * KB }, hint: 'Process 50 KB' },
  { id: 'settings', name: 'Settings', unlock: null, hint: '' },
];

// Mail arrives when its trigger is met. Senders are made up.
export const MAILS = [
  {
    id: 'welcome',
    from: 'ByteTime Support',
    subject: 'Welcome to ByteTime OS',
    trigger: { lifetime: KB },
    body: [
      'Thanks for installing ByteTime OS, version Apricot.',
      'Your first kilobyte is processed. That is a real milestone. Most users never get this far, mainly because they never turn the computer on.',
      'Tip: programs keep working while you are away. Leave them running and come back later.',
    ],
  },
  {
    id: 'neighbor',
    from: 'Dot (next door)',
    subject: 'is that your fan?',
    trigger: { owned: ['screensaver', 5] },
    body: [
      'Hi, I can hear your computer fan through the wall.',
      'Not complaining. It is kind of relaxing. Whatever you are doing in there, keep it up.',
    ],
  },
  {
    id: 'taskmgr_tip',
    from: 'ByteTime Support',
    subject: 'New tool: Task Manager',
    trigger: { lifetime: 50 * KB },
    body: [
      'You have processed 50 KB. Task Manager is now on your desktop.',
      'Use it to see which programs are pulling their weight.',
    ],
  },
  {
    id: 'crawler',
    from: 'Dot (next door)',
    subject: 'my internet is slow',
    trigger: { owned: ['webcrawler', 1] },
    body: [
      'Weird question, but are you downloading the entire internet?',
      'My video keeps buffering. Just asking.',
    ],
  },
  {
    id: 'megabyte',
    from: 'ByteTime Support',
    subject: 'One megabyte!',
    trigger: { lifetime: MB },
    body: [
      'One whole megabyte. Our records show your machine is now the busiest one on the street.',
      'Rumor has it that users who reach a few gigabytes start thinking about a fresh reinstall. We cannot imagine why.',
    ],
  },
];
