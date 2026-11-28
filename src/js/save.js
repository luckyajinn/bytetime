// Save storage. In Electron the main process writes a JSON file in the user data folder.
// In a plain browser (development and tests) it falls back to localStorage.
import { migrate } from './game.js';

const host = window.bytetimeHost || null;
const LS_KEY = 'bytetime.save';

export const storageKind = host ? 'file' : 'browser';

export async function loadSave() {
  try {
    if (host) {
      const { text, source } = await host.readSave();
      return { state: text ? migrate(JSON.parse(text)) : null, source };
    }
    const text = localStorage.getItem(LS_KEY);
    return { state: text ? migrate(JSON.parse(text)) : null, source: text ? 'main' : 'none' };
  } catch (err) {
    console.error('Load failed', err);
    return { state: null, source: 'error' };
  }
}

function serialize(state) {
  state.lastSaved = Date.now();
  return JSON.stringify(state);
}

export async function writeSave(state) {
  const text = serialize(state);
  if (host) return host.writeSave(text);
  localStorage.setItem(LS_KEY, text);
  return true;
}

// Used when the window is closing, where async work may not finish.
export function writeSaveNow(state) {
  const text = serialize(state);
  if (host) return host.writeSaveSync(text);
  localStorage.setItem(LS_KEY, text);
  return true;
}

export async function deleteSave() {
  if (host) return host.deleteSave();
  localStorage.removeItem(LS_KEY);
  return true;
}

// Export strings are base64 JSON with a short prefix, so a pasted string is easy to recognize.
const PREFIX = 'BYTETIME1:';

export function exportString(state) {
  const json = JSON.stringify({ ...state, lastSaved: Date.now() });
  return PREFIX + btoa(unescape(encodeURIComponent(json)));
}

export function importString(str) {
  str = (str || '').trim();
  if (!str.startsWith(PREFIX)) throw new Error('This does not look like a ByteTime save.');
  const json = decodeURIComponent(escape(atob(str.slice(PREFIX.length))));
  return migrate(JSON.parse(json));
}
