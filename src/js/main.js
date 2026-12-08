// ByteTime entry point: boot, login, desktop shell, and the game loop.
import { APPS, UPGRADES, OS_VERSIONS, DAILY } from './data.js';
import { ACHIEVEMENTS, mailDef, isAchievementMail, ACH_MAIL_PREFIX } from './achv.js';
import { applyTheme, allThemeDefs } from './theme.js';
import { wallpaperFor, schemeFor, orbFor, avatarFor, soundPackFor, toggleOn } from './cosmetics.js';
import { runSetup } from './setup.js';
import { installTooltips, openContextMenu, closeContextMenu } from './ui-extras.js';
import { createEvents } from './events.js';
import { createBiscuit } from './biscuit.js';
import { createTutorial } from './tutorial.js';
import * as G from './game.js';
import { loadSave, writeSave, writeSaveNow, deleteSave, storageKind, listSlots, setSlot, currentSlot, MAX_SLOTS, exportFile, importFile } from './save.js';
import { AVATARS } from './cosmetics-art.js';
import { WindowManager } from './wm.js';
import { APP_IMPLS } from './registry.js';
import { SETTINGS_TABS } from './settings-app.js';
import { ICONS, installIconDefs } from './icons.js';
import { formatBytes, formatRate, formatClock, formatDuration, formatMult, setNumberFormat } from './format.js';
import { prefs, loadPrefs, setPref, onPrefsChange, QUALITIES, isDesktopApp } from './prefs.js';
import { play, setSoundPack, setSfxStyle, lastSound, audioBus, updateBus } from './sound.js';
import { createMusic, TRACKS, MUSIC_STYLES, styleForOs } from './music.js';
import { createAmbience, intensityForRate } from './ambience.js';
import { VERSION } from './version.js';
import { installErrorLog, logError } from './errorlog.js';

installErrorLog();

const host = window.bytetimeHost || null;
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const $ = (sel) => document.querySelector(sel);

let state = G.newState();
let wm = null;
let events = null;
let biscuit = null;
let lastDailyAt = 0;
let lastBoardsAt = 0;
let boardsSent = {}; // Hall of Fame bests already sent to Steam this session
let dailyReadyShown = false;
let musicPlayer = null;
let ambience = null;
let tutorial = null;
let lastSaveAt = performance.now();
let loggedIn = false;
let shuttingDown = false;

function afterBuy(ok) {
  if (ok) refresh();
  return !!ok;
}

// ---------------------------------------------------------------- context passed to apps
const ctx = {
  get state() {
    return state;
  },
  get wm() {
    return wm;
  },
  act: {
    click: () => G.click(state),
    // Each returns whether the purchase happened, so apps can play the right sound.
    buyProgram: (id, n) => afterBuy(G.buyProgram(state, id, n)),
    buyUpgrade: (id) => afterBuy(G.buyUpgrade(state, id)),
    buyFirmware: (id) => afterBuy(G.buyFirmware(state, id)),
    deleteJunk: (id) => {
      const gain = G.deleteJunk(state, id);
      refresh();
      return gain;
    },
    emptyBin: () => {
      const gain = G.emptyBin(state);
      refresh();
      return gain;
    },
    finishDefrag: (fixed, full) => G.finishDefrag(state, fixed, full),
  },
  shell: {
    saveNow: () => save(true),
    markMailRead(id) {
      const m = state.mail.find((x) => x.id === id);
      if (m) m.read = true;
      checkReadAll();
      updateTray();
    },
    markAllMailRead(folder) {
      for (const m of state.mail) if ((folder === 'achievements') === isAchievementMail(m.id)) m.read = true;
      checkReadAll();
      updateTray();
    },
    event: (name) => G.recordEvent(state, name),
    osUpgrade,
    applyLook,
    exportToFile,
    importIntoAccount,
    deleteAccount,
    music: () => musicPlayer,
    defaultTrack,
    replayTour: () => {
      tutorial.restart();
      wm.closeAll();
      openApp('processor');
      openApp('store');
    },
    refreshUser,
    toggleFullscreen,
    hardReset,
    replaceState,
    reinstall,
    giveUpChallenge,
    openSettings,
    notify: (title, text) => notify(title, text, null),
    dailyCheck: () => dailyCheck(false),
    claimDaily,
  },
};

// ---------------------------------------------------------------- boot and login
function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}

function boot(label = 'Starting up') {
  showScreen('boot');
  $('#boot-foot').textContent = label;
  applyLook();
  $('#boot-version').textContent = OS_VERSIONS[state.osVersion];
  const bar = $('#boot-bar-fill');
  const duration = DEBUG ? 300 : label === 'Starting up' ? 2200 : 3200;
  const start = performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      bar.style.width = (t * 100).toFixed(1) + '%';
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

function showLogin() {
  showScreen('login');
  loggedIn = false;
  stopAudio(); // every way back to the login screen (log off, reinstall, OS Upgrade, import) is quiet
  applyLook();
  $('#login-version').textContent = `Version ${OS_VERSIONS[state.osVersion]}`;
  $('#login-build').textContent = `ByteTime ${VERSION}`;
  $('#login-shutdown-icon').innerHTML = ICONS.power;
  refreshUser();
  return renderAccounts();
}

// ---------------------------------------------------------------- accounts (save slots)
function avatarSvg(id) {
  const a = AVATARS.find((x) => 'av:' + x.id === id);
  return (a || AVATARS[0]).svg;
}

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// One tile per account. The account in memory keeps the id login-user.
async function renderAccounts() {
  const list = await listSlots();
  const here = currentSlot();
  const live = {
    slot: here, userName: state.settings.userName, avatar: state.cosmetics.equipped.avatar,
    osVersion: state.osVersion, totalLifetime: state.totalLifetime, playTime: state.playTime,
  };
  const accounts = list.filter((a) => a.slot !== here).concat(live).sort((a, b) => a.slot - b.slot);
  $('#login-users').innerHTML = accounts.map((a) => `
    <button class="login-user" ${a.slot === here ? 'id="login-user"' : ''} data-slot="${a.slot}">
      <span class="login-user-icon">${avatarSvg(a.avatar)}</span>
      <span class="login-user-text">
        <span class="login-user-name">${esc(a.userName)}</span>
        <span class="login-hint">${a.totalLifetime > 0 ? `${OS_VERSIONS[a.osVersion] || ''}, ${formatBytes(a.totalLifetime)} processed` : 'New account'}</span>
      </span>
    </button>`).join('');
  $('#login-add').hidden = accounts.length >= MAX_SLOTS;
  return accounts;
}

async function freeSlot() {
  const used = new Set((await listSlots()).map((a) => a.slot));
  used.add(currentSlot());
  for (let n = 1; n <= MAX_SLOTS; n++) if (!used.has(n)) return n;
  return 0;
}

// Loads an account's save into memory (or starts it fresh) without signing in.
// A save that cannot be loaded is never written over: the account starts fresh but is
// not saved, and the player is told, so the file can go with a bug report.
let brokenSlot = null;

async function loadInto(slot, fresh) {
  pendingOffline = null;
  if (brokenSlot === slot) brokenSlot = null;
  let loaded = { state: null, source: 'none' };
  try {
    loaded = fresh ? { state: null, source: 'none' } : await loadSave(slot);
    state = loaded.state || fresh || G.newState();
    if (loaded.state) {
      const o = G.applyOffline(state);
      if (o.gained > 0 && o.away > 60) pendingOffline = o;
    }
    checkUnlocksQuietly();
  } catch (err) {
    logError(`save ${slot} could not be loaded`, err);
    brokenSlot = slot;
    state = G.newState();
    loaded = { state: null, source: 'broken' };
  }
  return loaded;
}

async function useSlot(slot, fresh = null) {
  if (slot !== currentSlot() || fresh) {
    setSlot(slot);
    await loadInto(slot, fresh);
    if (DEBUG && !params.has('tour')) state.tutorial.done = true;
    lastSaveAt = performance.now();
    if (host?.steamSync) host.steamSync(state.achievements.map((a) => a.id)).catch(() => {});
  }
  setPref('session', 'lastSlot', slot);
}

async function chooseAccount(slot) {
  await useSlot(slot);
  applyLook();
  refreshUser();
  logIn();
}

async function newAccount() {
  const slot = await freeSlot();
  if (!slot) return;
  const fresh = G.newState();
  fresh.settings.userName = `User ${slot}`;
  await useSlot(slot, fresh);
  await save();
  await chooseAccount(slot);
}

// From the login screen: a save file becomes a new account.
async function importAsAccount() {
  let imported;
  try {
    imported = await importFile();
  } catch (err) {
    play('error');
    await wm.dialog({ title: 'Import save', icon: 'warn', message: err.message || 'That file could not be read.' });
    return;
  }
  if (!imported) return;
  const slot = await freeSlot();
  if (!slot) {
    await wm.dialog({ title: 'Import save', icon: 'warn', message: `All ${MAX_SLOTS} accounts are in use. Sign in to one and delete it in Settings, Account, then try again.` });
    return;
  }
  imported.lastSaved = Date.now();
  await useSlot(slot, imported);
  await save();
  await showLogin();
  notify('Save imported', `${imported.settings.userName} is ready to sign in.`, null);
}

// Settings, Account: replace this account with a file.
async function importIntoAccount() {
  let imported;
  try {
    imported = await importFile();
  } catch (err) {
    play('error');
    await wm.dialog({ title: 'Import save', icon: 'warn', message: err.message || 'That file could not be read.' });
    return;
  }
  if (!imported) return;
  const ok = await wm.dialog({
    title: 'Import save', icon: 'warn', message: `Importing replaces the progress of ${state.settings.userName}. Continue?`,
    buttons: [{ label: 'Import', value: true }, { label: 'Cancel', value: false }],
  });
  if (ok) replaceState(imported);
}

async function exportToFile() {
  await save();
  try {
    const res = await exportFile(state);
    if (res.saved) notify('Save exported', res.name ? `Saved as ${res.name}.` : 'Your save file is ready.', null);
  } catch (err) {
    play('error');
    wm.dialog({ title: 'Export save', icon: 'warn', message: 'The save file could not be written.' });
  }
}

async function deleteAccount() {
  const ok = await wm.dialog({
    title: 'Delete account', icon: 'warn',
    message: `This deletes ${state.settings.userName} and all of its progress, backups included. This cannot be undone.`,
    buttons: [{ label: 'Delete account', value: true }, { label: 'Cancel', value: false }],
  });
  if (!ok) return;
  events?.clear();
  biscuit?.clear();
  tutorial?.hide();
  stopAudio();
  wm.closeAll();
  loggedIn = false;
  await deleteSave(currentSlot());
  const rest = await listSlots();
  if (rest.length) await useSlot(rest[0].slot);
  else await useSlot(1, G.newState());
  showLogin();
}

function refreshUser() {
  for (const n of document.querySelectorAll('[data-username]')) n.textContent = state.settings.userName;
}

async function logIn() {
  if (loggedIn) return;
  loggedIn = true;
  boardsSent = {}; // a new sign-in sends every best again
  startAudio();
  showScreen('desktop');
  buildDesktopIcons();
  updateTray();
  reopenWindows();
  if (brokenSlot === currentSlot()) {
    await wm.dialog({
      title: 'Save could not be loaded',
      icon: 'warn',
      message: 'The save for this account could not be read. You can play, but nothing will be saved, and the file is left as it was. ' +
        'Please send a bug report (Settings, Account) with the save file (Open save and log folder). ' +
        'To start this account over, use Erase all progress in Settings, Account.',
    });
  }
  if (pendingOsUpgrade) {
    pendingOsUpgrade = false;
    const t = TRACKS.find((x) => x.os === state.osVersion);
    if (t) {
      setPref('music', 'track', t.id);
      if (musicPlayer && prefs.sound.musicOn) musicPlayer.play(t.id);
      notify('New track unlocked', `${t.title} is in the Music app.`, 'music');
    }
    await wm.dialog({
      title: 'Welcome to ByteTime OS ' + OS_VERSIONS[state.osVersion],
      icon: 'info',
      html: true,
      message: `Upgrade complete. You are now running <b>ByteTime OS ${OS_VERSIONS[state.osVersion]}</b>.<br>` +
        `Programs and clicks are x${G.osMultiplier(state)} for good. Firmware starts over. Reinstall to earn it again, ` +
        `and save up ${G.osUpgradeCost(state)} Firmware for the next version.` +
        (!MUSIC_STYLES.includes(prefs.sound.musicStyle) && musicStyle() !== musicStyle(state.osVersion - 1)
          ? `<br><br>The sound chip was upgraded too. Music now plays ${STYLE_NAMES[musicStyle()]}.` : ''),
    });
  }
  if (pendingOffline) {
    const o = pendingOffline;
    pendingOffline = null;
    if (prefs.gameplay.offlineReport) await wm.dialog({
      title: 'While you were away',
      icon: 'info',
      html: true,
      message: `You were away for <b>${formatDuration(o.away)}</b>.<br>Your programs processed <b>${formatBytes(o.gained)}</b>.` +
        (o.away > o.seconds ? `<br><span class="muted">Offline time is capped at ${formatDuration(o.seconds)}.</span>` : ''),
    });
  }
}

// ---------------------------------------------------------------- desktop
function buildDesktopIcons() {
  const box = $('#desktop-icons');
  const known = new Set([...box.children].map((n) => n.dataset.app));
  for (const app of APPS) {
    if (!state.apps.includes(app.id) || known.has(app.id)) continue;
    const icon = document.createElement('button');
    icon.className = 'desk-icon';
    icon.dataset.app = app.id;
    const badge = app.id === 'mail' ? `<span class="desk-alert" aria-hidden="true">${ICONS.mailAlert}</span>` : '';
    icon.innerHTML = `<span class="desk-icon-img">${ICONS[app.id]}${badge}</span><span class="desk-icon-label">${app.name}</span>`;
    icon.dataset.full = '0';
    if (app.id === 'mail') icon.classList.toggle('has-unread', G.unreadMail(state) > 0);
    icon.addEventListener('click', () => {
      box.querySelectorAll('.desk-icon').forEach((n) => n.classList.toggle('selected', n === icon));
    });
    icon.addEventListener('dblclick', () => openApp(app.id));
    icon.addEventListener('keydown', (e) => e.key === 'Enter' && openApp(app.id));
    box.appendChild(icon);
  }
  // Keep the order from the APPS list.
  const order = APPS.map((a) => a.id);
  [...box.children].sort((a, b) => order.indexOf(a.dataset.app) - order.indexOf(b.dataset.app)).forEach((n) => box.appendChild(n));
}

function updateRecycleIcon() {
  const icon = document.querySelector('.desk-icon[data-app=recycle]');
  if (!icon) return;
  const full = state.recycle.length > 0 ? '1' : '0';
  if (icon.dataset.full === full) return;
  icon.dataset.full = full;
  icon.querySelector('.desk-icon-img').innerHTML = full === '1' ? ICONS.recycleFull : ICONS.recycle;
}

function openSettings(tab) {
  APP_IMPLS.settings.tab = tab || APP_IMPLS.settings.tab;
  if (wm.isOpen('settings')) {
    const body = wm.windows.get('settings').win.querySelector('.window-body');
    APP_IMPLS.settings.show(body, ctx, APP_IMPLS.settings.tab);
  }
  openApp('settings');
}

function openApp(id) {
  if (!state.apps.includes(id)) return;
  closeStartMenu();
  if (!wm.isOpen(id)) play('winopen');
  wm.open(APP_IMPLS[id], ctx);
  if (wm.windows.size >= 8) G.recordEvent(state, 'manyWindows');
  if (id === 'mail') updateTray();
}

// ---------------------------------------------------------------- start menu
// The left column lists apps: the two pinned ones first, then the rest, then locked ones.
// The right column shows stats and links into Settings.
const PINNED = { processor: 'Click to make Bytes', store: 'Buy programs' };

function startItem(a, { pinned = false } = {}) {
  return `<button class="start-item${pinned ? ' pinned' : ''}" data-app="${a.id}">
    <span class="start-item-icon">${ICONS[a.id]}</span>
    <span class="start-item-text"><span class="start-item-name">${a.name}</span>
    ${pinned ? `<span class="start-item-sub">${PINNED[a.id]}</span>` : ''}</span></button>`;
}

function buildStartMenu() {
  const unlocked = APPS.filter((a) => state.apps.includes(a.id));
  const locked = APPS.filter((a) => !state.apps.includes(a.id));
  const pinned = unlocked.filter((a) => PINNED[a.id]);
  const rest = unlocked.filter((a) => !PINNED[a.id]);
  $('#start-apps').innerHTML =
    pinned.map((a) => startItem(a, { pinned: true })).join('') +
    '<div class="start-sep"></div>' +
    rest.map((a) => startItem(a)).join('') +
    (locked.length
      ? '<div class="start-sep"></div>' + locked.map((a) => `<button class="start-item locked" data-app="${a.id}" disabled>
        <span class="start-item-icon">${ICONS.lock}</span><span class="start-item-text"><span class="start-item-name">Locked</span>
        <span class="start-item-hint">${a.hint}</span></span></button>`).join('')
      : '');
  $('#start-stats').innerHTML = `
    <div class="start-stat"><b>Bytes</b><span>${formatBytes(state.bytes)}</span></div>
    <div class="start-stat"><b>Output</b><span>${formatRate(G.totalRate(state))}</span></div>
    <div class="start-stat"><b>Firmware</b><span>${state.firmware}</span></div>`;
  buildQuickSettings();
}

// Settings links and two quick toggles in the start menu. Volume lives in the tray.
function buildQuickSettings() {
  const q = $('#start-quick');
  q.innerHTML = `
    <div class="quick-links">${SETTINGS_TABS.map(
      (t) => `<button class="quick-link" data-tab="${t.id}"><span class="quick-icon">${ICONS[t.icon]}</span>${t.label}</button>`
    ).join('')}</div>
    <div class="start-side-sep"></div>
    <label class="quick-row quick-select"><span class="quick-icon">${ICONS.graphics}</span>Quality
      <select data-q="quality">${Object.entries(QUALITIES).map(([k, v]) => `<option value="${k}"${prefs.graphics.quality === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="quick-row"><input type="checkbox" data-q="fullscreen" ${prefs.display.mode === 'fullscreen' ? 'checked' : ''}> Full screen</label>`;
}

function onQuickInput(e) {
  const el = e.target.closest('[data-q]');
  if (!el) return;
  const k = el.dataset.q;
  if (k === 'fullscreen') setPref('display', 'mode', el.checked ? 'fullscreen' : 'windowed');
  if (k === 'quality') setPref('graphics', 'quality', el.value);
}

// ---------------------------------------------------------------- tray volume popup
function toggleVolumePop(force) {
  const pop = $('#volume-pop');
  const show = force ?? pop.hidden;
  pop.hidden = !show;
  if (show) {
    $('#volume-slider').value = prefs.sound.master;
    $('#volume-mute').checked = prefs.sound.muted;
  }
}

function toggleStartMenu() {
  const menu = $('#start-menu');
  if (menu.hidden) {
    buildStartMenu();
    menu.hidden = false;
    $('#start-button').classList.add('pressed');
  } else closeStartMenu();
}

function closeStartMenu() {
  $('#start-menu').hidden = true;
  $('#start-button').classList.remove('pressed');
}

// ---------------------------------------------------------------- tray and notifications
function updateTray() {
  const unread = G.unreadMail(state);
  const mailBtn = $('#tray-mail');
  mailBtn.hidden = !state.apps.includes('mail');
  mailBtn.classList.toggle('has-unread', unread > 0);
  $('#tray-mail-count').textContent = unread > 0 ? String(unread) : '';
  mailBtn.title = unread ? `${unread} unread message${unread > 1 ? 's' : ''}` : 'No new mail';
  // The desktop Mail icon shows a hopping "!" while anything is unread.
  $('#desktop-icons .desk-icon[data-app=mail]')?.classList.toggle('has-unread', unread > 0);
}

const balloonQueue = [];
let balloonTimer = null;

// Balloons of the same kind that arrive within this many seconds become one ("3 new messages").
const BALLOON_MERGE_SEC = 10;
const KEEP_TITLES = new Set(['Challenge complete', 'Challenge over', 'Update installed', 'Save failed', 'Not saved', 'Byte complete']);
const MERGED_TITLE = { 'New mail': (n) => `${n} new messages`, 'Achievement unlocked': (n) => `${n} achievements unlocked` };
let shownBalloon = null;

function balloonTitle(item) {
  const n = item.texts.length;
  return n > 1 ? (MERGED_TITLE[item.title] || ((k) => `${item.title} (${k})`))(n) : item.title;
}

function balloonText(item) {
  const n = item.texts.length;
  if (n === 1) return item.texts[0];
  const more = n > 3 ? ` and ${n - 3} more` : '';
  if (item.title === 'Achievement unlocked') {
    // "Dear Diary, Two Bytes and Byte Me. Check your Mail."
    const mail = item.texts.some((t) => t.includes('Check your Mail'));
    const names = item.texts.map((t) => t.replace(/\s*Check your Mail\.$/, '').replace(/\.$/, ''));
    const list = names.slice(0, 3);
    const joined = list.length > 1 && !more ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list.join(', ');
    return `${joined}${more}.${mail ? ' Check your Mail.' : ''}`;
  }
  return item.texts.slice(0, 3).join('; ') + (more ? `; ${more.trim()}.` : '');
}

function notify(title, text, appId, gameplay = false, mailId = null, silent = false) {
  if (gameplay && !prefs.gameplay.notifications) return;
  if (gameplay && !silent) play('notify');
  const now = performance.now();
  const recent = (it) => it && it.title === title && now - it.at < BALLOON_MERGE_SEC * 1000;
  // Merge into the balloon on screen, or one waiting in the queue, when it is the same kind.
  const into = recent(shownBalloon) ? shownBalloon : balloonQueue.find(recent);
  if (into && MERGED_TITLE[title]) {
    into.texts.push(text);
    into.mailId = null; // several mails: open the inbox
    if (into === shownBalloon) {
      const b = $('#balloon');
      b.querySelector('.balloon-title').textContent = balloonTitle(into);
      b.querySelector('.balloon-text').textContent = balloonText(into);
      b.dataset.mail = '';
      clearTimeout(balloonTimer);
      balloonTimer = setTimeout(nextBalloon, 5000);
    }
    return;
  }
  // Keep the queue short when lots happen at once: routine notices go first, and a
  // result the player earned (or a save problem) is never dropped.
  while (balloonQueue.length >= 4) {
    const i = balloonQueue.findIndex((it) => !KEEP_TITLES.has(it.title));
    if (i < 0) break;
    balloonQueue.splice(i, 1);
  }
  balloonQueue.push({ title, texts: [text], appId, mailId, at: now });
  if (!balloonTimer) nextBalloon();
}

function nextBalloon() {
  const b = $('#balloon');
  const item = balloonQueue.shift();
  shownBalloon = item || null;
  if (!item) {
    b.hidden = true;
    balloonTimer = null;
    return;
  }
  b.querySelector('.balloon-title').textContent = balloonTitle(item);
  const isAch = item.title.toLowerCase().includes('achievement');
  b.querySelector('.balloon-icon').innerHTML = isAch ? ICONS.achievements : ICONS.info;
  // Point the tail at the tray icon the news belongs to.
  const anchor = item.appId === 'mail' || item.appId === 'achievements' ? $('#tray-mail') : $('#tray-save');
  const bar = $('#taskbar').getBoundingClientRect();
  const ar = anchor && !anchor.hidden ? anchor.getBoundingClientRect() : null;
  const right = ar ? bar.right - (ar.left + ar.width / 2) - 12 - 8 : 40;
  b.style.setProperty('--tail-right', Math.max(8, right) + 'px');
  b.querySelector('.balloon-text').textContent = balloonText(item);
  b.dataset.app = item.appId || '';
  b.dataset.mail = item.mailId || '';
  b.classList.toggle('balloon-ach', item.title.toLowerCase().includes('achievement'));
  b.hidden = false;
  balloonTimer = setTimeout(nextBalloon, balloonQueue.length ? 3000 : 5000);
}

// Achievements unlock first, so the Achievements app can unlock in the same pass.
function checkAll() {
  const got = G.checkAchievements(state, ACHIEVEMENTS);
  for (const a of got) {
    state.mail.push({ id: ACH_MAIL_PREFIX + a.id, read: false, at: Date.now() });
    host?.steamUnlock?.(a.id);
  }
  const events = G.checkUnlocks(state);
  events.achievements = got;
  return events;
}

async function handleUnlocks(events) {
  if (events.achievements.length) {
    updateTray();
    const got = events.achievements;
    // Reaching 1 KB/s closes the opening with a small fanfare and a taskbar glow.
    if (got.some((a) => a.id === 'rate_1kb')) {
      play('fanfare');
      document.body.classList.add('milestone');
      setTimeout(() => document.body.classList.remove('milestone'), 2400);
    } else play('unlock');
    if (got.length > 3) notify(`${got.length} achievements unlocked`, got.map((a) => a.name).join(', '), 'achievements', true, null, true);
    else if (state.apps.includes('mail') && !events.apps.includes('mail')) {
      for (const a of got) notify('Achievement unlocked', `${a.name}. Check your Mail.`, 'mail', true, ACH_MAIL_PREFIX + a.id, true);
    } else {
      // Before Mail exists (the first 1 KB) the balloon only names the achievement.
      for (const a of got) notify('Achievement unlocked', `${a.name}.`, null, true, null, true);
    }
  }
  if (events.mail.length) {
    updateTray();
    for (const id of events.mail) {
      const m = mailDef(id);
      if (m && state.apps.includes('mail') && !events.apps.includes('mail')) notify('New mail', `From ${m.from}: ${m.subject}`, 'mail', true, id);
    }
  }
  if (events.upgrades.length && state.apps.includes('control') && !events.apps.includes('control')) {
    const names = events.upgrades.map((id) => UPGRADES.find((u) => u.id === id).name);
    notify('Upgrade available', names.join(', '), 'control', true);
  }
  if (events.apps.length) {
    buildDesktopIcons();
    for (const id of events.apps) document.querySelector(`.desk-icon[data-app=${id}]`)?.classList.add('new');
    appQueue.push(...events.apps);
    showAppUnlocks();
  }
}

// New apps are announced one dialog at a time, and only when no other dialog is open,
// so an announcement never lands on top of a question the player is answering.
const appQueue = [];
let appQueueRunning = false;

async function showAppUnlocks() {
  if (appQueueRunning) return;
  appQueueRunning = true;
  try {
    while (appQueue.length) {
      await wm.whenNoDialog();
      if (!loggedIn) {
        appQueue.length = 0;
        break;
      }
      // Apps that unlock together share one dialog (Mail and Achievements at 1 KB).
      const apps = appQueue.splice(0, 3).map((id) => APPS.find((a) => a.id === id)).filter(Boolean);
      if (!apps.length) continue;
      play('unlock');
      const names = apps.map((a) => `<b>${a.name}</b>`);
      const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
      const open = await wm.dialog({
        title: apps.length > 1 ? 'New apps installed' : 'New app installed',
        icon: 'info',
        html: true,
        message: `${list} ${apps.length > 1 ? 'have' : 'has'} been added to your desktop.`,
        buttons: apps.length > 1
          ? [...apps.map((a) => ({ label: `Open ${a.name}`, value: a.id })), { label: 'Later', value: false }]
          : [{ label: 'Open', value: apps[0].id }, { label: 'Later', value: false }],
      });
      if (open && loggedIn) openApp(open);
    }
  } finally {
    appQueueRunning = false;
  }
}

// ---------------------------------------------------------------- saving
let saving = false;

// The open windows and their places are saved, and reopened at the next sign in.
function rememberWindows() {
  if (!loggedIn) return;
  state.windows = wm.snapshot().filter((w) => APP_IMPLS[w.id] && state.apps.includes(w.id)).slice(0, 16);
}

function reopenWindows() {
  const saved = (state.windows || []).filter((w) => APP_IMPLS[w.id] && state.apps.includes(w.id));
  if (!saved.length || !saved.some((w) => !w.min)) {
    wm.open(APP_IMPLS.processor, ctx);
    wm.open(APP_IMPLS.store, ctx);
    return;
  }
  for (const w of saved) {
    wm.open(APP_IMPLS[w.id], ctx, w);
    if (w.min) wm.minimize(w.id);
  }
  const top = [...saved].reverse().find((w) => !w.min);
  if (top) wm.focus(top.id);
}

async function save(manual = false) {
  if (saving || shuttingDown) return;
  if (brokenSlot === currentSlot()) {
    if (manual) notify('Not saved', 'This account\'s save could not be loaded. Nothing was written, so the file is still as it was.', null);
    return;
  }
  rememberWindows();
  saving = true;
  const disk = $('#tray-save');
  disk.classList.add('active');
  try {
    await writeSave(state);
    if (manual) notify('Game saved', 'Your progress is saved.', null);
  } catch (err) {
    console.error('Save failed', err);
    logError('save failed', err);
    notify('Save failed', 'ByteTime could not write your save file.', null);
  } finally {
    // Set on failure too, so a failing disk is retried at the autosave interval,
    // not on every tick.
    lastSaveAt = performance.now();
    setTimeout(() => disk.classList.remove('active'), 400);
    saving = false;
  }
}

async function hardReset() {
  const ok = await wm.dialog({
    title: 'Erase all progress',
    icon: 'warn',
    message: `This erases the progress of ${state.settings.userName}, backups included, and starts it over from nothing. This cannot be undone.`,
    buttons: [{ label: 'Erase everything', value: true }, { label: 'Cancel', value: false }],
  });
  if (!ok) return;
  await deleteSave();
  if (brokenSlot === currentSlot()) brokenSlot = null;
  replaceState(G.newState(), false);
}

function replaceState(next, persist = true) {
  state = next;
  // An import or an erase replaces a save that could not be loaded, so saving is fine again.
  if (brokenSlot === currentSlot()) brokenSlot = null;
  applyLook();
  state.lastSaved = Date.now();
  wm.closeAll();
  $('#desktop-icons').innerHTML = '';
  if (persist) save();
  showLogin();
}

// challengeId: start that challenge install (from the Firmware app). It always asks first,
// because the rule lasts the whole install.
async function reinstall(challengeId = null) {
  const gain = G.firmwareGain(state);
  if (gain < 1) return;
  const def = challengeId ? G.challengeDef(challengeId) : null;
  if (challengeId && (!def || !G.challengesUnlocked(state) || state.challenge.done.includes(challengeId))) return;
  const running = G.challengeDef(state.challenge.active);
  const ends = running && !def ? `<br><br>This ends the <b>${running.name}</b> challenge without its reward.` : '';
  if (def) {
    const goal = G.challengeGoalPreview(state, def);
    const ok = await wm.dialog({
      title: 'Challenge install: ' + def.name,
      icon: 'warn',
      html: true,
      message: `This reinstalls ByteTime OS now. You gain <b>${gain} Firmware</b> as usual.<br><br>` +
        `Rule for the whole install: <b>${def.rule}</b><br>` +
        `Goal: earn <b>${goal} Firmware</b> in that install${def.timeSec ? ` within ${def.timeSec / 60} minutes` : ''}.<br>` +
        `Reward until your next OS Upgrade: <b>${def.rewardText}</b>.` +
        (running ? `<br><br>The <b>${running.name}</b> challenge ends without its reward.` : '') +
        '<br><br>You can give up at any time in the Firmware app.',
      buttons: [{ label: 'Start challenge', value: true }, { label: 'Cancel', value: false }],
    });
    if (!ok) return;
  } else if (prefs.gameplay.confirmReinstall || ends) {
    const ok = await wm.dialog({
      title: 'Reinstall ByteTime OS',
      icon: 'warn',
      html: true,
      message: `This wipes your Bytes, programs and upgrades for this install.<br>You gain <b>${gain} Firmware</b>. Apps, mail and Firmware upgrades stay.` + ends,
      buttons: [{ label: 'Reinstall', value: true }, { label: 'Cancel', value: false }],
    });
    if (!ok) return;
  }
  // Only a challenge chosen in this call starts with the new install.
  state.challenge.active = null;
  state.challenge.next = null;
  if (def) G.queueChallenge(state, def.id);
  closeStartMenu();
  events?.clear();
  biscuit?.clear();
  tutorial?.hide();
  stopAudio();
  rememberWindows();
  wm.closeAll();
  loggedIn = false;
  play('reinstall');
  const got = G.reinstall(state);
  await save();
  await boot('Reinstalling ByteTime OS');
  showScreen('setup');
  await runSetup($('#setup'), state, { gained: got, onChange: applyLook });
  applyLook();
  await save();
  showLogin();
}

async function osUpgrade() {
  if (!G.canOsUpgrade(state)) return;
  const next = OS_VERSIONS[state.osVersion + 1];
  const now = G.permanentMultiplier(state);
  const after = G.permanentAfterOsUpgrade(state);
  const pending = G.firmwareGain(state);
  const counted = pending > 0
    ? `<br><br>The <b>${pending} Firmware</b> this install would give counts toward the upgrade, so you do not need to reinstall first.`
    : '';
  const unspent = state.firmware > 0
    ? `<br><br><b>You have ${state.firmware} unspent Firmware.</b> It is lost in the upgrade. To spend it on cosmetics, reinstall first and use the Setup shop, then upgrade.`
    : '';
  const ok = await wm.dialog({
    title: 'Upgrade to ByteTime OS ' + next,
    icon: 'warn',
    html: true,
    message: `This wipes your Bytes, programs, upgrades, <b>all Firmware and Firmware upgrades</b> (Bulk Licensing stays).<br>` +
      `Apps, mail, achievements and cosmetics stay, and programs and clicks get x${G.OS_MULT} more for good.<br><br>` +
      `Your permanent bonus goes from <b>x${formatMult(now)}</b> now to <b>x${formatMult(after)}</b> right after the upgrade. ` +
      `The first few installs will be slower until your Firmware builds up again.` + counted + unspent,
    buttons: [{ label: 'Upgrade', value: true }, { label: 'Cancel', value: false }],
  });
  if (!ok) return;
  closeStartMenu();
  events?.clear();
  biscuit?.clear();
  tutorial?.hide();
  stopAudio();
  rememberWindows();
  wm.closeAll();
  loggedIn = false;
  play('osupgrade');
  G.osUpgrade(state);
  await save();
  pendingOsUpgrade = true;
  applyLook();
  await boot('Upgrading to ByteTime OS ' + next);
  showLogin();
}

function checkReadAll() {
  if (state.mail.length >= 20 && state.mail.every((m) => m.read)) G.recordEvent(state, 'readAllMail');
}

// ---------------------------------------------------------------- preferences
function applyPrefs() {
  const b = document.body;
  b.classList.remove('q-low', 'q-medium', 'q-high');
  b.classList.add('q-' + prefs.graphics.quality);
  b.classList.toggle('no-anim', !prefs.graphics.animations);
  // Accessibility classes (styles in css/a11y.css).
  b.classList.remove('cv-redgreen', 'cv-blueyellow', 'text-115', 'text-130');
  if (prefs.access.colorVision !== 'standard') b.classList.add('cv-' + prefs.access.colorVision);
  if (prefs.access.textSize > 100) b.classList.add('text-' + prefs.access.textSize);
  b.classList.toggle('no-flash', !!prefs.access.reduceFlashing);
  setNumberFormat(prefs.gameplay.numberFormat);
  applyDisplay();
}

let applyingDisplay = false;

async function applyDisplay() {
  if (applyingDisplay) return;
  applyingDisplay = true;
  try {
    if (host) {
      await host.applyDisplay({ ...prefs.display });
    } else {
      const want = prefs.display.mode === 'fullscreen';
      if (want && !document.fullscreenElement) await document.documentElement.requestFullscreen?.().catch(() => {});
      if (!want && document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    }
  } finally {
    applyingDisplay = false;
  }
}

function toggleFullscreen() {
  setPref('display', 'mode', prefs.display.mode === 'fullscreen' ? 'windowed' : 'fullscreen');
}

// Keep prefs in sync when the player leaves full screen some other way (Esc, OS keys).
function syncFullscreen(on) {
  if (applyingDisplay) return;
  const mode = on ? 'fullscreen' : 'windowed';
  if (prefs.display.mode !== mode) setPref('display', 'mode', mode);
}

onPrefsChange((group, key, value) => {
  if (group === 'sound' || group === '*') {
    updateBus();
    if (loggedIn && (key === 'musicOn' || key === 'ambienceOn' || group === '*')) startAudio();
    if (key === 'musicStyle') musicPlayer?.setStyle(musicStyle());
  }
  if (group === 'sound' && key === 'muted' && value) G.recordEvent(state, 'mute');
  if (group === 'graphics' && key === 'quality' && value === 'low') G.recordEvent(state, 'lowQuality');
  if (group === 'display') applyDisplay();
  else applyPrefs(); // also covers a full reset, which re-applies display too
  // Keep open views in step with the change.
  if (wm?.isOpen('settings')) {
    const body = wm.windows.get('settings').win.querySelector('.window-body');
    const active = document.activeElement;
    if (!body.contains(active) || group === '*') APP_IMPLS.settings.refresh(body, ctx);
  }
  if (!$('#start-menu').hidden && !$('#start-menu').contains(document.activeElement)) buildQuickSettings();
  if (wm) refresh();
});

// ---------------------------------------------------------------- log off and shut down
async function logOff() {
  closeStartMenu();
  stopAudio();
  events?.clear();
  biscuit?.clear();
  tutorial?.hide();
  await save();
  wm.closeAll();
  showLogin();
}

async function shutDown() {
  closeStartMenu();
  stopAudio();
  G.recordEvent(state, 'shutdown');
  if (loggedIn) await save();
  shuttingDown = true;
  showScreen('shutdown');
  $('#shutdown-text').textContent = 'Saving your work and shutting down...';
  setTimeout(() => {
    if (host) host.quit();
    else $('#shutdown-text').textContent = 'Your progress is saved. You can close this window now.';
  }, 1200);
}

// ---------------------------------------------------------------- loop
let lastTick = performance.now();
let lastUnlockCheck = 0;
let lastUi = 0;
let lastAmbience = 0;

function refresh() {
  wm.update(ctx);
}

// A gap longer than this between two ticks (the PC slept, the window was minimized and
// throttled, or a long hitch) is credited with the offline rules instead of being lost.
const CATCH_UP_SEC = 2;
let lastWall = Date.now();

function loop() {
  const now = performance.now();
  const wall = Date.now();
  // The wall clock covers sleep, which the monotonic clock may skip. A clock moved
  // backwards counts as no gap.
  const gap = Math.max((now - lastTick) / 1000, (wall - lastWall) / 1000) || 0;
  lastTick = now;
  lastWall = wall;
  if (shuttingDown) return;
  if (gap > CATCH_UP_SEC) {
    const o = G.creditAway(state, gap);
    if (loggedIn && o.gained > 0 && gap > 60 && prefs.gameplay.offlineReport) {
      wm.dialog({
        title: 'While you were away',
        icon: 'info',
        html: true,
        message: `ByteTime was paused for <b>${formatDuration(o.away)}</b>.<br>Your programs processed <b>${formatBytes(o.gained)}</b>.` +
          (o.away > o.seconds ? `<br><span class="muted">Offline time is capped at ${formatDuration(o.seconds)}.</span>` : ''),
      });
    }
  } else G.tick(state, Math.min(1, gap));
  if (loggedIn && now - lastUnlockCheck > 250) {
    lastUnlockCheck = now;
    const events = checkAll();
    if (events.apps.length || events.mail.length || events.upgrades.length || events.achievements.length) handleUnlocks(events);
    // Split times: how this install compares with the last one at each milestone.
    for (const sp of G.checkSplits(state)) {
      if (sp.lastSec === undefined || sp.lastSec < 0) continue;
      const d = sp.lastSec - sp.sec;
      const how = Math.abs(d) < 5 ? 'about the same as' : d > 0 ? `${formatDuration(d)} faster than` : `${formatDuration(-d)} slower than`;
      notify('Split time', `${formatBytes(sp.at)} at ${formatDuration(sp.sec)}, ${how} your last install.`, null, true, null, true);
    }
  }
  if (loggedIn && !document.hidden && now - lastUi > 1000 / prefs.graphics.uiFps) {
    lastUi = now;
    refresh();
    updateRecycleIcon();
    checkScreensaver();
    if (ambience && now - lastAmbience > 3000) {
      lastAmbience = now;
      ambience.setIntensity(intensityForRate(G.totalRate(state)));
    }
    tutorial.update(!$('#desktop').hidden);
    if (state.eventTimer <= 0) {
      if (!prefs.gameplay.randomEvents) state.eventTimer = G.nextEventGap(Math.random, state);
      else if (!saver && !document.hidden && !document.querySelector('.modal-overlay') && !events.active()) {
        events.spawn(G.firstEventPending(state) ? 'packet' : undefined);
        state.eventTimer = G.nextEventGap(Math.random, state);
      } else state.eventTimer = 5; // a dialog, the screensaver or another event is up: try again shortly
    }
    // Biscuit's visits follow the random events switch too.
    if (G.biscuitDue(state)) {
      if (!prefs.gameplay.randomEvents) G.biscuitSchedule(state);
      else if (!saver && !document.querySelector('.modal-overlay') && !biscuit.active() && !events.active()) {
        biscuit.arrive();
      } else state.biscuit.timer = 10;
    }
    if (new Date().getHours() < 4) G.recordEvent(state, 'nightOwl');
    if (now - lastDailyAt > 1000) {
      lastDailyAt = now;
      dailyCheck();
      challengeCheck();
    }
    if (now - lastBoardsAt > 5000) {
      lastBoardsAt = now;
      syncLeaderboards();
    }
  }
  if (loggedIn && now - lastSaveAt > state.settings.autosaveSec * 1000) save();
}

// Daily update: new goals at local midnight, and a nudge once all three are done.
function dailyCheck(announce = true) {
  if (!G.dailyUnlocked(state)) return;
  if (G.dailyRefresh(state, G.dayKey()) && announce) {
    notify('ByteTime Update', 'Three new goals for today. Open ByteTime Update to see them.', 'update', true);
  }
  const ready = G.dailyComplete(state) && !state.daily.claimed;
  if (ready && !dailyReadyShown && announce) notify('Update ready', "Today's three goals are done. Open ByteTime Update to install it.", 'update', true);
  dailyReadyShown = ready;
}

// Challenge installs: finished when the install has earned the goal in Firmware.
function challengeCheck() {
  const r = G.checkChallenge(state);
  if (!r) return;
  const def = G.challengeDef(r.id);
  if (r.ok) {
    play('fanfare');
    notify('Challenge complete', `${def.name} is done. ${def.rewardText} until your next OS Upgrade. The rule no longer applies.`, 'firmware', true);
  } else {
    notify('Challenge over', `Time ran out on ${def.name}. Try it again from the Firmware app with your next reinstall.`, 'firmware', true);
  }
  refresh();
  save();
}

async function giveUpChallenge() {
  const def = G.challengeDef(state.challenge.active);
  if (!def) return;
  const ok = await wm.dialog({
    title: 'Give up ' + def.name,
    icon: 'warn',
    message: `The rule stops now and this install carries on as normal. The reward is not given. You can try ${def.name} again with a later reinstall.`,
    buttons: [{ label: 'Give up', value: true }, { label: 'Cancel', value: false }],
  });
  if (!ok || !G.abandonChallenge(state)) return;
  refresh();
  save();
}

// Sends a Hall of Fame best to Steam when it improves (and every best once per session, so
// records made offline catch up). Steam keeps the better score.
function syncLeaderboards() {
  if (!host?.steamLbUpload) return;
  for (const b of G.hallOfFame(state)) {
    if (!(b.value > 0) || boardsSent[b.id] === b.value) continue;
    boardsSent[b.id] = b.value;
    host.steamLbUpload(b.id, b.value).catch(() => {});
  }
}

function claimDaily() {
  const r = G.claimDaily(state);
  if (!r) return;
  play('fanfare');
  notify('Update installed', `Programs x${DAILY.mult} for ${DAILY.seconds / 60} minutes. Wallpaper piece ${r.pieces} of ${DAILY.pieces}.` +
    (r.wallpaper ? ' The Update Mosaic wallpaper is yours: find it in Settings, Personalize.' : ''), 'update');
  refresh();
  save();
}

function updateClock() {
  $('#tray-clock').textContent = formatClock(new Date(), { h24: toggleOn(state, 'clock24'), seconds: toggleOn(state, 'clockSeconds') });
}

// Everything cosmetic: scheme, wallpaper, orb, user picture, sound pack, icon size.
function applyLook() {
  applyTheme(state.osVersion, { scheme: schemeFor(state), wallpaper: wallpaperFor(state), orb: orbFor(state) });
  const avatar = avatarFor(state);
  const tile = document.querySelector('#login-user .login-user-icon');
  if (tile) tile.innerHTML = avatar;
  $('#start-user-icon').innerHTML = avatar;
  setSoundPack(soundPackFor(state));
  document.body.classList.toggle('big-icons', toggleOn(state, 'bigIcons'));
  updateClock();
}

// ---------------------------------------------------------------- music and ambience
// Audio starts after the player signs in (a click), as browsers require a user gesture.
// The sound chip the music plays on: the Settings choice, or by default the one that
// comes with this OS version.
function musicStyle(osVersion = state.osVersion) {
  const s = prefs.sound.musicStyle;
  return MUSIC_STYLES.includes(s) ? s : styleForOs(osVersion);
}
const STYLE_NAMES = { console8: 'on an 8-bit chip', handheld: 'on a handheld chip', bit16: 'on a 16-bit chip', original: 'in its full original sound' };

function unlockedTracks() {
  return TRACKS.filter((t) => t.os <= state.osVersion).map((t) => t.id);
}

function defaultTrack() {
  const own = TRACKS.find((t) => t.os === state.osVersion);
  return (own || TRACKS[0])?.id;
}

function ensureAudio() {
  if (musicPlayer || ambience) return;
  const bus = audioBus();
  if (!bus) return;
  try {
    musicPlayer = createMusic(bus.ctx, bus.music);
  } catch (err) {
    console.error('Music unavailable', err);
    musicPlayer = null;
  }
  ambience = createAmbience(bus.ctx, bus.ambience);
}

function startAudio() {
  ensureAudio();
  updateBus();
  if (musicPlayer) {
    musicPlayer.setStyle(musicStyle());
    musicPlayer.setPlaylist(unlockedTracks());
    musicPlayer.setShuffle(!!prefs.music.shuffle);
    musicPlayer.setRepeat(prefs.music.repeat || 'all');
    const st = musicPlayer.state();
    const wanted = unlockedTracks().includes(prefs.music.track) ? prefs.music.track : defaultTrack();
    if (prefs.sound.musicOn && !st.playing && wanted) musicPlayer.play(wanted);
    if (!prefs.sound.musicOn && st.playing) musicPlayer.stop();
  }
  if (ambience) {
    ambience.setIntensity(intensityForRate(G.totalRate(state)));
    if (prefs.sound.ambienceOn) ambience.start();
    else ambience.stop();
  }
}

function stopAudio() {
  musicPlayer?.stop();
  ambience?.stop();
}

// ---------------------------------------------------------------- screensaver
let lastInput = Date.now();
let saver = null;
const SAVER_IDLE_MS = DEBUG ? 3000 : 120000;

function noteInput() {
  lastInput = Date.now();
  if (saver) stopScreensaver();
}

function startScreensaver() {
  const el = $('#screensaver');
  el.hidden = false;
  const box = el.querySelector('.saver-box');
  box.querySelector('.saver-logo').innerHTML = document.querySelector('[data-logo]')?.innerHTML || '';
  let x = 100, y = 100, vx = 2.2, vy = 1.7;
  saver = setInterval(() => {
    const w = el.clientWidth - box.offsetWidth;
    const h = el.clientHeight - box.offsetHeight;
    x += vx;
    y += vy;
    if (x < 0 || x > w) { vx = -vx; x = Math.max(0, Math.min(w, x)); }
    if (y < 0 || y > h) { vy = -vy; y = Math.max(0, Math.min(h, y)); }
    box.style.transform = `translate(${x}px, ${y}px)`;
    box.querySelector('.saver-bytes').textContent = formatBytes(state.bytes);
  }, 33);
}

function stopScreensaver() {
  clearInterval(saver);
  saver = null;
  $('#screensaver').hidden = true;
}

function checkScreensaver() {
  if (!saver && loggedIn && toggleOn(state, 'screensaver') && Date.now() - lastInput > SAVER_IDLE_MS && !document.querySelector('.modal-overlay')) {
    startScreensaver();
  }
}

// ---------------------------------------------------------------- wiring
let pendingOffline = null;
let pendingOsUpgrade = false;

function wire() {
  $('#logoff-icon').innerHTML = ICONS.logoff;
  $('#shutdown-icon').innerHTML = ICONS.power;
  $('#tray-save').innerHTML = ICONS.disk;
  $('#tray-mail-icon').innerHTML = ICONS.mail;
  $('#tray-volume').innerHTML = ICONS.sound;
  $('#tray-volume').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleVolumePop();
  });
  $('#volume-pop').addEventListener('click', (e) => e.stopPropagation());
  $('#volume-slider').addEventListener('input', (e) => setPref('sound', 'master', Number(e.target.value)));
  $('#volume-mute').addEventListener('change', (e) => setPref('sound', 'muted', e.target.checked));
  installTooltips();
  // Right-click menu on the desktop and its icons.
  $('#desktop').addEventListener('contextmenu', (e) => {
    if (e.target.closest('.window, .taskbar, .start-menu')) return;
    e.preventDefault();
    const icon = e.target.closest('.desk-icon');
    const items = [];
    if (icon) items.push({ label: 'Open', bold: true, action: () => openApp(icon.dataset.app) }, 'sep');
    items.push(
      { label: 'Refresh', action: () => { $('#desktop-icons').innerHTML = ''; buildDesktopIcons(); updateRecycleIcon(); } },
      'sep',
      { label: 'Personalize...', action: () => openSettings('personalize') },
      { label: 'Display settings...', action: () => openSettings('display') },
    );
    openContextMenu(e.clientX, e.clientY, items);
  });

  $('#login-users').addEventListener('click', (e) => {
    const tile = e.target.closest('.login-user');
    if (tile) chooseAccount(Number(tile.dataset.slot));
  });
  $('#login-add').addEventListener('click', newAccount);
  $('#login-import').addEventListener('click', importAsAccount);
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) document.addEventListener(ev, noteInput, true);
  $('#login-shutdown').addEventListener('click', shutDown);
  $('#start-button').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleStartMenu();
  });
  $('#start-menu').addEventListener('click', (e) => {
    e.stopPropagation();
    const item = e.target.closest('.start-item:not(.locked)');
    if (item) openApp(item.dataset.app);
    const link = e.target.closest('.quick-link');
    if (link) {
      closeStartMenu();
      openSettings(link.dataset.tab);
    }
  });
  $('#start-quick').addEventListener('input', onQuickInput);
  $('#start-quick').addEventListener('change', onQuickInput);
  if (host) host.onFullscreenChange(syncFullscreen);
  else document.addEventListener('fullscreenchange', () => syncFullscreen(!!document.fullscreenElement));
  $('#start-logoff').addEventListener('click', logOff);
  $('#start-shutdown').addEventListener('click', shutDown);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#start-menu')) closeStartMenu();
    if (!e.target.closest('#volume-pop, #tray-volume')) toggleVolumePop(false);
    if (!e.target.closest('.desk-icon')) document.querySelectorAll('.desk-icon.selected').forEach((n) => n.classList.remove('selected'));
  });
  $('#tray-mail').addEventListener('click', () => openApp('mail'));
  $('#tray-save').addEventListener('click', () => save(true));
  $('#balloon').addEventListener('click', (e) => {
    if (e.target.closest('.balloon-close')) {
      clearTimeout(balloonTimer);
      nextBalloon();
      return;
    }
    const id = $('#balloon').dataset.app;
    const mailId = $('#balloon').dataset.mail;
    clearTimeout(balloonTimer);
    nextBalloon();
    if (id) openApp(id);
    if (id === 'mail' && mailId && wm.isOpen('mail')) APP_IMPLS.mail.open(wm.windows.get('mail').win.querySelector('.window-body'), ctx, mailId);
  });
  $('#boot-logo').addEventListener('click', () => G.recordEvent(state, 'clickLogo'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
      e.preventDefault();
      toggleFullscreen();
    }
  });
  // F1 opens Help and Controls, as on the desktops of the era.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'F1') return;
    e.preventDefault();
    if (loggedIn && !document.querySelector('.modal-overlay')) openApp('help');
  });
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('textarea, input')) e.preventDefault();
  });
  window.addEventListener('beforeunload', () => {
    if (loggedIn && !shuttingDown && brokenSlot !== currentSlot()) {
      rememberWindows();
      writeSaveNow(state);
    }
  });

  wm = new WindowManager($('#windows'), $('#task-list'));
  wm.onUserClose = () => play('winclose');
  // Sound effects play on the same chip as the music (follows the OS version by default).
  setSfxStyle(() => musicStyle());
  tutorial = createTutorial({
    getState: () => state,
    onFinish: (skipped) => {
      notify(skipped ? 'Tour skipped' : 'Tour complete', 'You can replay it any time from Settings, Account. Help and Controls explains the rest.', null);
    },
  });
  events = createEvents({
    getState: () => state,
    wm,
    desktop: $('#desktop'),
    debug: DEBUG,
    notify: (title, text) => notify(title, text, null),
    onClaim: (r, e) => {
      refresh();
      const pop = document.createElement('div');
      pop.className = 'event-pop';
      pop.textContent = r.kind === 'burst' ? '+' + formatBytes(r.gain) : r.kind === 'surge' ? `Output x${r.mult}` : `Clicks x${r.mult}`;
      pop.style.left = (e?.clientX ?? window.innerWidth / 2) + 'px';
      pop.style.top = (e?.clientY ?? window.innerHeight / 2) + 'px';
      document.body.appendChild(pop);
      setTimeout(() => pop.remove(), 1200);
    },
  });
  biscuit = createBiscuit({
    getState: () => state,
    desktop: $('#desktop'),
    debug: DEBUG,
    notify: (title, text) => notify(title, text, null),
    onPet: (r, e) => {
      refresh();
      const pop = document.createElement('div');
      pop.className = 'event-pop';
      pop.textContent = `Purr: output x${r.mult}`;
      pop.style.left = (e?.clientX ?? window.innerWidth / 2) + 'px';
      pop.style.top = (e?.clientY ?? window.innerHeight / 2) + 'px';
      document.body.appendChild(pop);
      setTimeout(() => pop.remove(), 1200);
    },
  });
  lastTick = performance.now();
  lastWall = Date.now();
  setInterval(loop, 50);
  setInterval(updateClock, 1000);
  updateClock();
}

async function start() {
  installIconDefs(allThemeDefs());
  await loadPrefs();
  applyPrefs();
  wire();
  // Start on the account used last, or the first one that exists.
  const known = await listSlots();
  let first = Number(prefs.session.lastSlot) || 1;
  if (known.length && !known.some((a) => a.slot === first)) first = known[0].slot;
  setSlot(first);
  const loaded = await loadInto(first, null);
  lastSaveAt = performance.now();
  // Automated tests run without the tour unless they ask for it with ?tour=1.
  if (DEBUG && !params.has('tour')) state.tutorial.done = true;
  // Steam gets every achievement the save already has (unlocks made offline, imports).
  if (host?.steamSync) host.steamSync(state.achievements.map((a) => a.id)).catch(() => {});
  if (DEBUG) {
    window.__bytetime = {
      get state() {
        return state;
      },
      lastSound,
      give: (n) => {
        state.bytes += n;
        state.lifetime += n;
        state.totalLifetime += n;
      },
      save: () => save(),
      rate: () => G.totalRate(state),
      game: G,
      dialog: (o) => wm.dialog(o),
      notify: (title, text, appId = null) => notify(title, text, appId),
      applyTheme: (v) => applyTheme(v),
      spawnEvent: (kind) => events.spawn(kind),
      spawnBiscuit: () => biscuit.arrive(),
      music: () => musicPlayer,
      ambience: () => ambience,
      prefs,
      listSlots,
      currentSlot,
      isDesktopApp,
      storageKind,
      loadSource: loaded.source,
    };
  }
  await boot();
  showLogin();
  document.body.dataset.ready = '1';
}

// Unlocks earned while away are applied without dialogs on load.
function checkUnlocksQuietly() {
  checkAll();
}

start();
