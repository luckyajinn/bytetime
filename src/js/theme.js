// Applies the look of the desktop: a color scheme, a wallpaper, the start orb, and
// every logo on screen. By default all of it follows the current OS version; owned
// cosmetics can override the scheme, wallpaper and orb.
import { THEMES } from './themes.js';

export function themeFor(v) {
  return THEMES[Math.max(0, Math.min(v, THEMES.length - 1))];
}

export function themeLogo(v) {
  return themeFor(v).logo;
}

// Gradient defs for every theme's logo, for the shared always-visible defs holder.
export function allThemeDefs() {
  return THEMES.map((t) => t.defs || '').join('');
}

let wallpaperKey = null;

// look: { scheme, wallpaper: { svg, low, key, solid }, orb: { a, b, c } }, all optional.
export function applyTheme(v, look = {}) {
  const version = themeFor(v);
  const scheme = look.scheme || version;
  const root = document.documentElement;
  for (const [k, val] of Object.entries(scheme.vars)) root.style.setProperty(k, val);
  if (look.orb) {
    root.style.setProperty('--orb-a', look.orb.a);
    root.style.setProperty('--orb-b', look.orb.b);
    root.style.setProperty('--orb-c', look.orb.c);
  }
  const wp = look.wallpaper || { svg: version.wallpaper(), low: version.lowWallpaper, key: 'wp:' + version.id };
  root.style.setProperty('--low-wallpaper', wp.low || '');
  document.body.dataset.theme = version.id;
  const el = document.getElementById('desktop-wallpaper');
  if (el && wallpaperKey !== wp.key) {
    el.innerHTML = wp.svg || '';
    el.style.background = wp.solid || '';
    wallpaperKey = wp.key;
  }
  for (const node of document.querySelectorAll('[data-logo]')) node.innerHTML = version.logo;
  return version;
}
