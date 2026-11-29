// Save storage, one save per account slot (1 to 4). In Electron the main process writes
// JSON files in the user data folder. In a plain browser (development and tests) it
// falls back to localStorage.
import { migrate } from './game.js';

const host = window.bytetimeHost || null;
export const MAX_SLOTS = 4;

export const storageKind = host ? 'file' : 'browser';

const lsKey = (slot) => (slot === 1 ? 'bytetime.save' : `bytetime.save.${slot}`);

let current = 1;
export function currentSlot() {
  return current;
}
export function setSlot(slot) {
  current = Math.max(1, Math.min(MAX_SLOTS, Number(slot) || 1));
}

export async function loadSave(slot = current) {
  try {
    if (host) {
      const { text, source } = await host.readSave(slot);
      return { state: text ? migrate(JSON.parse(text)) : null, source };
    }
    const text = localStorage.getItem(lsKey(slot));
    return { state: text ? migrate(JSON.parse(text)) : null, source: text ? 'main' : 'none' };
  } catch (err) {
    console.error('Load failed', err);
    return { state: null, source: 'error' };
  }
}

// Every account that has a save, with what the login screen shows for it.
export async function listSlots() {
  try {
    if (host) return await host.listSaves();
    const out = [];
    for (let slot = 1; slot <= MAX_SLOTS; slot++) {
      const text = localStorage.getItem(lsKey(slot));
      if (!text) continue;
      try {
        const s = JSON.parse(text);
        out.push({
          slot,
          userName: (s.settings && s.settings.userName) || 'User',
          avatar: s.cosmetics?.equipped?.avatar || null,
          osVersion: Number(s.osVersion) || 0,
          totalLifetime: Number(s.totalLifetime) || 0,
          playTime: Number(s.playTime) || 0,
          lastSaved: Number(s.lastSaved) || 0,
        });
      } catch {
        // skip unreadable saves
      }
    }
    return out;
  } catch (err) {
    console.error('Could not list saves', err);
    return [];
  }
}

function serialize(state) {
  state.lastSaved = Date.now();
  return JSON.stringify(state);
}

export async function writeSave(state, slot = current) {
  const text = serialize(state);
  if (host) return host.writeSave(slot, text);
  localStorage.setItem(lsKey(slot), text);
  return true;
}

// Used when the window is closing, where async work may not finish.
export function writeSaveNow(state, slot = current) {
  const text = serialize(state);
  if (host) return host.writeSaveSync(slot, text);
  localStorage.setItem(lsKey(slot), text);
  return true;
}

export async function deleteSave(slot = current) {
  if (host) return host.deleteSave(slot);
  localStorage.removeItem(lsKey(slot));
  return true;
}

// Export strings are base64 JSON with a short prefix, so a pasted string is easy to recognize.
const PREFIX = 'BYTETIME1:';

export function exportString(state) {
  const json = JSON.stringify({ ...state, lastSaved: Date.now() });
  return PREFIX + btoa(unescape(encodeURIComponent(json)));
}

// Accepts an export string, or a plain JSON save (for example a save file copied by hand).
export function importString(str) {
  str = (str || '').trim();
  if (str.startsWith('{')) {
    let raw;
    try {
      raw = JSON.parse(str);
    } catch {
      throw new Error('This does not look like a ByteTime save.');
    }
    if (!raw || typeof raw !== 'object' || !('programs' in raw || 'bytes' in raw)) throw new Error('This does not look like a ByteTime save.');
    return migrate(raw);
  }
  if (!str.startsWith(PREFIX)) throw new Error('This does not look like a ByteTime save.');
  let json;
  try {
    json = decodeURIComponent(escape(atob(str.slice(PREFIX.length))));
  } catch {
    throw new Error('This save string is damaged.');
  }
  return migrate(JSON.parse(json));
}

// ---------------------------------------------------------------- save files
function fileName(state) {
  const name = (state.settings?.userName || 'User').replace(/[^A-Za-z0-9 _-]/g, '').trim() || 'User';
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `ByteTime ${name} ${stamp}.bytetime`;
}

// Saves the progress to a file the player picks. Resolves { saved, name }.
export async function exportFile(state) {
  const text = exportString(state);
  const name = fileName(state);
  if (host?.exportFile) return host.exportFile(text, name);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { saved: true, name };
}

// Lets the player pick a save file. Resolves with a migrated state, or null if cancelled.
export async function importFile() {
  let text = null;
  if (host?.importFile) {
    const res = await host.importFile();
    text = res.text;
  } else {
    text = await new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.bytetime,.json,.txt';
      input.style.display = 'none';
      input.addEventListener('change', () => {
        const f = input.files[0];
        input.remove();
        if (!f) return resolve(null);
        if (f.size > 10_000_000) return resolve('');
        f.text().then(resolve, () => resolve(''));
      });
      document.body.appendChild(input);
      input.click();
    });
  }
  if (text === null) return null;
  return importString(text);
}
