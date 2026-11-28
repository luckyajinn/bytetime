# ByteTime

An incremental (idle) game for PC, played inside ByteTime OS, a made-up operating
system in the style of an early 2000s desktop. Process data into Bytes, buy programs
that make Bytes for you, and unlock new desktop apps as you grow.

Target: Windows desktop through Electron, for release on Steam.

## Run

```
npm install
npm start
```

For development the game also runs in a plain browser. Serve the `src` folder with
any static server and open `index.html`. In the browser, saves go to localStorage.
Add `?debug=1` to the URL for a short boot and a test API on `window.__bytetime`.

## Test

```
npm test
```

`tests/browser.test.js` plays through the first-playable loop in headless Chromium.
`tests/electron.test.js` runs the Electron app: file saves, save on close, reload, and
backup fallback. The Electron test needs a display, so on Linux it runs under `xvfb-run`.
Screenshots land in `tests/screens/` (git ignored).

## Saves

The game writes `saves/save.json` in the Electron user data folder
(`%APPDATA%/ByteTime` on Windows). It autosaves every 10 seconds by default and
saves again when the window closes. It writes to a temp file and then renames it,
so a crash mid-save cannot corrupt the file. Up to 3 backups rotate at most every
5 minutes. If the main save is damaged, the game loads the newest good backup.
Players can export and import a save string in Settings.

## Layout

```
main.js          Electron main process, save files
preload.js       Small, fixed bridge between the page and main.js
src/index.html   Shell markup: boot, login, desktop, taskbar, start menu
src/css/         Shell and app styles
src/js/data.js   Programs, upgrades, apps, mail, balance numbers
src/js/game.js   State and rules (no DOM)
src/js/save.js   Storage, export, import
src/js/wm.js     Window manager and dialog boxes
src/js/apps.js   The desktop apps
src/js/main.js   Boot, login, desktop, loop
```

See PLAN.md for the design and batch plan, and CREDITS.md for asset licenses.
