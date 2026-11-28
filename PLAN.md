# ByteTime: Plan (approved by the owner)

## Summary

ByteTime is an incremental (idle) game for PC, sold on Steam. The game runs inside a
fictional early 2000s desktop operating system called ByteTime OS. You process data
into Bytes, buy programs that make Bytes for you, and unlock new desktop apps as you
grow. Each OS version is named after a sweet, in alphabetical order.

## Names

- Game title: ByteTime
- In-game OS: ByteTime OS
- OS version ladder (sweets, A to Z, avoiding Android's real codenames):
  1 Apricot, 2 Baklava, 3 Churro, 4 Dango, 5 Fudge, 6 Gelato, 7 Halva, 8 Iced Bun,
  9 Jalebi, 10 Kulfi, with more later as needed.
- A quick search found no Steam game named exactly "ByteTime". The owner should run a
  proper trademark check before the Steam store page goes live.

## Core loop

1. Click the Process button in the Byte Processor app to earn Bytes.
2. Spend Bytes on programs (generators) in the Program Store. Each one makes Bytes
   per second, and each copy costs 15% more than the last.
   Starting programs: Text Pad, Screensaver, Media Player, Web Crawler, Compiler, Server Rack.
3. Buy upgrades in the Control Center that multiply click power and program output.
   Upgrades appear once you reach set thresholds.
4. Bytes show in real units (B, KB, MB, GB, TB, PB, EB, ZB, YB), then in scientific notation.

## Desktop shell and how it ties into play

- Boot screen, then a single-user login screen, then the desktop.
- Desktop icons, taskbar, start menu, clock and system tray (save indicator).
- Windows can be dragged, focused, minimized, maximized and closed. Dialog boxes
  announce unlocks.
- Apps are game features, and they unlock through play:
  - Byte Processor: the click button (unlocked at start)
  - Program Store: buy programs (at start)
  - Control Center: upgrades (after the first program)
  - Mail: goals, hints and light story from in-game senders (at 1 KB)
  - Task Manager: stats and production breakdown (at 50 KB)
  - Defrag: a short mini-game that gives a timed boost (batch 2)
  - Recycle Bin: deleted junk files that give small one-time bonuses (batch 2)
  - Settings: save export and import, autosave interval, hard reset
- Every OS version brings a new color theme and a wallpaper drawn in code
  (soft hills, sky gradient and so on), all original.

## Prestige

- Layer 1, Reinstall: wipe Bytes, programs and upgrades. Earn Firmware based on lifetime
  Bytes. Firmware buys permanent boosts that carry across reinstalls.
- Layer 2, OS Upgrade: wipe Firmware and everything below it, and move to the next sweet
  version. Each version gives a large permanent multiplier, a new theme, and new apps or
  mechanics.

## Saving

- The game saves a JSON file in the Electron user data folder, so Steam Auto-Cloud can sync it.
- Autosave every 10 seconds, plus a save on quit. The last 3 saves are kept as backups.
- Save files carry a version number so older saves can be migrated.
- Export and import go through a text string in Settings.
- Offline progress: when you come back, a "While you were away" dialog shows what you
  earned. It is capped at 8 hours at first, and upgrades can raise the cap.
- When the game runs in a plain browser for development, it falls back to localStorage.

## Tech

- Electron with plain HTML, CSS and JavaScript (no framework). It stays small and simple.
- electron-builder makes the Windows build (Linux and macOS are possible later).
- Fonts: one bundled font with an open license that allows commercial use (Noto Sans,
  SIL OFL). No web font CDN, because the game must work offline. Fonts are listed in CREDITS.md.
- All art is drawn in CSS, SVG or canvas, or is a new asset made for this project.
  There are no OS logos, names, wallpapers, icons or sounds from any real product.
- Tests: Playwright drives the game in headless Chromium and in Electron. Every
  feature gets a scripted run with screenshots before I call it done.

## Steam (later batch)

- steamworks.js for achievements and an overlay check. Steam Auto-Cloud on the save folder.
- The owner needs a Steamworks partner account, the app fee and an App ID. I can't do
  those steps for you. I will write down what is needed when we get there.
- Store page assets (capsules, screenshots, trailer) are made near release.

## Batches

1. First playable: Electron app boots into the shell. Core loop, 6 programs, the first
   upgrade tier, saving with autosave and offline progress, plus Mail and Task Manager
   unlocking through play. Settings has export, import and reset.
2. Reinstall prestige, Firmware shop, Defrag mini-game, Recycle Bin, more upgrades, balance pass.
   Added at the owner's request: settings in the start menu and a tabbed Settings app
   (display, resolution, texture quality, sound, gameplay).
3. OS Upgrade layer, version themes and wallpapers, in-game achievements, sound (original,
   made in code). Added at the owner's request: an email for every achievement, and a
   Setup screen during each reinstall where Firmware also buys cosmetics (wallpapers,
   user pictures, start button colors and other small things that do not add output).
4. Steam integration, Windows packaging, store prep.

## Repo

Suggested: `bytetime` on the luckyajinn account, private (it is a commercial game).
I will not create it myself. Please create it, or tell me I may.
