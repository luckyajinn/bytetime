// Controller support for ByteTime OS.
//
// The left stick moves a drawn cursor and A clicks under it, so every screen works the
// same way it does with a mouse. Other buttons are shortcuts: B goes back, Start opens
// the start menu, Back opens Settings, LB and RB switch windows, Y presses PROCESS,
// X opens the right-click menu, the right stick scrolls, and the D-pad sends arrow keys.
//
// This module talks to the rest of the game only through the DOM. It also adds a few
// keyboard helpers: arrow keys in the start menu and in dialogs, Space on desktop
// icons, and Enter on mail items.
//
// Standard mapping button numbers.
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DPAD = { [BTN.UP]: 'ArrowUp', [BTN.DOWN]: 'ArrowDown', [BTN.LEFT]: 'ArrowLeft', [BTN.RIGHT]: 'ArrowRight' };
const KEYCODES = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };

const DEAD_ZONE = 0.18;
const DOUBLE_MS = 450; // two A presses this close together are a double click
const REPEAT_DELAY = 380; // D-pad key repeat
const REPEAT_EVERY = 90;
const HINT_MS = 6000;
const TOAST_MS = 3000;

const $ = (sel, root = document) => root.querySelector(sel);
const shown = (el) => !!el && !el.hidden && el.getClientRects().length > 0;

// ---------------------------------------------------------------- state
const pos = { x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 2) };
let cursorEl = null;
let cursorOn = false;
let rafId = 0;
let lastFrame = 0;
let prevButtons = [];
let moveHold = 0; // seconds the left stick has been pushed, for acceleration
let scrollCarry = { x: 0, y: 0 };
let aHeld = false;
let downTarget = null;
let hoverEl = null;
let hoverMark = null;
let lastClick = { t: 0, x: 0, y: 0, control: null };
const repeat = {}; // D-pad button -> { next, key }
let hintTimer = 0;
let toastTimer = 0;

// ---------------------------------------------------------------- reading pads
function pads() {
  try {
    if (typeof navigator.getGamepads !== 'function') return [];
    return [...(navigator.getGamepads() || [])].filter((p) => p && p.connected !== false);
  } catch {
    return [];
  }
}

function activePad() {
  const list = pads();
  return list.find((p) => p.mapping === 'standard') || list[0] || null;
}

function pressed(pad, i) {
  const b = pad.buttons?.[i];
  if (b === undefined || b === null) return false;
  if (typeof b === 'number') return b > 0.5;
  return !!b.pressed || b.value > 0.5;
}

// Radial dead zone. Returns [x, y, strength 0..1].
function stick(pad, ax, ay) {
  const x = Number(pad.axes?.[ax]) || 0;
  const y = Number(pad.axes?.[ay]) || 0;
  const mag = Math.hypot(x, y);
  if (mag < DEAD_ZONE) return [0, 0, 0];
  const n = Math.min(1, (mag - DEAD_ZONE) / (1 - DEAD_ZONE));
  return [x / mag, y / mag, n];
}

// ---------------------------------------------------------------- polling
function start() {
  if (rafId || document.hidden) return;
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
}

function stop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  releaseAll();
}

function frame(now) {
  rafId = 0;
  if (document.hidden) return;
  const pad = activePad();
  if (!pad) {
    // The last pad went away. Stop until the next gamepadconnected event.
    releaseAll();
    return;
  }
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  try {
    moveCursor(pad, dt);
    scrollUnder(pad, dt);
    buttons(pad, now);
  } catch (err) {
    console.warn('Controller input failed', err);
  }
  rafId = requestAnimationFrame(frame);
}

function releaseAll() {
  if (aHeld) {
    aHeld = false;
    downTarget = null;
    setPressedLook(false);
  }
  for (const k of Object.keys(repeat)) {
    keyEvent('keyup', repeat[k].key);
    delete repeat[k];
  }
  prevButtons = [];
  moveHold = 0;
}

// ---------------------------------------------------------------- cursor
const CURSOR_SVG = `<svg viewBox="0 0 24 28" width="24" height="28" aria-hidden="true">
  <path class="gp-cur-body" d="M2.5 2 L2.5 21.5 Q2.5 22.6 3.4 22 L8.2 17.6 L11.4 25.2 Q11.8 26 12.6 25.7 L15 24.7 Q15.8 24.3 15.4 23.5 L12.2 16.2 L18.6 16.2 Q19.7 16.1 18.9 15.3 L3.6 1.4 Q2.5 0.6 2.5 2 Z"/>
  <path class="gp-cur-shine" d="M4.6 5.2 L4.6 12 L9 8.9 Z"/>
</svg>`;

function ensureCursor() {
  if (cursorEl) return cursorEl;
  cursorEl = document.createElement('div');
  cursorEl.id = 'gp-cursor';
  cursorEl.className = 'gp-cursor';
  cursorEl.innerHTML = CURSOR_SVG;
  document.body.appendChild(cursorEl);
  return cursorEl;
}

function placeCursor() {
  ensureCursor().style.transform = `translate(${pos.x}px, ${pos.y}px)`;
}

function showCursor() {
  if (cursorOn) return;
  cursorOn = true;
  ensureCursor().classList.add('on');
  document.body.classList.add('gp-mode');
  placeCursor();
}

function hideCursor() {
  if (!cursorOn) return;
  cursorOn = false;
  cursorEl?.classList.remove('on');
  document.body.classList.remove('gp-mode');
  setHover(null);
}

function setPressedLook(on) {
  cursorEl?.classList.toggle('down', on);
}

function clampPos() {
  pos.x = Math.max(0, Math.min(window.innerWidth - 1, pos.x));
  pos.y = Math.max(0, Math.min(window.innerHeight - 1, pos.y));
}

function warpTo(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return;
  pos.x = Math.round(r.left + Math.min(r.width / 2, 24));
  pos.y = Math.round(r.top + r.height / 2);
  clampPos();
  showCursor();
  placeCursor();
  pointerMove();
}

function moveCursor(pad, dt) {
  const [x, y, n] = stick(pad, 0, 1);
  if (!n) {
    moveHold = 0;
    return;
  }
  moveHold += dt;
  // Small pushes move slowly for aiming; a full push crosses the screen in about a second.
  // Speed also ramps up over the first half second of a push.
  const ramp = 0.55 + 0.45 * Math.min(1, moveHold / 0.5);
  const base = Math.max(window.innerWidth, window.innerHeight);
  const speed = (0.05 + 1.05 * n * n) * base * ramp;
  pos.x += x * speed * dt;
  pos.y += y * speed * dt;
  clampPos();
  showCursor();
  placeCursor();
  pointerMove();
}

// The element under the cursor, skipping our own overlays (they ignore the pointer).
function hit() {
  return document.elementFromPoint(Math.round(pos.x), Math.round(pos.y)) || document.body;
}

// ---------------------------------------------------------------- synthetic pointer events
function fire(type, target, extra = {}) {
  if (!target) return true;
  const isPointer = type.startsWith('pointer');
  const Ctor = isPointer && typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  const noBubble = type.endsWith('enter') || type.endsWith('leave');
  const init = {
    bubbles: !noBubble,
    cancelable: !noBubble,
    composed: true,
    view: window,
    clientX: pos.x,
    clientY: pos.y,
    screenX: pos.x + (window.screenX || 0),
    screenY: pos.y + (window.screenY || 0),
    button: 0,
    buttons: aHeld ? 1 : 0,
    ...extra,
  };
  // Pointer id 1 is the mouse in Chromium, so setPointerCapture calls do not throw.
  if (isPointer) Object.assign(init, { pointerId: 1, pointerType: 'mouse', isPrimary: true, width: 1, height: 1, pressure: aHeld ? 0.5 : 0 });
  return target.dispatchEvent(new Ctor(type, init));
}

const INTERACTIVE = 'button, a[href], input, select, textarea, label, [role=tab], [tabindex], .mail-item, .context-item';

function setHover(el) {
  if (el === hoverEl) return;
  const old = hoverEl;
  hoverEl = el;
  if (old && old.isConnected) {
    fire('pointerout', old, { relatedTarget: el, button: -1 });
    fire('mouseout', old, { relatedTarget: el });
    for (let n = old; n && n !== document && !(el && n.contains(el)); n = n.parentNode) {
      if (n.nodeType === 1) fire('pointerleave', n, { relatedTarget: el, button: -1 });
    }
  }
  if (el) {
    const enter = [];
    for (let n = el; n && n !== document && !(old && old.isConnected && n.contains(old)); n = n.parentNode) if (n.nodeType === 1) enter.unshift(n);
    fire('pointerover', el, { relatedTarget: old, button: -1 });
    fire('mouseover', el, { relatedTarget: old });
    for (const n of enter) fire('pointerenter', n, { relatedTarget: old, button: -1 });
  }
  // A class stands in for :hover, which synthetic events cannot trigger.
  const mark = el && cursorOn ? el.closest(INTERACTIVE) : null;
  if (mark !== hoverMark) {
    hoverMark?.classList.remove('gp-hover');
    hoverMark = mark;
    mark?.classList.add('gp-hover');
  }
}

function pointerMove() {
  const under = hit();
  setHover(under);
  // While A is held, moves go to the pressed element, like a captured mouse drag.
  const target = aHeld && downTarget?.isConnected ? downTarget : under;
  fire('pointermove', target, { button: -1 });
  fire('mousemove', target, { button: 0 });
}

function isDisabled(el) {
  return !!el.closest('button:disabled, input:disabled, select:disabled, textarea:disabled, fieldset:disabled');
}

function commonAncestor(a, b) {
  if (!a?.isConnected) return b;
  if (!b?.isConnected) return a;
  for (let n = a; n; n = n.parentNode) if (n.contains(b)) return n;
  return b;
}

function pressA() {
  const t = hit();
  aHeld = true;
  setPressedLook(true);
  downTarget = t;
  if (isDisabled(t)) return;
  const go = fire('pointerdown', t, { buttons: 1 });
  if (go) fire('mousedown', t, { buttons: 1 });
  // Fields need focus to type or change; plain buttons are left alone so a click does
  // not leave a keyboard focus ring behind, the same as with a real mouse.
  const field = t.closest('input:not([type=checkbox]):not([type=radio]):not([type=button]), select, textarea, [contenteditable=true]');
  const active = document.activeElement;
  if (field && !isDisabled(field)) field.focus({ preventScroll: true });
  else if (active && active !== document.body && !active.contains(t)) active.blur();
}

function releaseA(now) {
  const under = hit();
  const down = downTarget;
  aHeld = false;
  downTarget = null;
  setPressedLook(false);
  if (!down) return;
  const upTarget = down.isConnected ? down : under;
  if (isDisabled(upTarget)) return;
  fire('pointerup', upTarget, { buttons: 0 });
  fire('mouseup', upTarget, { buttons: 0 });
  const target = commonAncestor(down, under);
  if (!target || isDisabled(target)) return;
  const near = Math.hypot(pos.x - lastClick.x, pos.y - lastClick.y) < 8;
  // Compare the control that was clicked, not the exact shape under the cursor: an icon is
  // made of many SVG parts, and its glow animation can put a different one under the
  // cursor on the second press.
  const control = clickControl(target);
  const double = now - lastClick.t < DOUBLE_MS && near && lastClick.control === control;
  fire('click', target, { buttons: 0, detail: double ? 2 : 1 });
  if (double) {
    fire('dblclick', target, { buttons: 0, detail: 2 });
    lastClick = { t: 0, x: 0, y: 0, control: null };
  } else {
    lastClick = { t: now, x: pos.x, y: pos.y, control };
  }
}

function clickControl(el) {
  return el.closest('button, a, input, select, textarea, label, [tabindex], [data-app], [data-id], li') || el;
}

// Click an element at its center, for shortcuts that do not use the cursor.
function clickEl(el, type = 'click') {
  if (!el || isDisabled(el)) return false;
  const r = el.getBoundingClientRect();
  const x = r.width ? r.left + r.width / 2 : pos.x;
  const y = r.height ? r.top + r.height / 2 : pos.y;
  el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, button: 0, detail: type === 'dblclick' ? 2 : 1 }));
  return true;
}

// ---------------------------------------------------------------- right stick scrolling
let scrollCache = { el: null, x: null, y: null };

function scrollable(el, axis) {
  const cs = getComputedStyle(el);
  const ov = axis === 'y' ? cs.overflowY : cs.overflowX;
  if (ov !== 'auto' && ov !== 'scroll') return false;
  return axis === 'y' ? el.scrollHeight > el.clientHeight + 1 : el.scrollWidth > el.clientWidth + 1;
}

function scrollerFor(el, axis) {
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    if (n === document.body || n === document.documentElement) break;
    if (scrollable(n, axis)) return n;
  }
  return null;
}

function scrollUnder(pad, dt) {
  const [x, y, n] = stick(pad, 2, 3);
  if (!n) {
    scrollCarry = { x: 0, y: 0 };
    return;
  }
  const under = hit();
  if (scrollCache.el !== under) scrollCache = { el: under, x: scrollerFor(under, 'x'), y: scrollerFor(under, 'y') };
  const speed = (90 + 1500 * n * n) * dt;
  scrollCarry.x += x * speed;
  scrollCarry.y += y * speed;
  const sx = Math.trunc(scrollCarry.x);
  const sy = Math.trunc(scrollCarry.y);
  scrollCarry.x -= sx;
  scrollCarry.y -= sy;
  if (sy && scrollCache.y) scrollCache.y.scrollTop += sy;
  if (sx && scrollCache.x) scrollCache.x.scrollLeft += sx;
}

// ---------------------------------------------------------------- buttons
function buttons(pad, now) {
  const cur = [];
  const count = Math.max(pad.buttons?.length || 0, 16);
  for (let i = 0; i < count; i++) cur[i] = pressed(pad, i);
  const prev = prevButtons;
  prevButtons = cur;
  const down = (i) => cur[i] && !prev[i];
  const up = (i) => !cur[i] && prev[i];
  const anyDown = cur.some((v, i) => v && !prev[i]);

  // Any press wakes the screensaver; that press does nothing else.
  if (anyDown && shown($('#screensaver'))) {
    fire('pointermove', document.body, { button: -1 });
    return;
  }
  if (anyDown) fire('pointermove', hit(), { button: -1 }); // counts as activity for idle timers

  if (down(BTN.A)) pressA();
  if (up(BTN.A) && aHeld) releaseA(now);
  if (down(BTN.B)) goBack();
  if (down(BTN.START)) toggleStart();
  if (down(BTN.BACK)) openSettings();
  if (down(BTN.LB)) cycleWindows(-1);
  if (down(BTN.RB)) cycleWindows(1);
  if (down(BTN.Y)) processShortcut();
  if (down(BTN.X)) contextMenu();

  for (const i of [BTN.UP, BTN.DOWN, BTN.LEFT, BTN.RIGHT]) {
    const key = DPAD[i];
    if (down(i)) {
      dpad(key, false);
      repeat[i] = { key, next: now + REPEAT_DELAY };
    } else if (cur[i] && repeat[i] && now >= repeat[i].next) {
      dpad(key, true);
      repeat[i].next = now + REPEAT_EVERY;
    } else if (up(i) && repeat[i]) {
      keyEvent('keyup', key);
      delete repeat[i];
    }
  }
}

const topOverlay = () => {
  const all = document.querySelectorAll('.modal-overlay');
  return all[all.length - 1] || null;
};
const onDesktop = () => shown($('#desktop'));
const startOpen = () => shown($('#start-menu'));

function goBack() {
  const menu = $('.context-menu');
  if (menu) {
    // The right-click menu closes on any pointerdown outside it.
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
    return;
  }
  const overlay = topOverlay();
  if (overlay) {
    // The last button is the cancel choice; dialogs without buttons use the close box.
    const btns = overlay.querySelectorAll('.dialog-buttons .btn');
    clickEl(btns[btns.length - 1] || $('.tb-close', overlay));
    return;
  }
  if (startOpen()) {
    clickEl($('#start-button'));
    return;
  }
  if (shown($('#volume-pop'))) {
    clickEl($('#desktop-wallpaper'));
    return;
  }
  if (shown($('#setup'))) {
    clickEl($('#setup [data-setup=back]'));
    return;
  }
  if (onDesktop()) clickEl($('#windows .window.active:not(.minimized) .tb-close'));
}

function toggleStart() {
  if (!onDesktop() || topOverlay()) return;
  const wasOpen = startOpen();
  clickEl($('#start-button'));
  if (!wasOpen && startOpen()) {
    const first = startColumns()[0][0];
    if (first) {
      first.focus({ preventScroll: true });
      warpTo(first);
    }
  }
}

function openSettings() {
  if (!onDesktop() || topOverlay()) return;
  const icon = $('.desk-icon[data-app=settings]');
  if (icon) {
    clickEl(icon, 'dblclick');
    return;
  }
  if (!startOpen()) clickEl($('#start-button'));
  clickEl($('.start-item[data-app=settings]:not(.locked)'));
}

function cycleWindows(dir) {
  if (!onDesktop() || topOverlay()) return;
  const btns = [...document.querySelectorAll('#task-list .task-btn')];
  if (!btns.length) return;
  const at = btns.findIndex((b) => b.classList.contains('active'));
  if (at >= 0 && btns.length === 1) return; // clicking the only active window would minimize it
  const next = at < 0 ? (dir > 0 ? 0 : btns.length - 1) : (at + dir + btns.length) % btns.length;
  clickEl(btns[next]);
}

function processShortcut() {
  if (!onDesktop() || topOverlay()) return;
  clickEl($('#windows .window[data-app=processor] [data-k=process]'));
}

function contextMenu() {
  if (!onDesktop() || topOverlay()) return;
  const t = hit();
  fire('pointerdown', t, { button: 2, buttons: 2 });
  fire('pointerup', t, { button: 2, buttons: 0 });
  fire('contextmenu', t, { button: 2, buttons: 0 });
}

// ---------------------------------------------------------------- D-pad and arrow keys
function keyEvent(type, key, repeatFlag = false) {
  const target = document.activeElement && document.activeElement !== document.documentElement ? document.activeElement : document.body;
  return target.dispatchEvent(new KeyboardEvent(type, { key, code: key, keyCode: KEYCODES[key] || 0, which: KEYCODES[key] || 0, repeat: repeatFlag, bubbles: true, cancelable: true, composed: true }));
}

function dpad(key, repeatFlag) {
  const a = document.activeElement;
  // Synthetic keys do not change form fields, so handle the common ones directly.
  if (a?.tagName === 'SELECT' && !startOpen() && !topOverlay() && (key === 'ArrowUp' || key === 'ArrowDown')) {
    const i = Math.max(0, Math.min(a.options.length - 1, a.selectedIndex + (key === 'ArrowDown' ? 1 : -1)));
    if (i !== a.selectedIndex) {
      a.selectedIndex = i;
      a.dispatchEvent(new Event('input', { bubbles: true }));
      a.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (a?.tagName === 'INPUT' && a.type === 'range' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
    if (key === 'ArrowRight') a.stepUp();
    else a.stepDown();
    a.dispatchEvent(new Event('input', { bubbles: true }));
    a.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  keyEvent('keydown', key, repeatFlag);
}

function startColumns() {
  const menu = $('#start-menu');
  return [
    [...menu.querySelectorAll('#start-apps .start-item:not(.locked):not(:disabled)')],
    [...menu.querySelectorAll('#start-quick .quick-link')],
  ].filter((c) => c.length);
}

function moveFocus(el, warp) {
  if (!el) return;
  el.focus({ preventScroll: false });
  if (warp) warpTo(el);
}

function navStart(key, warp) {
  const cols = startColumns();
  if (!cols.length) return;
  const a = document.activeElement;
  let c = cols.findIndex((col) => col.includes(a));
  if (c < 0) {
    moveFocus(cols[0][0], warp);
    return;
  }
  const col = cols[c];
  const i = col.indexOf(a);
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    moveFocus(col[(i + (key === 'ArrowDown' ? 1 : -1) + col.length) % col.length], warp);
    return;
  }
  // Left and right switch columns, landing on the item nearest in height.
  c = (c + (key === 'ArrowRight' ? 1 : -1) + cols.length) % cols.length;
  const y = a.getBoundingClientRect().top;
  let best = cols[c][0];
  for (const el of cols[c]) if (Math.abs(el.getBoundingClientRect().top - y) < Math.abs(best.getBoundingClientRect().top - y)) best = el;
  moveFocus(best, warp);
}

function navDialog(overlay, key, warp) {
  const btns = [...overlay.querySelectorAll('.dialog-buttons .btn:not(:disabled)')];
  if (!btns.length) return;
  const i = btns.indexOf(document.activeElement);
  const step = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
  moveFocus(btns[i < 0 ? 0 : (i + step + btns.length) % btns.length], warp);
}

// Capture phase on window, so the start menu and dialogs get arrow keys before apps do.
function onKeyCapture(e) {
  const key = e.key;
  const warp = !e.isTrusted || cursorOn;
  if (KEYCODES[key]) {
    const overlay = topOverlay();
    if (overlay) {
      if (e.target.closest?.('input, textarea, select')) return;
      e.preventDefault();
      e.stopPropagation();
      navDialog(overlay, key, warp);
      return;
    }
    if (startOpen()) {
      if (e.target.closest?.('select')) return;
      e.preventDefault();
      e.stopPropagation();
      navStart(key, warp);
    }
    return;
  }
  // Enter on a dialog button picked with the arrows presses that button. Without this
  // the dialog's own Enter handler would always choose the first (default) button.
  if (key === 'Enter') {
    const overlay = topOverlay();
    const a = document.activeElement;
    const btns = overlay ? [...overlay.querySelectorAll('.dialog-buttons .btn')] : [];
    if (btns.indexOf(a) > 0) {
      e.preventDefault();
      e.stopPropagation();
      clickEl(a);
    }
    return;
  }
  if (key === 'Escape' && startOpen() && !topOverlay()) {
    clickEl($('#start-button'));
    $('#start-button').focus({ preventScroll: true });
  }
}

// Bubble phase helpers for focused items.
function onKey(e) {
  const t = e.target;
  if (!(t instanceof Element) || e.defaultPrevented) return;
  if (e.key === ' ' && t.classList.contains('desk-icon')) {
    // Enter already opens a focused icon; Space does the same.
    e.preventDefault();
    clickEl(t, 'dblclick');
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && t.classList.contains('mail-item')) {
    e.preventDefault();
    clickEl(t);
  }
}

// Mail items are plain divs; make them reachable with Tab.
function makeMailFocusable(root = document) {
  for (const n of root.querySelectorAll('.mail-item:not([tabindex])')) n.tabIndex = 0;
}

// ---------------------------------------------------------------- prompts
const GLYPHS = {
  A: letter('A'),
  B: letter('B'),
  start: `<svg class="gp-glyph gp-glyph-wide" viewBox="0 0 30 20" aria-hidden="true"><rect x="1" y="2" width="28" height="16" rx="8"/><path d="M10 7.5h10M10 10h10M10 12.5h10"/></svg>`,
  pad: `<svg class="gp-pad-icon" viewBox="0 0 32 22" aria-hidden="true"><path class="gp-pad-shell" d="M8 3h16c4 0 6.5 3 7.2 8l.6 5c.4 3-2.6 5.2-5 3.2L22.6 16H9.4l-4.2 3.2c-2.4 2-5.4-.2-5-3.2l.6-5C1.5 6 4 3 8 3z"/><path class="gp-pad-mark" d="M7 9.5h5M9.5 7v5"/><circle class="gp-pad-mark-dot" cx="22" cy="8.5" r="1.4"/><circle class="gp-pad-mark-dot" cx="25" cy="11.5" r="1.4"/></svg>`,
};

function letter(ch) {
  return `<svg class="gp-glyph" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6"/><text x="10" y="14.2" text-anchor="middle">${ch}</text></svg>`;
}

let hintsEl = null;
let toastEl = null;

function ensurePrompts() {
  if (hintsEl) return;
  const stack = document.createElement('div');
  stack.className = 'gp-stack';
  stack.id = 'gp-stack';
  toastEl = document.createElement('div');
  toastEl.className = 'gp-toast';
  toastEl.id = 'gp-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.hidden = true;
  hintsEl = document.createElement('div');
  hintsEl.className = 'gp-hints';
  hintsEl.id = 'gp-hints';
  hintsEl.hidden = true;
  hintsEl.innerHTML = `
    <span class="gp-hint">${GLYPHS.A}<span>Click</span></span>
    <span class="gp-hint">${GLYPHS.B}<span>Back</span></span>
    <span class="gp-hint">${GLYPHS.start}<span>Menu</span></span>`;
  stack.append(toastEl, hintsEl);
  document.body.appendChild(stack);
}

// Sit above the taskbar, and above a balloon if one is showing.
function placePrompts() {
  const stack = $('#gp-stack');
  let bottom = 38; // just above the 30 px taskbar
  const balloon = $('#balloon');
  if (shown(balloon)) bottom = Math.max(bottom, window.innerHeight - balloon.getBoundingClientRect().top + 14);
  stack.style.bottom = bottom + 'px';
}

function toast(text) {
  ensurePrompts();
  toastEl.innerHTML = `${GLYPHS.pad}<span></span>`;
  toastEl.lastChild.textContent = text;
  toastEl.hidden = false;
  placePrompts();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.hidden = true), TOAST_MS);
}

function showHints() {
  ensurePrompts();
  hintsEl.hidden = false;
  placePrompts();
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => (hintsEl.hidden = true), HINT_MS);
}

// ---------------------------------------------------------------- wiring
function onConnected() {
  toast('Controller connected');
  showHints();
  start();
}

function onDisconnected() {
  if (pads().length) return;
  stop();
  hideCursor();
  if (toastEl || hintsEl) {
    if (hintsEl) hintsEl.hidden = true;
    toast('Controller disconnected');
  }
}

function install() {
  if (!document.body) return;
  ensureCursor();
  window.addEventListener('gamepadconnected', onConnected);
  window.addEventListener('gamepaddisconnected', onDisconnected);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (pads().length) start();
  });
  // A real mouse takes over: hide the drawn cursor and continue from the mouse position.
  const mouse = (e) => {
    if (!e.isTrusted) return;
    pos.x = e.clientX;
    pos.y = e.clientY;
    if (cursorOn) hideCursor();
  };
  document.addEventListener('pointermove', mouse, true);
  document.addEventListener('pointerdown', mouse, true);
  window.addEventListener('resize', () => {
    clampPos();
    if (cursorOn) placeCursor();
  });
  window.addEventListener('keydown', onKeyCapture, true);
  document.addEventListener('keydown', onKey);
  makeMailFocusable();
  const windows = $('#windows');
  if (windows && typeof MutationObserver === 'function') {
    new MutationObserver((list) => {
      for (const m of list) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.classList.contains('mail-item')) {
            if (!n.hasAttribute('tabindex')) n.tabIndex = 0;
          } else if (n.firstElementChild) makeMailFocusable(n);
        }
      }
    }).observe(windows, { childList: true, subtree: true });
  }
  // A pad that was already connected before this page loaded.
  if (pads().length) start();
  if (new URLSearchParams(location.search).has('debug')) {
    window.__gamepad = {
      get pos() {
        return { x: pos.x, y: pos.y };
      },
      get running() {
        return !!rafId;
      },
      get cursorShown() {
        return cursorOn;
      },
    };
  }
}

try {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
} catch (err) {
  console.warn('Controller support is off', err);
}
