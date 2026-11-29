const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

// 'units' shows KB, MB and so on. 'scientific' shows plain bytes in e-notation past 1 MB.
let numberFormat = 'units';
export function setNumberFormat(mode) {
  numberFormat = mode === 'scientific' ? 'scientific' : 'units';
}

// Bytes in binary units (1 KB = 1024 B), switching to scientific notation past YB.
export function formatBytes(n, digits = 2) {
  if (!Number.isFinite(n)) return 'Too many bytes';
  if (n < 0) return '-' + formatBytes(-n, digits);
  if (numberFormat === 'scientific' && n >= 1048576) return n.toExponential(digits).replace('e+', 'e') + ' B';
  if (n < 1024) return (n < 10 && n % 1 !== 0 ? n.toFixed(1) : Math.floor(n).toString()) + ' B';
  let i = 0;
  let v = n;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  if (v >= 1024) return n.toExponential(digits).replace('e+', 'e') + ' B';
  return v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : digits) + ' ' + UNITS[i];
}

export function formatRate(n) {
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
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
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
