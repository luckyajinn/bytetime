// Batch 2 apps: Recycle Bin, Defrag, Firmware.
import { DEFRAG, FIRMWARE_UPGRADES, FIRMWARE_BONUS_EACH, OS_VERSIONS, JUNK, CHALLENGES } from './data.js';
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES } from './achv.js';
import { themeLogo } from './theme.js';
import * as G from './game.js';
import { formatBytes, formatCost, formatDuration, formatCountdown, formatMult } from './format.js';
import { ICONS, badgeIcon } from './icons.js';
import { play } from './sound.js';
import { $, esc, setText, popText } from './apps.js';

const DEBUG = new URLSearchParams(location.search).has('debug');

// ---------------------------------------------------------------- Recycle Bin
const FILE_ICON = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 3h11l6 6v20H8z" fill="#fff" stroke="#7d8796"/><path d="M19 3v6h6" fill="#e6ebf2" stroke="#7d8796"/><path d="M11 15h11M11 19h11M11 23h7" stroke="#b5bfcc" stroke-width="1.5"/></svg>`;

const recycle = {
  id: 'recycle',
  title: 'Recycle Bin',
  width: 440,
  height: 360,
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-recycle');
    this.sig = '';
    body.innerHTML = `
      <div class="toolbar">
        <button class="btn" data-k="empty">Empty Recycle Bin</button>
        <span class="toolbar-spacer"></span>
        <span class="muted" data-k="count"></span>
      </div>
      <div class="file-list" data-k="list"></div>
      <div class="statusbar">Each file you delete pays about ${JUNK.rewardSec} seconds of output in Bytes.</div>`;
    $(body, '[data-k=empty]').addEventListener('click', (e) => {
      const gain = ctx.act.emptyBin();
      if (gain > 0) {
        play('delete');
        popText(body, e, '+' + formatBytes(gain));
      }
    });
    $(body, '[data-k=list]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del]');
      if (!b) return;
      const gain = ctx.act.deleteJunk(b.dataset.del);
      if (gain > 0) {
        play('delete');
        popText(body, e, '+' + formatBytes(gain));
      }
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    const sig = s.recycle.map((f) => f.id).join();
    if (sig === this.sig) return;
    this.sig = sig;
    setText($(body, '[data-k=count]'), `${s.recycle.length} item${s.recycle.length === 1 ? '' : 's'}`);
    $(body, '[data-k=empty]').disabled = s.recycle.length === 0;
    $(body, '[data-k=list]').innerHTML = s.recycle.length
      ? s.recycle
          .map(
            (f) => `<div class="file" data-id="${f.id}">
              <span class="file-icon">${FILE_ICON}</span>
              <span class="file-name">${esc(f.name)}</span>
              <span class="file-size">${f.size} KB</span>
              <button class="btn small-btn" data-del="${f.id}">Delete</button></div>`
          )
          .join('')
      : '<div class="empty">The Recycle Bin is empty. Junk files show up here over time.</div>';
  },
};

// ---------------------------------------------------------------- Defrag
const missText = (n) => `${n} missed click${n === 1 ? '' : 's'}`;
const blocksText = (n) => `<b>${n}</b> block${n === 1 ? '' : 's'}`;
const defrag = {
  id: 'defrag',
  title: 'Defrag',
  width: 520,
  height: 440,
  round: null,
  mount(body, ctx) {
    body.classList.add('app-defrag');
    const cells = DEFRAG.cols * DEFRAG.rows;
    body.innerHTML = `
      <div class="defrag-head">
        <div class="defrag-status" data-k="status"></div>
        <button class="btn default" data-k="start">Start Defrag</button>
      </div>
      <div class="defrag-grid" data-k="grid" style="grid-template-columns: repeat(${DEFRAG.cols}, 1fr)">
        ${Array.from({ length: cells }, (_, i) => `<div class="cell${i % 5 === 0 ? ' used' : ''}" data-i="${i}"></div>`).join('')}
      </div>
      <div class="defrag-bar"><div class="defrag-bar-fill" data-k="bar"></div></div>
      <div class="defrag-legend">
        <span><i class="cell bad"></i> Fragmented: click it</span>
        <span><i class="cell fixed"></i> Fixed</span>
        <span><i class="cell miss"></i> Missed: -${DEFRAG.missPenalty} fixed</span>
        <span class="toolbar-spacer"></span>
        <span data-k="score"></span>
      </div>`;
    $(body, '[data-k=start]').addEventListener('click', () => this.start(body, ctx));
    $(body, '[data-k=grid]').addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('.cell');
      if (!cell || !this.round) return;
      // A block you already fixed is safe to click again: nothing happens. This keeps an
      // auto clicker resting on one spot from cancelling its own fixes.
      if (cell.classList.contains('fixed')) return;
      if (cell.classList.contains('bad')) {
        // A fix also repairs the closest fragmented blocks nearby (1, up to 3 with Defrag Sweep).
        const grid = [...$(body, '[data-k=grid]').children];
        const i = Number(cell.dataset.i);
        const x = i % DEFRAG.cols, y = Math.floor(i / DEFRAG.cols);
        const near = grid.filter((c) => c !== cell && c.classList.contains('bad')).map((c) => {
          const j = Number(c.dataset.i);
          const dx = Math.abs((j % DEFRAG.cols) - x), dy = Math.abs(Math.floor(j / DEFRAG.cols) - y);
          return { c, d: Math.max(dx, dy), e: dx * dx + dy * dy };
        }).filter((n) => n.d <= DEFRAG.chainRange).sort((a, b) => a.e - b.e).slice(0, G.defragChain(ctx.state));
        for (const c of [cell, ...near.map((n) => n.c)]) {
          c.classList.remove('bad', 'chain');
          c.classList.add('fixed');
          this.round.fixed++;
          this.round.repaired++;
        }
        for (const n of near) {
          void n.c.offsetWidth; // restart the flash
          n.c.classList.add('chain');
        }
        play('fix');
        // Every block fixed: the drive is fully defragmented, and the round ends with the big boost.
        if (grid.every((c) => c.classList.contains('fixed'))) this.finish(body, ctx, true);
        return;
      }
      // Clicking a block that was never red is a miss: it takes blocks off the score (no
      // other block changes), so clicking all over the grid costs more than it pays.
      this.round.misses++;
      this.round.fixed = Math.max(0, this.round.fixed - DEFRAG.missPenalty);
      cell.classList.remove('miss');
      void cell.offsetWidth; // restart the flash
      cell.classList.add('miss');
      setTimeout(() => cell.classList.remove('miss'), 400);
      play('error');
    });
  },
  start(body, ctx) {
    if (this.round || !G.defragReady(ctx.state)) return;
    const grid = $(body, '[data-k=grid]');
    const cells = [...grid.children];
    cells.forEach((c) => (c.className = 'cell'));
    const roundSec = DEBUG ? 4 : DEFRAG.roundSec;
    this.round = { fixed: 0, repaired: 0, misses: 0, endsAt: performance.now() + roundSec * 1000, roundSec };
    body.classList.add('running');
    const spawn = () => {
      const free = cells.filter((c) => !c.classList.contains('bad') && !c.classList.contains('fixed') && !c.classList.contains('miss'));
      for (let k = 0; k < DEFRAG.spawnPerTick && free.length; k++) free.splice(Math.floor(Math.random() * free.length), 1)[0].classList.add('bad');
    };
    for (let k = 0; k < 6; k++) spawn();
    this.round.timer = setInterval(() => {
      if (performance.now() >= this.round.endsAt) this.finish(body, ctx);
      else spawn();
    }, 350);
    this.update(body, ctx);
  },
  finish(body, ctx, full = false) {
    const r = this.round;
    clearInterval(r.timer);
    this.round = null;
    body.classList.remove('running');
    const boost = ctx.act.finishDefrag(r.fixed, full);
    $(body, '[data-k=grid]').querySelectorAll('.cell.bad').forEach((c) => c.classList.replace('bad', 'used'));
    play(full ? 'fanfare' : r.fixed > 0 ? 'upgrade' : 'error');
    this.update(body, ctx); // the round can end early, so the status line catches up now
    if (full) body.classList.add('full');
    setTimeout(() => body.classList.remove('full'), 1600);
    ctx.wm.dialog({
      title: full ? 'Drive fully defragmented' : 'Defrag complete',
      icon: 'info',
      html: true,
      message: full
        ? `Every block on the drive is fixed.<br>Programs run <b>x${boost.toFixed(2)}</b> faster for ${formatDuration(G.defragBoostSeconds(ctx.state))}.`
        : r.fixed > 0
          ? `Fixed ${blocksText(r.repaired)}.` +
            (r.repaired > r.fixed ? ` ${missText(r.misses)} took ${r.repaired - r.fixed} off, so ${r.fixed} count.` : '') +
            `<br>Programs run <b>x${boost.toFixed(2)}</b> faster for ${formatDuration(G.defragBoostSeconds(ctx.state))}.`
          : r.repaired > 0
            ? `You fixed ${blocksText(r.repaired)}, but ${missText(r.misses)} took ${r.repaired === 1 ? 'it' : 'them all'} back, so there is no boost this time.` +
              `<br><span class="muted">Only red blocks count. Clicking a gray block costs ${DEFRAG.missPenalty}.</span>`
            : 'No blocks were fixed, so there is no boost this time.',
    });
  },
  unmount() {
    // Closing the window mid-run cancels it with no reward and no cooldown.
    if (this.round) clearInterval(this.round.timer);
    this.round = null;
  },
  update(body, ctx) {
    const s = ctx.state;
    const btn = $(body, '[data-k=start]');
    const bar = $(body, '[data-k=bar]');
    if (this.round) {
      const left = Math.max(0, (this.round.endsAt - performance.now()) / 1000);
      setText($(body, '[data-k=status]'), `Defragmenting... ${Math.ceil(left)}s left`);
      setText($(body, '[data-k=score]'), `Fixed: ${this.round.fixed}${this.round.misses ? `  Missed: ${this.round.misses}` : ''}  (boost x${G.defragBoostFor(s, this.round.fixed).toFixed(2)})`);
      bar.style.width = ((1 - left / this.round.roundSec) * 100).toFixed(1) + '%';
      btn.disabled = true;
      return;
    }
    bar.style.width = '0%';
    btn.disabled = !G.defragReady(s);
    setText($(body, '[data-k=score]'), s.stats.bestDefrag ? `Best run: ${s.stats.bestDefrag} blocks` : '');
    const parts = [];
    if (s.defrag.boostLeft > 0) parts.push(`Boost active: x${s.defrag.boost.toFixed(2)} for ${formatCountdown(s.defrag.boostLeft)}.`);
    parts.push(G.defragReady(s) ? `Drive is ready to defragment. Fix every block in one run for x${DEFRAG.fullBoost}.` : `Cooling down: ${formatCountdown(s.defrag.cooldownLeft)}.`);
    setText($(body, '[data-k=status]'), parts.join(' '));
  },
};

// ---------------------------------------------------------------- Firmware
// Finished challenges, shown after the breakdown: " Challenges on top: all programs x1.1."
function challengeText(s) {
  const parts = [];
  const g = G.challengeBonus(s, 'global');
  const c = G.challengeBonus(s, 'click');
  if (g > 1) parts.push(`all programs x${formatMult(g)}`);
  if (c > 1) parts.push(`clicks x${formatMult(c)}`);
  return parts.length ? ` Challenges on top: ${parts.join(', ')}.` : '';
}

const firmware = {
  id: 'firmware',
  title: 'Firmware',
  width: 520,
  height: 600,
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-firmware');
    this.sig = '';
    body.innerHTML = `
      <div class="fw-head">
        <div class="fw-chip">${ICONS.firmware}</div>
        <div>
          <div class="fw-title">ByteTime Firmware Utility</div>
          <div class="fw-sub">Firmware survives reinstalls and starts over at an OS Upgrade. Each point earned adds +${Math.round(FIRMWARE_BONUS_EACH * 100)}% to all programs.</div>
        </div>
      </div>
      <div class="fw-stats">
        <div><span>Firmware</span><b data-k="fw"></b></div>
        <div><span>Earned in total</span><b data-k="total"></b></div>
        <div><span>Firmware bonus</span><b data-k="bonus"></b></div>
        <div><span>Reinstalls</span><b data-k="count"></b></div>
      </div>
      <div class="fw-breakdown muted small" data-k="breakdown"></div>
      <div class="fw-reinstall">
        <div class="fw-gain" data-k="gain"></div>
        <div class="fw-tip small" data-k="tip"></div>
        <div class="fw-bank" data-k="bank" hidden>
          <div class="fw-bank-head"><span data-k="banktext"></span><span class="muted" data-k="banktarget"></span></div>
          <div class="fw-progress fw-bank-bar"><div class="fw-progress-fill fw-bank-fill" data-k="bankfill"></div></div>
        </div>
        <div class="fw-next muted" data-k="next"></div>
        <div class="fw-progress"><div class="fw-progress-fill" data-k="prog"></div></div>
        <button class="btn fw-btn" data-k="reinstall">Reinstall ByteTime OS...</button>
        <div class="muted small">Resets Bytes, programs and upgrades for this install. Apps, mail and Firmware stay.</div>
      </div>
      <div class="fw-os" data-k="os">
        <div class="fw-os-logo" data-k="oslogo"></div>
        <div class="fw-os-main">
          <div class="fw-os-title" data-k="ostitle"></div>
          <div class="fw-os-text muted" data-k="ostext"></div>
          <div class="fw-progress"><div class="fw-progress-fill" data-k="osprog"></div></div>
          <button class="btn fw-btn" data-k="osupgrade">Upgrade...</button>
        </div>
      </div>
      <div class="section-label">Firmware upgrades</div>
      <div class="fw-list" data-k="list"></div>
      <div class="fw-chal" data-k="chal" hidden>
        <div class="section-label">Challenge installs</div>
        <div class="fw-chal-intro muted small">A challenge is a reinstall with one rule for the whole install. Earn the goal in Firmware during it for a reward that lasts until your next OS Upgrade.</div>
        <div class="fw-chal-run" data-k="chalrun" hidden>
          <div class="fw-chal-run-main"><b data-k="chalname"></b><div class="small" data-k="chaltext"></div>
            <div class="fw-progress"><div class="fw-progress-fill" data-k="chalfill"></div></div></div>
          <button class="btn" data-k="giveup">Give up...</button>
        </div>
        <div class="fw-list" data-k="challist"></div>
      </div>
      <div class="fw-chal-locked muted small" data-k="challock" hidden></div>`;
    $(body, '[data-k=reinstall]').addEventListener('click', () => ctx.shell.reinstall());
    $(body, '[data-k=giveup]').addEventListener('click', () => ctx.shell.giveUpChallenge());
    $(body, '[data-k=challist]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-chal]');
      if (b) ctx.shell.reinstall(b.dataset.chal);
    });
    this.chalSig = '';
    $(body, '[data-k=osupgrade]').addEventListener('click', () => ctx.shell.osUpgrade());
    this.osShown = null;
    $(body, '[data-k=list]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-fw]');
      if (b && ctx.act.buyFirmware(b.dataset.fw)) play('upgrade');
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    const gain = G.firmwareGain(s);
    setText($(body, '[data-k=fw]'), String(s.firmware));
    setText($(body, '[data-k=total]'), String(s.firmwareTotal));
    const b = G.bonusBreakdown(s);
    setText($(body, '[data-k=bonus]'), `x${formatMult(G.firmwareMultiplier(s))}`);
    setText($(body, '[data-k=breakdown]'), `All programs x${formatMult(G.permanentMultiplier(s))} in total: Firmware points x${formatMult(b.firmware)}, ` +
      `Overclock x${formatMult(b.overclock)}, OS ${OS_VERSIONS[s.osVersion]} x${formatMult(b.os)}, achievements x${formatMult(b.achievements)}.` +
      challengeText(s));
    setText($(body, '[data-k=count]'), String(s.reinstalls));
    const faster = (1 + FIRMWARE_BONUS_EACH * (s.firmwareTotal + gain)) / (1 + FIRMWARE_BONUS_EACH * s.firmwareTotal);
    setText($(body, '[data-k=gain]'), gain > 0 ? `Reinstalling now gives +${gain} Firmware. Your next install runs about x${formatMult(faster)} faster.` : 'Not enough data for Firmware yet.');
    const tip = $(body, '[data-k=tip]');
    const good = gain > 0 && gain >= G.reinstallTarget(s);
    tip.classList.toggle('good', good);
    setText(tip, gain <= 0 ? '' : good
      ? (s.firmwareTotal === 0 ? `Good time for your first reinstall. +${gain} Firmware buys both Overclock and Turbo Clicks in Setup.` : 'Good time to reinstall. This at least doubles your Firmware.')
      : s.firmwareTotal < 2
        ? 'Wait for at least +2 Firmware, so the next install is clearly faster.'
        : `A reinstall pays best once it at least doubles your Firmware (${s.firmwareTotal} earned so far). Waiting a little longer is often faster overall.`);
    const nextAt = G.nextFirmwareAt(s);
    const prevAt = G.currentFirmwareAt(s);
    // Green bar: the Firmware banked so far in this install, which keeps growing while you
    // play on, measured against the "doubles your Firmware" mark.
    const bank = $(body, '[data-k=bank]');
    bank.hidden = gain < 1;
    if (gain >= 1) {
      const target = G.reinstallTarget(s);
      setText($(body, '[data-k=banktext]'), `Banked so far: +${gain} Firmware`);
      setText($(body, '[data-k=banktarget]'), s.firmwareTotal < 2 ? (gain >= target ? 'Good first reinstall' : `Good at +${target}`) : gain >= target ? 'Doubles your Firmware' : `Doubles at +${target}`);
      $(body, '[data-k=bankfill]').style.width = Math.min(100, (gain / target) * 100).toFixed(1) + '%';
      bank.classList.toggle('full', gain >= target);
    }
    setText($(body, '[data-k=next]'), `Next point at ${formatCost(nextAt)} processed this install (now ${formatBytes(s.lifetime)}).`);
    $(body, '[data-k=prog]').style.width = Math.min(100, ((s.lifetime - prevAt) / (nextAt - prevAt)) * 100).toFixed(1) + '%';
    $(body, '[data-k=reinstall]').disabled = gain < 1;

    const sig = JSON.stringify(s.fw);
    if (sig !== this.sig) {
      this.sig = sig;
      $(body, '[data-k=list]').innerHTML = FIRMWARE_UPGRADES.map((u) => {
        const lvl = G.fwLevel(s, u.id);
        const cost = G.fwNextCost(s, u.id);
        return `<div class="fw-item">
          <div class="fw-item-main"><div class="fw-item-name">${esc(u.name)} <span class="fw-level">${lvl}/${u.cost.length}</span></div>
          <div class="fw-item-desc">${esc(u.desc)}</div></div>
          ${cost === null ? '<span class="fw-maxed">Maxed</span>' : `<button class="btn" data-fw="${u.id}" data-cost="${cost}">Buy (${cost} FW)</button>`}
        </div>`;
      }).join('');
    }
    body.querySelectorAll('[data-fw]').forEach((b) => (b.disabled = s.firmware < Number(b.dataset.cost)));

    // OS Upgrade
    const maxed = s.osVersion >= G.MAX_OS_VERSION;
    const next = maxed ? null : OS_VERSIONS[s.osVersion + 1];
    if (this.osShown !== s.osVersion) {
      this.osShown = s.osVersion;
      $(body, '[data-k=oslogo]').innerHTML = themeLogo(maxed ? s.osVersion : s.osVersion + 1);
      setText($(body, '[data-k=ostitle]'), maxed ? `ByteTime OS ${OS_VERSIONS[s.osVersion]} is the latest version.` : `Next version: ByteTime OS ${next}`);
      setText($(body, '[data-k=osupgrade]'), maxed ? 'Up to date' : `Upgrade to ${next}...`);
    }
    if (!maxed) {
      const need = G.osUpgradeCost(s);
      const pending = G.firmwareGain(s);
      const have = pending > 0 ? `${s.firmwareTotal} + ${pending} from this install` : `${s.firmwareTotal}`;
      setText($(body, '[data-k=ostext]'), `Needs ${need} Firmware earned in this version (you have ${have}, no reinstall needed). ` +
        `Wipes everything except apps, mail, achievements, cosmetics and Bulk Licensing. Programs and clicks x${G.OS_MULT} for good.`);
      $(body, '[data-k=osprog]').style.width = Math.min(100, (G.osProgress(s) / need) * 100).toFixed(1) + '%';
    } else {
      setText($(body, '[data-k=ostext]'), 'Thanks for using ByteTime OS.');
      $(body, '[data-k=osprog]').style.width = '100%';
    }
    $(body, '[data-k=osupgrade]').disabled = !G.canOsUpgrade(s);
    $(body, '[data-k=os]').classList.toggle('ready', G.canOsUpgrade(s));
    this.updateChallenges(body, s, gain);
  },
  // Challenge installs, from ByteTime OS Fudge. Before that a single line says when they open.
  updateChallenges(body, s, gain) {
    const open = G.challengesUnlocked(s);
    $(body, '[data-k=chal]').hidden = !open;
    const lock = $(body, '[data-k=challock]');
    lock.hidden = open || s.osVersion < 1;
    if (!open) {
      setText(lock, `Challenge installs open at ByteTime OS ${OS_VERSIONS[CHALLENGES.unlockOs]}.`);
      return;
    }
    const run = G.challengeProgress(s);
    $(body, '[data-k=chalrun]').hidden = !run;
    if (run) {
      setText($(body, '[data-k=chalname]'), `Running: ${run.def.name}`);
      const time = run.timeLeft != null ? ` ${formatCountdown(run.timeLeft)} left.` : '';
      setText($(body, '[data-k=chaltext]'), `${run.def.rule} Firmware this install: ${run.have} of ${run.goal}.${time} Reward: ${run.def.rewardText}.`);
      $(body, '[data-k=chalfill]').style.width = Math.min(100, (run.have / Math.max(1, run.goal)) * 100).toFixed(1) + '%';
    }
    const sig = [s.challenge.done.join(), s.challenge.active, s.challenge.goal, gain >= 1, s.firmwareTotal + gain].join('|');
    if (sig === this.chalSig) return;
    this.chalSig = sig;
    $(body, '[data-k=challist]').innerHTML = CHALLENGES.list.map((c) => {
      const done = s.challenge.done.includes(c.id);
      const active = s.challenge.active === c.id;
      // The running one shows the goal it started with; the others what a start now would ask.
      const goal = active ? s.challenge.goal : G.challengeGoalPreview(s, c);
      const btn = done ? '<span class="fw-maxed">Done</span>'
        : active ? '<span class="fw-chal-tag">Running</span>'
        : `<button class="btn" data-chal="${c.id}"${gain < 1 ? ' disabled title="Needs at least +1 Firmware from this install to reinstall"' : ''}>Start...</button>`;
      return `<div class="fw-item${done ? ' done' : ''}">
        <div class="fw-item-main"><div class="fw-item-name">${esc(c.name)} <span class="fw-level">${esc(c.rewardText)}</span></div>
        <div class="fw-item-desc">${esc(c.rule)} Goal: ${done ? 'met' : `${goal} Firmware in that install`}${c.timeSec ? `, within ${c.timeSec / 60} minutes` : ''}.</div></div>
        ${btn}
      </div>`;
    }).join('');
  },
};

// ---------------------------------------------------------------- Achievements
const achievements = {
  id: 'achievements',
  title: 'Achievements',
  width: 620,
  height: 500,
  cat: 'all',
  selected: null,
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-achievements');
    this.sig = '';
    body.innerHTML = `
      <div class="ach-head">
        <div class="ach-head-icon">${ICONS.achievements}</div>
        <div class="ach-head-main"><div class="ach-head-title" data-k="count"></div>
          <div class="muted" data-k="bonus"></div>
          <div class="fw-progress ach-progress"><div class="fw-progress-fill" data-k="prog"></div></div></div>
      </div>
      <div class="ach-cats" data-k="cats">
        <button class="ach-cat" data-cat="all">All</button>
        ${Object.entries(ACHIEVEMENT_CATEGORIES).map(([id, label]) => `<button class="ach-cat" data-cat="${id}">${esc(label)}</button>`).join('')}
      </div>
      <div class="ach-detail" data-k="detail"><span class="muted">Click a badge to see how to earn it.</span></div>
      <div class="ach-grid" data-k="grid"></div>`;
    $(body, '[data-k=cats]').addEventListener('click', (e) => {
      const c = e.target.closest('[data-cat]');
      if (!c) return;
      this.cat = c.dataset.cat;
      this.sig = '';
      this.update(body, ctx);
    });
    $(body, '[data-k=grid]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ach]');
      if (!b) return;
      this.selected = b.dataset.ach;
      this.sig = '';
      this.update(body, ctx);
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    const sig = s.achievements.length + '|' + this.cat + '|' + this.selected;
    if (sig === this.sig) return;
    this.sig = sig;
    const have = new Map(s.achievements.map((a) => [a.id, a.at]));
    setText($(body, '[data-k=count]'), `${have.size} of ${ACHIEVEMENTS.length} unlocked`);
    setText($(body, '[data-k=bonus]'), `Each achievement makes every program 1% faster. Current bonus: +${have.size}%.`);
    $(body, '[data-k=prog]').style.width = ((have.size / Math.max(1, ACHIEVEMENTS.length)) * 100).toFixed(1) + '%';
    body.querySelectorAll('.ach-cat').forEach((b) => b.classList.toggle('active', b.dataset.cat === this.cat));
    const list = ACHIEVEMENTS.filter((a) => this.cat === 'all' || a.cat === this.cat);
    $(body, '[data-k=grid]').innerHTML = list
      .map((a) => {
        const got = have.has(a.id);
        const secret = a.hidden && !got;
        return `<button class="ach-badge${got ? ' got' : ''}${a.id === this.selected ? ' selected' : ''}" data-ach="${a.id}" title="${esc(secret ? 'Secret achievement' : a.name)}">
          <span class="ach-badge-icon">${badgeIcon(a.cat, got, a.hidden)}</span>
          <span class="ach-badge-name">${esc(secret ? '???' : a.name)}</span></button>`;
      })
      .join('');
    const a = ACHIEVEMENTS.find((x) => x.id === this.selected);
    if (a) {
      const got = have.has(a.id);
      const secret = a.hidden && !got;
      $(body, '[data-k=detail]').innerHTML = `<span class="ach-detail-icon">${badgeIcon(a.cat, got, a.hidden)}</span>
        <div><b>${esc(secret ? 'Secret achievement' : a.name)}</b> <span class="muted">(${esc(ACHIEVEMENT_CATEGORIES[a.cat] || '')})</span><br>
        ${esc(secret ? 'Keep playing to find out.' : a.desc)}
        ${got ? `<br><span class="ach-got">Unlocked ${new Date(have.get(a.id)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>` : ''}</div>`;
    }
  },
};

export const EXTRA_APPS = { recycle, defrag, firmware, achievements };
