# Putting ByteTime on Steam

This is the checklist for the parts that happen in Steamworks. The code side is done:
the game unlocks Steam achievements, works with the Steam overlay, and keeps its save
in a folder that Steam Cloud can sync. Without Steam, the game runs the same.

## 1. Steamworks account and App ID (owner)

1. Sign up as a Steamworks partner at partner.steamgames.com and pay the app fee.
2. Create the app. Steam gives it an App ID (a number).
3. Fill in the tax, bank and identity steps. Steam will not let you release until they are done.

## 2. Test on your own PC

1. Install Steam and sign in.
2. In the project folder, create a file named `steam_appid.txt` that holds only your App ID.
   Before you have one, you can use `480` (Valve's public test app) to check that the
   overlay and the connection work. This file is git ignored and is never shipped.
3. Run `npm install`, then `npm start`.
4. In the game: Settings, Account, Steam should say "Connected as <your Steam name>".
   Press Shift+Tab to see the Steam overlay.

Achievements only show up on Steam once they exist in Steamworks (step 3) and you use
your real App ID.

## 3. Achievements

All files are in `steam/`:

- `steam/achievements.csv` and `steam/achievements.json`: API name, display name,
  description, hidden flag and icon file names for every achievement.
- `steam/achievements/`: a 256x256 JPG icon per achievement, plus a gray `_locked` one.

In Steamworks: App Admin, Stats and Achievements, Achievements. Add each row with the
same API name (for example `BYTES_1KB`). The game sends exactly these names. Mark the
hidden ones as hidden. Upload both icons. Then publish the changes (App Admin, Publish).

The game also catches up: when Steam is connected, it sends every achievement the save
already holds, so progress made offline or before Steam was set up is not lost.

## 4. Steam Cloud

The save is a single JSON file (plus up to 3 backups) in the user data folder. Device
settings such as resolution live in a separate `prefs.json` outside that folder on
purpose, so they are not synced between PCs.

In Steamworks: App Admin, Steam Cloud.

1. Turn Steam Cloud on. Byte quota per user: 100 MB. Number of files per user: 100.
   The folder holds up to 16 synced files: 4 accounts, each with its save and 3 backups
   (`save.json`, `save.bak1.json` to `save.bak3.json`, then `save-2.json` and so on). A
   save is usually well under 1 MB, and the game refuses to write one over 5 MB, so 16
   files can never pass 80 MB. The temporary `.json.tmp` file used while writing does not
   match the pattern below, so it is never synced.
2. Add an Auto-Cloud root path:
   - Root: `WinAppDataRoaming`
   - Subdirectory: `ByteTime/saves`
   - Pattern: `*.json`
   - OS: Windows
   - Recursive: no
3. Publish.

## 5. Leaderboards (Hall of Fame)

The Task Manager has a Hall of Fame tab with the player's own bests, which come from the
save. Decision (owner): personal bests only for now. The current `steamworks.js` 0.4.0 has
no leaderboard calls, so the On Steam part of the tab (Friends, Around you, Top 10) stays
hidden. The code for it is in place and turns on by itself once the Steam library offers
`client.leaderboard`; nothing below is needed until then.

The three boards:

| Steam name | What it holds | Sort | Display |
| --- | --- | --- | --- |
| `PACKET_SORTER_BEST` | Best Packet Sorter score in one run | Descending | Numeric |
| `DEFRAG_BEST_RUN` | Most blocks cleared in one Defrag run | Descending | Numeric |
| `FASTEST_TO_KULFI` | Play time in seconds from first boot to Kulfi | Ascending | Time (seconds) |

The game creates each board the first time it sends a score (find or create), so no setup
is needed in Steamworks. To create them by hand instead, or to check them: App Admin,
Stats and Achievements, Leaderboards. Use the names, sort and display above exactly. Do
not mark a board as trusted (trusted boards only accept scores from a game server, and
ByteTime sends them from the player's PC). The community name can be the plain name, for
example "Packet Sorter". Publish.

Scores are sent with Keep Best, so a worse run never replaces a better one. The game sends
a best when it changes and again each time the player signs in. SteamIDs never reach the
game window; the tab gets only rank, Steam persona name, score and a "this is you" flag.

Testing with App ID 480 (Spacewar) works for the code path, but Spacewar's boards are
shared with every developer, so expect strangers' scores there.

## 6. Build and upload

On a Windows PC:

1. `npm ci`
2. `npm run dist`. This makes `dist/win-unpacked/` with `ByteTime.exe`, the app icon
   and the Steam library (`steam_api64.dll`) in place.
3. Run `dist/win-unpacked/ByteTime.exe` once to check it starts.

Upload with SteamPipe (SteamCMD, from the Steamworks SDK):

1. Copy `docs/steampipe/app_build.vdf` and `docs/steampipe/depot_build.vdf` next to
   SteamCMD and replace `YOUR_APP_ID` and `YOUR_DEPOT_ID` (Steamworks shows the depot ID
   under SteamPipe, Depots; it is usually the App ID plus 1).
2. Set `ContentRoot` to the full path of `dist/win-unpacked`.
3. Run `steamcmd +login <your build account> +run_app_build app_build.vdf +quit`.
4. In Steamworks: SteamPipe, Builds. Set the new build live on a branch (start with a
   private beta branch).
5. App Admin, Installation, General: add a launch option with Executable `ByteTime.exe`,
   OS Windows. Publish.

## 7. Store page

- Capsule images and the library art: `steam/store/`
- Screenshots: `steam/screenshots/`
- Draft text (short description, about this game, features, tags): `steam/store-text.md`
- Sizes used and where they came from: `steam/README-assets.md`

Regenerate all of them with `node tests/steam-assets.js` after visual changes.

## 8. Only the owner can do these

- A trademark check on the name "ByteTime" before the store page goes public.
- Price, release date, and regional pricing.
- The content rating questionnaire (draft answers in `docs/STORE-FORMS.md`).
- The full ordered launch checklist with links: `docs/LAUNCH.md`.
- Steam's review of the store page and the build (allow a few days for each).
- Deciding which branch is live.
