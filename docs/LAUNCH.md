# Launch checklist (owner)

Everything left before ByteTime can be released on Steam, in order. The code, art and
store files are ready; these steps need your accounts, your PC or your decisions.

About the links: they point to Valve's and the trademark offices' own pages. They could
not be opened from the cloud setup these docs were written in (its network blocks those
sites), so if one has moved, search the site for the page title given.

Rough timeline: about 5 to 8 weeks from opening the Steamworks account, mostly Valve's
waiting periods (30 days after the app fee, then at least 2 weeks of "Coming Soon").

## 1. Name check (done by the owner)

Status (2026-12-08): the owner checked the name. "ByteTime" is not registered, and the
closest match, "Byte of Time", ended in 2010. The searches below are kept for reference.

Search for "ByteTime" (and "Byte Time") in the classes for computer games and software
(class 9 and class 41):

- United States: USPTO Trademark Search, https://tmsearch.uspto.gov/
- European Union and many national offices at once: TMview, https://www.tmdn.org/tmview/
- Worldwide: WIPO Global Brand Database, https://branddb.wipo.int/
- Also search the Steam store, app stores and the web for games with the same name.

If anything close turns up, talk to a trademark lawyer before you pay for the store page.

## 2. The look (decided)

The desktop is original art, and no Windows name, logo or picture is used anywhere (a
test checks this). But Apricot's look (blue taskbar, green rounded "start" button, blue
title bars, green hills) reads as Windows XP at a glance. You chose to lead the store with
a later version: the capsules and library art now show Gelato (mint and candy colors), and
the game still starts in Apricot. If you want another version, any of 1 to 9 can be
rendered with `STORE_OS=<n> node tests/steam-assets.js store`.

When you upload screenshots, put a later version first (for example
`02-gelato-performance.png`), since the first one is the most visible. The trailer opens
on Gelato as well.

## 3. Steamworks account and App ID

Status (2026-12-08): the app fee is paid and onboarding is processing. Next: create the app
and send me the App ID. The 30-day release wait counts from the payment date, so the
earliest release is about 2027-01-07 (later if Coming Soon starts after 2026-12-24).

1. Join Steamworks and pay the Steam Direct fee (US$100 per game, which Valve pays back
   once the game earns US$1,000): https://partner.steamgames.com/steamdirect
2. Finish the onboarding: company or personal details, bank details, tax interview and
   identity check. Valve's guide: https://partner.steamgames.com/doc/gettingstarted
3. Create the app. Steam gives it an App ID. **Send me the App ID.**
4. Note the date you paid: Valve does not let a new app release until 30 days after the
   fee is paid.

## 4. Set up the app in Steamworks

Step by step instructions are in `docs/STEAM.md`. In short:

1. Achievements: add the 96 rows from `steam/achievements.csv` with their icons from
   `steam/achievements/`, then publish. https://partner.steamgames.com/doc/features/achievements
2. Steam Cloud: 100 MB and 100 files per user, Auto-Cloud on `ByteTime/saves`, pattern
   `*.json`. https://partner.steamgames.com/doc/features/cloud
3. Library icons: `steam/icons/community_icon.jpg` and `steam/icons/client_icon.ico`.
4. Upload a build with SteamPipe to a private beta branch (`docs/steampipe/` has the
   files). https://partner.steamgames.com/doc/sdk/uploading
5. Test from your Steam library: achievements unlock, Shift+Tab overlay works, and the
   save follows you to a second PC (Steam Cloud). Also the overlay check in PLAYTEST.md,
   step 3.

## 5. Store page

1. Upload the capsules and library art from `steam/store/`, the 10 screenshots from
   `steam/screenshots/` and the trailer `steam/trailer/bytetime-trailer.mp4`. Sizes:
   https://partner.steamgames.com/doc/store/assets
2. Paste the text from `steam/store-text.md` (short description, about this game,
   features, tags).
3. Fill in the content survey and the AI disclosure, and the age rating questionnaire,
   with the draft answers in `docs/STORE-FORMS.md`.
   https://partner.steamgames.com/doc/gettingstarted/contentsurvey
4. Set the price, supported languages (English) and system requirements (also in
   `docs/STORE-FORMS.md`).
5. Submit the store page for review. Valve says to allow several business days.
   https://partner.steamgames.com/doc/store/review_process
6. Once approved, publish it as "Coming Soon". It must be public for at least 2 weeks
   before release, and this is when wishlists start.
   https://partner.steamgames.com/doc/store/coming_soon

## 6. While the page is "Coming Soon"

1. Playtest with a few outside players (a Steam Playtest app or a private branch key).
   `PLAYTEST.md` has the questions to ask. https://partner.steamgames.com/doc/features/playtest
2. If you have access to a Steam Deck, try the game on it. Valve also reviews Deck
   compatibility on request. https://partner.steamgames.com/doc/steamdeck/compat
3. Send me what testers report; fixes go in before the release build.

## 7. Release

1. I build the final version (1.0.0 is already set) and you upload it with SteamPipe.
2. Submit the build for review (allow several business days).
3. Pick the release date (at least 30 days after the app fee and 2 weeks after Coming
   Soon went public), then press Release in Steamworks on the day.
   https://partner.steamgames.com/doc/store/releasing

## What I need from you

- The App ID, once you have it (step 3). With it I can add it to the build so the game
  restarts through Steam when started on its own.
- Anything testers report.
