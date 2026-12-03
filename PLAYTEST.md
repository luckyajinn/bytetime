# ByteTime playtest guide

## For the owner: making a playtest build

1. Raise the version in `package.json` and in `src/js/version.js` (the two must match;
   `npm test` checks this). Testers see it on the login screen and in Settings, Account,
   About, so every report names its build.
2. On a Windows PC (needs Node.js 20 or 22 LTS and Git), in PowerShell:
   ```
   cd $HOME\Desktop
   git clone https://github.com/luckyajinn/bytetime.git
   cd bytetime
   npm ci
   npm start
   ```
   `npm start` runs the game straight from the source, to try it. Close it, then build:
   ```
   npm run dist
   ```
   If `npm run dist` fails with "Cannot create symbolic link : A required privilege is
   not held by the client", turn on Developer Mode (Settings, System, For developers)
   or run PowerShell as administrator once, then run `npm run dist` again. The build
   unpacks a small signing and icon tool kit that contains symbolic links, which Windows
   only allows in those two cases. After one good run the kit stays cached. To clear a
   half-unpacked copy first:
   ```
   Remove-Item -Recurse -Force "$env:LOCALAPPDATA\electron-builder\Cache\winCodeSign"
   ```
   The full test suite (`npm test`) runs before every push in the Linux cloud setup; it
   needs Playwright and a Linux display tool, so it is not meant for Windows.
   For a later build, `git pull` in the same folder, then `npm ci` and `npm run dist`.
3. Start `dist\win-unpacked\ByteTime.exe` once and play for a minute. While you are
   there, try 125% and 150% Windows display scaling, ten minutes minimized, letting the
   laptop sleep, and (with Steam running) Shift+Tab for the Steam overlay.
   **Steam overlay check (Electron 45).** The overlay can only be tested on a Windows PC
   with Steam running and signed in. Until ByteTime has its own App ID, use Valve's
   public test app 480 (Steam will show you as playing "Spacewar"; achievements will not
   unlock, which is expected). In PowerShell, in the ByteTime folder:
   ```
   $env:BYTETIME_STEAM_APPID = "480"
   .\dist\win-unpacked\ByteTime.exe
   ```
   Then check:
   - `%APPDATA%\ByteTime\logs\bytetime.log` has a line ending in `Electron 45.6.0. Steam: connected.`
   - Shift+Tab opens the overlay over the game, it draws smoothly (no black or frozen
     frame), and Shift+Tab closes it again with the game still running.
   - The overlay also works in full screen (F11 or Settings, Display).
   - Steam's small "Press Shift+Tab" notice appears in a corner shortly after start
     (unless it is turned off in Steam's in-game settings).
   If the overlay is black, frozen or missing, note it: the fallback is Electron 44.
   Close the PowerShell window afterwards so the test App ID is not used again.
4. Hand out the build:
   - Through Steam (best): upload it with SteamPipe to a Steam Playtest app or a
     password-protected beta branch (docs/STEAM.md).
   - Outside Steam: send `dist\ByteTime-<version>-win-x64.zip`. The exe is not signed,
     so Windows SmartScreen shows a warning. Testers click "More info", then "Run anyway".

## Questions to ask testers

From the review council. The game cannot answer these by itself.

1. When did you first reinstall, and did you know why and when to do it?
2. Did your second, third and fourth installs feel faster than the first?
3. Did you leave the game minimized, muted or closed? Did the numbers feel right when
   you came back?
4. Are Defrag and Packet Sorter still fun the tenth time, or a chore?
5. Did the new app dialogs and balloons help or get in the way? Where did you not know
   what to do next?
6. Did the upgrade to Baklava feel like a reward? What did you expect to keep?
7. Where did you stop, and would you open it again tomorrow?

Also worth asking now: did Lucky Packets feel worth clicking, and did the Gaming Mouse
show up at a sensible time? Both were retuned just before the playtest.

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
