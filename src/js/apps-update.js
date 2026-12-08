// ByteTime Update: three small goals a day (game.js dailyRefresh / dailyGoals / claimDaily).
// Finishing all three installs the update: programs x3 for 10 minutes and a wallpaper piece.
import { DAILY } from './data.js';
import * as G from './game.js';
import { ICONS } from './icons.js';
import { formatDuration } from './format.js';
import { $, esc, setText } from './apps.js';

// Which icon each kind of goal shows.
const GOAL_ICON = {
  clicks: 'processor', bytes: 'processor', programs: 'store', upgrades: 'control', junk: 'recycle', packets: 'packet',
  defragRuns: 'defrag', defragBest: 'defrag', sorterCorrect: 'sorter', sorterRuns: 'sorter',
};
// The seven mosaic colors, one per piece (the same bands as the Update Mosaic wallpaper).
const PIECES = ['#f08c2a', '#e2b13c', '#c86a3a', '#e98aa8', '#5fc3b0', '#8a7ad8', '#3a8fd0'];

function untilMidnight(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(0, (next - now) / 1000);
}

const update = {
  id: 'update',
  title: 'ByteTime Update',
  width: 520,
  height: 460,
  sig: '',
  mount(body, ctx) {
    body.classList.add('app-update');
    this.sig = '';
    ctx.shell.dailyCheck?.();
    body.innerHTML = `
      <div class="panel-head"><div class="panel-head-icon">${ICONS.update}</div>
        <div><div class="panel-head-title">Today's system update</div>
        <div class="panel-head-sub">Three small goals a day. Optional, and nothing is lost if you skip a day.</div></div></div>
      <div class="list upd-goals" data-k="goals"></div>
      <div class="upd-reward">
        <div data-k="reward"></div>
        <div class="upd-pieces" data-k="pieces" aria-label="Wallpaper pieces">${PIECES.map((c) => `<i style="--c:${c}"></i>`).join('')}</div>
      </div>
      <div class="upd-foot">
        <span>Streak: <b data-k="streak"></b></span>
        <span class="muted" data-k="next"></span>
        <button class="btn default" data-k="claim">Install update</button>
      </div>`;
    $(body, '[data-k=claim]').addEventListener('click', () => ctx.shell.claimDaily());
  },
  update(body, ctx) {
    const s = ctx.state;
    const goals = G.dailyGoals(s);
    const sig = JSON.stringify(goals.map((g) => [g.id, g.have, g.target])) + s.daily.claimed;
    if (sig !== this.sig) {
      this.sig = sig;
      $(body, '[data-k=goals]').innerHTML = goals.length
        ? goals.map((g) => `
          <div class="row upd-goal${g.done ? ' done' : ''}" data-goal="${g.id}">
            <div class="row-icon">${ICONS[GOAL_ICON[g.id]] || ICONS.update}</div>
            <div class="row-main"><div class="row-title">${esc(g.text)}</div>
              <div class="upd-bar"><i style="width:${((g.have / g.target) * 100).toFixed(1)}%"></i></div>
              <div class="row-desc">${g.done ? 'Done' : `${g.have.toLocaleString('en-US')} / ${g.target.toLocaleString('en-US')}`}</div></div>
          </div>`).join('')
        : '<div class="empty">Checking for updates...</div>';
    }
    const d = s.daily;
    const ready = G.dailyComplete(s);
    setText($(body, '[data-k=reward]'), d.claimed
      ? `Installed. ${d.pieces >= DAILY.pieces ? 'The Update Mosaic wallpaper is complete.' : `Wallpaper piece ${d.pieces} of ${DAILY.pieces} collected.`} New goals tomorrow.`
      : `Finish all three to install: programs x${DAILY.mult} for ${DAILY.seconds / 60} minutes and wallpaper piece ${Math.min(DAILY.pieces, d.pieces + 1)} of ${DAILY.pieces}.`);
    body.querySelectorAll('.upd-pieces i').forEach((el, i) => el.classList.toggle('got', i < d.pieces));
    const streak = G.dailyStreak(s, G.dayKey());
    setText($(body, '[data-k=streak]'), `${streak} day${streak === 1 ? '' : 's'}`);
    setText($(body, '[data-k=next]'), `New goals in ${formatDuration(untilMidnight())}`);
    const btn = $(body, '[data-k=claim]');
    btn.disabled = d.claimed || !ready;
    setText(btn, d.claimed ? 'Installed' : 'Install update');
  },
};

export const UPDATE_APPS = { update };
