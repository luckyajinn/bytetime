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

## Build

```
npm run dist        # Windows folder build in dist/win-unpacked (run this on Windows)
npm run dist:linux  # Linux folder build, used to check the packaged layout
```

Building for Windows on Linux works without Wine if you add
`-c.win.signAndEditExecutable=false`, but the exe then has no icon or version info.
See docs/STEAM.md for Steamworks setup, achievements, Steam Cloud and uploading.

## Test

```
npm test        # all suites
npm run sim     # balance simulation: time to each milestone and reinstall
```

- `tests/browser.test.js` plays through the core loop in headless Chromium.
- `tests/chipsfx.test.mjs` checks the chip sound effects match the approved renders, and
  `tests/sfx.test.js` plays them in the game (chip by OS version, sound packs, windows).
- `tests/rules.test.mjs` checks that upgrades and on-screen numbers match the rules: every
  click upgrade is exact, Quick Boot, boosts that refresh instead of stacking, rounding.
- `tests/batch2.test.js` covers the Recycle Bin, Defrag, Firmware and reinstall, the
  start menu quick settings, the Settings tabs, prefs storage, and old save migration.
- `tests/electron.test.js` runs the Electron app: file saves, save on close, reload,
  backup fallback, and the display settings (resolution, UI scale, full screen).
  It needs a display, so on Linux it runs under `xvfb-run`.
- `tests/batch3.test.js` covers achievements and their emails, the Achievements app,
  Mail folders, secret events, the OS Upgrade, and renders every OS version's theme.
- `tests/achievements-check.mjs` validates the achievement list (ids, conditions, text rules).
- `tests/theme-preview.js` and `tests/cosmetics-preview.js` (`npm run preview`) render the
  themes and cosmetic art to screenshots for review.
- `tests/batch5.test.js` covers random events, boosts and the Random events setting.
- `tests/stats.test.js` covers the Task Manager tabs (Processes, Performance, Installs, Records),
  with full and empty saves.
- `tests/sorter.test.js`, `tests/tutorial.test.js`, `tests/gamepad.test.js` (a fake gamepad)
  and `tests/deck.test.js` cover batch 6.
- `tests/music.test.js` renders every track offline (levels, no clicks, each track its own
  piece) and checks the player; `tests/batch8.test.js` covers the Music app and ambience.
- `tests/accounts.test.js` covers accounts and save files; `tests/a11y.test.js` covers the
  accessibility options.
- `tests/steam.test.js` checks the Steam module with a fake Steam library.
- `tests/sim.mjs` plays the real game rules with a greedy player and prints timings.
  `node tests/sim.mjs 3 40` runs 40 hours including OS Upgrades.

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

## Progression

1. Click and buy programs and upgrades to process Bytes.
2. Reinstall (Firmware app) to trade this install for Firmware, which boosts all
   programs until the next OS Upgrade and buys upgrades that last until then.
3. OS Upgrade (Firmware app) to trade all Firmware for the next ByteTime OS version.
   The Firmware the current install would give counts toward the cost, so there is no
   need to reinstall first.
   Each version multiplies programs and clicks by 3, adds two new programs to the
   Program Store (26 programs in total by Kulfi), and has its own theme, wallpaper
   and logo: Apricot, Baklava, Churro, Dango, Fudge, Gelato, Halva, Iced Bun, Jalebi, Kulfi.
4. Achievements unlock along the way. Each one sends an email and makes programs 1% faster.
5. Random events: a Lucky Packet drifts across the desktop now and then, and pop-up offer
   windows appear. Clicking the packet, or the real claim button in a pop-up, gives bonus
   Bytes, an output surge (x7 for 60 s) or a click frenzy (x50 for 15 s). They can be
   turned off in Settings, Gameplay. Two Firmware upgrades help: Lucky Charm makes every
   prize 50% stronger per level (up to x2.5), and Packet Radar brings events 25% more often
   per level (up to 75%). The balance sim has no events, so it never buys these two.
6. Task Manager (unlocks at 20 KB): Processes shows each program's share of output; the
   Performance, Installs and Records tabs chart output over time, a bar per install, and
   records and totals.
7. Defrag (unlocks at 64 KB): a 20 second click game. Each red block you click is fixed,
   along with the closest red block nearby (up to 3 nearby with the Defrag Sweep Firmware
   upgrade). Clicking a gray block that was never red takes 3 off your fixed count;
   clicking a block you already fixed does nothing. More fixed blocks give a bigger timed boost, up to x2.5. Fix every block
   on the grid in one run and the round ends at once with x5.
8. Packet Sorter (unlocks at 4 MB): a 30 second mini-game. Sort packets from a conveyor belt
   into the red, green or blue bin with the mouse, 1 2 3, or the arrow keys. Presses can be
   keyed ahead (up to 5): each tags the next packet, which drops when it reaches the sort
   point. Correct sorts in a row speed the belt up 8% each (up to x2.5) and score 1 point,
   2 from the 10th in a row, 3 from the 20th. A wrong bin costs a point, ends the combo and
   clears the queue. Each point is worth about 6 seconds of output. 4 minute cooldown.
9. Overdrive: the eight lamps on PROCESS count clicks in binary. Every 256th click completes
   a byte and runs programs x2 for 8 seconds, one second per bit. Steady clicking also builds
   the click streak, up to clicks x2.

## Balance

The per-version numbers live in `BALANCE` in `src/js/data.js`:

- `firmwareScale`: how many times more data a Firmware point needs than in Apricot.
  x300 a version up to Fudge, then x225 a version.
- `osCost`: Firmware earned in a version (plus what the current install would give)
  that the OS Upgrade out of it costs.
  50, 150, 450, 1,350, 4,050, then x1.5 a version up to 20,502 for Kulfi.

Times from a greedy balance sim. The active player clicks 3 times a second (so the click
streak stays full and a completed byte runs Overdrive about 9% of the time) and runs Defrag
(25 blocks) whenever it is ready; the idle player does neither. Neither plays Packet Sorter
or catches random events. Both reinstall once the
gain is at least half their Firmware total, or enough to afford the next OS Upgrade:

| Version | Active | Idle |
| --- | --- | --- |
| Baklava | 2h 16m | 3h 49m |
| Churro | 3h 34m | 6h 10m |
| Dango | 4h 39m | 8h 2m |
| Fudge | 6h 11m | 11h 3m |
| Gelato | 9h 51m | 19h 45m |
| Halva | 15h 8m | 32h 40m |
| Iced Bun | 22h 48m | 53h 13m |
| Jalebi | 37h 25m | 90h 52m |
| Kulfi | 64h 3m | 160h 28m |

Real players lose time to reading, menus and breaks, so expect longer. Before this table
the step size grew x8,100 a version and Kulfi was out of reach.

## Music and ambience

- 10 original tracks, one per OS version, all generated in code with Web Audio (no audio
  files). Each version reached unlocks its track. The Music app has play, pause, stop,
  previous and next, shuffle, repeat, a visualizer, a track list and its own volume. Music
  keeps playing when the app is closed and stops on the login screen.
- PC ambience: a fan hum and hard drive clicks that get busier as your output grows.
- Music style (Settings, Sound): the same songs on a different sound chip. By default the
  chip upgrades with the OS: 8-bit for Apricot to Churro, handheld (4-bit crushed) for Dango
  and Fudge, 16-bit for Gelato to Iced Bun, and the full original sound for Jalebi and Kulfi.
  It can also be fixed to any one of them. The styles rewrite each track's instruments, never
  its notes (STYLE_FX in src/js/music.js).
- Sound effects play on the same chip as the music (src/js/chipsfx.js): 18 effects per chip,
  rendered once into buffers and set to the loudness of the tone sounds they replace.
  Original keeps the tone sounds, and so does a bought Soft or Chiptune sound pack. On the
  chip styles, windows make a short sweep when they open and close.
- Settings, Sound: music and ambience volumes, and switches for each.

## New players

A skippable tour (Pip from the OS team) points at the first things to try: Process, a first
program, Control Center, the tray and the start menu. It only shows on a new save and can be
replayed from Settings, Account.

## Accessibility

Settings, Accessibility (also linked from the start menu):

- Color vision: red-green or blue-yellow friendly colors for everything where color carries
  meaning (Defrag blocks get stripes, Packet Sorter bins name their shapes, chart and badge
  colors change).
- Text size: 115% or 130%, without making windows bigger (UI scale in Display does that).
- Reduce flashing: stops blinking and pulsing effects. Animations can be turned off in Graphics.

## Controllers and Steam Deck

- Left stick moves a drawn cursor, A clicks (hold to drag, double press to open), B goes back
  (dialog, start menu, popup, then the active window), Start opens the start menu, Back opens
  Settings, LB and RB switch windows, Y presses Process, X opens the right-click menu, the right
  stick scrolls, and the D-pad sends arrow keys (and moves through the start menu and dialogs).
- Keyboard: dotted focus rings everywhere, Enter or Space opens a focused icon.
- On a Steam Deck (Steam sets SteamDeck=1), the defaults are full screen at 125% UI scale.

## Setup and cosmetics

Every reinstall runs ByteTime OS Setup before the next login. Setup has two shops:

- Firmware upgrades (production boosts that last until the next OS Upgrade)
- Personalize: cosmetics that never change Bytes per second and are kept forever,
  through every OS Upgrade. Extra wallpapers, solid colors, user pictures, start button
  colors, sound packs, a 24-hour clock, clock seconds, large desktop icons, and a
  screensaver. Each OS version reached also unlocks its wallpaper and color scheme for free.

Owned cosmetics can be switched any time in Settings, Personalize.

## Saves

Up to four accounts, shown as user tiles on the login screen. Each has its own save:
`saves/save.json` for the first account and `saves/save-2.json` to `save-4.json` for the
others, in the Electron user data folder (`%APPDATA%/ByteTime` on Windows). The last account
used is selected at start. "New account" and "Import a save file..." are on the login screen;
"Export to a file", "Import from a file" and "Delete this account" are in Settings, Account.
Save files use the `.bytetime` extension (the export string as text); plain JSON saves import
too.

The game autosaves the current account every 10 seconds by default and saves again when
the window closes. It writes to a temp file and then renames it,
so a crash mid-save cannot corrupt the file. Up to 3 backups rotate at most every
5 minutes, per account. If a save is damaged, the game loads the newest good backup.
Steam Cloud syncs every account (the Auto-Cloud pattern is `*.json` in `saves/`).

## Layout

```
main.js          Electron main process, save files
steam-main.js    Steam: App ID, achievements, overlay (optional at run time)
preload.js       Small, fixed bridge between the page and main.js
src/index.html   Shell markup: boot, login, desktop, taskbar, start menu
src/css/         Shell and app styles
src/js/data.js          Programs, upgrades, apps, mail, firmware, balance numbers
src/js/game.js          State and rules (no DOM)
src/js/save.js          Game save storage, export, import
src/js/prefs.js         Device preferences (display, graphics, sound, gameplay)
src/js/sound.js         Sound effects made with Web Audio, no audio files
src/js/wm.js            Window manager and dialog boxes
src/js/apps.js          Byte Processor, Program Store, Control Center, Mail
src/js/apps-extra.js    Recycle Bin, Defrag, Firmware (with OS Upgrade), Achievements
src/js/settings-app.js  Settings app
src/js/registry.js      App list by id
src/js/achievements-data.js  Achievement list and the email each one sends
src/js/achv.js          Achievement and email lookup
src/js/themes.js        The 10 OS version themes: colors, logo, wallpaper
src/js/theme.js         Applies a theme to the shell
src/js/cosmetics.js     Cosmetics catalog and rules
src/js/cosmetics-art.js User pictures and extra wallpapers
src/js/setup.js         The Setup screen after a reinstall, and the cosmetics grid
src/js/ui-extras.js     Tooltips, the right-click menu
src/js/events.js        Random events: Lucky Packet and pop-up offers
src/js/apps-sorter.js   Packet Sorter mini-game
src/js/tutorial.js      The skippable tour
src/js/gamepad.js       Controller support (loaded as its own module)
src/js/music.js         Music engine and the 10 tracks
src/js/ambience.js      Fan hum and drive clicks
src/js/apps-music.js    Music app
src/js/apps-stats.js    Task Manager: Processes, Performance, Installs and Records tabs
src/css/stats.css       Task Manager chart styles
src/css/components.css  Login, start menu columns, tray volume, balloons, tooltips, Setup window
src/js/main.js          Boot, login, desktop, start menu, prefs, loop
```

See PLAN.md for the design and batch plan, and CREDITS.md for asset licenses.
