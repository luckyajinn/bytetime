// The ByteTime tour: a skippable, step by step guide for new players. Pip from the OS
// team points at the next thing to try. Progress is kept in state.tutorial.

// Each step: text, what it points at (first visible selector wins), and when it is done.
// A step with `next: true` has a Next button instead of waiting for the player.
const STEPS = [
  {
    id: 'welcome',
    title: 'Welcome to ByteTime OS',
    text: 'Hi, I am Pip from the OS team. Want a quick tour? It takes about a minute, and you can skip it any time.',
    target: null,
    buttons: [{ label: 'Start the tour', action: 'next' }, { label: 'No thanks', action: 'skip' }],
  },
  {
    id: 'process',
    title: 'Make some Bytes',
    text: 'Click PROCESS to turn your clicks into data. Try it a few times.',
    target: ['.window[data-app=processor] [data-k=process]', '.desk-icon[data-app=processor]'],
    targetHint: 'Double-click Byte Processor on the desktop to open it.',
    done: (s, b) => s.clicks - b.clicks >= 5,
  },
  {
    id: 'program',
    title: 'Let programs work for you',
    text: 'Programs make Bytes on their own, even while you are away. Buy a Text Pad when you have 10 B.',
    target: ['.window[data-app=store] .program[data-id=textpad] [data-k=buy]', '.desk-icon[data-app=store]'],
    targetHint: 'Double-click Program Store on the desktop to open it.',
    done: (s, b) => s.programs.textpad > b.textpad,
  },
  {
    id: 'control',
    title: 'Upgrades',
    text: 'Control Center sells upgrades that make clicks and programs faster. New ones appear as you grow.',
    target: ['.window[data-app=control] .titlebar', '.desk-icon[data-app=control]'],
    next: true,
  },
  {
    id: 'tray',
    title: 'Mail and saving',
    text: 'News and achievements arrive as mail down here once you have processed 1 KB. Your progress saves by itself every few seconds.',
    target: ['#tray-mail:not([hidden])', '#tray-save'],
    next: true,
  },
  {
    id: 'start',
    title: 'Everything else',
    text: 'The start menu has every app, your settings, and what unlocks next. That is the tour. Have fun, and keep that fan spinning!',
    target: ['#start-button'],
    next: true,
    last: true,
  },
];

export function defaultTutorial() {
  return { step: 0, done: false };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const PIP = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <rect x="2" y="2" width="36" height="36" rx="8" fill="#ffd59a" stroke="#c8641a" stroke-width="2"/>
  <circle cx="14" cy="17" r="3" fill="#3a2a10"/><circle cx="26" cy="17" r="3" fill="#3a2a10"/>
  <circle cx="15" cy="16" r="1" fill="#fff"/><circle cx="27" cy="16" r="1" fill="#fff"/>
  <path d="M13 25q7 6 14 0" fill="none" stroke="#3a2a10" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M8 9q4-5 10-3" fill="none" stroke="#5fae3c" stroke-width="2.4" stroke-linecap="round"/>
</svg>`;

export function createTutorial({ getState, onFinish }) {
  const el = document.createElement('div');
  el.className = 'tour';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  document.body.appendChild(el);
  let shownStep = -1;

  function state() {
    return getState().tutorial;
  }

  function active() {
    const t = state();
    return !!t && !t.done;
  }

  function finish(skipped) {
    const t = state();
    t.done = true;
    t.skipped = !!skipped;
    hide();
    shownStep = -1;
    onFinish?.(skipped);
  }

  function advance() {
    const t = state();
    t.step++;
    if (t.step >= STEPS.length) finish(false);
    else render();
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tour]');
    if (!b) return;
    const a = b.dataset.tour;
    if (a === 'skip') finish(true);
    else if (a === 'next') advance();
  });

  // Progress for a step counts from when it starts, so a replayed tour still asks.
  function baseline() {
    const s = getState();
    return { clicks: s.clicks, textpad: s.programs.textpad || 0 };
  }

  function render() {
    const t = state();
    const step = STEPS[t.step];
    shownStep = t.step;
    if (!t.base || t.baseStep !== t.step) {
      t.base = baseline();
      t.baseStep = t.step;
    }
    const buttons = step.buttons || [
      ...(step.next ? [{ label: step.last ? 'Finish' : 'Next', action: 'next' }] : []),
      ...(step.last ? [] : [{ label: 'Skip tour', action: 'skip' }]),
    ];
    el.innerHTML = `
      <div class="tour-head"><span class="tour-pip">${PIP}</span><span class="tour-title">${esc(step.title)}</span>
        <span class="tour-count">${t.step === 0 ? '' : `${t.step} of ${STEPS.length - 1}`}</span></div>
      <div class="tour-text">${esc(step.text)}</div>
      <div class="tour-hint" hidden></div>
      <div class="tour-buttons">${buttons.map((b, i) => `<button class="btn${i === 0 ? ' default' : ''}" data-tour="${b.action}">${esc(b.label)}</button>`).join('')}</div>`;
  }

  function findTarget(step) {
    for (const sel of step.target || []) {
      const n = document.querySelector(sel);
      if (n && n.offsetParent !== null) {
        const r = n.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return { node: n, rect: r, fallback: sel !== step.target[0] };
      }
    }
    return null;
  }

  // Call often (a few times a second) while the desktop is showing.
  function update(desktopShowing) {
    if (!active()) return;
    const t = state();
    const step = STEPS[t.step];
    if (step.done && t.base && t.baseStep === t.step && step.done(getState(), t.base)) {
      advance();
      return;
    }
    // Hide while a dialog, the start menu or the screensaver is up, or off the desktop.
    const blocked = !desktopShowing || document.querySelector('.modal-overlay') || (!document.getElementById('start-menu').hidden && step.id !== 'start')
      || !document.getElementById('screensaver').hidden;
    if (blocked) {
      el.hidden = true;
      return;
    }
    if (shownStep !== t.step) render();
    el.hidden = false;
    const target = findTarget(step);
    document.querySelectorAll('.tour-target').forEach((n) => n !== target?.node && n.classList.remove('tour-target'));
    const hint = el.querySelector('.tour-hint');
    hint.hidden = !(target?.fallback && step.targetHint);
    if (!hint.hidden) hint.textContent = step.targetHint;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let x;
    let y;
    let side = 'none';
    if (target) {
      target.node.classList.add('tour-target');
      const r = target.rect;
      // Prefer the right of the target, then the left, then above.
      if (r.right + 16 + w < window.innerWidth) {
        x = r.right + 16;
        y = r.top + r.height / 2 - 28;
        side = 'left';
      } else if (r.left - 16 - w > 0) {
        x = r.left - 16 - w;
        y = r.top + r.height / 2 - 28;
        side = 'right';
      } else {
        x = r.left + r.width / 2 - w / 2;
        y = r.top - h - 16;
        side = 'bottom';
      }
    } else {
      x = window.innerWidth / 2 - w / 2;
      y = window.innerHeight / 3 - h / 2;
    }
    x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
    y = Math.max(8, Math.min(window.innerHeight - h - 40, y));
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.dataset.side = side;
  }

  function restart() {
    const t = getState().tutorial;
    t.step = 1;
    t.done = false;
    t.skipped = false;
    t.base = null;
    shownStep = -1;
  }

  function hide() {
    el.hidden = true;
    document.querySelectorAll('.tour-target').forEach((n) => n.classList.remove('tour-target'));
  }

  return { update, restart, hide, active, steps: STEPS };
}
