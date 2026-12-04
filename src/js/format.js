const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB', 'RB', 'QB'];

// 'units' shows KB, MB and so on. 'scientific' shows plain bytes in e-notation past 1 MB.
let numberFormat = 'units';
export function setNumberFormat(mode) {
  numberFormat = mode === 'scientific' ? 'scientific' : 'units';
}

// Rounds v to d decimals: 'down' for amounts the player has (never shows more than there is),
// 'up' for prices and targets (never shows less than is needed).
function roundTo(v, d, mode) {
  const f = Math.pow(10, d);
  if (mode === 'up') return Math.ceil(v * f - 1e-9) / f;
  return Math.floor(v * f + 1e-9) / f;
}

function sci(n, digits, mode) {
  let e = Math.floor(Math.log10(n));
  let m = roundTo(n / Math.pow(10, e), digits, mode);
  if (m >= 10) { m /= 10; e++; }
  return `${m.toFixed(digits)}e${e} B`;
}

// Bytes in binary units (1 KB = 1024 B) up to QB (quettabytes, the last named unit),
// switching to scientific notation at 1024 QB.
// round: 'down' (default) for balances and amounts, 'up' for costs and targets.
export function formatBytes(n, digits = 2, round = 'down') {
  if (!Number.isFinite(n)) return 'Too many bytes';
  if (n < 0) return '-' + formatBytes(-n, digits, round === 'up' ? 'down' : 'up');
  if (numberFormat === 'scientific' && n >= 1048576) return sci(n, digits, round);
  if (n < 1024) {
    if (n < 10 && n % 1 !== 0) return roundTo(n, 1, round).toFixed(1) + ' B';
    return (round === 'up' ? Math.ceil(n - 1e-9) : Math.floor(n)).toString() + ' B';
  }
  let i = 0;
  let v = n;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  if (v >= 1024) return sci(n, digits, round);
  let d = v >= 100 ? 0 : v >= 10 ? 1 : digits;
  let r = roundTo(v, d, round);
  if (r >= 1024) {
    if (i === UNITS.length - 1) return sci(n, digits, round); // 1024 QB has no name
    i++;
    r = roundTo(r / 1024, digits, round);
    d = digits;
  }
  return r.toFixed(d) + ' ' + UNITS[i];
}

export function formatCost(n) {
  return formatBytes(n, 2, 'up');
}

// Rates keep one decimal below 100 B/s, so a few percent more output is visible.
export function formatRate(n) {
  if (Number.isFinite(n) && n >= 0 && n < 100 && n % 1 !== 0) {
    return (n < 1 ? roundTo(n, 2, 'down').toFixed(2) : roundTo(n, 1, 'down').toFixed(1)) + ' B/s';
  }
  return formatBytes(n) + '/s';
}

export function formatNumber(n) {
  if (n < 1e6) return Math.floor(n).toLocaleString('en-US');
  return n.toExponential(2).replace('e+', 'e');
}

// Multipliers: "1.15", "14.3", "1,240", "7.08e5". Short at any size.
export function formatMult(m) {
  if (!Number.isFinite(m)) return 'huge';
  if (m < 10) return String(Number(m.toFixed(2)));
  if (m < 100) return String(Number(m.toFixed(1)));
  if (m < 1e5) return Math.round(m).toLocaleString('en-US');
  return m.toExponential(2).replace('e+', 'e');
}

export function formatDuration(sec) {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return s ? `${m}m ${s}s` : `${m}m`;
  return `${s}s`;
}

// Time left on a timer: rounds up, so a running timer never reads "0s".
export function formatCountdown(sec) {
  return formatDuration(Math.ceil(sec - 1e-9));
}

export function formatClock(date, { h24 = false, seconds = false } = {}) {
  let h = date.getHours();
  const m = date.getMinutes().toString().padStart(2, '0');
  const sec = seconds ? ':' + date.getSeconds().toString().padStart(2, '0') : '';
  if (h24) return `${h.toString().padStart(2, '0')}:${m}${sec}`;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m}${sec} ${ampm}`;
}
