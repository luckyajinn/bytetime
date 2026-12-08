// Task Manager: what is running now, and graphs and records built from the save.
// Processes: each program's count, output and share, plus live totals (every frame).
// Performance: Bytes/s over play time from state.history (log scale).
// Installs: Bytes processed per finished install from state.installLog (log scale).
// Records: best values and all-time totals.
// Hall of Fame: personal bests for the three boards in data.js LEADERBOARDS. The On Steam part
// (friends, nearby ranks, top 10) shows only when the Steam host reports leaderboard support,
// which the current Steam library does not have (owner: personal bests only for now).
// Charts are inline SVG drawn here. They redraw at most once a second, and only
// while their tab is showing, so update() stays cheap.
import { OS_VERSIONS, PROGRAMS, FIRMWARE_BONUS_EACH, LEADERBOARDS } from './data.js';
import * as G from './game.js';
import { formatBytes, formatRate, formatDuration, formatCountdown, formatNumber, formatMult } from './format.js';

// Click output below this is hidden (it would print as 0 B/s).
const CLICK_SHOWN = 0.05;
import { ICONS } from './icons.js';
import { $, esc, setText } from './apps.js';

const TABS = [
  { id: 'processes', label: 'Processes', icon: 'taskmgr' },
  { id: 'output', label: 'Performance', icon: 'chart' },
  { id: 'installs', label: 'Installs', icon: 'disk' },
  { id: 'records', label: 'Records', icon: 'achievements' },
  { id: 'fame', label: 'Hall of Fame', icon: 'user' },
];

// Hall of Fame: how each board is explained, and the Steam views.
const FAME_NOTES = {
  sorter: 'Your best Packet Sorter score in one run. Higher is better.',
  defrag: 'The most blocks you have cleared in one Defrag run. Higher is better.',
  kulfi: 'Play time from your first boot to reaching Kulfi, across reinstalls. Lower is better.',
};
const FAME_SCOPES = [
  { id: 'friends', label: 'Friends' },
  { id: 'around', label: 'Around you' },
  { id: 'global', label: 'Top 10' },
];
const FAME_CACHE_MS = 60000;
const FAME_REASONS = {
  offline: 'Steam is not running, so only your own bests show. Start the game from Steam to see other players.',
  unsupported: 'This build cannot read Steam leaderboards yet. Your bests are saved and will be sent once it can.',
  error: 'Steam did not answer. Try again in a minute.',
  invalid: 'This board is not set up on Steam yet.',
};

const RANGES = [
  { sec: 600, label: 'Last 10 min' },
  { sec: 3600, label: 'Last hour' },
  { sec: 86400, label: 'Last 24 h' },
];

// Samples are one minute apart. A longer jump means samples are missing, so the line breaks there.
const GAP_SEC = 180;
const REDRAW_MS = 1000;

// ---------------------------------------------------------------- small helpers
const num = (v) => (Number.isFinite(v) ? v : 0);

function shortDuration(sec) {
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

// Axis labels: clean round values, so "32.0 KB" reads as "32 KB".
function tickText(v) {
  const s = v < 1 ? +v.toPrecision(2) + ' B' : formatBytes(v);
  return s.replace(/\.0+(?=[ e])/, '');
}

function multText(m) {
  if (!Number.isFinite(m)) return 'x' + formatNumber(m);
  return m < 1000 ? 'x' + m.toFixed(2) : 'x' + formatNumber(m);
}

function dateText(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function osName(i) {
  return OS_VERSIONS[Math.max(0, Math.min(OS_VERSIONS.length - 1, i | 0))];
}

// Log scale in powers of two, so ticks land on 1 KB, 1 MB and so on when the range is wide.
const BIT_STEPS = [1, 2, 5, 10, 20, 30, 50, 100, 200, 500];
const MIN_BITS = -4;
function logScale(values, maxTicks, padBottom) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v > 0 && Number.isFinite(v)) {
      const l = Math.log2(v);
      if (l < lo) lo = l;
      if (l > hi) hi = l;
    }
  }
  if (lo === Infinity) return null;
  // Below 1/16 B the axis would only show noise, so smaller values sit on the bottom edge.
  lo = Math.max(lo, MIN_BITS);
  hi = Math.max(hi, lo);
  const step = BIT_STEPS.find((st) => Math.ceil(hi / st) - Math.floor(lo / st) <= maxTicks) || 1000;
  let a = Math.floor(lo / step) * step;
  if (padBottom && a >= lo) a -= step;
  a = Math.max(a, MIN_BITS);
  let b = Math.ceil(hi / step) * step;
  if (b <= a) b = a + step;
  const ticks = [];
  for (let k = Math.ceil(a / step) * step; k <= b + 1e-9; k += step) ticks.push(k);
  return { a, b, ticks };
}

function plotWidthFor(ticks) {
  const longest = Math.max(...ticks.map((k) => tickText(Math.pow(2, k)).length + 2));
  return Math.max(42, longest * 6 + 10);
}

// Bar with 4px rounded top corners and a square base.
function barPath(x, y, w, base) {
  const r = Math.min(4, w / 2, Math.max(0, base - y));
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z`;
}

const f1 = (v) => Math.round(v * 10) / 10;

// ---------------------------------------------------------------- the app
const taskmgr = {
  id: 'taskmgr',
  title: 'Task Manager',
  width: 620,
  height: 480,
  tab: 'processes',
  range: 3600,
  board: 'sorter',
  scope: 'friends',
  mount(body, ctx) {
    body.classList.add('app-taskmgr');
    this.ctx = ctx;
    this.body = body;
    this.last = 0;
    this.dirty = true;
    this.installSig = '';
    this.outGeo = null;
    this.barGeo = null;
    this.hover = null;
    this.fame = {}; // Steam entries by 'board|scope': { at, ok, entries, reason, loading }
    this.fameSig = '';
    this.lbOn = false;
    const host = typeof window !== 'undefined' ? window.bytetimeHost : null;
    host?.steamStatus?.().then((st) => {
      this.lbOn = !!(st && st.enabled && st.leaderboards);
      if (this.body && this.tab === 'fame') this.redraw();
    }, () => {});
    body.innerHTML = `
      <div class="set-tabs" role="tablist">${TABS.map(
        (t) => `<button class="set-tab" role="tab" data-tab="${t.id}"><span class="set-tab-icon">${ICONS[t.icon]}</span>${t.label}</button>`
      ).join('')}</div>
      <div class="pm-page pm-processes" data-page="processes" role="tabpanel">
        <table class="tm-table">
          <thead><tr><th>Program</th><th>Count</th><th>Output</th><th>Share</th></tr></thead>
          <tbody>${PROGRAMS.map(
            (p) => `<tr data-id="${p.id}"><td>${esc(p.name)}</td><td data-k="n"></td><td data-k="r"></td>
              <td><div class="bar"><div class="bar-fill" data-k="bar"></div></div></td></tr>`
          ).join('')}
            <tr data-id="clicks" class="tm-clicks"><td>PROCESS (your clicks)</td><td data-k="n"></td><td data-k="r"></td>
              <td><div class="bar"><div class="bar-fill" data-k="bar"></div></div></td></tr></tbody>
        </table>
        <div class="section-label">Totals</div>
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
        </div>
      </div>
      <div class="pm-page pm-output" data-page="output" role="tabpanel" hidden>
        <div class="pm-toolbar">
          <div class="seg pm-ranges" data-k="ranges">${RANGES.map(
            (r) => `<button class="seg-btn" data-range="${r.sec}">${r.label}</button>`
          ).join('')}</div>
          <span class="toolbar-spacer"></span>
          <div class="pm-led" title="Current output"><span class="pm-led-label">NOW</span><span class="pm-led-value" data-k="led">0 B/s</span></div>
        </div>
        <div class="pm-screen pm-chart" data-k="outChart" aria-label="Output over play time"></div>
        <div class="pm-caption" data-k="outCaption"></div>
        <div class="pm-facts">
          <div><span>Current output</span><b data-k="curRate"></b></div>
          <div><span>Best output</span><b data-k="bestRate"></b></div>
          <div class="pm-facts-wide"><span>Active boosts</span><b data-k="boosts"></b></div>
        </div>
      </div>
      <div class="pm-page pm-installs" data-page="installs" role="tabpanel" hidden>
        <div class="pm-legend" data-k="instLegend">
          <span><i class="pm-swatch pm-sw-reinstall"></i>Reinstall</span>
          <span><i class="pm-swatch pm-sw-os"></i>OS Upgrade</span>
          <span class="toolbar-spacer"></span>
          <span class="muted" data-k="instNote"></span>
        </div>
        <div class="pm-screen pm-chart pm-bars" data-k="instChart" aria-label="Bytes processed per install"></div>
        <div class="section-label">Last 10 installs</div>
        <div data-k="instTable"></div>
      </div>
      <div class="pm-page pm-records" data-page="records" role="tabpanel" hidden>
        <fieldset><legend>Records</legend><div class="pm-kv" data-k="recBest"></div></fieldset>
        <fieldset><legend>Totals</legend><div class="pm-kv" data-k="recTotals"></div></fieldset>
        <fieldset><legend>Multipliers</legend><div class="pm-kv" data-k="recMult"></div></fieldset>
      </div>
      <div class="pm-page pm-fame" data-page="fame" role="tabpanel" hidden>
        <div class="pm-toolbar">
          <div class="seg" data-k="fameBoards">${LEADERBOARDS.map(
            (b) => `<button class="seg-btn" data-board="${b.id}">${esc(b.name)}</button>`
          ).join('')}</div>
        </div>
        <fieldset><legend>Your best</legend>
          <div class="fame-best" data-k="fameBest"></div>
          <div class="pm-caption" data-k="fameNote"></div>
        </fieldset>
        <fieldset data-k="fameSteam" hidden><legend>On Steam</legend>
          <div class="pm-toolbar">
            <div class="seg" data-k="fameScopes">${FAME_SCOPES.map(
              (c) => `<button class="seg-btn" data-scope="${c.id}">${c.label}</button>`
            ).join('')}</div>
            <span class="toolbar-spacer"></span>
            <button class="btn" data-k="fameRefresh">Refresh</button>
          </div>
          <div data-k="fameList"></div>
        </fieldset>
      </div>
      </div>`;
    this.buildRecords(body);

    $(body, '.set-tabs').addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) this.show(t.dataset.tab);
    });
    $(body, '[data-k=ranges]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-range]');
      if (!b) return;
      this.range = Number(b.dataset.range);
      this.markRanges();
      this.redraw();
    });
    $(body, '[data-k=fameBoards]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-board]');
      if (!b) return;
      this.board = b.dataset.board;
      this.redraw();
    });
    $(body, '[data-k=fameScopes]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-scope]');
      if (!b) return;
      this.scope = b.dataset.scope;
      this.redraw();
    });
    $(body, '[data-k=fameRefresh]').addEventListener('click', () => {
      this.fame = {};
      this.redraw();
    });

    this.tip = document.createElement('div');
    this.tip.className = 'tooltip pm-tip';
    this.tip.hidden = true;
    document.body.appendChild(this.tip);

    const out = $(body, '[data-k=outChart]');
    out.addEventListener('pointermove', (e) => {
      this.hover = { chart: 'out', x: e.clientX, y: e.clientY };
      this.hoverOutput();
    });
    out.addEventListener('pointerleave', () => this.clearHover());
    const inst = $(body, '[data-k=instChart]');
    inst.addEventListener('pointermove', (e) => {
      this.hover = { chart: 'inst', x: e.clientX, y: e.clientY };
      this.hoverBars();
    });
    inst.addEventListener('pointerleave', () => this.clearHover());

    if (typeof ResizeObserver !== 'undefined') {
      this.resizer = new ResizeObserver(() => {
        this.dirty = true;
        this.installSig = '';
      });
      this.resizer.observe(out);
      this.resizer.observe(inst);
    }
    this.markRanges();
    this.show(this.tab);
  },
  unmount() {
    this.tip?.remove();
    this.tip = null;
    this.resizer?.disconnect();
    this.resizer = null;
    this.body = null;
  },
  show(tabId) {
    if (!TABS.some((t) => t.id === tabId)) tabId = 'processes';
    this.tab = tabId;
    const body = this.body;
    body.querySelectorAll('.set-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tabId));
    body.querySelectorAll('.pm-page').forEach((p) => (p.hidden = p.dataset.page !== tabId));
    this.clearHover();
    this.installSig = '';
    this.redraw();
  },
  markRanges() {
    this.body.querySelectorAll('[data-range]').forEach((b) => b.classList.toggle('active', Number(b.dataset.range) === this.range));
  },
  redraw() {
    this.last = performance.now();
    this.dirty = false;
    const s = this.ctx.state;
    setText($(this.body, '[data-k=led]'), formatRate(G.totalRate(s) + G.clickRate(s)));
    if (this.tab === 'processes') this.renderProcesses(s);
    else if (this.tab === 'output') this.renderOutput(s);
    else if (this.tab === 'installs') this.renderInstalls(s);
    else if (this.tab === 'records') this.renderRecords(s);
    else if (this.tab === 'fame') this.renderFame(s);
  },
  update(body, ctx) {
    this.ctx = ctx;
    // The process list is cheap and should feel live; charts redraw once a second.
    if (this.tab === 'processes') return this.renderProcesses(ctx.state);
    if (!this.dirty && performance.now() - this.last < REDRAW_MS) return;
    this.redraw();
  },

  // ---------------------------------------------------------------- Processes tab
  renderProcesses(s) {
    const body = this.body;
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
    crow.hidden = !(click >= CLICK_SHOWN);
    setText($(crow, '[data-k=n]'), '');
    setText($(crow, '[data-k=r]'), formatRate(click));
    $(crow, '[data-k=bar]').style.width = ((click / total) * 100).toFixed(1) + '%';
    setText($(body, '[data-k=rate]'), click >= CLICK_SHOWN ? `${formatRate(G.totalRate(s) + click)} (${formatRate(click)} from clicks)` : formatRate(G.totalRate(s)));
    setText($(body, '[data-k=power]'), formatBytes(G.clickPower(s)));
    setText($(body, '[data-k=clicks]'), formatNumber(s.clicks));
    setText($(body, '[data-k=life]'), formatBytes(s.lifetime));
    setText($(body, '[data-k=total]'), formatBytes(s.totalLifetime));
    setText($(body, '[data-k=time]'), formatDuration(s.playTime));
    setText($(body, '[data-k=os]'), `ByteTime OS ${osName(s.osVersion)} (x${formatMult(G.osMultiplier(s))})`);
    setText($(body, '[data-k=fw]'), `x${formatMult(G.firmwareMultiplier(s))}`);
    setText($(body, '[data-k=reinstalls]'), String(s.reinstalls));
    setText($(body, '[data-k=ach]'), `${s.achievements.length} (+${s.achievements.length}%)`);
  },

  // ---------------------------------------------------------------- tooltip
  showTip(value, detail, cx, cy) {
    const tip = this.tip;
    if (!tip) return;
    tip.replaceChildren();
    const b = document.createElement('b');
    b.textContent = value;
    tip.appendChild(b);
    for (const line of detail) {
      const d = document.createElement('div');
      d.textContent = line;
      tip.appendChild(d);
    }
    tip.hidden = false;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    let x = cx + 14;
    let y = cy + 16;
    if (x + w > innerWidth - 4) x = cx - w - 10;
    if (y + h > innerHeight - 4) y = cy - h - 10;
    tip.style.left = Math.max(2, x) + 'px';
    tip.style.top = Math.max(2, y) + 'px';
  },
  clearHover() {
    this.hover = null;
    if (this.tip) this.tip.hidden = true;
    const body = this.body;
    if (!body) return;
    const cross = $(body, '[data-k=outChart] .pm-cross');
    if (cross) cross.setAttribute('visibility', 'hidden');
    body.querySelectorAll('.pm-bar.hot').forEach((n) => n.classList.remove('hot'));
  },
  // Pointer position in the SVG's own pixel units (the window can be scaled).
  localPoint(svg, cx, cy) {
    const r = svg.getBoundingClientRect();
    const w = Number(svg.getAttribute('width')) || r.width;
    const h = Number(svg.getAttribute('height')) || r.height;
    return { x: ((cx - r.left) * w) / (r.width || 1), y: ((cy - r.top) * h) / (r.height || 1) };
  },

  // ---------------------------------------------------------------- Output tab
  outputPoints(s) {
    const nowP = num(s.playTime);
    const from = nowP - this.range;
    const pts = [];
    for (const h of s.history) {
      if (!h || !Number.isFinite(h.p) || h.p < from || h.p > nowP + 1 || !Number.isFinite(h.r)) continue;
      // r is programs plus manual clicking (c, in samples saved since clicks were tracked).
      const c = Number.isFinite(h.c) ? Math.max(0, h.c) : 0;
      pts.push({ p: h.p, r: Math.max(0, h.r) + c, c, t: h.t });
    }
    const rate = G.totalRate(s);
    const click = G.clickRate(s);
    if (Number.isFinite(rate)) pts.push({ p: nowP, r: Math.max(0, rate) + click, c: click, t: Date.now(), now: true });
    return pts;
  },
  renderOutput(s) {
    const body = this.body;
    const rate = G.totalRate(s);
    const click = G.clickRate(s);
    setText($(body, '[data-k=curRate]'), click >= CLICK_SHOWN ? `${formatRate(rate + click)} (${formatRate(click)} from clicks)` : formatRate(rate));
    setText($(body, '[data-k=bestRate]'), formatRate(Math.max(num(s.stats.bestRate), rate + click)));
    setText($(body, '[data-k=boosts]'), boostsText(s));

    const box = $(body, '[data-k=outChart]');
    const W = Math.floor(box.clientWidth);
    const H = Math.floor(box.clientHeight);
    if (!W || !H) return;
    const pts = this.outputPoints(s);
    const caption = $(body, '[data-k=outCaption]');
    const scale = pts.length >= 2 ? logScale(pts.map((p) => p.r), 5, false) : null;
    if (!scale) {
      this.outGeo = null;
      const msg = pts.length < 2
        ? 'Collecting data. A sample is taken once every minute of play.'
        : 'No output yet. Buy a program in the Program Store to start the graph.';
      if (box.dataset.empty !== msg) {
        box.innerHTML = `<div class="pm-empty">${esc(msg)}</div>`;
        box.dataset.empty = msg;
      }
      setText(caption, 'Bytes per second, log scale, over play time.');
      return;
    }
    delete box.dataset.empty;

    const x1 = pts[pts.length - 1].p;
    const x0 = Math.min(pts[0].p, x1 - 60);
    const ml = plotWidthFor(scale.ticks);
    const mr = 14;
    const mt = 10;
    const mb = 22;
    const pw = W - ml - mr;
    const ph = H - mt - mb;
    const base = mt + ph;
    const px = (p) => ml + ((p - x0) / (x1 - x0)) * pw;
    const py = (v) => (v > 0 ? Math.max(mt, Math.min(base, mt + ((scale.b - Math.log2(v)) / (scale.b - scale.a)) * ph)) : base);
    for (const p of pts) {
      p.x = px(p.p);
      p.y = py(p.r);
    }

    let grid = '';
    let labels = '';
    for (const k of scale.ticks) {
      const y = f1(py(Math.pow(2, k)));
      grid += `<line x1="${ml}" x2="${ml + pw}" y1="${y}" y2="${y}"/>`;
      labels += `<text x="${ml - 6}" y="${y + 3.5}" text-anchor="end">${esc(tickText(Math.pow(2, k)))}/s</text>`;
    }
    // Time ticks count back from now.
    const span = x1 - x0;
    const steps = [60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 14400, 21600, 43200];
    const maxX = Math.max(2, Math.floor(pw / 72));
    const tstep = steps.find((st) => span / st <= maxX) || 86400;
    for (let ago = 0; ago <= span + 0.5; ago += tstep) {
      const x = f1(px(x1 - ago));
      grid += `<line x1="${x}" x2="${x}" y1="${mt}" y2="${base}"/>`;
      const anchor = ago === 0 ? 'end' : x - ml < 24 ? 'start' : 'middle';
      labels += `<text x="${ago === 0 ? x + 4 : x}" y="${base + 15}" text-anchor="${anchor}">${ago === 0 ? 'now' : shortDuration(ago) + ' ago'}</text>`;
    }

    // Line and wash, broken where samples are missing.
    let line = '';
    let area = '';
    let segStart = 0;
    const flush = (i0, i1) => {
      if (i1 < i0) return;
      let d = '';
      for (let i = i0; i <= i1; i++) d += (i === i0 ? 'M' : 'L') + f1(pts[i].x) + ' ' + f1(pts[i].y);
      line += d;
      area += d + `L${f1(pts[i1].x)} ${base}L${f1(pts[i0].x)} ${base}Z`;
    };
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].p - pts[i - 1].p > GAP_SEC) {
        flush(segStart, i - 1);
        segStart = i;
      }
    }
    flush(segStart, pts.length - 1);
    const end = pts[pts.length - 1];

    box.innerHTML = `<svg class="pm-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"
        aria-label="Output in Bytes per second over the ${esc(RANGES.find((r) => r.sec === this.range)?.label.toLowerCase() || '')} of play">
      <g class="pm-grid">${grid}</g>
      <rect class="pm-axis" x="${ml}" y="${mt}" width="${pw}" height="${ph}"/>
      <path class="pm-area" d="${area}"/>
      <path class="pm-line" d="${line}"/>
      <circle class="pm-end" cx="${f1(end.x)}" cy="${f1(end.y)}" r="4"/>
      <g class="pm-labels">${labels}</g>
      <g class="pm-cross" visibility="hidden">
        <line class="pm-cross-line" x1="0" x2="0" y1="${mt}" y2="${base}"/>
        <circle class="pm-cross-dot" cx="0" cy="0" r="4"/>
      </g>
      <rect class="pm-hit" x="${ml}" y="0" width="${pw}" height="${H}"/>
    </svg>`;
    this.outGeo = { pts, ml, pw };
    const first = pts[0];
    setText(caption, `Bytes per second, log scale. ${pts.length} points from ${formatDuration(first.p)} to ${formatDuration(end.p)} of play time.`);
    if (this.hover?.chart === 'out') this.hoverOutput();
  },
  hoverOutput() {
    const geo = this.outGeo;
    const svg = this.body && $(this.body, '[data-k=outChart] svg');
    if (!geo || !svg || !this.hover) return;
    const { x } = this.localPoint(svg, this.hover.x, this.hover.y);
    if (x < geo.ml - 8 || x > geo.ml + geo.pw + 8) {
      this.clearHover();
      return;
    }
    // Nearest sample by x (points are sorted by play time).
    const pts = geo.pts;
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].x < x) lo = mid;
      else hi = mid;
    }
    const p = Math.abs(pts[lo].x - x) <= Math.abs(pts[hi].x - x) ? pts[lo] : pts[hi];
    const cross = $(svg, '.pm-cross');
    cross.setAttribute('visibility', 'visible');
    const ln = $(cross, '.pm-cross-line');
    ln.setAttribute('x1', f1(p.x));
    ln.setAttribute('x2', f1(p.x));
    const dot = $(cross, '.pm-cross-dot');
    dot.setAttribute('cx', f1(p.x));
    dot.setAttribute('cy', f1(p.y));
    const when = p.now ? 'Now' : `At ${formatDuration(p.p)} of play`;
    const split = p.c > 0 ? [`Programs ${formatRate(p.r - p.c)}, clicking ${formatRate(p.c)}`] : [];
    this.showTip(formatRate(p.r), [when + (p.now ? '' : ', ' + dateText(p.t)), ...split], this.hover.x, this.hover.y);
  },

  // ---------------------------------------------------------------- Installs tab
  renderInstalls(s) {
    const body = this.body;
    const box = $(body, '[data-k=instChart]');
    const log = s.installLog.filter((e) => e && typeof e === 'object');
    const W = Math.floor(box.clientWidth);
    const H = Math.floor(box.clientHeight);
    const lastAt = log.length ? log[log.length - 1].at : 0;
    const sig = `${log.length}|${lastAt}|${W}x${H}`;
    if (sig === this.installSig) return;
    this.installSig = sig;

    const legend = $(body, '[data-k=instLegend]');
    const table = $(body, '[data-k=instTable]');
    const label = $(body, '.pm-installs .section-label');
    if (!log.length) {
      this.barGeo = null;
      legend.hidden = true;
      label.hidden = true;
      table.innerHTML = '';
      box.innerHTML = '<div class="pm-empty">No finished installs yet. Every reinstall and OS Upgrade adds a bar here.</div>';
      return;
    }
    legend.hidden = false;
    label.hidden = false;

    // Table: newest first.
    const rows = log.slice(-10).reverse().map((e, i) => {
      const n = log.length - i;
      const os = e.kind === 'os';
      return `<tr><td>${n}</td>
        <td><i class="pm-swatch ${os ? 'pm-sw-os' : 'pm-sw-reinstall'}"></i>${os ? 'OS Upgrade' : 'Reinstall'}</td>
        <td>${esc(osName(e.os))}${os ? ` <span class="muted">to ${esc(osName(e.os + 1))}</span>` : ''}</td>
        <td>${formatDuration(num(e.seconds))}</td>
        <td>${formatBytes(num(e.lifetime))}</td>
        <td>${os ? '<span class="muted">none</span>' : formatNumber(num(e.firmware))}</td></tr>`;
    });
    table.innerHTML = `<table class="tm-table pm-table">
      <thead><tr><th>#</th><th>Type</th><th>Version</th><th>Duration</th><th>Processed</th><th>Firmware</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table>`;

    if (!W || !H) return;
    const scale = logScale(log.map((e) => num(e.lifetime)), 4, true) || { a: 0, b: 10, ticks: [0, 10] };
    const ml = plotWidthFor(scale.ticks);
    const mr = 10;
    const mt = 10;
    const mb = 34;
    const pw = W - ml - mr;
    const ph = H - mt - mb;
    const base = mt + ph;
    const maxBars = Math.max(4, Math.floor(pw / 9));
    const shown = log.slice(-maxBars);
    const offset = log.length - shown.length;
    setText($(body, '[data-k=instNote]'), shown.length < log.length ? `Last ${shown.length} of ${log.length} installs` : `${log.length} install${log.length === 1 ? '' : 's'}`);
    const slot = pw / Math.max(shown.length, 6);
    const bw = Math.max(2, Math.min(24, slot - 2));
    const py = (v) => (v > 0 ? Math.max(mt, Math.min(base, mt + ((scale.b - Math.log2(v)) / (scale.b - scale.a)) * ph)) : base);

    let grid = '';
    let labels = '';
    for (const k of scale.ticks) {
      const y = f1(py(Math.pow(2, k)));
      grid += `<line x1="${ml}" x2="${ml + pw}" y1="${y}" y2="${y}"/>`;
      labels += `<text x="${ml - 6}" y="${y + 3.5}" text-anchor="end">${esc(tickText(Math.pow(2, k)))}</text>`;
    }
    let bars = '';
    let hits = '';
    let names = '';
    let lastRight = -Infinity;
    const geo = [];
    shown.forEach((e, i) => {
      const cx = ml + slot * (i + 0.5);
      const x = f1(cx - bw / 2);
      const y = f1(Math.min(base - 2, py(num(e.lifetime))));
      const os = e.kind === 'os';
      bars += `<path class="pm-bar ${os ? 'pm-bar-os' : 'pm-bar-reinstall'}" data-i="${i}" d="${barPath(x, y, f1(bw), base)}"/>`;
      hits += `<rect class="pm-hit" data-i="${i}" x="${f1(ml + slot * i)}" y="${mt}" width="${f1(slot)}" height="${ph + 14}"/>`;
      geo.push({ e, n: offset + i + 1 });
      if (os) {
        const text = 'to ' + osName(e.os + 1);
        const half = text.length * 2.9;
        const left = Math.max(ml + half, Math.min(ml + pw - half, cx));
        if (left - half > lastRight + 4) {
          names += `<text x="${f1(left)}" y="${base + 13}" text-anchor="middle">${esc(text)}</text>`;
          lastRight = left + half;
        }
      }
    });
    const firstN = offset + 1;
    const lastN = log.length;
    labels += `<text class="pm-dim" x="${ml}" y="${base + 27}" text-anchor="start">#${firstN}${firstN === 1 ? ' (first)' : ''}</text>`;
    if (lastN !== firstN) labels += `<text class="pm-dim" x="${ml + pw}" y="${base + 27}" text-anchor="end">#${lastN} (latest)</text>`;

    box.innerHTML = `<svg class="pm-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bytes processed in each install, log scale">
      <g class="pm-grid">${grid}</g>
      <g>${bars}</g>
      <line class="pm-base" x1="${ml}" x2="${ml + pw}" y1="${base}" y2="${base}"/>
      <g class="pm-labels">${labels}${names}</g>
      <g>${hits}</g>
    </svg>`;
    this.barGeo = geo;
    if (this.hover?.chart === 'inst') this.hoverBars();
  },
  hoverBars() {
    const body = this.body;
    if (!body || !this.barGeo || !this.hover) return;
    const el = document.elementFromPoint(this.hover.x, this.hover.y);
    const hit = el && el.closest && el.closest('[data-k=instChart] .pm-hit');
    body.querySelectorAll('.pm-bar.hot').forEach((n) => n.classList.remove('hot'));
    if (!hit) {
      if (this.tip) this.tip.hidden = true;
      return;
    }
    const i = Number(hit.dataset.i);
    const g = this.barGeo[i];
    if (!g) return;
    $(body, `.pm-bar[data-i="${i}"]`)?.classList.add('hot');
    const e = g.e;
    const os = e.kind === 'os';
    const lines = [
      os ? `Install ${g.n}: OS Upgrade from ${osName(e.os)} to ${osName(e.os + 1)}` : `Install ${g.n}: Reinstall on ${osName(e.os)}`,
      `Lasted ${formatDuration(num(e.seconds))}` + (os ? '' : `, earned ${formatNumber(num(e.firmware))} Firmware`),
    ];
    if (e.at) lines.push('Finished ' + dateText(e.at));
    this.showTip(formatBytes(num(e.lifetime)) + ' processed', lines, this.hover.x, this.hover.y);
  },

  // ---------------------------------------------------------------- Records tab
  buildRecords(body) {
    const row = (k, label) => `<div><span>${label}</span><b data-r="${k}"></b></div>`;
    $(body, '[data-k=recBest]').innerHTML = [
      row('bestRate', 'Best output'),
      row('fastest', 'Fastest reinstall'),
      row('biggestEvent', 'Biggest event reward'),
      row('bestLifetime', 'Most in one install'),
      row('bestDefrag', 'Best defrag run'),
      row('clickPower', 'Click power now'),
    ].join('');
    $(body, '[data-k=recTotals]').innerHTML = [
      row('total', 'Processed all time'),
      row('eventBytes', 'Bytes from events'),
      row('packets', 'Lucky Packets claimed'),
      row('popups', 'Pop-ups claimed'),
      row('clicks', 'Clicks'),
      row('clickBytes', 'Bytes from clicks'),
      row('junk', 'Junk files deleted'),
      row('defragRuns', 'Defrag runs'),
      row('achievements', 'Achievements'),
      row('playTime', 'Play time'),
      row('reinstalls', 'Reinstalls'),
      row('osUpgrades', 'OS Upgrades'),
    ].join('');
    $(body, '[data-k=recMult]').innerHTML = [
      row('perm', 'Program multiplier'),
      row('fwMult', 'From Firmware'),
      row('ocMult', 'From Overclock'),
      row('osMult', 'From OS version'),
      row('achMult', 'From achievements'),
      row('chalMult', 'From challenges'),
      row('liveMult', 'Boosts right now'),
    ].join('');
  },
  renderRecords(s) {
    const st = s.stats || {};
    const set = (k, v) => setText($(this.body, `[data-r=${k}]`), v);
    const rate = G.totalRate(s);
    const bestInstall = Math.max(num(st.bestLifetime), num(s.lifetime), ...s.installLog.map((e) => num(e && e.lifetime)));
    set('bestRate', formatRate(Math.max(num(st.bestRate), rate + G.clickRate(s))));
    set('fastest', st.fastestReinstall ? formatDuration(st.fastestReinstall) : 'None yet');
    set('biggestEvent', st.biggestEvent ? formatBytes(st.biggestEvent) : 'None yet');
    set('bestLifetime', bestInstall ? formatBytes(bestInstall) : 'None yet');
    set('bestDefrag', st.bestDefrag ? `${formatNumber(st.bestDefrag)} blocks` : 'None yet');
    set('clickPower', formatBytes(G.clickPower(s)));
    set('total', formatBytes(num(s.totalLifetime)));
    set('eventBytes', formatBytes(num(st.eventBytes)));
    set('packets', formatNumber(num(st.packets)));
    set('popups', formatNumber(num(st.popups)));
    set('clicks', formatNumber(num(s.clicks)));
    set('clickBytes', formatBytes(num(st.clickBytes)));
    set('junk', formatNumber(num(st.junkDeleted)));
    set('defragRuns', formatNumber(num(st.defragRuns)));
    set('achievements', formatNumber(s.achievements.length));
    set('playTime', formatDuration(num(s.playTime)));
    set('reinstalls', formatNumber(num(s.reinstalls)));
    set('osUpgrades', `${formatNumber(num(s.osUpgrades))} (now ${osName(s.osVersion)})`);
    const oc = G.fwLevel(s, 'overclock');
    set('perm', multText(G.permanentMultiplier(s)));
    set('fwMult', `${multText(1 + FIRMWARE_BONUS_EACH * num(s.firmwareTotal))} (${formatNumber(num(s.firmwareTotal))} Firmware)`);
    set('ocMult', `${multText(Math.pow(1.5, oc))} (level ${oc})`);
    set('osMult', `${multText(G.osMultiplier(s))} (${osName(s.osVersion)})`);
    set('achMult', `${multText(G.achievementMultiplier(s))} (${s.achievements.length})`);
    set('chalMult', `${multText(G.challengeBonus(s, 'global'))} (clicks ${multText(G.challengeBonus(s, 'click'))})`);
    set('liveMult', multText(G.defragBoost(s) * G.buffMultiplier(s, 'rate')));
  },
};

// ---------------------------------------------------------------- Hall of Fame tab
// Kept outside the object so tests can check the wording without a DOM.
export function fameValue(board, value) {
  if (!(value > 0)) return board.low ? 'Not reached yet' : 'None yet';
  if (board.unit === 'time') return formatDuration(value);
  return `${formatNumber(value)} ${board.unit}`;
}

Object.assign(taskmgr, {
  renderFame(s) {
    const body = this.body;
    const boards = G.hallOfFame(s);
    const b = boards.find((x) => x.id === this.board) || boards[0];
    this.board = b.id;
    body.querySelectorAll('[data-board]').forEach((el) => el.classList.toggle('active', el.dataset.board === b.id));
    body.querySelectorAll('[data-scope]').forEach((el) => el.classList.toggle('active', el.dataset.scope === this.scope));
    setText($(body, '[data-k=fameBest]'), fameValue(b, b.value));
    setText($(body, '[data-k=fameNote]'), FAME_NOTES[b.id] || '');

    const host = typeof window !== 'undefined' ? window.bytetimeHost : null;
    $(body, '[data-k=fameSteam]').hidden = !this.lbOn;
    if (!this.lbOn) return;
    const key = `${b.id}|${this.scope}`;
    let view = this.fame[key];
    if (!host || !host.steamLbEntries) {
      view = { ok: false, reason: 'offline' };
    } else if (!view || (!view.loading && performance.now() - view.at > FAME_CACHE_MS)) {
      view = this.fame[key] = { loading: true, at: performance.now(), entries: [] };
      host.steamLbEntries(b.id, this.scope).then(
        (r) => {
          this.fame[key] = { at: performance.now(), ok: !!(r && r.ok), entries: (r && r.entries) || [], reason: (r && r.reason) || '' };
          if (this.body && this.tab === 'fame') this.redraw();
        },
        () => {
          this.fame[key] = { at: performance.now(), ok: false, entries: [], reason: 'error' };
          if (this.body && this.tab === 'fame') this.redraw();
        }
      );
    }
    const sig = key + JSON.stringify(view);
    if (sig === this.fameSig) return;
    this.fameSig = sig;
    const list = $(body, '[data-k=fameList]');
    if (view.loading) list.innerHTML = '<div class="empty">Asking Steam...</div>';
    else if (!view.ok) list.innerHTML = `<div class="empty">${esc(FAME_REASONS[view.reason] || FAME_REASONS.error)}</div>`;
    else if (!view.entries.length) {
      list.innerHTML = `<div class="empty">${this.scope === 'friends' ? 'None of your Steam friends have a score here yet.' : 'No scores on this board yet.'}</div>`;
    } else {
      list.innerHTML = `<table class="tm-table fame-table"><thead><tr><th>Rank</th><th>Player</th><th>${b.unit === 'time' ? 'Time' : 'Score'}</th></tr></thead><tbody>${view.entries
        .map((e) => `<tr${e.me ? ' class="me"' : ''}><td>${formatNumber(e.rank)}</td><td>${esc(e.name)}</td><td>${esc(fameValue(b, e.score))}</td></tr>`)
        .join('')}</tbody></table>`;
    }
  },
});

function boostsText(s) {
  const parts = [];
  for (const b of s.buffs || []) {
    if (!(b.left > 0)) continue;
    parts.push(`${G.buffLabel(b).replace(': output', '')} x${formatMult(b.mult)} for ${formatCountdown(b.left)}`);
  }
  if (s.defrag && s.defrag.boostLeft > 0) parts.push(`Defrag x${num(s.defrag.boost).toFixed(2)} for ${formatCountdown(s.defrag.boostLeft)}`);
  return parts.length ? parts.join(', ') : 'None right now';
}

export const STATS_APPS = { taskmgr };
