# Store forms: draft answers

Draft answers for the Steamworks forms that ask about the game's content. Read each
question as Valve words it on the day you fill it in, because Valve changes these forms
from time to time, and change any answer that no longer fits. Everything here was checked
against the game's code and text on 2026-12-04.

## Content survey: AI disclosure

Valve asks whether AI was used to make the game, in two parts.

**Pre-generated content (made with AI during development): Yes.**

Suggested text (edit it into your own words):

> ByteTime was made with the help of AI tools. AI assistants wrote much of the code, the
> in-game writing (emails, help pages, achievement names) and the code that draws the art
> and plays the music and sound effects. All art and audio is drawn and synthesized by the
> game's own code while it runs; no AI image or audio files are shipped. I directed the
> project, chose and reviewed every part, and playtested it myself.

**Live-generated content (AI that runs while people play): No.**

The game has no AI at run time and makes no network calls. Nothing is generated for the
player by an AI service.

## Content survey: mature content

Answer No to every mature content question (nudity or sexual content, violence or gore,
general mature content, adult only content). The game has:

- No violence, blood, weapons, sexual content, drugs, alcohol or tobacco.
- No swearing. A search of all game text found none.
- No real gambling. Lucky Packets and pop-up prizes give random in-game boosts, but they
  cost nothing, cannot be bought, and nothing in the game can be paid for with money.
- The "pop-up offer" windows are a joke on old desktop ads. They are not real ads and
  link nowhere.

## Age rating questionnaire (IARC, inside Steamworks)

Steamworks asks the same kinds of questions as the content survey to give ratings for
several regions at once. Expected answers for ByteTime:

| Question area | Answer |
| --- | --- |
| Violence, blood, fear | None |
| Sexual content, nudity | None |
| Language | None |
| Drugs, alcohol, tobacco | None |
| Gambling or simulated gambling | No. Random rewards are free and cannot be bought or traded |
| Players can talk or share content with each other | No (single player, offline) |
| The game shares the player's location or personal data | No (no network use) |
| In-game purchases | No |

The likely result is the lowest age rating in each region.

## Other store fields

- **Supported languages:** English (interface and text; there is no voice acting).
- **Controller support:** Partial. Every menu works with a controller (tests/gamepad.test.js),
  but do not claim Full Controller Support until it has been tried on a real Steam Deck.
- **Steam Cloud:** Yes (see docs/STEAM.md, part 4).
- **Achievements:** Yes, 96.
- **Single player:** Yes. Online features: None.

### System requirements (Windows)

| | Minimum |
| --- | --- |
| OS | Windows 10 64-bit |
| Processor | Any dual-core x64 processor |
| Memory | 4 GB RAM |
| Graphics | Any graphics card that runs Windows 10 |
| Storage | 400 MB available space (the unpacked game is about 290 MB) |

These are cautious estimates, not tested limits. Electron 45 needs Windows 10 or newer
and a 64-bit system. The game itself is light (a desktop with a few windows).
