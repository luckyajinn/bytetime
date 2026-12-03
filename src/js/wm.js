// Window manager: creates, drags, focuses, minimizes, maximizes and closes windows,
// and shows modal dialog boxes.
import { ICONS } from './icons.js';

const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

export class WindowManager {
  constructor(desktop, taskList) {
    this.desktop = desktop;
    this.taskList = taskList;
    this.windows = new Map(); // appId -> { win, btn, app, minimized }
    this.z = 10;
    this.cascade = 0;
    this.onUserClose = null; // called when the player closes a window with its X button
  }

  // place: { x, y, w, h } to reopen a window where the player left it.
  open(app, ctx, place = null) {
    const existing = this.windows.get(app.id);
    if (existing) {
      if (existing.minimized) this.restore(app.id);
      this.focus(app.id);
      return existing;
    }

    const win = el('div', 'window');
    win.dataset.app = app.id;
    win.innerHTML = `
      <div class="titlebar">
        <span class="title-icon">${ICONS[app.icon || app.id] || ''}</span>
        <span class="title-text">${app.title}</span>
        <div class="title-buttons">
          <button class="tb-btn tb-min" title="Minimize" aria-label="Minimize"><span></span></button>
          <button class="tb-btn tb-max" title="Maximize" aria-label="Maximize"><span></span></button>
          <button class="tb-btn tb-close" title="Close" aria-label="Close"><span></span></button>
        </div>
      </div>
      <div class="window-body"></div>`;

    const rect = this.desktop.getBoundingClientRect();
    const w = Math.min(place?.w || app.width || 420, rect.width - 40);
    const h = Math.min(place?.h || app.height || 360, rect.height - 40);
    const spot = place ? { x: place.x, y: place.y } : app.x !== undefined ? { x: app.x, y: app.y } : this.freeSpot(w, h, rect);
    // Keep every window on screen, also at high UI scales and small resolutions.
    const left = Math.max(10, Math.min(rect.width - w - 10, spot.x));
    const top = Math.max(10, Math.min(rect.height - h - 10, spot.y));
    Object.assign(win.style, { width: w + 'px', height: h + 'px', left: left + 'px', top: top + 'px' });

    const btn = el('button', 'task-btn', `<span class="task-icon">${ICONS[app.icon || app.id] || ''}</span><span class="task-label">${app.title}</span>`);
    btn.dataset.app = app.id;
    btn.addEventListener('click', () => {
      const entry = this.windows.get(app.id);
      if (!entry) return;
      if (entry.minimized) {
        this.restore(app.id);
        this.focus(app.id);
      } else if (win.classList.contains('active')) {
        this.minimize(app.id);
      } else {
        this.focus(app.id);
      }
    });

    const entry = { win, btn, app, minimized: false, prevRect: null };
    this.windows.set(app.id, entry);
    this.desktop.appendChild(win);
    this.taskList.appendChild(btn);

    win.addEventListener('pointerdown', () => this.focus(app.id), true);
    win.querySelector('.tb-min').addEventListener('click', (e) => { e.stopPropagation(); this.minimize(app.id); });
    win.querySelector('.tb-max').addEventListener('click', (e) => { e.stopPropagation(); this.toggleMax(app.id); });
    win.querySelector('.tb-close').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close(app.id);
      this.onUserClose?.(app.id);
    });
    const titlebar = win.querySelector('.titlebar');
    titlebar.addEventListener('dblclick', (e) => { if (!e.target.closest('.tb-btn')) this.toggleMax(app.id); });
    this.makeDraggable(win, titlebar);

    const body = win.querySelector('.window-body');
    app.mount(body, ctx);
    app.update?.(body, ctx);
    this.focus(app.id);
    win.classList.add('opening');
    setTimeout(() => win.classList.remove('opening'), 180);
    return entry;
  }

  // Where a new window covers the least of the open ones (and never the desktop icon
  // column if it can help it). Ties go to the spot nearest the top left.
  freeSpot(w, h, rect) {
    const open = [...this.windows.values()].filter((e) => !e.minimized).map((e) => ({
      x: e.win.offsetLeft, y: e.win.offsetTop, w: e.win.offsetWidth, h: e.win.offsetHeight,
      // Covering the Byte Processor (and its PROCESS button) counts double.
      weight: e.app.id === 'processor' ? 2 : 1,
    }));
    const overlap = (x, y) => open.reduce((sum, o) => {
      const ox = Math.max(0, Math.min(x + w, o.x + o.w) - Math.max(x, o.x));
      const oy = Math.max(0, Math.min(y + h, o.y + o.h) - Math.max(y, o.y));
      // Never exactly on top of another window, so the one below still shows its title.
      const same = Math.abs(x - o.x) < 20 && Math.abs(y - o.y) < 20 ? w * h : 0;
      return sum + ox * oy * o.weight + same;
    }, 0);
    // Keep clear of the desktop icons (one column or more) when there is room.
    let iconsRight = 0;
    for (const icon of document.querySelectorAll('.desk-icon')) iconsRight = Math.max(iconsRight, icon.getBoundingClientRect().right - rect.left);
    const want = Math.ceil(iconsRight) + 10;
    const minX = rect.width - w - 10 > want ? want : 10;
    let best = { x: 220 + (this.cascade % 6) * 28, y: 40 + (this.cascade % 6) * 28, score: Infinity };
    for (let y = 10; y <= rect.height - h - 10; y += 24) {
      for (let x = minX; x <= rect.width - w - 10; x += 24) {
        const score = overlap(x, y) + (x + y) * 0.5;
        if (score < best.score) best = { x, y, score };
      }
    }
    this.cascade++;
    return best;
  }

  // Open windows and where they are, for reopening them after a reinstall or sign in.
  snapshot() {
    return [...this.windows.values()].filter((e) => !e.app.transient).map((e) => ({
      id: e.app.id, x: e.win.offsetLeft, y: e.win.offsetTop, w: e.win.offsetWidth, h: e.win.offsetHeight, min: !!e.minimized,
    }));
  }

  makeDraggable(win, handle) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.tb-btn') || win.classList.contains('maximized')) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const startL = win.offsetLeft;
      const startT = win.offsetTop;
      const bounds = this.desktop.getBoundingClientRect();
      handle.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const l = Math.min(Math.max(startL + ev.clientX - startX, 80 - win.offsetWidth), bounds.width - 80);
        const t = Math.min(Math.max(startT + ev.clientY - startY, 0), bounds.height - 30);
        win.style.left = l + 'px';
        win.style.top = t + 'px';
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
    });
  }

  // Dialogs start centered; the first drag pins them to absolute coordinates.
  makeDialogDraggable(dlg, handle) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.tb-btn')) return;
      const r = dlg.getBoundingClientRect();
      const zoom = r.width / dlg.offsetWidth || 1;
      Object.assign(dlg.style, { position: 'absolute', left: r.left / zoom + 'px', top: r.top / zoom + 'px', margin: '0' });
      const sx = e.clientX;
      const sy = e.clientY;
      const sl = r.left / zoom;
      const st = r.top / zoom;
      handle.setPointerCapture(e.pointerId);
      const move = (ev) => {
        dlg.style.left = Math.max(-dlg.offsetWidth + 60, Math.min(window.innerWidth / zoom - 60, sl + (ev.clientX - sx) / zoom)) + 'px';
        dlg.style.top = Math.max(0, Math.min(window.innerHeight / zoom - 30, st + (ev.clientY - sy) / zoom)) + 'px';
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
    });
  }

  focus(id) {
    for (const [key, entry] of this.windows) {
      const active = key === id;
      entry.win.classList.toggle('active', active);
      entry.btn.classList.toggle('active', active && !entry.minimized);
    }
    const entry = this.windows.get(id);
    if (!entry || Number(entry.win.style.zIndex) === this.z) return;
    entry.win.style.zIndex = ++this.z;
    // Renumber now and then so the counter stays small in long sessions.
    if (this.z > 1000) {
      const order = [...this.windows.values()].sort((a, b) => Number(a.win.style.zIndex) - Number(b.win.style.zIndex));
      this.z = 10;
      for (const e of order) e.win.style.zIndex = ++this.z;
    }
  }

  minimize(id) {
    const entry = this.windows.get(id);
    if (!entry) return;
    entry.minimized = true;
    entry.win.classList.add('minimized');
    entry.win.classList.remove('active');
    entry.btn.classList.remove('active');
  }

  restore(id) {
    const entry = this.windows.get(id);
    if (!entry) return;
    entry.minimized = false;
    entry.win.classList.remove('minimized');
  }

  toggleMax(id) {
    const entry = this.windows.get(id);
    if (!entry) return;
    entry.win.classList.toggle('maximized');
  }

  close(id) {
    const entry = this.windows.get(id);
    if (!entry) return;
    entry.app.unmount?.();
    entry.win.remove();
    entry.btn.remove();
    this.windows.delete(id);
  }

  closeAll() {
    for (const id of [...this.windows.keys()]) this.close(id);
  }

  isOpen(id) {
    return this.windows.has(id);
  }

  // One app that throws must not stop the others from updating. Each app's first
  // error is reported once (to the log file in the desktop app).
  update(ctx) {
    for (const entry of this.windows.values()) {
      if (entry.minimized) continue;
      try {
        entry.app.update?.(entry.win.querySelector('.window-body'), ctx);
      } catch (err) {
        if (!entry.failed) {
          entry.failed = true;
          window.dispatchEvent(new ErrorEvent('error', { error: err, message: `${entry.app.id} update: ${err.message}` }));
          console.error(`${entry.app.id} update failed`, err);
        }
      }
    }
  }

  // Resolves once no dialog is open. Game-driven dialogs (new app installed) wait here
  // so they never stack on top of a question the player is answering.
  async whenNoDialog() {
    while (document.querySelector('.modal-overlay')) await new Promise((r) => setTimeout(r, 200));
  }

  // Modal dialog. Resolves with the value of the button pressed.
  // Keys only reach the topmost dialog. Enter presses the focused button. A warning with
  // more than one button (erase, reinstall, delete...) starts with focus on its last
  // button (Cancel), so Enter alone never confirms it.
  dialog({ title, message, icon = 'info', buttons = [{ label: 'OK', value: true }], html = false }) {
    return new Promise((resolve) => {
      const overlay = el('div', 'modal-overlay');
      const dlg = el('div', 'window dialog active');
      dlg.setAttribute('role', 'dialog');
      dlg.innerHTML = `
        <div class="titlebar"><span class="title-text">${title}</span>
          <div class="title-buttons"><button class="tb-btn tb-close" aria-label="Close"><span></span></button></div>
        </div>
        <div class="window-body dialog-body">
          <div class="dialog-icon">${ICONS[icon] || ''}</div>
          <div class="dialog-message"></div>
        </div>
        <div class="dialog-buttons"></div>`;
      const msg = dlg.querySelector('.dialog-message');
      if (html) msg.innerHTML = message;
      else msg.textContent = message;
      // The window behind a dialog shows as inactive until the dialog closes.
      const prev = [...this.windows.values()].find((e) => e.win.classList.contains('active'));
      if (prev) prev.win.classList.remove('active');
      let closed = false;
      const done = (value) => {
        if (closed) return;
        closed = true;
        overlay.remove();
        document.removeEventListener('keydown', onKey, true);
        // If another dialog is still open, its default button takes the focus.
        [...document.querySelectorAll('.modal-overlay')].pop()?.querySelector('.dialog-buttons .btn.default')?.focus();
        if (prev && this.windows.get(prev.app.id) === prev && !prev.minimized && !document.querySelector('.modal-overlay')) this.focus(prev.app.id);
        resolve(value);
      };
      const row = dlg.querySelector('.dialog-buttons');
      const safeIndex = icon === 'warn' && buttons.length > 1 ? buttons.length - 1 : 0;
      buttons.forEach((b, i) => {
        const button = el('button', 'btn' + (i === safeIndex ? ' default' : ''), b.label);
        button.dataset.i = i;
        button.addEventListener('click', () => done(b.value));
        row.appendChild(button);
      });
      const cancelValue = buttons[buttons.length - 1].value;
      dlg.querySelector('.tb-close').addEventListener('click', () => done(cancelValue));
      const focusable =() => [...dlg.querySelectorAll('button:not(.tb-btn), input, textarea, select, [tabindex="0"]')].filter((n) => !n.disabled);
      const onKey = (e) => {
        if (closed) return;
        const overlays = document.querySelectorAll('.modal-overlay');
        if (overlays[overlays.length - 1] !== overlay) return;
        const inside = dlg.contains(document.activeElement);
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          done(cancelValue);
        } else if (e.key === 'Tab') {
          // Keep keyboard focus inside the dialog.
          const list = focusable();
          if (!list.length) return;
          const at = list.indexOf(document.activeElement);
          const next = e.shiftKey ? (at <= 0 ? list.length - 1 : at - 1) : (at < 0 || at === list.length - 1 ? 0 : at + 1);
          e.preventDefault();
          list[next].focus();
        } else if (e.key === 'Enter') {
          if (!inside) {
            // Focus wandered off (a click on the overlay, say): bring it back, do nothing.
            e.preventDefault();
            e.stopImmediatePropagation();
            row.querySelectorAll('button')[safeIndex]?.focus();
            return;
          }
          // A focused button handles Enter itself (a native click).
          if (document.activeElement.tagName === 'BUTTON' || document.activeElement.tagName === 'TEXTAREA') return;
          e.preventDefault();
          e.stopImmediatePropagation();
          done(buttons[safeIndex].value);
        }
      };
      document.addEventListener('keydown', onKey, true);
      overlay.appendChild(dlg);
      document.body.appendChild(overlay);
      this.makeDialogDraggable(dlg, dlg.querySelector('.titlebar'));
      row.querySelectorAll('button')[safeIndex].focus();
    });
  }
}
