# ByteTime: Steam assets

Everything in this folder is made by `node tests/steam-assets.js` from the game's own code,
CSS, fonts and art. There are no real OS logos, wallpapers or trademarks in any image.
Run it again after changing the art or the achievement list.

```
node tests/steam-assets.js                  # everything
node tests/steam-assets.js store            # capsules and library art
node tests/steam-assets.js screens          # all screenshots (or a number: 03)
node tests/steam-assets.js icons data       # achievement icons, achievements.json and .csv
node tests/steam-assets.js text             # store-text.md and this file
node tests/steam-assets.js screens --ui-scale=100   # screenshots at 100% UI scale
```

## Sizes and where they come from

Valve's Steamworks documentation (partner.steamgames.com) could not be reached from the
machine that made these files, so the sizes below are the ones given in the asset brief,
which match Valve's published sizes as of 2024 and 2025. Check them against the live
docs before uploading.

| Asset | File | Pixels |
| --- | --- | --- |
| header capsule | `store/header_capsule.png` | 920 x 430 |
| small capsule | `store/small_capsule.png` | 462 x 174 |
| main capsule | `store/main_capsule.png` | 1232 x 706 |
| vertical capsule | `store/vertical_capsule.png` | 748 x 896 |
| page background | `store/page_background.png` | 1438 x 810 |
| library capsule | `store/library_capsule.png` | 600 x 900 |
| library header | `store/library_header.png` | 920 x 430 |
| library hero | `store/library_hero.png` | 3840 x 1240 |
| library logo | `store/library_logo.png` | 1280 x 720 |
| screenshots | `screenshots/*.png` | 1920 x 1080 |
| achievement icons | `achievements/<id>.jpg`, `achievements/<id>_locked.jpg` | 256 x 256 |
| community icon | `icons/community_icon.jpg` | 184 x 184 |
| client icon | `icons/client_icon.ico` | 16 to 256 |
| trailer | `trailer/bytetime-trailer.mp4` | 1920 x 1080, 30 fps |

Before uploading, compare these sizes with the current Steamworks pages "Store Graphical
Assets" and "Library Assets". If Valve has changed a size, change `CAPSULES` at the top
of the script and run it again.

## Store and library art

- Capsules show the real game desktop in Gelato (STORE_OS in the script; the owner
  chose to lead the store with a later version than Apricot, so the first look is less like a
  real OS), with the Byte Processor and Program Store, and the ByteTime wordmark and the
  apricot app logo on top. The wide capsules put the Byte Processor in front; the tall ones
  keep the left of the wallpaper so the name sits on clear sky. They are rendered at the exact
  size with device scale factor 1, using `src/css/*.css` and the bundled Noto Sans.
- `library_hero.png` has no text and no logo, as Steam asks. It is the Gelato wallpaper
  with the game's app and program icons floating in bubbles on the right.
- `library_logo.png` is a transparent PNG with only the logo and the wordmark.
- `page_background.png` shows all 10 OS version wallpapers in slanted strips, dimmed so
  store text reads well on top of it.
- `library_header.png` is the same picture as `header_capsule.png`.

## Screenshots

10 gameplay screenshots, 1920 x 1080. They are real play states built from saves made with
the game's own rules, so every number, unlock and email is one the game would show.
They use the in-game UI scale of 150% on a 1920 x 1080 screen (a 1280 x 720 page at device
scale 1.5), which is how the game looks in full screen at that setting and keeps text
readable in the store. `--ui-scale=100` renders a 1920 x 1080 page at scale 1 instead.

- `screenshots/01-apricot-processor.png`: Apricot, the first OS version: the PROCESS chip mid-click with its binary lamps and +Bytes pops, the Program Store, the Control Center and a Lucky Packet drifting past.
- `screenshots/02-gelato-performance.png`: Gelato: the Task Manager's Performance tab charting output over a long session of reinstalls, next to the Program Store with its late programs.
- `screenshots/03-setup-personalize.png`: ByteTime OS Setup after a reinstall, on the Personalize page: color schemes, user pictures and start buttons bought with Firmware.
- `screenshots/04-dango-firmware.png`: Dango: the Firmware app with the green banked Firmware bar and OS Upgrade ready for the next version.
- `screenshots/05-kulfi-late-game.png`: Kulfi, the last version: the start menu, a Packet Sorter round in progress and the Music app playing the Kulfi track.
- `screenshots/06-baklava-defrag.png`: Baklava: a Defrag round in progress, red blocks turning blue as they are fixed, with the Byte Processor beside it.
- `screenshots/07-fudge-achievements.png`: Fudge: the Achievements app, with over half the badges unlocked and one picked to show how it was earned.
- `screenshots/08-halva-mail.png`: Halva: Mail with new messages from the ByteTime OS team, and the Recycle Bin filling up with old files to delete for Bytes.
- `screenshots/09-churro-biscuit-update.png`: Churro: Biscuit, the cat from next door, sitting on top of the ByteTime Update app with two of today's three goals done, and her purr boost on the Byte Processor.
- `screenshots/10-icedbun-challenges.png`: Iced Bun: challenge installs in the Firmware app with Offline Control running (the Control Center says it is offline) and two finished, next to the Task Manager's Hall of Fame.

## Icons and trailer

- `icons/community_icon.jpg` (184 x 184 JPG, the apricot logo on title bar blue) and
  `icons/client_icon.ico` (16, 24, 32, 48, 64, 128 and 256 px) go in Steamworks, Library
  Assets. The same .ico is the exe icon (`build/icon.ico`). Each size is drawn
  from the logo SVG, not scaled down. Make them again with `node tests/make-icon.js`.
- `trailer/bytetime-trailer.mp4` is 30 s of real gameplay with the game's own music,
  H.264 at about 6 Mbps (two-pass, 10 Mbps target) and AAC 192 kbps. Steam asks for a
  high bitrate source of 5 Mbps or more. Make it again with `node tests/trailer.js`.

## Achievements

- `achievements.json` and `achievements.csv` list all 96 achievements with the columns
  apiName, displayName, description, hidden, icon and iconLocked.
- apiName is the achievement id in upper case (for example `BYTES_1KB`). The game calls
  Steam with exactly these names, so enter them in Steamworks as they are.
- Icons are 256 x 256 JPG. Each one is the in-game badge as a glossy medal: the same
  ribbon tails, category color and white category mark as the Achievements app (the mark
  is read from `badgeIcon()` in `src/js/icons.js`). A corner picture shows what the
  achievement is about (the program, app or OS version logo) and a label shows the amount
  or the version name. The locked icon is the same in gray. Secret achievements show a
  question mark when locked, and their real picture once earned.
- Mark the 9 achievements with hidden = true as Hidden in Steamworks.
