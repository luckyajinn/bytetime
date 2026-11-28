// Desktop apps. Each app has mount(body, ctx) to build its DOM once and
// update(body, ctx) to refresh numbers about ten times a second.
import { PROGRAMS, UPGRADES, MAILS, OS_VERSIONS } from './data.js';
import * as G from './game.js';
import { formatBytes, formatRate, formatNumber, formatDuration } from './format.js';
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
  x: 110,
  y: 24,
  mount(body, ctx) {
    body.classList.add('app-processor');
    body.innerHTML = `
      <div class="proc-readout">
        <div class="proc-bytes" data-k="bytes">0 B</div>
        <div class="proc-rate" data-k="rate">0 B/s</div>
      </div>
      <div class="proc-stage">
        <button class="proc-button" data-k="process" aria-label="Process data">
          <span class="proc-chip">${ICONS.processor}</span>
          <span class="proc-label">PROCESS</span>
        </button>
      </div>
      <div class="proc-boost" data-k="boost" hidden></div>
      <div class="proc-footer">Each click: <b data-k="power">1 B</b></div>`;
    const btn = $(body, '[data-k=process]');
    btn.addEventListener('click', (e) => {
      const gain = ctx.act.click();
      play('click');
      popText(body, e, '+' + formatBytes(gain));
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    setText($(body, '[data-k=bytes]'), formatBytes(s.bytes));
    setText($(body, '[data-k=rate]'), formatRate(G.totalRate(s)));
    setText($(body, '[data-k=power]'), formatBytes(G.clickPower(s)));
    const boost = $(body, '[data-k=boost]');
    boost.hidden = s.defrag.boostLeft <= 0;
    if (!boost.hidden) setText(boost, `Defrag boost x${s.defrag.boost.toFixed(2)} for ${formatDuration(s.defrag.boostLeft)}`);
  },
};

// ---------------------------------------------------------------- Program Store
function programVisible(state, i) {
  const p = PROGRAMS[i];
  return i === 0 || state.programs[p.id] > 0 || state.lifetime >= p.baseCost * 0.4 || state.programs[PROGRAMS[i - 1].id] > 0;
}

const store = {
  id: 'store',
  title: 'Program Store',
  width: 470,
  height: 470,
  x: 510,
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
      if (ctx.act.buyProgram(b.closest('.program').dataset.id, this.buyCount)) play('buy');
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
      <div class="section-label">Available</div>
      <div class="upgrade-grid" data-k="avail"></div>
      <div class="section-label">Installed <span data-k="count"></span></div>
      <div class="installed" data-k="owned"></div>`;
    this.sig = '';
    $(body, '[data-k=avail]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-buy]');
      if (b && ctx.act.buyUpgrade(b.dataset.buy)) play('upgrade');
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
            <button class="btn" data-buy="${u.id}">${formatBytes(u.cost)}</button>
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
    body.querySelectorAll('[data-buy]').forEach((b) => {
      const u = UPGRADES.find((x) => x.id === b.dataset.buy);
      b.disabled = s.bytes < u.cost;
    });
  },
};

// ---------------------------------------------------------------- Mail
const mail = {
  id: 'mail',
  title: 'Mail',
  width: 560,
  height: 380,
  selected: null,
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-mail');
    body.innerHTML = `
      <div class="mail-list" data-k="list"></div>
      <div class="mail-view" data-k="view"><div class="empty">Select a message.</div></div>`;
    this.sig = '';
    $(body, '[data-k=list]').addEventListener('click', (e) => {
      const item = e.target.closest('.mail-item');
      if (!item) return;
      this.selected = item.dataset.id;
      ctx.shell.markMailRead(this.selected);
      this.sig = '';
      this.update(body, ctx);
    });
  },
  update(body, ctx) {
    const s = ctx.state;
    const sig = s.mail.map((m) => m.id + (m.read ? 1 : 0)).join() + '|' + this.selected;
    if (sig === this.sig) return;
    this.sig = sig;
    const items = [...s.mail].reverse();
    $(body, '[data-k=list]').innerHTML = items.length
      ? items
          .map((m) => {
            const def = MAILS.find((x) => x.id === m.id);
            return `<div class="mail-item${m.read ? '' : ' unread'}${m.id === this.selected ? ' selected' : ''}" data-id="${m.id}">
              <div class="mail-from">${esc(def.from)}</div><div class="mail-subject">${esc(def.subject)}</div></div>`;
          })
          .join('')
      : '<div class="empty">Inbox is empty.</div>';
    const def = MAILS.find((x) => x.id === this.selected);
    if (def) {
      $(body, '[data-k=view]').innerHTML = `
        <div class="mail-head"><div class="mail-head-subject">${esc(def.subject)}</div>
        <div class="mail-head-from">From: ${esc(def.from)}</div></div>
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
        ).join('')}</tbody>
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
        <div><span>OS version</span><b data-k="os"></b></div>
      </div>`;
  },
  update(body, ctx) {
    const s = ctx.state;
    const total = G.totalRate(s) || 1;
    PROGRAMS.forEach((p) => {
      const row = $(body, `tr[data-id=${p.id}]`);
      const r = G.programRate(s, p.id);
      row.hidden = s.programs[p.id] === 0;
      setText($(row, '[data-k=n]'), String(s.programs[p.id]));
      setText($(row, '[data-k=r]'), formatRate(r));
      $(row, '[data-k=bar]').style.width = ((r / total) * 100).toFixed(1) + '%';
    });
    setText($(body, '[data-k=rate]'), formatRate(G.totalRate(s)));
    setText($(body, '[data-k=power]'), formatBytes(G.clickPower(s)));
    setText($(body, '[data-k=clicks]'), formatNumber(s.clicks));
    setText($(body, '[data-k=life]'), formatBytes(s.lifetime));
    setText($(body, '[data-k=total]'), formatBytes(s.totalLifetime));
    setText($(body, '[data-k=time]'), formatDuration(s.playTime));
    setText($(body, '[data-k=os]'), `ByteTime OS ${OS_VERSIONS[s.osVersion]}`);
    setText($(body, '[data-k=fw]'), `x${G.permanentMultiplier(s).toFixed(2)}`);
    setText($(body, '[data-k=reinstalls]'), String(s.reinstalls));
  },
};

export const CORE_APPS = { processor, store, control, mail, taskmgr };
