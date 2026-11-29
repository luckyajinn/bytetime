// Small shell pieces: era-style tooltips, the right-click menu, and the tray volume popup.

// ---------------------------------------------------------------- tooltips
// Replaces native title tooltips (which would show the host OS style) with our own.
export function installTooltips() {
  const tip = document.createElement('div');
  tip.className = 'tooltip';
  tip.hidden = true;
  document.body.appendChild(tip);
  let timer = null;
  let target = null;
  let last = { x: 0, y: 0 };

  const hide = () => {
    clearTimeout(timer);
    timer = null;
    target = null;
    tip.hidden = true;
  };

  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[title], [data-tip]');
    if (!el || el === target) return;
    if (el.hasAttribute('title')) {
      el.dataset.tip = el.getAttribute('title');
      el.removeAttribute('title');
    }
    hide();
    target = el;
    timer = setTimeout(() => {
      if (!target || !target.dataset.tip) return;
      tip.textContent = target.dataset.tip;
      tip.hidden = false;
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      tip.style.left = Math.min(window.innerWidth - w - 4, last.x + 10) + 'px';
      tip.style.top = (last.y + 20 + h > window.innerHeight ? last.y - h - 6 : last.y + 20) + 'px';
    }, 500);
  });
  document.addEventListener('pointermove', (e) => {
    last = { x: e.clientX, y: e.clientY };
  });
  document.addEventListener('pointerout', (e) => {
    if (target && !target.contains(e.relatedTarget)) hide();
  });
  document.addEventListener('pointerdown', hide, true);
}

// ---------------------------------------------------------------- context menu
let menuEl = null;

export function closeContextMenu() {
  if (menuEl) menuEl.remove();
  menuEl = null;
}

// items: [{ label, action, bold }] or 'sep'
export function openContextMenu(x, y, items) {
  closeContextMenu();
  menuEl = document.createElement('div');
  menuEl.className = 'context-menu';
  for (const it of items) {
    if (it === 'sep') {
      menuEl.appendChild(Object.assign(document.createElement('div'), { className: 'context-sep' }));
      continue;
    }
    const b = document.createElement('button');
    b.className = 'context-item' + (it.bold ? ' bold' : '');
    b.textContent = it.label;
    b.addEventListener('click', () => {
      closeContextMenu();
      it.action();
    });
    menuEl.appendChild(b);
  }
  document.body.appendChild(menuEl);
  const w = menuEl.offsetWidth;
  const h = menuEl.offsetHeight;
  menuEl.style.left = Math.min(x, window.innerWidth - w - 2) + 'px';
  menuEl.style.top = Math.min(y, window.innerHeight - h - 2) + 'px';
}

document.addEventListener('pointerdown', (e) => {
  if (menuEl && !menuEl.contains(e.target)) closeContextMenu();
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeContextMenu();
});
