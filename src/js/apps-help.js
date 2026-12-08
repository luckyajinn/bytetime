// Help and Controls: a help index on the left and a reading pane on the right.
// Numbers come from data.js and game.js, so the text follows the balance as it changes.
//
// Other code can open Help at a topic:
//   openHelpTopic('controls', ctx)       opens the window (or focuses it) at that topic
//   HELP_APPS.help.topic = 'reinstall'   then open the app the usual way
//   ctx.helpTopic = 'reinstall'          read once when the window mounts
import {
  APPS, OS_VERSIONS, FIRMWARE_BASE, FIRMWARE_BONUS_EACH, FIRMWARE_UPGRADES, OFFLINE_CAP_SEC, OVERDRIVE,
  COST_GROWTH, EVENTS, DEFRAG, SORTER, STREAK, KB, BISCUIT, DAILY, CHALLENGES, LEADERBOARDS,
} from './data.js';
import { firmwareScaleFor, osCostFor, OS_MULT, ACHIEVEMENT_BONUS, MAX_OS_VERSION } from './game.js';
import { ICONS } from './icons.js';
import { $, esc } from './apps.js';

// ---------------------------------------------------------------- small formatters
const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB', 'RB', 'QB'];

// Short sizes for prose: 16 MB, 128 MB, 4.7 GB.
function size(n) {
  let i = 0;
  while (n >= KB && i < UNITS.length - 1) {
    n /= KB;
    i++;
  }
  const v = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
  return `${String(v)} ${UNITS[i]}`;
}
const num = (n) => Math.round(n).toLocaleString('en-US');
const pct = (x) => `${Math.round(x * 100)}%`;
const hours = (sec) => `${Math.round(sec / 3600)} hours`;
const k = (key) => `<kbd>${key}</kbd>`;
const fwUp = (id) => FIRMWARE_UPGRADES.find((u) => u.id === id);

function table(head, rows, cls = '') {
  return `<table class="help-table${cls ? ' ' + cls : ''}">
    <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

const tip = (text) => `<div class="help-tip"><span class="help-tip-icon">${ICONS.info}</span><div><b>Tip:</b> ${text}</div></div>`;

// ---------------------------------------------------------------- app unlocks
function unlockText(a) {
  const u = a.unlock;
  if (!u) return 'Ready from the start';
  if (u.lifetime !== undefined) return `Process ${size(u.lifetime)}`;
  if (u.anyProgram) return 'Buy your first program';
  if (u.achievements !== undefined) return u.achievements === 1 ? 'Earn your first achievement' : `Earn ${u.achievements} achievements`;
  return esc(a.hint || 'Keep playing');
}

function unlockOrder(a) {
  const u = a.unlock;
  if (!u) return -1;
  if (u.anyProgram) return 0;
  if (u.lifetime !== undefined) return u.lifetime;
  return Number.MAX_VALUE;
}

function appTable() {
  const rows = APPS.filter((a) => a.id !== 'help')
    .map((a, i) => ({ a, i }))
    .sort((x, y) => unlockOrder(x.a) - unlockOrder(y.a) || x.i - y.i)
    .map(({ a }) => [`<span class="help-app"><span class="help-app-icon">${ICONS[a.id] || ''}</span>${esc(a.name)}</span>`, unlockText(a)]);
  return table(['App', 'Opens when you'], rows, 'help-apps');
}

// ---------------------------------------------------------------- OS versions
const osCost = (v) => osCostFor(v);

function osTable() {
  const rows = OS_VERSIONS.slice(0, MAX_OS_VERSION + 1).map((name, i) => [
    `${i + 1}. ${esc(name)}`,
    i === 0 ? 'Where you start' : `${num(osCost(i - 1))} Firmware`,
    `x${num(Math.pow(OS_MULT, i))}`,
  ]);
  return table(['Version', 'To upgrade to it', 'Programs and clicks'], rows, 'help-os');
}

// ---------------------------------------------------------------- topics
const longSleep = fwUp('long_sleep');
const bulk = fwUp('bulk_buy');

export const HELP_TOPICS = [
  {
    id: 'start',
    title: 'Getting started',
    icon: 'processor',
    html: () => `
      <p>ByteTime is about processing data. The more data you process, the more of the OS opens up.</p>
      <h3>Make Bytes</h3>
      <p>Open <b>Byte Processor</b> and click the big <b>PROCESS</b> button. Every click adds Bytes, and Bytes are what you spend. Keep clicking steadily and the meter under the lamps fills: clicks build up to x${STREAK.mult}. Stop for ${STREAK.gapSec} seconds and it drains again. The eight lamps count your clicks in binary; when all eight light up (every 256 clicks) you complete a byte, and <b>Overdrive</b> runs your programs x${OVERDRIVE.mult} for ${OVERDRIVE.seconds} seconds.</p>
      <h3>Buy programs</h3>
      <p>Spend Bytes in the <b>Program Store</b>. Programs make Bytes every second without you, even while the game is closed. Each copy of a program costs ${pct(COST_GROWTH - 1)} more than the last one.</p>
      <h3>Buy upgrades</h3>
      <p><b>Control Center</b> opens after your first program. Its upgrades make clicks stronger, speed up one program, or speed up all of them. New upgrades show up as you go.</p>
      <h3>New apps</h3>
      <p>More apps appear on the desktop as you process more data in an install:</p>
      ${appTable()}
      ${tip('Read your Mail. ByteTime Support sends a tip each time something new opens up. You can replay the tour from Settings, Account.')}`,
  },
  {
    id: 'reinstall',
    title: 'Reinstall and Firmware',
    icon: 'firmware',
    html: () => `
      <p>After a while, growth slows down. A <b>reinstall</b> starts this install over and pays you in <b>Firmware</b>, which makes every later install faster. Press <b>Reinstall ByteTime OS</b> in the Firmware app.</p>
      <h3>What a reinstall wipes</h3>
      <ul><li>Your Bytes, programs and Control Center upgrades</li><li>Defrag boosts, event boosts and files in the Recycle Bin</li></ul>
      <h3>What it keeps</h3>
      <ul><li>Firmware and Firmware upgrades</li><li>Apps, mail, achievements and cosmetics</li><li>All-time stats</li></ul>
      <h3>How Firmware is earned</h3>
      <p>Firmware grows with the cube root of the data processed in this install. In Apricot the first point comes at <b>${size(FIRMWARE_BASE)}</b>, 2 points need ${size(FIRMWARE_BASE * 8)}, 3 points need ${size(FIRMWARE_BASE * 27)}, and 10 points need ${size(FIRMWARE_BASE * 1000)}. Twice the Firmware takes eight times the data.</p>
      <p>Each OS version needs much more data per point than the one before. In ${esc(OS_VERSIONS[1])} the first point comes at ${size(FIRMWARE_BASE * firmwareScaleFor(1))}. Programs are much faster there too.</p>
      <h3>What Firmware does</h3>
      <p>Every point you earn adds <b>+${pct(FIRMWARE_BONUS_EACH)}</b> to all programs. Spending the point does not take the bonus away.</p>
      <p>After a reinstall, <b>Setup</b> runs. Spend Firmware there on permanent upgrades such as ${FIRMWARE_UPGRADES.slice(0, 4).map((u) => esc(u.name)).join(', ')} and more, or on cosmetics such as wallpapers, color schemes, user pictures, start buttons and sound packs. You can switch between the cosmetics you own in Settings, Personalize.</p>
      <h3>Challenge installs</h3>
      <p>From ByteTime OS ${esc(OS_VERSIONS[CHALLENGES.unlockOs])}, the Firmware app also lists challenge installs. A challenge is a reinstall with one rule for the whole install. Earn the goal in Firmware during that install and the reward lasts until your next OS Upgrade, when the challenges open again.</p>
      <ul>${CHALLENGES.list.map((c) => `<li><b>${esc(c.name)}</b>: ${esc(c.rule)} Reward: ${esc(c.rewardText)}.</li>`).join('')}</ul>
      <p>The goal is a share of the Firmware you have earned in this version, so it grows with you. The Firmware app shows the exact goal before you start. You can give up at any time; the rule stops and there is no reward.</p>
      ${tip('A reinstall is best when it at least doubles your Firmware. The Firmware app shows how much a reinstall would give right now.')}`,
  },
  {
    id: 'os',
    title: 'OS Upgrade',
    icon: 'logo',
    html: () => `
      <p>An <b>OS Upgrade</b> is a bigger reset that moves you to the next version of ByteTime OS. The button is in the Firmware app, under OS Upgrade.</p>
      <h3>Cost</h3>
      <p>You need <b>${num(osCostFor(0))} Firmware earned in this version</b> to upgrade from ${esc(OS_VERSIONS[0])}. Later versions need more, and the table below has every cost. Firmware you have spent still counts. So does the Firmware your current install would give, so you do not need to reinstall first.</p>
      <h3>What it wipes</h3>
      <ul><li>Bytes, programs and upgrades</li><li>All Firmware and Firmware upgrades${bulk ? ` (except ${esc(bulk.name)}, which stays)` : ''}</li></ul>
      <h3>What it keeps</h3>
      <ul><li>Apps, mail, achievements and cosmetics</li><li>All-time stats</li></ul>
      <h3>What you get</h3>
      <p>Programs and clicks are <b>x${OS_MULT}</b> per version, and the bonus stacks. From ${esc(OS_VERSIONS[1])} on, each version adds two new programs to the Program Store. Each version has its own theme, wallpaper and music track.</p>
      ${osTable()}
      ${tip('An OS Upgrade takes away all your Firmware, so spend what is left on cosmetics in Setup first. Cosmetics stay.')}`,
  },
  {
    id: 'boosts',
    title: 'Boosts and mini-games',
    icon: 'packet',
    html: () => `
      <h3>Defrag</h3>
      <p>Click the red blocks before the ${DEFRAG.roundSec} second round ends. The more you fix, the bigger the speed boost to all programs. Each fix also repairs ${DEFRAG.chain} more red block nearby (up to ${DEFRAG.chain + (fwUp('defrag_sweep')?.cost.length || 0)} with ${esc(fwUp('defrag_sweep')?.name || 'upgrades')}). Clicking a gray block that was never red is a miss and takes ${DEFRAG.missPenalty} off your fixed count. Clicking a block you already fixed does nothing. The boost tops out at x${DEFRAG.maxBoost}, unless you fix every block on the drive in one run. Then the round ends at once with <b>x${DEFRAG.fullBoost}</b>. The boost lasts ${Math.round(DEFRAG.boostSec / 60)} minutes, and Defrag needs ${Math.round(DEFRAG.cooldownSec / 60)} minutes to cool down between runs.</p>
      <h3>Packet Sorter</h3>
      <p>Drop each packet into the bin of its color. You can key ahead: each press tags the next packet on the belt, and it drops into that bin when it reaches the sort point. Up to ${SORTER.queueMax} presses can wait at once; more are ignored. Correct sorts in a row build a combo that speeds the belt up (to x${SORTER.comboSpeedMax} at most) and scores more: 1 point, 2 from the ${SORTER.comboTiers[0]}th in a row, 3 from the ${SORTER.comboTiers[1]}th. A wrong bin costs a point (if you have one), ends the combo and clears the sorts you keyed ahead. Points pay out as Bytes when the ${SORTER.roundSec} second round ends. The sorter cools down for ${Math.round(SORTER.cooldownSec / 60)} minutes after each round.</p>
      <h3>Lucky Packets and pop-up offers</h3>
      <p>Every few minutes a <b>Lucky Packet</b> drifts across the desktop, or a pop-up offer window opens. Click the packet, or the claim button in the pop-up, for a reward. It is a pile of Bytes (${Math.round(EVENTS.burstRateSec / 60)} minutes of your current output, boosts included), a short boost to program output, or a short boost to clicks. Packets and pop-ups go away if you wait too long. They start after your first ${size(EVENTS.unlockLifetime)}, and you can turn them off in Settings, Gameplay.</p>
      <p>Two Firmware upgrades help here: <b>${esc(fwUp('lucky_charm').name)}</b> makes every prize stronger, and <b>${esc(fwUp('packet_radar').name)}</b> makes them come more often. Each has ${fwUp('lucky_charm').cost.length} levels.</p>
      <h3>How boosts combine</h3>
      <p>Different boosts multiply each other: an output boost, Overdrive and a Defrag boost running together all count. Catching the same kind of boost again while it runs starts its timer over at the larger size; it does not add time or stack.</p>
      <h3>Recycle Bin</h3>
      <p>Old files pile up in the Recycle Bin over time. Delete them, or press Empty Recycle Bin, and each file pays some Bytes.</p>
      <h3>Biscuit</h3>
      <p>After your first reinstall, Biscuit, the cat from next door, sometimes visits and sits on top of a window or the taskbar. Click her for a purr: programs x${BISCUIT.mult} for ${BISCUIT.seconds} seconds. She leaves after about ${BISCUIT.staySec} seconds, and on her way out she may knock an old file into the Recycle Bin. She follows the random events switch in Settings, Gameplay.</p>
      <h3>ByteTime Update</h3>
      <p>Once the ByteTime Update app opens, it sets three small goals each day. Finish all three and press Install update for programs x${DAILY.mult} for ${DAILY.seconds / 60} minutes and one piece of a wallpaper. Collect ${DAILY.pieces} pieces for the Update Mosaic wallpaper. New goals come at midnight. Skipping a day costs nothing.</p>
      <h3>Hall of Fame</h3>
      <p>The Hall of Fame tab in the Task Manager keeps your ${LEADERBOARDS.length} best results: your top Packet Sorter score, your best Defrag run and your fastest time to ${esc(OS_VERSIONS[MAX_OS_VERSION])}. They are saved with your game.</p>
      <h3>Achievements</h3>
      <p>Each achievement adds <b>+${pct(ACHIEVEMENT_BONUS)}</b> to all programs. Achievements are never lost, not even by an OS Upgrade. The Achievements app lists them all.</p>`,
  },
  {
    id: 'offline',
    title: 'Offline and idle',
    icon: 'taskmgr',
    html: () => `
      <h3>While the game is closed</h3>
      <p>Your programs keep working. When you come back, you get the time you were away at <b>base output only</b>. Defrag and event boosts do not apply, and clicks do not count.</p>
      <p>Offline time is capped at <b>${hours(OFFLINE_CAP_SEC)}</b>.${longSleep ? ` The ${esc(longSleep.name)} Firmware upgrade adds 4 hours per level, up to ${hours(OFFLINE_CAP_SEC + 4 * 3600 * longSleep.cost.length)} at level ${longSleep.cost.length}.` : ''}</p>
      <h3>While it is minimized</h3>
      <p>The game keeps running at full speed in the background, boosts included. If your system pauses the window, the paused time is credited like offline time.</p>
      <h3>When the PC sleeps</h3>
      <p>Time asleep is credited when the PC wakes up, with the same rules as offline time.</p>
      <p>After a long break, a "While you were away" report shows what your programs made. You can turn it off in Settings, Gameplay.</p>
      ${tip('Before you step away, spend your Bytes on programs. Every program you own keeps working while you are gone.')}`,
  },
  {
    id: 'controls',
    title: 'Controls',
    icon: 'gameplay',
    html: () => `
      <h3>Mouse</h3>
      <ul>
        <li>Double-click a desktop icon to open its app.</li>
        <li>Drag a title bar to move a window. Double-click it to make the window fill the screen.</li>
        <li>Click a taskbar button to switch windows, or click the active one to minimize it.</li>
        <li>Right-click the desktop for Refresh, Personalize and Display settings.</li>
      </ul>
      <h3>Keyboard</h3>
      ${table(['Key', 'What it does'], [
        [k('F1'), 'Opens this Help window'],
        [k('F11'), 'Switches full screen on and off'],
        [k('Esc'), 'Closes the start menu, a right-click menu or a dialog'],
        [`${k('Tab')}`, 'Moves between buttons and fields, also inside dialogs'],
        [k('Enter'), 'Presses the selected button, or opens the selected desktop icon'],
        [`${k('Up')} ${k('Down')} ${k('Left')} ${k('Right')}`, 'Move through the start menu, dialog buttons and this topic list'],
        [`${k('1')} ${k('2')} ${k('3')}`, 'Sort into the red, green and blue bins in Packet Sorter (Left, Down and Right work too)'],
      ], 'help-keys')}
      <h3>Controller</h3>
      ${table(['Button', 'What it does'], [
        ['Left stick', 'Moves the cursor'],
        ['A button', 'Clicks. Press it twice quickly to double-click. Hold it to drag a window.'],
        ['B button', 'Goes back: closes a menu or dialog, or else the active window'],
        ['X button', 'Right-click under the cursor'],
        ['Y button', 'Presses PROCESS in Byte Processor'],
        ['LB and RB', 'Switch to the previous or next window'],
        ['Start', 'Opens or closes the start menu'],
        ['Back', 'Opens Settings'],
        ['Right stick', 'Scrolls the list or page under the cursor'],
        ['D-pad', 'Works like the arrow keys: menus, dialog buttons and Packet Sorter'],
      ], 'help-pad')}`,
  },
  {
    id: 'saves',
    title: 'Saves and bug reports',
    icon: 'disk',
    html: () => `
      <h3>Autosave</h3>
      <p>The game saves on its own every few seconds (10 seconds unless you change it in Settings, Gameplay), and again when you close it. The disk button in the tray saves right now.</p>
      <h3>Accounts</h3>
      <p>Up to 4 people can play on one PC. Each account on the sign-in screen has its own save. Press <b>New account</b> there to add one.</p>
      <h3>Moving a save</h3>
      <p>In <b>Settings, Account</b>:</p>
      <ul>
        <li><b>Export to a file</b> writes your save to a file you choose.</li>
        <li><b>Import from a file</b> loads a save into this account. You can also paste a save as text.</li>
        <li>The sign-in screen has <b>Import a save file</b> too.</li>
      </ul>
      <h3>Reporting a bug</h3>
      <p>In Settings, Account, press <b>Copy bug report</b>. It copies the game version, your PC details and any recent errors. Paste it into your report with a few words on what you were doing.</p>
      <p><b>Open save and log folder</b> (desktop app only) opens the folder with your saves and the log file.</p>
      <p>On a PC, saves live in <code>%APPDATA%\\ByteTime\\saves</code> and the log in <code>%APPDATA%\\ByteTime\\logs</code>.</p>`,
  },
];

// Other names code might use for a topic.
const ALIASES = { firmware: 'reinstall', prestige: 'reinstall', upgrade: 'os', osupgrade: 'os', 'os-upgrade': 'os', keys: 'controls', controller: 'controls', gamepad: 'controls', idle: 'offline', save: 'saves', bugs: 'saves', events: 'boosts', 'getting-started': 'start' };
export function resolveTopic(id) {
  if (!id) return null;
  const key = String(id).toLowerCase();
  const real = ALIASES[key] || key;
  return HELP_TOPICS.some((t) => t.id === real) ? real : null;
}

// The last topic shown, kept for as long as the game runs.
let lastTopic = HELP_TOPICS[0].id;

const help = {
  id: 'help',
  title: 'Help and Controls',
  width: 600,
  height: 460,
  topic: null, // set before opening, or while open, to jump to a topic
  mount(body, ctx) {
    body.classList.add('app-help');
    const asked = resolveTopic(ctx?.helpTopic) || resolveTopic(this.topic);
    this.topic = null;
    if (ctx && ctx.helpTopic) {
      try {
        ctx.helpTopic = null;
      } catch {
        // a read-only ctx is fine; it is only read here
      }
    }
    if (asked) lastTopic = asked;
    body.innerHTML = `
      <div class="help-main">
        <div class="help-index">
          <div class="help-index-title" id="help-index-title">Contents</div>
          <div class="list help-topics" role="tablist" aria-orientation="vertical" aria-labelledby="help-index-title">
            ${HELP_TOPICS.map((t) => `<div class="row help-topic" role="tab" id="help-tab-${t.id}" data-topic="${t.id}" aria-controls="help-page" tabindex="-1">
              <span class="help-topic-icon">${ICONS[t.icon] || ''}</span><span class="help-topic-name">${esc(t.title)}</span></div>`).join('')}
          </div>
        </div>
        <div class="help-page" id="help-page" role="tabpanel">
          <div class="help-head"><span class="help-head-icon" data-k="icon"></span><h2 class="help-title" data-k="title"></h2></div>
          <div class="help-text" data-k="text" tabindex="0"></div>
          <div class="help-foot">
            <button class="btn" data-go="-1">Previous</button>
            <span class="help-count muted" data-k="count"></span>
            <button class="btn" data-go="1">Next</button>
          </div>
        </div>
      </div>`;
    const list = $(body, '.help-topics');
    list.addEventListener('click', (e) => {
      const row = e.target.closest('[data-topic]');
      if (row) this.show(body, row.dataset.topic, true);
    });
    list.addEventListener('keydown', (e) => {
      const rows = [...list.querySelectorAll('[data-topic]')];
      const at = rows.indexOf(document.activeElement);
      if (at < 0) return;
      let next = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (at + 1) % rows.length;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (at - 1 + rows.length) % rows.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = rows.length - 1;
      else if (e.key === 'Enter' || e.key === ' ') next = at;
      if (next === null) return;
      e.preventDefault();
      this.show(body, rows[next].dataset.topic, true);
    });
    $(body, '.help-foot').addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (!b) return;
      const i = HELP_TOPICS.findIndex((t) => t.id === lastTopic);
      const n = Math.max(0, Math.min(HELP_TOPICS.length - 1, i + Number(b.dataset.go)));
      this.show(body, HELP_TOPICS[n].id, false);
    });
    this.show(body, lastTopic, false);
  },
  // Shows a topic. focusTab moves keyboard focus to its entry in the list.
  show(body, id, focusTab) {
    const t = HELP_TOPICS.find((x) => x.id === resolveTopic(id)) || HELP_TOPICS[0];
    const changed = body.dataset.helpTopic !== t.id;
    lastTopic = t.id;
    body.dataset.helpTopic = t.id;
    for (const row of body.querySelectorAll('[data-topic]')) {
      const on = row.dataset.topic === t.id;
      row.classList.toggle('active', on);
      row.setAttribute('aria-selected', String(on));
      row.tabIndex = on ? 0 : -1;
      if (on && focusTab) row.focus({ preventScroll: false });
    }
    $(body, '.help-page').setAttribute('aria-labelledby', `help-tab-${t.id}`);
    if (changed) {
      $(body, '[data-k=icon]').innerHTML = ICONS[t.icon] || '';
      $(body, '[data-k=title]').textContent = t.title;
      const text = $(body, '[data-k=text]');
      text.innerHTML = t.html();
      text.scrollTop = 0;
    }
    const i = HELP_TOPICS.indexOf(t);
    $(body, '[data-k=count]').textContent = `Topic ${i + 1} of ${HELP_TOPICS.length}`;
    $(body, '[data-go="-1"]').disabled = i === 0;
    $(body, '[data-go="1"]').disabled = i === HELP_TOPICS.length - 1;
  },
  update(body) {
    // A topic asked for while the window is already open.
    if (this.topic) {
      const id = this.topic;
      this.topic = null;
      this.show(body, id, false);
    }
  },
};

// Opens Help at a topic, or switches the open Help window to it. Without a ctx it only
// sets the topic for the next time the window opens. Returns the topic id it used.
export function openHelpTopic(id, ctx) {
  const t = resolveTopic(id) || HELP_TOPICS[0].id;
  help.topic = t;
  if (ctx?.wm) ctx.wm.open(help, ctx);
  return t;
}

export const HELP_APPS = { help };
