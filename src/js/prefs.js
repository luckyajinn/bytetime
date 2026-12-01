// Device preferences: display, graphics, sound and gameplay options.
// These are stored apart from the game save, so Steam Cloud does not carry one PC's
// resolution or quality settings over to another PC.
const host = window.bytetimeHost || null;
const LS_KEY = 'bytetime.prefs';

export const RESOLUTIONS = ['1024x640', '1280x720', '1280x800', '1366x768', '1600x900', '1920x1080', '2560x1440'];
export const UI_SCALES = [80, 90, 100, 110, 125, 150];
export const QUALITIES = { low: 'Low', medium: 'Medium', high: 'High' };
export const UI_FPS = [5, 10, 20, 30];
export const TEXT_SIZES = [100, 115, 130];

export const isDesktopApp = !!host;

// On a Steam Deck the text is small at 100%, so the default there is 125%.
const ON_DECK = typeof location !== 'undefined' && new URLSearchParams(location.search).has('deck');

export function defaultPrefs() {
  return {
    display: { resolution: '1280x800', mode: ON_DECK ? 'fullscreen' : 'windowed', uiScale: ON_DECK ? 125 : 100 },
    graphics: { quality: 'high', animations: true, clickPopups: true, uiFps: 10 },
    sound: { master: 70, effects: 80, music: 50, ambience: 35, muted: false, musicOn: true, ambienceOn: true, musicStyle: 'auto' },
    music: { track: null, shuffle: false, repeat: 'all' }, // what the Music app plays
    gameplay: { numberFormat: 'units', notifications: true, confirmReinstall: true, offlineReport: true, randomEvents: true },
    access: { colorVision: 'standard', textSize: 100, reduceFlashing: false },
    session: { lastSlot: 1 }, // which account signed in last
  };
}

function merge(raw) {
  const base = defaultPrefs();
  if (!raw || typeof raw !== 'object') return base;
  for (const group of Object.keys(base)) base[group] = { ...base[group], ...(raw[group] || {}) };
  return base;
}

export const prefs = defaultPrefs();
const listeners = [];

export function onPrefsChange(fn) {
  listeners.push(fn);
}

export async function loadPrefs() {
  let raw = null;
  try {
    const text = host ? await host.readPrefs() : localStorage.getItem(LS_KEY);
    raw = text ? JSON.parse(text) : null;
  } catch {
    raw = null;
  }
  Object.assign(prefs, merge(raw));
  return prefs;
}

let saveTimer = null;

function writeNow() {
  clearTimeout(saveTimer);
  const text = JSON.stringify(prefs);
  try {
    if (host) host.writePrefs(text);
    else localStorage.setItem(LS_KEY, text);
  } catch (err) {
    console.error('Could not save preferences', err);
  }
}

// Sliders change prefs many times a second, so most writes wait a moment.
function persist(now = false) {
  clearTimeout(saveTimer);
  if (now) writeNow();
  else saveTimer = setTimeout(writeNow, 150);
}

// Change one setting, e.g. setPref('graphics', 'quality', 'low').
export function setPref(group, key, value) {
  if (prefs[group][key] === value) return;
  prefs[group][key] = value;
  // The signed-in account must be remembered even if the game closes right away.
  persist(group === 'session');
  for (const fn of listeners) fn(group, key, value);
}

export function resetPrefs() {
  Object.assign(prefs, defaultPrefs());
  persist();
  for (const fn of listeners) fn('*', '*', null);
}
