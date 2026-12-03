// Settings app with tabs: Display, Graphics, Sound, Gameplay, Account.
// Device options live in prefs.js; the user name and autosave live in the game save.
import { prefs, setPref, resetPrefs, RESOLUTIONS, UI_SCALES, QUALITIES, UI_FPS, TEXT_SIZES, isDesktopApp } from './prefs.js';
import { exportString, importString, storageKind } from './save.js';
import { ICONS } from './icons.js';
import { play } from './sound.js';
import { $, esc, setText } from './apps.js';
import { VERSION } from './version.js';
import { recentErrors } from './errorlog.js';
import { OS_VERSIONS } from './data.js';
import { formatBytes, formatDuration } from './format.js';
import { cosmeticsGridHtml, handleCosmeticClick } from './setup.js';

const opts = (list, fmt = (x) => x) => Object.fromEntries(list.map((x) => [String(x), fmt(x)]));

export const SETTINGS_TABS = [
  { id: 'display', label: 'Display', icon: 'display', fields: [
    { group: 'display', key: 'mode', label: 'Window mode', type: 'select',
      options: { windowed: 'Windowed', fullscreen: 'Full screen' }, hint: 'F11 also switches.' },
    { group: 'display', key: 'resolution', label: 'Resolution', type: 'select', options: opts(RESOLUTIONS, (r) => r.replace('x', ' x ')),
      desktopOnly: true, hint: 'Window size in windowed mode. A size larger than your screen is shrunk to fit.' },
    { group: 'display', key: 'uiScale', label: 'UI scale', type: 'select', options: opts(UI_SCALES, (n) => n + '%'), num: true,
      desktopOnly: true, hint: 'Makes text and windows bigger or smaller.' },
  ] },
  { id: 'graphics', label: 'Graphics', icon: 'graphics', fields: [
    { group: 'graphics', key: 'quality', label: 'Texture quality', type: 'select', options: QUALITIES,
      hint: 'Low drops gradients, shadows and wallpaper detail for slower PCs.' },
    { group: 'graphics', key: 'animations', label: 'Animations', type: 'check', hint: 'Window, icon and tray animations.' },
    { group: 'graphics', key: 'clickPopups', label: 'Floating numbers on click', type: 'check' },
    { group: 'graphics', key: 'uiFps', label: 'Number refresh rate', type: 'select', options: opts(UI_FPS, (n) => n + ' per second'), num: true,
      hint: 'Lower values use less CPU. The game itself runs at full speed either way.' },
  ] },
  { id: 'sound', label: 'Sound', icon: 'sound', fields: [
    { group: 'sound', key: 'master', label: 'Master volume', type: 'range' },
    { group: 'sound', key: 'effects', label: 'Effects volume', type: 'range' },
    { group: 'sound', key: 'music', label: 'Music volume', type: 'range' },
    { group: 'sound', key: 'ambience', label: 'PC ambience volume', type: 'range', hint: 'Fan hum and drive clicks. They get busier as your output grows.' },
    { group: 'sound', key: 'musicStyle', label: 'Music style', type: 'select',
      options: { auto: 'Follows the OS version', console8: '8-bit console', handheld: 'Handheld', bit16: '16-bit', original: 'Original' },
      hint: 'The same songs on a different sound chip, and sound effects to match. By default the chip upgrades with each OS version.' },
    { group: 'sound', key: 'musicOn', label: 'Play music', type: 'check' },
    { group: 'sound', key: 'ambienceOn', label: 'Play PC ambience', type: 'check' },
    { group: 'sound', key: 'muted', label: 'Mute all sound', type: 'check' },
    { type: 'button', key: 'testSound', label: 'Play test sound' },
  ] },
  { id: 'gameplay', label: 'Gameplay', icon: 'gameplay', fields: [
    { group: 'gameplay', key: 'numberFormat', label: 'Number format', type: 'select',
      options: { units: 'Units (KB, MB, GB)', scientific: 'Scientific (1.23e9 B)' } },
    { group: 'gameplay', key: 'notifications', label: 'Tray notifications', type: 'check', hint: 'New mail and new upgrades.' },
    { group: 'gameplay', key: 'confirmReinstall', label: 'Ask before reinstalling', type: 'check' },
    { group: 'gameplay', key: 'offlineReport', label: 'Show "While you were away" report', type: 'check' },
    { group: 'gameplay', key: 'randomEvents', label: 'Random events', type: 'check', hint: 'Lucky Packets and pop-up offers that give short boosts.' },
    { group: 'game', key: 'autosaveSec', label: 'Autosave every', type: 'select', options: opts([5, 10, 30, 60], (n) => n + ' seconds'), num: true },
  ] },
  { id: 'access', label: 'Accessibility', icon: 'access', fields: [
    { group: 'access', key: 'colorVision', label: 'Color vision', type: 'select',
      options: { standard: 'Standard colors', redgreen: 'Red-green friendly', blueyellow: 'Blue-yellow friendly' },
      hint: 'Changes game colors that carry meaning, such as Defrag blocks, Packet Sorter bins and charts.' },
    { group: 'access', key: 'textSize', label: 'Text size', type: 'select', options: opts(TEXT_SIZES, (n) => n === 100 ? 'Normal' : n + '%'), num: true,
      hint: 'Makes text bigger without changing the size of windows. UI scale in Display makes everything bigger.' },
    { group: 'access', key: 'reduceFlashing', label: 'Reduce flashing', type: 'check', hint: 'Stops blinking and pulsing effects. Animations can be turned off in Graphics.' },
  ] },
  { id: 'personalize', label: 'Personalize', icon: 'user', fields: [] },
  { id: 'account', label: 'Account', icon: 'account', fields: [] },
];

function fieldValue(ctx, f) {
  return f.group === 'game' ? ctx.state.settings[f.key] : prefs[f.group][f.key];
}

function renderField(ctx, f) {
  if (f.type === 'button') {
    return `<div class="set-row"><span></span><div><button class="btn" data-action="${f.key}">${esc(f.label)}</button></div></div>`;
  }
  const disabled = f.desktopOnly && !isDesktopApp;
  const id = `set-${f.group || 'x'}-${f.key}`;
  const hint = disabled ? 'Available in the desktop app.' : f.hint || '';
  const v = fieldValue(ctx, f);
  let control = '';
  if (f.type === 'select') {
    control = `<select id="${id}" data-field="${f.key}" ${disabled ? 'disabled' : ''}>${Object.entries(f.options)
      .map(([val, label]) => `<option value="${val}"${String(v) === val ? ' selected' : ''}>${esc(label)}</option>`)
      .join('')}</select>`;
  } else if (f.type === 'check') {
    control = `<input type="checkbox" id="${id}" data-field="${f.key}" ${v ? 'checked' : ''}>`;
  } else if (f.type === 'range') {
    control = `<input type="range" id="${id}" min="0" max="100" step="5" value="${v}" data-field="${f.key}"><span class="range-val" data-val="${f.key}">${v}%</span>`;
  }
  return `<div class="set-row${disabled ? ' disabled' : ''}"><label for="${id}">${esc(f.label)}</label>
    <div>${control}${hint ? `<div class="set-hint">${esc(hint)}</div>` : ''}</div></div>`;
}

function accountTab(ctx) {
  const s = ctx.state;
  return `
    <fieldset><legend>Account</legend>
      <div class="set-row"><label for="set-name">User name</label>
        <div><input type="text" id="set-name" maxlength="20" data-k="name" value="${esc(s.settings.userName)}"></div></div>
    </fieldset>
    <fieldset><legend>Save</legend>
      <div class="field-row"><button class="btn" data-k="savenow">Save now</button><span class="muted" data-k="saved"></span></div>
      <div class="muted small">Progress is stored ${storageKind === 'file' ? 'as a file in your user data folder' : 'in this browser'}.</div>
      <div class="field-row"><button class="btn" data-k="exportfile">Export to a file...</button>
        <button class="btn" data-k="importfile">Import from a file...</button></div>
      <div class="muted small">Or copy and paste a save as text:</div>
      <textarea data-k="text" rows="3" spellcheck="false" placeholder="Export a save here, or paste one to import."></textarea>
      <div class="field-row"><button class="btn" data-k="export">Export text</button><button class="btn" data-k="import">Import text</button></div>
    </fieldset>
    <fieldset><legend>Tour</legend>
      <div class="field-row"><button class="btn" data-k="tour">Show the tour again</button>
        <span class="muted small">Pip walks you through the basics.</span></div>
    </fieldset>
    <fieldset><legend>Steam</legend>
      <div class="muted" data-k="steam">Checking...</div>
    </fieldset>
    <fieldset><legend>About and bug reports</legend>
      <div class="field-row"><b>ByteTime ${esc(VERSION)}</b><span class="muted small" data-k="sysinfo"></span></div>
      <div class="muted small">To report a bug, press Copy bug report, then paste it in the playtest feedback thread and say what you were doing.</div>
      <div class="field-row"><button class="btn" data-k="bugreport">Copy bug report</button>
        ${window.bytetimeHost?.openDataFolder ? '<button class="btn" data-k="datafolder">Open save and log folder</button>' : ''}
        <span class="muted small" data-k="bugdone"></span></div>
    </fieldset>
    <fieldset class="danger"><legend>Reset</legend>
      <div class="field-row"><button class="btn" data-k="resetprefs">Restore default settings</button>
        <button class="btn" data-k="reset">Erase all progress...</button>
        <button class="btn" data-k="deleteaccount">Delete this account...</button></div>
    </fieldset>`;
}

const settings = {
  id: 'settings',
  title: 'Settings',
  width: 560,
  height: 480,
  tab: 'display',
  mount(body, ctx) {
    body.classList.add('app-settings');
    body.innerHTML = `
      <div class="set-tabs" role="tablist">${SETTINGS_TABS.map(
        (t) => `<button class="set-tab" role="tab" data-tab="${t.id}"><span class="set-tab-icon">${ICONS[t.icon]}</span>${t.label}</button>`
      ).join('')}</div>
      <div class="set-page" data-k="page"></div>`;
    $(body, '.set-tabs').addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) this.show(body, ctx, t.dataset.tab);
    });
    this.wireFields($(body, '[data-k=page]'), ctx);
    this.show(body, ctx, this.tab);
  },
  show(body, ctx, tabId) {
    const page = $(body, '[data-k=page]');
    // Redrawing the same tab (after equipping an item) keeps the scroll position.
    const keep = this.tab === tabId && page.innerHTML ? page.scrollTop : 0;
    this.tab = tabId;
    body.querySelectorAll('.set-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tabId));
    const tab = SETTINGS_TABS.find((t) => t.id === tabId);
    if (tab.id === 'personalize') {
      page.innerHTML = `<p class="muted small">Use anything you own. New cosmetics are bought with Firmware in Setup, which runs every time you reinstall.</p>${cosmeticsGridHtml(ctx.state, 'equip')}`;
      page.scrollTop = keep;
      return;
    }
    page.innerHTML = tab.id === 'account' ? accountTab(ctx) : `<fieldset><legend>${tab.label}</legend>${tab.fields.map((f) => renderField(ctx, f)).join('')}</fieldset>`;
    if (tab.id === 'account') this.wireAccount(page, ctx);
    page.scrollTop = keep;
  },
  // One set of listeners for the page, whichever tab is showing.
  wireFields(page, ctx) {
    const handler = (e) => {
      const input = e.target.closest('[data-field]');
      if (!input) return;
      const tab = SETTINGS_TABS.find((t) => t.id === this.tab);
      const f = tab.fields.find((x) => x.key === input.dataset.field);
      if (!f) return;
      let v = f.type === 'check' ? input.checked : input.value;
      if (f.num || f.type === 'range') v = Number(v);
      if (f.type === 'range') setText(page.querySelector(`[data-val=${f.key}]`), v + '%');
      if (f.group === 'game') ctx.state.settings[f.key] = v;
      else setPref(f.group, f.key, v);
    };
    page.addEventListener('input', handler);
    page.addEventListener('change', handler);
    page.addEventListener('click', (e) => {
      if (e.target.closest('[data-action=testSound]')) play('unlock');
      if (this.tab === 'personalize' && handleCosmeticClick(ctx.state, e)) {
        ctx.shell.applyLook();
        this.show(page.closest('.window-body'), ctx, 'personalize');
      }
    });
  },
  // Version line, Copy bug report, and (desktop app) Open save and log folder.
  wireAbout(page, ctx) {
    const host = window.bytetimeHost;
    const info = $(page, '[data-k=sysinfo]');
    if (host?.appInfo) host.appInfo().then((i) => setText(info, `${i.platform}, Electron ${i.electron}`)).catch(() => {});
    else setText(info, 'Browser build');
    $(page, '[data-k=datafolder]')?.addEventListener('click', () => host.openDataFolder());
    $(page, '[data-k=bugreport]').addEventListener('click', async () => {
      const s = ctx.state;
      let head = `ByteTime ${VERSION} (browser)\nBrowser: ${navigator.userAgent}`;
      try {
        if (host?.bugReport) head = await host.bugReport();
      } catch {
        // keep the browser header
      }
      const errs = recentErrors();
      const text = [
        head,
        '',
        `Game: ByteTime OS ${OS_VERSIONS[s.osVersion]}, ${s.reinstalls} reinstalls, ${formatBytes(s.totalLifetime)} processed, ${formatDuration(s.playTime)} played, ${s.achievements.length} achievements.`,
        `Settings: quality ${prefs.graphics.quality}, UI scale ${prefs.display.uiScale}%, text ${prefs.access.textSize}%.`,
        `Errors this session: ${errs.length ? '\n' + errs.join('\n') : 'none'}`,
      ].join('\n');
      const ta = $(page, '[data-k=text]');
      let copied = false;
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        ta.value = text;
        ta.select();
      }
      setText($(page, '[data-k=bugdone]'), copied ? 'Copied. Paste it into your report.' : 'Copy the text in the box above.');
    });
  },
  wireAccount(page, ctx) {
    const s = ctx.state;
    $(page, '[data-k=name]').addEventListener('change', (e) => {
      s.settings.userName = e.target.value.trim() || 'User';
      if (s.settings.userName !== 'User') ctx.shell.event('rename');
      ctx.shell.refreshUser();
    });
    $(page, '[data-k=savenow]').addEventListener('click', () => ctx.shell.saveNow());
    $(page, '[data-k=export]').addEventListener('click', () => {
      const ta = $(page, '[data-k=text]');
      ta.value = exportString(ctx.state);
      ta.select();
      navigator.clipboard?.writeText(ta.value).catch(() => {});
    });
    $(page, '[data-k=import]').addEventListener('click', async () => {
      try {
        const imported = importString($(page, '[data-k=text]').value);
        const ok = await ctx.wm.dialog({
          title: 'Import save', icon: 'warn', message: 'Importing replaces your current progress. Continue?',
          buttons: [{ label: 'Import', value: true }, { label: 'Cancel', value: false }],
        });
        if (ok) ctx.shell.replaceState(imported);
      } catch (err) {
        play('error');
        ctx.wm.dialog({ title: 'Import save', icon: 'warn', message: err.message || 'That save could not be read.' });
      }
    });
    $(page, '[data-k=resetprefs]').addEventListener('click', () => {
      resetPrefs();
      ctx.shell.notify('Settings restored', 'Every option is back to its default. Your progress is not affected.');
    });
    $(page, '[data-k=reset]').addEventListener('click', () => ctx.shell.hardReset());
    $(page, '[data-k=tour]').addEventListener('click', () => ctx.shell.replayTour());
    $(page, '[data-k=exportfile]').addEventListener('click', () => ctx.shell.exportToFile());
    $(page, '[data-k=importfile]').addEventListener('click', () => ctx.shell.importIntoAccount());
    $(page, '[data-k=deleteaccount]').addEventListener('click', () => ctx.shell.deleteAccount());
    this.wireAbout(page, ctx);
    const steamLine = $(page, '[data-k=steam]');
    const host = window.bytetimeHost;
    if (!host?.steamStatus) steamLine.textContent = 'Steam features need the desktop app.';
    else host.steamStatus().then((st) => {
      steamLine.textContent = st.enabled
        ? `Connected${st.name ? ' as ' + st.name : ''}. Achievements unlock on Steam too, and saves sync with Steam Cloud.`
        : `Not connected (${st.reason}). The game plays the same without it. Steam achievements catch up the next time Steam is running.`;
    }).catch(() => (steamLine.textContent = 'Not connected.'));
  },
  // Called when a setting changes somewhere else, such as the start menu.
  refresh(body, ctx) {
    if (body) this.show(body, ctx, this.tab);
  },
  update(body, ctx) {
    const saved = body.querySelector('[data-k=saved]');
    if (!saved) return;
    const ago = Math.round((Date.now() - ctx.state.lastSaved) / 1000);
    setText(saved, `Last saved ${ago < 2 ? 'just now' : ago + 's ago'}`);
  },
};

export const SETTINGS_APP = { settings };
