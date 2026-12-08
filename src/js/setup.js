// "ByteTime OS Setup": the screen between a reinstall and the next login, where
// Firmware is spent on permanent upgrades and on cosmetics. Also exports the
// cosmetics grid that the Settings Personalize tab reuses.
import { FIRMWARE_UPGRADES, OS_VERSIONS } from './data.js';
import { formatMult } from './format.js';
import * as G from './game.js';
import {
  COSMETICS, KIND_LABELS, cosmeticStatus, buyCosmetic, equipCosmetic, useVersionDefault,
  toggleOn, cosmeticPreview,
} from './cosmetics.js';
import { play } from './sound.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function equippedId(state, c) {
  if (c.kind === 'toggle') return toggleOn(state, c.id);
  return state.cosmetics.equipped[c.kind] === c.id;
}

// mode 'shop' shows Buy buttons; 'equip' only lets the player use what they own.
export function cosmeticsGridHtml(state, mode) {
  const kinds = Object.keys(KIND_LABELS);
  return kinds
    .map((kind) => {
      const items = COSMETICS.filter((c) => c.kind === kind);
      const follow = kind === 'wallpaper' || kind === 'scheme';
      const followOn = follow && !state.cosmetics.equipped[kind];
      return `<div class="cz-group"><div class="cz-group-title">${KIND_LABELS[kind]}</div><div class="cz-grid">
        ${follow ? `<button class="cz-item${followOn ? ' on' : ''}" data-cz-default="${kind}"><span class="cz-glyph">&#8635;</span><span class="cz-name">Match OS version</span><span class="cz-state">${followOn ? 'In use' : 'Use'}</span></button>` : ''}
        ${items
          .map((c) => {
            const st = cosmeticStatus(state, c.id);
            const on = st === 'owned' && equippedId(state, c);
            let label;
            if (st === 'locked') label = c.earn ? '7 daily updates' : `Reach ${OS_VERSIONS[c.need.os]}`;
            else if (st === 'buyable') label = mode === 'shop' ? `Buy ${c.cost} FW` : `${c.cost} FW in Setup`;
            else if (c.kind === 'toggle') label = on ? 'On' : 'Off';
            else label = on ? 'In use' : 'Use';
            const canBuy = mode === 'shop' && st === 'buyable' && state.firmware >= c.cost;
            const disabled = st === 'locked' || (st === 'buyable' && !canBuy);
            return `<button class="cz-item${on ? ' on' : ''} cz-${st}" data-cz="${c.id}" ${disabled ? 'disabled' : ''} title="${esc(c.desc || c.name)}">
              ${cosmeticPreview(c.id)}<span class="cz-name">${esc(c.name)}</span><span class="cz-state">${label}</span></button>`;
          })
          .join('')}
      </div></div>`;
    })
    .join('');
}

// Handles a click inside a cosmetics grid. Returns true when something changed.
export function handleCosmeticClick(state, e) {
  const def = e.target.closest('[data-cz-default]');
  if (def) {
    useVersionDefault(state, def.dataset.czDefault);
    return true;
  }
  const b = e.target.closest('[data-cz]');
  if (!b || b.disabled) return false;
  const id = b.dataset.cz;
  if (cosmeticStatus(state, id) === 'buyable') {
    if (!buyCosmetic(state, id)) return false;
    play('upgrade');
    return true;
  }
  if (!equipCosmetic(state, id)) return false;
  play('click');
  return true;
}

function firmwareListHtml(state) {
  return FIRMWARE_UPGRADES.map((u) => {
    const lvl = G.fwLevel(state, u.id);
    const cost = G.fwNextCost(state, u.id);
    return `<div class="setup-fw"><div class="setup-fw-main"><b>${esc(u.name)}</b> <span class="setup-level">${lvl}/${u.cost.length}</span>
      <div class="muted small">${esc(u.desc)}</div></div>
      ${cost === null ? '<span class="setup-maxed">Maxed</span>' : `<button class="btn" data-setup-fw="${u.id}" ${state.firmware < cost ? 'disabled' : ''}>Buy (${cost} FW)</button>`}</div>`;
  }).join('');
}

const STEPS = [
  { id: 'fw', label: 'Firmware upgrades' },
  { id: 'look', label: 'Personalize' },
  { id: 'done', label: 'Finish' },
];

// Runs Setup inside `root` and resolves when the player clicks Finish.
// onChange is called after any purchase so the desktop look can update.
export function runSetup(root, state, { gained, onChange }) {
  let step = 0;
  let shownStep = -1;
  return new Promise((resolve) => {
    const render = () => {
      const s = STEPS[step];
      // A purchase rebuilds the page: keep the scroll position when the step is the same.
      const scrollers = ['.setup-page', '.setup-main', '.setup-body'];
      const kept = shownStep === step ? scrollers.map((sel) => root.querySelector(sel)?.scrollTop || 0) : null;
      let body = '';
      if (s.id === 'fw') {
        body = `<h2>Firmware upgrades</h2><p class="muted">These last until your next OS Upgrade and make every install stronger.</p>
          <div class="setup-list">${firmwareListHtml(state)}</div>`;
      } else if (s.id === 'look') {
        body = `<h2>Personalize your desktop</h2><p class="muted">Cosmetics do not change your Bytes per second. You keep what you buy through every OS Upgrade,
          and you can switch between the ones you own in Settings, Personalize.</p>${cosmeticsGridHtml(state, 'shop')}`;
      } else {
        body = `<h2>Setup is complete</h2><p>ByteTime OS is ready. You have <b>${state.firmware} Firmware</b> left. You can still spend it in the Firmware app.</p>
          <p class="muted">Firmware makes every program x${formatMult(G.firmwareMultiplier(state))} faster. With your OS version and achievements, programs run x${formatMult(G.permanentMultiplier(state))} faster than on a fresh machine.</p>`;
      }
      root.innerHTML = `
        <div class="window active setup-window">
          <div class="titlebar"><span class="title-icon" data-logo></span><span class="title-text">ByteTime OS Setup</span>
            <div class="title-buttons"><button class="tb-btn tb-close" disabled aria-label="Close"><span></span></button></div></div>
          <div class="window-body setup-body">
            <div class="setup-top"><div class="setup-top-text"><div class="setup-title">${esc(s.label)}</div>
              <div class="setup-sub">${gained ? `This reinstall earned you ${gained} Firmware.` : 'Spend your Firmware before you sign in.'} Firmware left: <b class="setup-fwcount">${state.firmware}</b></div></div>
              <span class="setup-logo" data-logo></span></div>
            <div class="setup-main">
              <ol class="setup-steps">${STEPS.map((x, i) => `<li class="${i === step ? 'current' : i < step ? 'done' : ''}">${x.label}</li>`).join('')}</ol>
              <div class="setup-page">${body}</div>
            </div>
            <div class="setup-foot">
              <button class="btn" data-setup="back" ${step === 0 ? 'disabled' : ''}>&lt; Back</button>
              ${step < STEPS.length - 1 ? '<button class="btn default" data-setup="next">Next &gt;</button>' : '<button class="btn default" data-setup="finish">Finish</button>'}
            </div>
          </div>
        </div>`;
      if (kept) scrollers.forEach((sel, i) => { const n = root.querySelector(sel); if (n) n.scrollTop = kept[i]; });
      shownStep = step;
      onChange?.();
    };
    root.onclick = (e) => {
      const nav = e.target.closest('[data-setup]');
      if (nav) {
        const a = nav.dataset.setup;
        if (a === 'back' && step > 0) step--;
        if (a === 'next') step++;
        if (a === 'finish') {
          root.onclick = null;
          resolve();
          return;
        }
        render();
        return;
      }
      const fw = e.target.closest('[data-setup-fw]');
      if (fw && G.buyFirmware(state, fw.dataset.setupFw)) {
        play('upgrade');
        render();
        return;
      }
      if (handleCosmeticClick(state, e)) render();
    };
    render();
  });
}
