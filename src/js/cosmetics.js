// Cosmetics: things bought with Firmware that change how the desktop looks and sounds,
// never how fast it produces. Owned cosmetics are kept forever, through OS Upgrades too.
import { THEMES } from './themes.js';
import { NOTE_GLYPH } from './icons.js';
import { AVATARS, EXTRA_WALLPAPERS } from './cosmetics-art.js';

const SOLIDS = [
  { id: 'teal', name: 'Solid Teal', color: '#2a8c8c' },
  { id: 'navy', name: 'Solid Navy', color: '#1f2f5c' },
  { id: 'plum', name: 'Solid Plum', color: '#5c2f5a' },
  { id: 'charcoal', name: 'Solid Charcoal', color: '#33363b' },
];

export const ORBS = {
  orange: { name: 'Apricot orb', a: '#fff4dc', b: '#ffb45c', c: '#d36d12' },
  blue: { name: 'Blueberry orb', a: '#e6f1ff', b: '#6ea8ff', c: '#1f4fc0' },
  green: { name: 'Lime orb', a: '#effde0', b: '#8fdc5c', c: '#3a8a16' },
  purple: { name: 'Grape orb', a: '#f5e8ff', b: '#b77cf0', c: '#6a2aa8' },
  pink: { name: 'Bubblegum orb', a: '#fff0f6', b: '#ff8cc0', c: '#c2286e' },
};

export const SOUND_PACKS = {
  classic: 'Classic beeps',
  soft: 'Soft pops',
  chiptune: 'Chiptune',
};

// kind: which slot it fills. need: { os: n } unlocks it free once that OS version is reached.
// earn: won in play instead of bought ('daily': seven daily updates).
export const COSMETICS = [
  ...THEMES.map((t, i) => ({ id: `wp:${t.id}`, kind: 'wallpaper', name: `${t.name} wallpaper`, cost: 0, need: { os: i } })),
  ...EXTRA_WALLPAPERS.map((w) => ({ id: `wpx:${w.id}`, kind: 'wallpaper', name: w.name, cost: w.earn ? 0 : 3, ...(w.earn ? { earn: w.earn } : {}) })),
  ...SOLIDS.map((c) => ({ id: `wps:${c.id}`, kind: 'wallpaper', name: c.name, cost: 1 })),
  ...THEMES.map((t, i) => ({ id: `scheme:${t.id}`, kind: 'scheme', name: `${t.name} colors`, cost: 0, need: { os: i } })),
  ...AVATARS.map((a, i) => ({ id: `av:${a.id}`, kind: 'avatar', name: a.name, cost: i === 0 ? 0 : 1 })),
  ...Object.entries(ORBS).map(([id, o]) => ({ id: `orb:${id}`, kind: 'orb', name: o.name, cost: id === 'orange' ? 0 : 1 })),
  ...Object.entries(SOUND_PACKS).map(([id, name]) => ({ id: `snd:${id}`, kind: 'sound', name, cost: id === 'classic' ? 0 : 2 })),
  { id: 'clock24', kind: 'toggle', name: '24-hour clock', cost: 1, desc: 'Show the taskbar clock as 24-hour time.' },
  { id: 'clockSeconds', kind: 'toggle', name: 'Clock with seconds', cost: 1, desc: 'Add seconds to the taskbar clock.' },
  { id: 'bigIcons', kind: 'toggle', name: 'Large desktop icons', cost: 2, desc: 'Bigger desktop icons and labels.' },
  { id: 'screensaver', kind: 'toggle', name: 'Screensaver', cost: 3, desc: 'After 2 minutes idle, your logo bounces around and shows your Bytes.' },
];

export const KIND_LABELS = {
  wallpaper: 'Wallpapers', scheme: 'Color schemes', avatar: 'User pictures', orb: 'Start button', sound: 'Sound packs', toggle: 'Extras',
};

const byId = new Map(COSMETICS.map((c) => [c.id, c]));
export const cosmeticById = (id) => byId.get(id);

export function defaultCosmetics() {
  return {
    owned: [],
    equipped: { wallpaper: null, scheme: null, avatar: 'av:' + AVATARS[0].id, orb: 'orb:orange', sound: 'snd:classic' },
    toggles: {},
  };
}

export function normalizeCosmetics(raw) {
  const base = defaultCosmetics();
  if (!raw || typeof raw !== 'object') return base;
  return {
    owned: Array.isArray(raw.owned) ? raw.owned.filter((id) => byId.has(id)) : [],
    equipped: { ...base.equipped, ...(raw.equipped || {}) },
    toggles: { ...(raw.toggles || {}) },
  };
}

export function ownsCosmetic(state, id) {
  const c = byId.get(id);
  if (!c) return false;
  if (c.need) return state.osVersion >= c.need.os;
  if (c.earn) return state.cosmetics.owned.includes(id); // earned in play, never sold
  return c.cost === 0 || state.cosmetics.owned.includes(id);
}

// Locked by OS version, or not bought yet.
export function cosmeticStatus(state, id) {
  const c = byId.get(id);
  if (ownsCosmetic(state, id)) return 'owned';
  if (c.need || c.earn) return 'locked';
  return 'buyable';
}

export function buyCosmetic(state, id) {
  const c = byId.get(id);
  if (!c || cosmeticStatus(state, id) !== 'buyable' || state.firmware < c.cost) return false;
  state.firmware -= c.cost;
  state.cosmetics.owned.push(id);
  if (c.kind === 'toggle') state.cosmetics.toggles[id] = true;
  else equipCosmetic(state, id);
  return true;
}

export function equipCosmetic(state, id) {
  const c = byId.get(id);
  if (!c || !ownsCosmetic(state, id)) return false;
  if (c.kind === 'toggle') state.cosmetics.toggles[id] = !state.cosmetics.toggles[id];
  else state.cosmetics.equipped[c.kind] = id;
  return true;
}

// Slot value "null" means "follow the current OS version".
export function useVersionDefault(state, kind) {
  state.cosmetics.equipped[kind] = null;
}

export function toggleOn(state, id) {
  return ownsCosmetic(state, id) && !!state.cosmetics.toggles[id];
}

// ---------------------------------------------------------------- resolving what to show
export function wallpaperFor(state) {
  const id = state.cosmetics.equipped.wallpaper;
  if (id && ownsCosmetic(state, id)) {
    const [kind, key] = id.split(':');
    if (kind === 'wp') {
      const t = THEMES.find((x) => x.id === key);
      return { svg: t.wallpaper(), low: t.lowWallpaper, key: id };
    }
    if (kind === 'wpx') {
      const w = EXTRA_WALLPAPERS.find((x) => x.id === key);
      return { svg: w.wallpaper(), low: w.lowWallpaper, key: id };
    }
    if (kind === 'wps') {
      const c = SOLIDS.find((x) => x.id === key);
      return { svg: '', low: c.color, solid: c.color, key: id };
    }
  }
  const t = THEMES[Math.min(state.osVersion, THEMES.length - 1)];
  return { svg: t.wallpaper(), low: t.lowWallpaper, key: 'wp:' + t.id };
}

export function schemeFor(state) {
  const id = state.cosmetics.equipped.scheme;
  if (id && ownsCosmetic(state, id)) return THEMES.find((t) => 'scheme:' + t.id === id);
  return THEMES[Math.min(state.osVersion, THEMES.length - 1)];
}

export function avatarFor(state) {
  const id = state.cosmetics.equipped.avatar;
  const a = AVATARS.find((x) => 'av:' + x.id === id && ownsCosmetic(state, id));
  return (a || AVATARS[0]).svg;
}

export function orbFor(state) {
  const id = state.cosmetics.equipped.orb;
  const key = id && ownsCosmetic(state, id) ? id.split(':')[1] : 'orange';
  return ORBS[key] || ORBS.orange;
}

export function soundPackFor(state) {
  const id = state.cosmetics.equipped.sound;
  return id && ownsCosmetic(state, id) ? id.split(':')[1] : 'classic';
}

// Small preview for a shop tile.
export function cosmeticPreview(id) {
  const [kind, key] = id.split(':');
  if (kind === 'wp' || kind === 'scheme') {
    const t = THEMES.find((x) => x.id === key);
    if (kind === 'wp') return `<span class="cz-swatch" style="background:${t.lowWallpaper}"></span>`;
    return `<span class="cz-swatch cz-scheme"><i style="background:${t.vars['--title-b']}"></i><i style="background:${t.vars['--taskbar-b']}"></i><i style="background:${t.vars['--start-b']}"></i></span>`;
  }
  if (kind === 'wpx') return `<span class="cz-swatch" style="background:${EXTRA_WALLPAPERS.find((x) => x.id === key).lowWallpaper}"></span>`;
  if (kind === 'wps') return `<span class="cz-swatch" style="background:${SOLIDS.find((x) => x.id === key).color}"></span>`;
  if (kind === 'av') return `<span class="cz-avatar">${AVATARS.find((x) => x.id === key).svg}</span>`;
  if (kind === 'orb') {
    const o = ORBS[key];
    return `<span class="cz-orb" style="background:radial-gradient(circle at 35% 30%, ${o.a}, ${o.b} 45%, ${o.c})"></span>`;
  }
  if (kind === 'snd') return `<span class="cz-glyph">${NOTE_GLYPH}</span>`;
  return '<span class="cz-glyph">+</span>';
}
