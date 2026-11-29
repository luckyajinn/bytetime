# ByteTime playtest guide

## For the owner: making a playtest build

1. Raise the version in `package.json` and in `src/js/version.js` (the two must match;
   `npm test` checks this). Testers see it on the login screen and in Settings, Account,
   About, so every report names its build.
2. On a Windows PC: `npm ci`, then `npm test` (or at least `npm run test:browser`), then
   `npm run dist`.
3. Start `dist/win-unpacked/ByteTime.exe` once and play for a minute.
4. Hand out the build:
   - Through Steam (best): upload it with SteamPipe to a Steam Playtest app or a
     password-protected beta branch (docs/STEAM.md).
   - Outside Steam: send `dist/ByteTime-<version>-win-x64.zip`. The exe is not signed,
     so Windows SmartScreen shows a warning. Testers click "More info", then "Run anyway".

## For testers

### Installing

- Steam: install ByteTime from your library (or switch to the beta branch you were given).
- Zip: unzip the folder anywhere, for example your Desktop, and run `ByteTime.exe`.
  Keep the folder together.

### Where your save lives

- `%APPDATA%\ByteTime\saves` (paste that into the Explorer address bar).
- Settings, Account, "Open save and log folder" opens it for you.
- Saves carry over between playtest builds. To keep a copy, use Settings, Account,
  "Export to a file...".

### Reporting a bug

1. Open Settings (start menu, Settings), then the Account tab.
2. Under "About and bug reports", press **Copy bug report**. This copies the game
   version, your system, the last lines of the log file and any errors.
3. Paste it into the playtest feedback thread, with what you were doing and what you
   expected to happen. A screenshot helps.
4. If the game will not start, send the file `%APPDATA%\ByteTime\logs\bytetime.log`.

The log file holds errors and start-up details only. It never holds your save or
anything outside the game.

### Good to know

- The game keeps running while minimized. When the PC sleeps, the time is credited
  when it wakes, like offline progress (up to 8 hours, without boosts).
- F11 switches full screen. Esc closes menus and dialogs.
- You can replay the tour from Settings, Account.
