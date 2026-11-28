// ByteTime entry point: boot, login, desktop shell, and the game loop.
import { APPS, MAILS, UPGRADES, OS_VERSIONS } from './data.js';
import * as G from './game.js';
import { loadSave, writeSave, writeSaveNow, deleteSave, storageKind } from './save.js';
import { WindowManager } from './wm.js';
import { APP_IMPLS } from './apps.js';
import { ICONS, installIconDefs } from './icons.js';
import { apricotWallpaper } from './wallpaper.js';
import { formatBytes, formatRate, formatClock, formatDuration } from './format.js';

const host = window.bytetimeHost || null;
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const $ = (sel) => document.querySelector(sel);

let state = G.newState();
let wm = null;
let lastSaveAt = Date.now();
let loggedIn = false;
let shuttingDown = false;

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
    buyProgram: (id, n) => G.buyProgram(state, id, n) && refresh(),
    buyUpgrade: (id) => G.buyUpgrade(state, id) && refresh(),
  },
  shell: {
    saveNow: () => save(true),
    markMailRead(id) {
      const m = state.mail.find((x) => x.id === id);
      if (m) m.read = true;
      updateTray();
    },
    refreshUser,
    toggleFullscreen,
    hardReset,
    replaceState,
  },
};

// ---------------------------------------------------------------- boot and login
function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}

function boot() {
  showScreen('boot');
  $('#boot-logo').innerHTML = ICONS.logo;
  $('#boot-version').textContent = OS_VERSIONS[state.osVersion];
  const bar = $('#boot-bar-fill');
  const duration = DEBUG ? 300 : 2200;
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
  $('#login-logo').innerHTML = ICONS.logo;
  $('#login-version').textContent = `Version ${OS_VERSIONS[state.osVersion]}`;
  $('#login-user-icon').innerHTML = ICONS.user;
  $('#login-shutdown-icon').innerHTML = ICONS.power;
  refreshUser();
}

function refreshUser() {
  for (const n of document.querySelectorAll('[data-username]')) n.textContent = state.settings.userName;
}

async function logIn() {
  if (loggedIn) return;
  loggedIn = true;
  showScreen('desktop');
  buildDesktopIcons();
  updateTray();
  wm.open(APP_IMPLS.processor, ctx);
  wm.open(APP_IMPLS.store, ctx);
  if (pendingOffline) {
    const o = pendingOffline;
    pendingOffline = null;
    await wm.dialog({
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
    icon.innerHTML = `<span class="desk-icon-img">${ICONS[app.id]}</span><span class="desk-icon-label">${app.name}</span>`;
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

function openApp(id) {
  if (!state.apps.includes(id)) return;
  closeStartMenu();
  wm.open(APP_IMPLS[id], ctx);
  if (id === 'mail') updateTray();
}

// ---------------------------------------------------------------- start menu
function buildStartMenu() {
  const list = $('#start-apps');
  list.innerHTML = APPS.map((a) => {
    const unlocked = state.apps.includes(a.id);
    return `<button class="start-item${unlocked ? '' : ' locked'}" data-app="${a.id}" ${unlocked ? '' : 'disabled'}>
      <span class="start-item-icon">${unlocked ? ICONS[a.id] : ICONS.lock}</span>
      <span class="start-item-text"><span class="start-item-name">${unlocked ? a.name : 'Locked'}</span>
      ${unlocked ? '' : `<span class="start-item-hint">${a.hint}</span>`}</span></button>`;
  }).join('');
  $('#start-stats').innerHTML = `
    <div class="start-stat"><span>Bytes</span><b>${formatBytes(state.bytes)}</b></div>
    <div class="start-stat"><span>Output</span><b>${formatRate(G.totalRate(state))}</b></div>
    <div class="start-stat"><span>OS</span><b>${OS_VERSIONS[state.osVersion]}</b></div>
    <div class="start-stat"><span>Uptime</span><b>${formatDuration(state.playTime)}</b></div>`;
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
}

const balloonQueue = [];
let balloonTimer = null;

function notify(title, text, appId) {
  balloonQueue.push({ title, text, appId });
  if (!balloonTimer) nextBalloon();
}

function nextBalloon() {
  const b = $('#balloon');
  const item = balloonQueue.shift();
  if (!item) {
    b.hidden = true;
    balloonTimer = null;
    return;
  }
  b.querySelector('.balloon-title').textContent = item.title;
  b.querySelector('.balloon-text').textContent = item.text;
  b.dataset.app = item.appId || '';
  b.hidden = false;
  balloonTimer = setTimeout(nextBalloon, 5000);
}

async function handleUnlocks(events) {
  if (events.mail.length) {
    updateTray();
    for (const id of events.mail) {
      const m = MAILS.find((x) => x.id === id);
      if (state.apps.includes('mail') && !events.apps.includes('mail')) notify('New mail', `From ${m.from}: ${m.subject}`, 'mail');
    }
  }
  if (events.upgrades.length && state.apps.includes('control') && !events.apps.includes('control')) {
    const names = events.upgrades.map((id) => UPGRADES.find((u) => u.id === id).name);
    notify('Upgrade available', names.join(', '), 'control');
  }
  for (const id of events.apps) {
    const app = APPS.find((a) => a.id === id);
    buildDesktopIcons();
    const icon = document.querySelector(`.desk-icon[data-app=${id}]`);
    icon?.classList.add('new');
    const open = await wm.dialog({
      title: 'New program installed',
      icon: 'info',
      html: true,
      message: `<b>${app.name}</b> has been added to your desktop.`,
      buttons: [{ label: 'Open', value: true }, { label: 'Later', value: false }],
    });
    if (open) openApp(id);
  }
}

// ---------------------------------------------------------------- saving
let saving = false;

async function save(manual = false) {
  if (saving || shuttingDown) return;
  saving = true;
  const disk = $('#tray-save');
  disk.classList.add('active');
  try {
    await writeSave(state);
    lastSaveAt = Date.now();
    if (manual) notify('Game saved', 'Your progress is safe.', null);
  } catch (err) {
    console.error('Save failed', err);
    notify('Save failed', 'ByteTime could not write your save file.', null);
  } finally {
    setTimeout(() => disk.classList.remove('active'), 400);
    saving = false;
  }
}

async function hardReset() {
  const ok = await wm.dialog({
    title: 'Erase all progress',
    icon: 'warn',
    message: 'This deletes your save and backups and starts over from nothing. This cannot be undone.',
    buttons: [{ label: 'Erase everything', value: true }, { label: 'Cancel', value: false }],
  });
  if (!ok) return;
  await deleteSave();
  replaceState(G.newState(), false);
}

function replaceState(next, persist = true) {
  state = next;
  state.lastSaved = Date.now();
  wm.closeAll();
  $('#desktop-icons').innerHTML = '';
  if (persist) save();
  showLogin();
}

function toggleFullscreen() {
  if (host) host.toggleFullscreen();
  else if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

// ---------------------------------------------------------------- log off and shut down
async function logOff() {
  closeStartMenu();
  await save();
  wm.closeAll();
  showLogin();
}

async function shutDown() {
  closeStartMenu();
  if (loggedIn) await save();
  shuttingDown = true;
  showScreen('shutdown');
  $('#shutdown-logo').innerHTML = ICONS.logo;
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

function refresh() {
  wm.update(ctx);
}

function loop() {
  const now = performance.now();
  const dt = Math.min(1, (now - lastTick) / 1000) || 0;
  lastTick = now;
  if (shuttingDown) return;
  G.tick(state, dt);
  if (loggedIn && now - lastUnlockCheck > 250) {
    lastUnlockCheck = now;
    const events = G.checkUnlocks(state);
    if (events.apps.length || events.mail.length || events.upgrades.length) handleUnlocks(events);
  }
  if (loggedIn && now - lastUi > 100) {
    lastUi = now;
    refresh();
  }
  if (loggedIn && Date.now() - lastSaveAt > state.settings.autosaveSec * 1000) save();
}

function updateClock() {
  $('#tray-clock').textContent = formatClock(new Date());
}

// ---------------------------------------------------------------- wiring
let pendingOffline = null;

function wire() {
  $('#desktop-wallpaper').innerHTML = apricotWallpaper();
  $('#start-logo').innerHTML = ICONS.logo;
  $('#start-user-icon').innerHTML = ICONS.user;
  $('#logoff-icon').innerHTML = ICONS.logoff;
  $('#shutdown-icon').innerHTML = ICONS.power;
  $('#tray-save').innerHTML = ICONS.disk;
  $('#tray-mail-icon').innerHTML = ICONS.mail;

  $('#login-user').addEventListener('click', logIn);
  $('#login-shutdown').addEventListener('click', shutDown);
  $('#start-button').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleStartMenu();
  });
  $('#start-menu').addEventListener('click', (e) => {
    e.stopPropagation();
    const item = e.target.closest('.start-item:not(.locked)');
    if (item) openApp(item.dataset.app);
  });
  $('#start-logoff').addEventListener('click', logOff);
  $('#start-shutdown').addEventListener('click', shutDown);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#start-menu')) closeStartMenu();
    if (!e.target.closest('.desk-icon')) document.querySelectorAll('.desk-icon.selected').forEach((n) => n.classList.remove('selected'));
  });
  $('#tray-mail').addEventListener('click', () => openApp('mail'));
  $('#tray-save').addEventListener('click', () => save(true));
  $('#balloon').addEventListener('click', () => {
    const id = $('#balloon').dataset.app;
    clearTimeout(balloonTimer);
    nextBalloon();
    if (id) openApp(id);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
      e.preventDefault();
      toggleFullscreen();
    }
  });
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('textarea, input')) e.preventDefault();
  });
  window.addEventListener('beforeunload', () => {
    if (loggedIn && !shuttingDown) writeSaveNow(state);
  });

  wm = new WindowManager($('#windows'), $('#task-list'));
  setInterval(loop, 50);
  setInterval(updateClock, 1000);
  updateClock();
}

async function start() {
  installIconDefs();
  wire();
  const loaded = await loadSave();
  if (loaded.state) {
    state = loaded.state;
    const o = G.applyOffline(state);
    if (o.gained > 0 && o.away > 60) pendingOffline = o;
  }
  lastSaveAt = Date.now();
  if (DEBUG) {
    window.__bytetime = {
      get state() {
        return state;
      },
      give: (n) => {
        state.bytes += n;
        state.lifetime += n;
        state.totalLifetime += n;
      },
      save: () => save(),
      storageKind,
      loadSource: loaded.source,
    };
  }
  await boot();
  showLogin();
  document.body.dataset.ready = '1';
}

start();
