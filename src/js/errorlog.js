// Catches errors in the game page. In the desktop app they go to the log file
// (userData/logs/bytetime.log); the last few are also kept here for the bug report.
const host = window.bytetimeHost || null;
const recent = [];

export function logError(where, err) {
  const text = `${where}: ${err && (err.stack || err.message) ? err.stack || err.message : String(err)}`.slice(0, 2000);
  recent.push(`${new Date().toISOString()} ${text}`);
  if (recent.length > 30) recent.shift();
  try {
    host?.log?.('error', text);
  } catch {
    // never let logging throw
  }
}

export function recentErrors() {
  return recent.slice();
}

export function installErrorLog() {
  window.addEventListener('error', (e) => logError('error', e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => logError('unhandled rejection', e.reason));
}
