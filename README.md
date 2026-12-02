# Mithu's Island

A calm, pressure-free 3D island for a UKG child, built with plain JavaScript, three.js 0.187 and Vite.
A unicorn guide, Mithu, speaks every prompt. The **Sound Garden** (English phonics) and **Akshar Pond**
(Hindi) are built; Counting Farm (maths) shows a sleeping friend until it lands.

Akshar Pond teaches the 13 स्वर, then the 33 व्यंजन and क्ष त्र ज्ञ श्र. She can catch a letter, find the
picture that starts with a letter (कमल for क), trace it (top line last), join letters into two-letter words
(जल, घर, नल, फल, कप, बस; they wake after 12 steady aksharas) and read आ matra words (राजा, गाना, पापा; they wake
after 4 steady two-letter words). Mithu speaks Hindi when the device has a Hindi voice, otherwise roman names in
English.

```
npm install
npm run play      # opens the island in your browser
npm run build     # static files in dist/, play with no network once loaded
npm test          # unit tests (Vitest)
npm run e2e       # browser journeys (Playwright, builds and serves dist/)
```

## Rules the game keeps

No timers, scores, lives, streaks, red crosses or game-over screens. A miss makes the item wiggle and Mithu
repeats the prompt; after 2 misses the right answer glows. Every 5 prompts she picks a sticker whatever she
answered. She chooses where to play. Play winds down gently at the length a parent sets (default 15 minutes,
or off). Practice adapts out of sight: 7 of 10 prompts are things she knows, and a new letter joins when 4 of
5 current ones are steady. Nothing leaves the device.

## Publishing and installing

`.github/workflows/pages.yml` publishes `dist/` to GitHub Pages on every push to `main`, after the unit tests and
`node scripts/check-public.mjs dist`, which fails if a file carries an email address, a home-folder path, a recording
or a saved progress file. In the repository settings, set Pages source to GitHub Actions once.

On the tablet, open the address once while online, then use Share, Add to Home Screen (Safari) or Install app (Chrome).
A service worker caches every built file, so the game then plays with no network. A new publish replaces the
cache on the next launch. Progress, settings and recordings stay in that browser only.

## Layout

- `src/engine/` adaptive practice, round, progress store, settings, wind-down (pure, unit tested; shared by later play spots)
- `src/data/` phonics and akshar content, tracing strokes and Mithu's words (English and Hindi)
- `src/world/` three.js island, unicorn guide and choice cards
- `src/activities/` finger tracing and the Akshar Pond prompts
- `src/audio/` device voices and parent-recorded clips (IndexedDB)
- `src/ui/parent.js` the grown-up corner (gate, settings, recorder, reset)

## Voices

Device voices only. Device voices cannot say a pure "sss", so until a parent records the sound in the
grown-up corner Mithu says "s, as in sun". Missing voices are named in the corner with how to add them.
Fonts (Andika, Noto Sans Devanagari, OFL-1.1) are bundled.

## Akshar tracing guides

`src/data/akshar-strokes.js` is generated: `node tools/make-akshar-strokes.mjs` thins the bundled Noto Sans
Devanagari glyphs to strokes (top line last) and `node tools/strokes-sheet.mjs out.png` draws them over the font
for a look. Pass `FIT=<file>` to both. The font skeleton cannot draw every letter (dots, loops, tails), so
hand corrections live in `tools/akshar-stroke-fixes.mjs`; the generator applies them, so a rerun keeps them.

`npm run e2e` serves on port 4173; set `E2E_PORT` when something else holds it. Runs are silent: Chromium is launched with `--mute-audio` and every spec imports `test` from `e2e/base.js`, which replaces speech and mutes audio clips, so a new spec must do the same.
