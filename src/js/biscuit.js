// Biscuit, Dot's cat from next door, visits now and then and sits on top of a window's title
// bar. Clicking her gives a purr (game.js petBiscuit). She stays about 30 seconds, follows the
// window if it moves, and leaves if it is closed or minimized. With no window to sit on she
// sits on top of the taskbar. On her way out she sometimes
// knocks a junk file into the Recycle Bin (game.js biscuitLeave).
import { BISCUIT } from './data.js';
import * as G from './game.js';
import { play } from './sound.js';

// An original cat: a cream tabby sitting, tail curled up at the side.
export const CAT_SVG = `<svg viewBox="0 0 92 86" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="46" cy="82" rx="30" ry="4" fill="rgba(0,0,0,.22)"/>
  <g class="cat-tail"><path d="M70 76c14 0 18-12 10-17" fill="none" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/>
  <path d="M70 76c14 0 18-12 10-17" fill="none" stroke="#f2c792" stroke-width="4.5" stroke-linecap="round"/></g>
  <path d="M24 80c-3-16 2-34 22-36 20 2 26 20 22 36z" fill="#f2c792" stroke="#8a5a2b" stroke-width="2"/>
  <path d="M33 56c4 2 9 2 13 0M31 64c5 2 11 2 16 0" stroke="#d99a55" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <path d="M30 80v-9M40 80v-8M52 80v-8M62 80v-9" stroke="#8a5a2b" stroke-width="1.6"/>
  <path d="M22 26 25 6l13 12M70 26 67 6 54 18" fill="#f2c792" stroke="#8a5a2b" stroke-width="2" stroke-linejoin="round"/>
  <path d="M26 21 27.5 11l6 6M66 21 64.5 11l-6 6" fill="#f6a7a7"/>
  <ellipse cx="46" cy="32" rx="25" ry="20" fill="#f2c792" stroke="#8a5a2b" stroke-width="2"/>
  <path d="M38 15c2 4 1 7-1 9M46 13v9M54 15c-2 4-1 7 1 9" stroke="#d99a55" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path class="cat-eyes" d="M33 33q4-4 8 0M51 33q4-4 8 0" stroke="#3a2412" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M44 38h4l-2 2.5z" fill="#e0707a"/>
  <path d="M46 40.5q-2 3-5 2M46 40.5q2 3 5 2" stroke="#3a2412" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <path d="M30 38l-12-2M30 41l-12 2M62 38l12-2M62 41l12 2" stroke="#8a5a2b" stroke-width="1.2"/>
</svg>`;

const SIZE = { w: 66, h: 62 }; // on screen; she sits 6 px into the title bar
const FLOOR_LEFT = 180; // clear of the desktop icons
const FLOOR_RIGHT = 380; // clear of the tray balloons

export function createBiscuit({ getState, desktop, notify, onPet, debug }) {
  let el = null;
  let target = null;
  let offset = 0;
  let raf = 0;
  let stayTimer = 0;

  // Windows she can sit on: shown, not maximized, wide enough, with room above the title bar.
  function perches() {
    const top = desktop.getBoundingClientRect().top;
    return [...desktop.querySelectorAll('.windows > .window')].filter((w) => {
      if (w.classList.contains('minimized') || w.classList.contains('maximized') || w.classList.contains('dialog')) return false;
      const r = w.getBoundingClientRect();
      return r.width >= 260 && r.top - top >= SIZE.h + 4;
    });
  }

  function follow() {
    if (!el) return;
    const d = desktop.getBoundingClientRect();
    if (target === 'floor') {
      // On top of the taskbar, at the bottom of the desktop.
      const bar = desktop.querySelector('.windows')?.getBoundingClientRect();
      const floor = bar ? bar.bottom - d.top : d.height - 30;
      el.style.transform = `translate(${Math.round(Math.min(offset, Math.max(0, d.width - FLOOR_RIGHT - SIZE.w)))}px, ${Math.round(floor - SIZE.h + 4)}px)`;
      raf = requestAnimationFrame(follow);
      return;
    }
    if (!target || !target.isConnected || target.classList.contains('minimized') || target.classList.contains('maximized')) {
      leave(false);
      return;
    }
    const r = target.getBoundingClientRect();
    el.style.transform = `translate(${Math.round(r.left - d.left + Math.min(offset, r.width - SIZE.w - 96))}px, ${Math.round(r.top - d.top - SIZE.h + 6)}px)`;
    raf = requestAnimationFrame(follow);
  }

  // Returns false only if she is already here.
  function arrive() {
    if (el) return false;
    const list = perches();
    // The window in front if she fits on it, otherwise any window with room above, otherwise
    // the top of the taskbar, clear of the desktop icons.
    target = list.find((w) => w.classList.contains('active')) || list[Math.floor(Math.random() * list.length)] || 'floor';
    if (target === 'floor') {
      // Between the desktop icons (left) and the tray corner, where notification balloons
      // open and would cover her (balloons are up to about 340 px wide at large text).
      const w = desktop.getBoundingClientRect().width;
      offset = FLOOR_LEFT + Math.random() * Math.max(0, w - FLOOR_LEFT - FLOOR_RIGHT - SIZE.w);
    } else {
      offset = 24 + Math.random() * Math.max(0, target.getBoundingClientRect().width - SIZE.w - 140);
    }
    const state = getState();
    const first = G.biscuitArrive(state);
    el = document.createElement('button');
    el.className = 'biscuit';
    el.setAttribute('aria-label', 'Biscuit the cat. Click to pet her.');
    el.title = 'Biscuit';
    el.innerHTML = CAT_SVG;
    el.addEventListener('click', pet);
    desktop.appendChild(el);
    follow();
    play('meow');
    if (first) {
      const where = target === 'floor' ? 'taskbar' : target.querySelector('.title-text')?.textContent || 'desktop';
      notify('Biscuit wandered in', `Dot's cat is sitting on your ${where}. Click her for a purr: programs x${BISCUIT.mult} for ${BISCUIT.seconds} seconds.`);
    }
    stayTimer = setTimeout(() => leave(true), (debug ? 8 : BISCUIT.staySec) * 1000);
    return true;
  }

  function pet(e) {
    if (!el || el.classList.contains('petted')) return;
    const r = G.petBiscuit(getState());
    el.classList.add('petted');
    play('purr');
    onPet?.(r, e);
    clearTimeout(stayTimer);
    stayTimer = setTimeout(() => leave(true), 1600);
  }

  // knock: she may tip a junk file into the Recycle Bin on her way out.
  function leave(knock) {
    if (!el) return;
    cancelAnimationFrame(raf);
    clearTimeout(stayTimer);
    const gone = el;
    el = null;
    target = null;
    gone.classList.add('leaving');
    setTimeout(() => gone.remove(), 400);
    if (knock && G.biscuitLeave(getState())) notify('Biscuit left', 'On her way out she knocked a file into the Recycle Bin.');
  }

  return { arrive, clear: () => leave(false), active: () => !!el };
}
