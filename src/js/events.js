// Random events on the desktop: a Lucky Packet that drifts across the screen, and
// pop-up offer windows in the style of the era. Clicking the packet, or the real
// claim button in a pop-up, gives a reward from game.js claimEvent().
import { EVENTS } from './data.js';
import * as G from './game.js';
import { ICONS } from './icons.js';
import { formatBytes } from './format.js';
import { play } from './sound.js';

// Pop-up copy. All made up, in the spirit of early-2000s pop-up ads.
const POPUPS = [
  { title: 'Congratulations!!!', head: 'You are visitor number 1,048,576!', text: 'Click below to claim your FREE prize. This is not a trick. Probably.', claim: 'Claim my prize' },
  { title: 'System Booster 2000', head: 'Is your PC running SLOW?', text: 'Our scan found 4,096 problems. Click to make everything faster, at least for a little while.', claim: 'Speed it up!' },
  { title: 'Free RAM Download', head: 'Download more RAM today!', text: 'Fresh, locally sourced RAM, straight from the cloud. No installation needed.', claim: 'Download RAM' },
  { title: 'Weather Alert', head: 'It is sunny in the server room', text: 'Bytes love good weather. Grab some while it lasts.', claim: 'Go outside' },
  { title: 'Message from the OS Team', head: 'Free sample!', text: 'We baked too many bytes again. Please help us eat them.', claim: 'Take a sample' },
  { title: 'You have (1) new prize', head: 'Spin the Byte Wheel!', text: 'Everyone wins. Mostly you. Click to spin.', claim: 'Spin' },
];

export function rewardText(r) {
  if (r.kind === 'burst') return `+${formatBytes(r.gain)}`;
  if (r.kind === 'surge') return `Output x${r.mult} for ${r.seconds} seconds`;
  return `Clicks x${r.mult} for ${r.seconds} seconds`;
}

export function createEvents({ getState, wm, desktop, notify, onClaim, debug }) {
  let packetEl = null;
  let packetAnim = null;

  function active() {
    return !!packetEl || wm.isOpen('popup');
  }

  function claim(source, e) {
    const r = G.claimEvent(getState(), source);
    play(r.kind === 'burst' ? 'upgrade' : 'unlock');
    const title = source === 'packet' ? 'Lucky Packet' : 'Prize claimed';
    notify(title, rewardText(r));
    onClaim?.(r, e);
    return r;
  }

  // ---------------------------------------------------------------- Lucky Packet
  function spawnPacket() {
    if (packetEl) return;
    const el = document.createElement('button');
    el.className = 'lucky-packet';
    el.setAttribute('aria-label', 'Lucky Packet');
    el.innerHTML = ICONS.packet;
    desktop.appendChild(el);
    packetEl = el;
    const w = desktop.clientWidth;
    const h = desktop.clientHeight - 30;
    const fromLeft = Math.random() < 0.5;
    const y0 = 80 + Math.random() * Math.max(40, h - 220);
    const first = G.firstEventPending(getState());
    // The first packet drifts a little longer and introduces itself.
    const dur = (debug ? 6 : EVENTS.packetSec + (first ? 5 : 0)) * 1000;
    play('packet');
    if (first) notify('Something shiny', 'A Lucky Packet is floating across your desktop. Click it to see what is inside. If you miss it, another one comes by soon.');
    const start = performance.now();
    const step = (now) => {
      if (!packetEl) return;
      const t = (now - start) / dur;
      if (t >= 1) {
        removePacket();
        return;
      }
      const x = fromLeft ? -60 + t * (w + 120) : w + 60 - t * (w + 120);
      const y = y0 + Math.sin(t * Math.PI * 4) * 28;
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.style.opacity = t > 0.85 ? String((1 - t) / 0.15) : '1';
      packetAnim = requestAnimationFrame(step);
    };
    packetAnim = requestAnimationFrame(step);
    // A packet pays once, however fast it is clicked.
    el.addEventListener('click', (e) => {
      if (el.classList.contains('popped')) return;
      const r = claim('packet', e);
      el.classList.add('popped');
      el.dataset.reward = rewardText(r);
      cancelAnimationFrame(packetAnim);
      setTimeout(removePacket, 350);
    });
  }

  function removePacket() {
    cancelAnimationFrame(packetAnim);
    packetEl?.remove();
    packetEl = null;
  }

  // ---------------------------------------------------------------- pop-up window
  function spawnPopup() {
    if (wm.isOpen('popup')) return;
    const copy = POPUPS[Math.floor(Math.random() * POPUPS.length)];
    const rect = desktop.getBoundingClientRect();
    let timer = null;
    const app = {
      id: 'popup',
      title: copy.title,
      icon: 'packet',
      width: 340,
      height: 220,
      x: 120 + Math.random() * Math.max(10, rect.width - 520),
      y: 40 + Math.random() * Math.max(10, rect.height - 340),
      mount(body) {
        body.classList.add('app-popup');
        body.innerHTML = `
          <div class="popup-flash">${copy.head}</div>
          <div class="popup-text">${copy.text}</div>
          <div class="popup-buttons">
            <button class="btn default popup-claim">${copy.claim}</button>
            <button class="btn popup-no">No thanks</button>
          </div>
          <div class="popup-small">This offer closes by itself.</div>`;
        body.querySelector('.popup-claim').addEventListener('click', (e) => {
          claim('popup', e);
          wm.close('popup');
        });
        body.querySelector('.popup-no').addEventListener('click', () => wm.close('popup'));
        timer = setTimeout(() => wm.close('popup'), (debug ? 20 : EVENTS.popupSec) * 1000);
      },
      unmount() {
        clearTimeout(timer);
      },
    };
    wm.open(app, {});
    play('notify');
  }

  function spawn(kind) {
    if (active()) return false;
    const k = kind || (Math.random() < EVENTS.popupChance ? 'popup' : 'packet');
    if (k === 'popup') spawnPopup();
    else spawnPacket();
    return true;
  }

  function clear() {
    removePacket();
    if (wm.isOpen('popup')) wm.close('popup');
  }

  return { spawn, clear, active };
}
