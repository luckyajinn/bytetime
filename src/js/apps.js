// Desktop apps. Each app has mount(body, ctx) to build its DOM once and
// update(body, ctx) to refresh numbers about ten times a second.
import { PROGRAMS, UPGRADES, OS_VERSIONS, FRESH } from './data.js';
import { mailDef, isAchievementMail } from './achv.js';
import * as G from './game.js';
import { formatBytes, formatRate, formatNumber, formatDuration, formatMult } from './format.js';
import { ICONS, programIcon } from './icons.js';
import { prefs } from './prefs.js';
import { play } from './sound.js';

export const $ = (root, sel) => root.querySelector(sel);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Only touch the DOM when a value actually changed.
export function setText(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

// Floating "+X" text where the player clicked.
export function popText(body, e, text) {
  if (!prefs.graphics.clickPopups || !prefs.graphics.animations) return;
  const pop = document.createElement('span');
  pop.className = 'proc-pop';
  pop.textContent = text;
  const r = body.getBoundingClientRect();
  const zoom = r.width / body.offsetWidth || 1;
  const x = ((e.clientX || r.left + r.width / 2) - r.left) / zoom;
  const y = ((e.clientY || r.top + r.height / 2) - r.top) / zoom + body.scrollTop;
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  body.appendChild(pop);
  setTimeout(() => pop.remove(), 900);
}

// ---------------------------------------------------------------- Byte Processor
const processor = {
  id: 'processor',
  title: 'Byte Processor',
  width: 380,
  height: 400,
  x: 210,
  y: 24,
  mount(body, ctx) {
    body.classList.add('app-processor');
    body.innerHTML = `
      <div class="proc-readout">
        <div class="proc-bytes" data-k="bytes">0 B</div>
        <div class="proc-rate" data-k="rate">0 B/s</div>
      </div>
      <div class="proc-stage">
        <div class="proc-board">
          <svg class="proc-traces" viewBox="0 0 340 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M94 50H62L46 34H22M94 82H34M94 114H58L42 130H22M94 146H74L56 164H30"/>
              <path d="M246 50h32l16-16h24M246 82h60M246 114h36l16 16h20M246 146h20l18 18h26"/>
              <path d="M138 32V20H100L84 4V-30M170 32V-30M202 32V20h38l16-16V-30"/>
              <path d="M154 164v60M186 164v60"/>
            </g>
            <g fill="currentColor">
              <circle cx="22" cy="34" r="3.5"/><circle cx="34" cy="82" r="3.5"/><circle cx="22" cy="130" r="3.5"/><circle cx="30" cy="164" r="3.5"/>
              <circle cx="318" cy="34" r="3.5"/><circle cx="306" cy="82" r="3.5"/><circle cx="318" cy="130" r="3.5"/><circle cx="310" cy="164" r="3.5"/>
            </g>
          </svg>
          <button class="proc-button" data-k="process" aria-label="Process data">
            <span class="proc-cap">
              <span class="proc-chip">01</span>
              <span class="proc-label">PROCESS</span>
            </span>
          </button>
          <div class="proc-bits" data-k="bits" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
      <div class="proc-boost" data-k="boost" hidden></div>
      <div class="proc-goal" data-k="goal"><span data-k="goaltext"></span><div class="proc-goal-bar"><div class="proc-goal-fill" data-k="goalfill"></div></div>
        <div class="proc-goal-then" data-k="goalthen" hidden></div></div>
      <div class="proc-footer">Each click: <b data-k="power">1 B</b></div>`;
    const btn = $(body, '[data-k=process]');
    // Holding Enter or Space must not act as a free auto-clicker: key repeats are ignored.
    btn.addEventListener('keydown', (e) => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    });
    const bits = [...$(body, '[data-k=bits]').children];
    let count = 0;
    btn.addEventListener('click', (e) => {
      const gain = ctx.act.click();
      play('click');
      popText(body, e, '+' + formatBytes(gain));
      // Cosmetic: the eight lamps count clicks in binary (eight bits, one byte).
      // They follow the real click count, so the byte carries on across sessions.
      count = ctx.state.clicks & 255;
      bits.forEach((b, i) => b.classList.toggle('on', !!(count & (128 >> i))));
      if (count === 0) {
        // Every 256th click fills the byte: a short chase and a chime.
        play('byte');
        const strip = $(body, '[data-k=bits]');
        strip.classList.remove('full');
        void strip.offsetWidth;
        strip.classList.add('full');
        popText(body, e, 'Byte complete!');
        if (ctx.state.clicks === 256) ctx.shell.notify('Byte complete', 'You lit all eight lamps: 256 clicks, one full byte. They start over now.');
      }
      // Restart the short "hit" animation so every click (mouse, key or controller) shows.
      btn.classList.remove('hit');
      void btn.offsetWidth;
      btn.classList.add('hit');
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    setText($(body, '[data-k=bytes]'), formatBytes(s.bytes));
    setText($(body, '[data-k=rate]'), formatRate(G.totalRate(s)));
    setText($(body, '[data-k=power]'), formatBytes(G.clickPower(s)));
    const goal = G.nextGoal(s);
    setText($(body, '[data-k=goaltext]'), goal.at ? `${goal.text} at ${formatBytes(goal.at)}` : goal.text);
    const bar = $(body, '[data-k=goalfill]');
    bar.parentElement.hidden = goal.progress == null;
    if (goal.progress != null) bar.style.width = (goal.progress * 100).toFixed(1) + '%';
    // After the first reinstall the next OS version is always in view as the bigger goal.
    const then = $(body, '[data-k=goalthen]');
    const showThen = s.firmwareTotal > 0 && s.osVersion < OS_VERSIONS.length - 1 && !G.canOsUpgrade(s);
    then.hidden = !showThen;
    if (showThen) setText(then, `Then: ByteTime OS ${OS_VERSIONS[s.osVersion + 1]} at ${G.osUpgradeCost(s)} Firmware (${G.osProgress(s)} so far)`);
    const boost = $(body, '[data-k=boost]');
    const parts = [];
    if (s.defrag.boostLeft > 0) parts.push(`Defrag x${s.defrag.boost.toFixed(2)} (${formatDuration(s.defrag.boostLeft)})`);
    for (const b of s.buffs) parts.push(`${b.kind === 'rate' ? 'Output' : 'Clicks'} x${b.mult} (${formatDuration(b.left)})`);
    const fm = G.freshMultiplier(s);
    if (fm > 1) {
      // Shown plainly, with no countdown: it is a welcome gift, not a timer to beat.
      const t = s.playTime - (s.installStart || 0);
      parts.unshift(t < FRESH.fullSec ? `New mouse: clicks x${formatMult(fm)} for your first 10 minutes of play`
        : `New mouse: clicks x${fm.toFixed(2)}, easing back to x1 by minute 15`);
    }
    boost.hidden = parts.length === 0;
    if (!boost.hidden) setText(boost, parts.join('  |  '));
  },
};

// ---------------------------------------------------------------- Program Store
function programVisible(state, i) {
  const p = PROGRAMS[i];
  if (!G.programAvailable(state, p.id)) return false;
  // A new version's programs show as soon as that version is reached.
  if (p.os && p.os === state.osVersion) return true;
  return i === 0 || state.programs[p.id] > 0 || state.lifetime >= p.baseCost * 0.4 || state.programs[PROGRAMS[i - 1].id] > 0;
}

const store = {
  id: 'store',
  title: 'Program Store',
  width: 470,
  height: 470,
  x: 610,
  y: 24,
  buyCount: 1,
  mount(body, ctx) {
    this.buyCount = 1;
    body.classList.add('app-store');
    body.innerHTML = `
      <div class="toolbar">
        <span class="toolbar-label">Buy:</span>
        <div class="seg" data-k="seg">
          <button class="seg-btn active" data-n="1">x1</button>
          <button class="seg-btn" data-n="10">x10</button>
          <button class="seg-btn bulk" data-n="100">x100</button>
          <button class="seg-btn bulk" data-n="max">Max</button>
        </div>
        <span class="toolbar-spacer"></span>
        <span class="toolbar-bytes" data-k="bytes"></span>
      </div>
      <div class="list" data-k="list">
        ${PROGRAMS.map(
          (p, i) => `
          <div class="row program" data-id="${p.id}">
            <div class="row-icon">${programIcon(i)}</div>
            <div class="row-main">
              <div class="row-title"><span class="pname">${esc(p.name)}</span> <span class="owned" data-k="owned"></span></div>
              <div class="row-desc">${esc(p.desc)}</div>
              <div class="row-meta" data-k="meta"></div>
            </div>
            <button class="btn buy" data-k="buy"></button>
          </div>`
        ).join('')}
        <div class="row locked" data-k="locked"><div class="row-icon">${ICONS.lock}</div>
          <div class="row-main"><div class="row-title">???</div><div class="row-desc">Process more data to discover new programs.</div></div></div>
      </div>`;
    $(body, '[data-k=seg]').addEventListener('click', (e) => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      this.buyCount = b.dataset.n === 'max' ? 'max' : Number(b.dataset.n);
      body.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      this.update(body, ctx);
    });
    $(body, '[data-k=list]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-k=buy]');
      if (!b) return;
      const id = b.closest('.program').dataset.id;
      const had = ctx.state.programs[id] || 0;
      if (!ctx.act.buyProgram(id, this.buyCount)) return;
      if (had) {
        play('buy');
        return;
      }
      // The first copy of a program gets its own little moment.
      play({ mediaplayer: 'jingle', webcrawler: 'modem' }[id] || 'firstcopy');
      const row = b.closest('.program');
      row.classList.remove('first-buy');
      void row.offsetWidth;
      row.classList.add('first-buy');
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    setText($(body, '[data-k=bytes]'), formatBytes(s.bytes));
    const bulk = G.fwLevel(s, 'bulk_buy') > 0;
    body.querySelectorAll('.seg-btn.bulk').forEach((b) => (b.hidden = !bulk));
    if (!bulk && (this.buyCount === 100 || this.buyCount === 'max')) {
      this.buyCount = 1;
      body.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x.dataset.n === '1'));
    }
    let hidden = 0;
    PROGRAMS.forEach((p, i) => {
      const row = $(body, `.program[data-id=${p.id}]`);
      const show = programVisible(s, i);
      row.hidden = !show;
      if (!show) {
        hidden++;
        return;
      }
      const n = this.buyCount === 'max' ? Math.max(1, G.maxAffordable(s, p.id)) : this.buyCount;
      const cost = G.programCost(s, p.id, n);
      const each = p.rate * G.programMultiplier(s, p.id);
      setText($(row, '[data-k=owned]'), s.programs[p.id] ? `x${s.programs[p.id]}` : '');
      setText($(row, '[data-k=meta]'), `${formatRate(each)} each, ${formatRate(G.programRate(s, p.id))} total`);
      const buy = $(row, '[data-k=buy]');
      setText(buy, `Buy ${n > 1 ? n + ' ' : ''}(${formatBytes(cost)})`);
      buy.disabled = s.bytes < cost;
    });
    $(body, '[data-k=locked]').hidden = hidden === 0;
  },
};

// ---------------------------------------------------------------- Control Center
const control = {
  id: 'control',
  title: 'Control Center',
  width: 460,
  height: 420,
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-control');
    body.innerHTML = `
      <div class="panel-head">
        <div class="panel-head-icon">${ICONS.control}</div>
        <div><div class="panel-head-title">System Upgrades</div>
        <div class="panel-head-sub">Tune your machine. Upgrades last until the next reinstall.</div></div>
      </div>
      <div class="section-label section-label-row">Available <button class="btn small-btn" data-k="buyall" title="Buys every upgrade you can afford, cheapest first">Buy All</button></div>
      <div class="upgrade-grid" data-k="avail"></div>
      <div class="section-label">Installed <span data-k="count"></span></div>
      <div class="installed" data-k="owned"></div>`;
    this.sig = '';
    $(body, '[data-k=avail]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-buy]');
      if (b && ctx.act.buyUpgrade(b.dataset.buy)) play('upgrade');
    });
    // Cheapest first, until nothing else is affordable.
    $(body, '[data-k=buyall]').addEventListener('click', () => {
      let bought = 0;
      for (const u of G.visibleUpgrades(ctx.state).sort((a, b) => a.cost - b.cost)) {
        if (ctx.state.bytes >= u.cost && ctx.act.buyUpgrade(u.id)) bought++;
      }
      if (bought) play('upgrade');
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    const avail = G.visibleUpgrades(s).sort((a, b) => a.cost - b.cost);
    const sig = avail.map((u) => u.id).join() + '|' + s.upgrades.join();
    if (sig !== this.sig) {
      this.sig = sig;
      $(body, '[data-k=avail]').innerHTML = avail.length
        ? avail
            .map(
              (u) => `
          <div class="upgrade" data-id="${u.id}">
            <div class="upgrade-icon">${u.icon !== undefined ? programIcon(u.icon) : ICONS.processor}</div>
            <div class="upgrade-main"><div class="upgrade-name">${esc(u.name)}</div><div class="upgrade-desc">${esc(u.desc)}</div></div>
            <button class="btn" data-buy="${u.id}">Buy (${formatBytes(u.cost)})</button>
          </div>`
            )
            .join('')
        : '<div class="empty">No upgrades right now. Keep processing.</div>';
      const owned = UPGRADES.filter((u) => s.upgrades.includes(u.id));
      $(body, '[data-k=owned]').innerHTML = owned.length
        ? owned.map((u) => `<span class="chip" title="${esc(u.desc)}">${esc(u.name)}</span>`).join('')
        : '<div class="empty">Nothing installed yet.</div>';
      setText($(body, '[data-k=count]'), `(${owned.length})`);
    }
    $(body, '[data-k=buyall]').disabled = !avail.some((u) => s.bytes >= u.cost);
    body.querySelectorAll('[data-buy]').forEach((b) => {
      const u = UPGRADES.find((x) => x.id === b.dataset.buy);
      b.disabled = s.bytes < u.cost;
    });
  },
};

// ---------------------------------------------------------------- Mail
const MAIL_FOLDERS = { inbox: 'Inbox', achievements: 'Achievements' };

function fmtDate(at) {
  if (!at) return '';
  const d = new Date(at);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

const mail = {
  id: 'mail',
  title: 'Mail',
  width: 640,
  height: 420,
  selected: null,
  folder: 'inbox',
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-mail');
    body.innerHTML = `
      <div class="mail-folders" data-k="folders">
        ${Object.entries(MAIL_FOLDERS).map(([id, label]) => `<button class="mail-folder" data-folder="${id}">${label} <span class="mail-folder-count" data-count="${id}"></span></button>`).join('')}
        <span class="toolbar-spacer"></span>
        <button class="btn small-btn" data-k="readall">Mark all read</button>
      </div>
      <div class="mail-main">
        <div class="mail-list" data-k="list"></div>
        <div class="mail-view" data-k="view"><div class="empty">Select a message.</div></div>
      </div>`;
    this.sig = '';
    $(body, '[data-k=folders]').addEventListener('click', (e) => {
      const f = e.target.closest('[data-folder]');
      if (f) {
        this.folder = f.dataset.folder;
        this.sig = '';
        this.update(body, ctx);
      }
      if (e.target.closest('[data-k=readall]')) ctx.shell.markAllMailRead(this.folder);
    });
    $(body, '[data-k=list]').addEventListener('click', (e) => {
      const item = e.target.closest('.mail-item');
      if (!item) return;
      this.open(body, ctx, item.dataset.id);
    });
  },
  // Opens a message (also used by notifications that link to a mail).
  open(body, ctx, id) {
    this.selected = id;
    this.folder = isAchievementMail(id) ? 'achievements' : 'inbox';
    ctx.shell.markMailRead(id);
    this.sig = '';
    if (body) this.update(body, ctx);
  },
  update(body, ctx) {
    const s = ctx.state;
    const sig = s.mail.length + ':' + s.mail.filter((m) => m.read).length + '|' + this.selected + '|' + this.folder;
    if (sig === this.sig) return;
    this.sig = sig;
    body.querySelectorAll('.mail-folder').forEach((b) => b.classList.toggle('active', b.dataset.folder === this.folder));
    for (const id of Object.keys(MAIL_FOLDERS)) {
      const n = s.mail.filter((m) => !m.read && (id === 'achievements') === isAchievementMail(m.id)).length;
      setText($(body, `[data-count=${id}]`), n ? `(${n})` : '');
    }
    const items = s.mail.filter((m) => (this.folder === 'achievements') === isAchievementMail(m.id)).reverse();
    $(body, '[data-k=list]').innerHTML = items.length
      ? items
          .map((m) => {
            const def = mailDef(m.id);
            if (!def) return '';
            return `<div class="mail-item${m.read ? '' : ' unread'}${m.id === this.selected ? ' selected' : ''}" data-id="${esc(m.id)}">
              <div class="mail-from">${esc(def.from)}</div><div class="mail-subject">${esc(def.subject)}</div></div>`;
          })
          .join('')
      : `<div class="empty">No messages in ${MAIL_FOLDERS[this.folder]}.</div>`;
    const entry = s.mail.find((m) => m.id === this.selected);
    const def = entry && mailDef(entry.id);
    if (def) {
      const badge = def.achievement
        ? `<div class="mail-ach"><span class="mail-ach-icon">${ICONS.achievements}</span><div><b>Achievement unlocked: ${esc(def.achievement.name)}</b><br><span class="muted">${esc(def.achievement.desc)}</span></div></div>`
        : '';
      $(body, '[data-k=view]').innerHTML = `
        <div class="mail-head"><div class="mail-head-subject">${esc(def.subject)}</div>
        <div class="mail-head-from">From: ${esc(def.from)} <span class="mail-date">${fmtDate(entry.at)}</span></div></div>
        ${badge}
        <div class="mail-body">${def.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`;
    }
  },
};

// ---------------------------------------------------------------- Task Manager
const taskmgr = {
  id: 'taskmgr',
  title: 'Task Manager',
  width: 480,
  height: 440,
  mount(body) {
    body.classList.add('app-taskmgr');
    body.innerHTML = `
      <div class="section-label">Processes</div>
      <table class="tm-table">
        <thead><tr><th>Program</th><th>Count</th><th>Output</th><th>Share</th></tr></thead>
        <tbody>${PROGRAMS.map(
          (p) => `<tr data-id="${p.id}"><td>${esc(p.name)}</td><td data-k="n"></td><td data-k="r"></td>
            <td><div class="bar"><div class="bar-fill" data-k="bar"></div></div></td></tr>`
        ).join('')}
          <tr data-id="clicks" class="tm-clicks"><td>PROCESS (your clicks)</td><td data-k="n"></td><td data-k="r"></td>
            <td><div class="bar"><div class="bar-fill" data-k="bar"></div></div></td></tr></tbody>
      </table>
      <div class="section-label">Performance</div>
      <div class="tm-stats">
        <div><span>Total output</span><b data-k="rate"></b></div>
        <div><span>Click power</span><b data-k="power"></b></div>
        <div><span>Clicks (all time)</span><b data-k="clicks"></b></div>
        <div><span>Processed this install</span><b data-k="life"></b></div>
        <div><span>Processed all time</span><b data-k="total"></b></div>
        <div><span>Uptime</span><b data-k="time"></b></div>
        <div><span>Firmware bonus</span><b data-k="fw"></b></div>
        <div><span>Reinstalls</span><b data-k="reinstalls"></b></div>
        <div><span>Achievements</span><b data-k="ach"></b></div>
        <div><span>OS version</span><b data-k="os"></b></div>
      </div>`;
  },
  update(body, ctx) {
    const s = ctx.state;
    const click = G.clickRate(s);
    const total = G.totalRate(s) + click || 1;
    PROGRAMS.forEach((p) => {
      const row = $(body, `tr[data-id=${p.id}]`);
      const r = G.programRate(s, p.id);
      row.hidden = s.programs[p.id] === 0;
      setText($(row, '[data-k=n]'), String(s.programs[p.id]));
      setText($(row, '[data-k=r]'), formatRate(r));
      $(row, '[data-k=bar]').style.width = ((r / total) * 100).toFixed(1) + '%';
    });
    // Manual clicking, averaged over the last few seconds; hidden when you are not clicking.
    const crow = $(body, 'tr[data-id=clicks]');
    crow.hidden = !(click > 0.01);
    setText($(crow, '[data-k=n]'), '');
    setText($(crow, '[data-k=r]'), formatRate(click));
    $(crow, '[data-k=bar]').style.width = ((click / total) * 100).toFixed(1) + '%';
    setText($(body, '[data-k=rate]'), click > 0.01 ? `${formatRate(G.totalRate(s) + click)} (${formatRate(click)} from clicks)` : formatRate(G.totalRate(s)));
    setText($(body, '[data-k=power]'), formatBytes(G.clickPower(s)));
    setText($(body, '[data-k=clicks]'), formatNumber(s.clicks));
    setText($(body, '[data-k=life]'), formatBytes(s.lifetime));
    setText($(body, '[data-k=total]'), formatBytes(s.totalLifetime));
    setText($(body, '[data-k=time]'), formatDuration(s.playTime));
    setText($(body, '[data-k=os]'), `ByteTime OS ${OS_VERSIONS[s.osVersion]} (x${formatMult(G.osMultiplier(s))})`);
    setText($(body, '[data-k=fw]'), `x${formatMult(G.firmwareMultiplier(s))}`);
    setText($(body, '[data-k=reinstalls]'), String(s.reinstalls));
    setText($(body, '[data-k=ach]'), `${s.achievements.length} (+${s.achievements.length}%)`);
  },
};

export const CORE_APPS = { processor, store, control, mail, taskmgr };
