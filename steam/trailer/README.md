# ByteTime trailer

`bytetime-trailer.mp4`: 30 seconds, 1920 x 1080, 30 fps, H.264 (yuv420p, faststart) with
AAC stereo audio, about 4.4 MB, loudness about -16 LUFS.

## How it is made

`node tests/trailer.js` records real gameplay and builds the file. It takes a few minutes.

- Every scene opens the real game (`src/`) in headless Chromium with a save staged by
  `buildSave()` from `tests/steam-assets.js`, at a 1280 x 720 page with device scale 1.5
  (the in-game 150% UI scale on a 1920 x 1080 screen).
- Scenes are recorded in real time with the browser's screencast (JPEG frames with their
  timestamps), and ffmpeg turns them into a constant 30 fps video.
- Headless Chromium draws no mouse pointer, so the script adds its own small arrow cursor
  and click ripple that follow the real mouse events.
- The music is the game's own, rendered from `src/js/music.js`: Apricot Morning, then a
  crossfade to Iced Bun Bakery for the version montage and the end card, with a fade in
  and a fade out. The in-game sound effects are not in the trailer (Web Audio is not part
  of the screen recording).
- `node tests/trailer.js --work=DIR` keeps the frames and audio in DIR for inspection.

## Scenes

| Time | Scene |
| --- | --- |
| 0.0 to 9.6 s | Boot screen, login, first clicks on the PROCESS chip, first programs, Control Center opens, Buy All |
| 9.6 to 13.6 s | A Lucky Packet drifts in and is clicked: output x7 |
| 13.6 to 17.6 s | Defrag, clicking the red blocks |
| 17.6 to 20.7 s | Packet Sorter |
| 20.7 to 24.7 s | Reinstall, then ByteTime OS Setup |
| 24.7 to 27.7 s | OS version montage: Baklava, Dango, Gelato, Jalebi, Kulfi |
| 27.7 to 30.0 s | End card: the logo, "ByteTime", "Click. Process. Reinstall. Upgrade." |

## Before uploading to Steam

Check Valve's current trailer requirements in Steamworks (they could not be looked up
when this was made). Valve generally asks for real gameplay, a 1920 x 1080 H.264 MP4 at a
high bitrate, and no review quotes or prices in the video. Steam autoplays trailers
muted, so the first seconds should read without sound, which this one does.
