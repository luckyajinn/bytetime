# Credits

## Fonts

- Noto Sans, Copyright 2022 The Noto Project Authors. SIL Open Font License 1.1,
  which allows use in commercial games. Full text in `src/fonts/OFL.txt`.
  Source: https://github.com/notofonts/latin-greek-cyrillic

## Libraries

- Electron (MIT) for the desktop app.
- steamworks.js (MIT, https://github.com/ceifa/steamworks.js) for Steam achievements and
  the overlay. It includes Valve's Steamworks redistributable (steam_api64.dll), which
  Valve allows games to ship under the Steamworks SDK terms.

## Art

All icons, the ByteTime OS logos for all 10 versions, window chrome, all wallpapers, user
pictures and achievement badges were drawn in code (SVG and CSS) for this project. No
assets were taken from any real operating system or other game.

## Audio

All sound effects, the 10 music tracks and the PC ambience are original and synthesized at
play time with the Web Audio API (src/js/sound.js, music.js, ambience.js). There are no
audio files.

## How it was made

ByteTime was made with the help of AI tools. AI assistants wrote much of the code, the
in-game writing and the code that draws the art and plays the music and sound effects,
under the developer's direction and review. All art and audio is drawn and synthesized by
the game's own code while it runs; no AI image or audio files are shipped, and the game
uses no AI while you play. Steam's AI disclosure for the store page is drafted in
`docs/STORE-FORMS.md`.
