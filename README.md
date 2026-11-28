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
npm test        # all suites
npm run sim     # balance simulation: time to each milestone and reinstall
```

- `tests/browser.test.js` plays through the core loop in headless Chromium.
- `tests/batch2.test.js` covers the Recycle Bin, Defrag, Firmware and reinstall, the
  start menu quick settings, the Settings tabs, prefs storage, and old save migration.
- `tests/electron.test.js` runs the Electron app: file saves, save on close, reload,
  backup fallback, and the display settings (resolution, UI scale, full screen).
  It needs a display, so on Linux it runs under `xvfb-run`.
- `tests/sim.mjs` plays the real game rules with a greedy player and prints timings.

Screenshots land in `tests/screens/` (git ignored).

## Settings

The start menu has quick settings (volume, mute, full screen, quality) and links to
each Settings tab. The Settings app has five tabs:

- Display: window mode, resolution, UI scale (resolution and scale need the desktop app)
- Graphics: texture quality (Low, Medium, High), animations, click numbers, number refresh rate
- Sound: master and effects volume, mute, test sound
- Gameplay: number format, tray notifications, reinstall confirmation, away report, autosave
- Account: user name, save now, export and import, restore defaults, erase progress

Display, graphics, sound and gameplay options are device preferences. They are stored in
`prefs.json` in the user data folder, outside `saves/`, so Steam Cloud only syncs game
progress and never one PC's resolution. The user name and autosave interval are part of
the game save.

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
src/js/data.js          Programs, upgrades, apps, mail, firmware, balance numbers
src/js/game.js          State and rules (no DOM)
src/js/save.js          Game save storage, export, import
src/js/prefs.js         Device preferences (display, graphics, sound, gameplay)
src/js/sound.js         Sound effects made with Web Audio, no audio files
src/js/wm.js            Window manager and dialog boxes
src/js/apps.js          Byte Processor, Program Store, Control Center, Mail, Task Manager
src/js/apps-extra.js    Recycle Bin, Defrag, Firmware
src/js/settings-app.js  Settings app
src/js/registry.js      App list by id
src/js/main.js          Boot, login, desktop, start menu, prefs, loop
```

See PLAN.md for the design and batch plan, and CREDITS.md for asset licenses.
