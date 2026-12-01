# Mithu's Island

A calm, pressure-free 3D island for a UKG child, built with plain JavaScript, three.js 0.187 and Vite.
A unicorn guide, Mithu, speaks every prompt. The **Sound Garden** (English phonics) and the **Counting Farm**
(maths) are built; Akshar Pond (Hindi) shows a sleeping friend until it lands.

The Counting Farm has seven activities: feed the bunny (give N bananas while Mithu counts each one aloud),
which number, more or less, ducks come (adding within 9), birds fly away (taking away within 9), finish a
bead pattern, and find every shape at any size or turn. Mithu counts in English, or in Hindi (एक, दो, तीन)
when the grown-up picks Hindi and the device has a Hindi voice. Counting reaches 20; numerals 1 to 9, then
10 up to the number range set in the grown-up corner (10, 20, 50 or 100; default 100). Each new number joins
only after the earlier ones are steady, so numbers past 20 come late.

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

- `src/engine/` adaptive practice, farm prompt generators (`numeracy.js`), round, progress store, settings, wind-down (pure, unit tested; shared by later play spots)
- `src/data/` phonics content and Mithu's words (English and Hindi)
- `src/world/` three.js island, unicorn guide and choice cards
- `src/activities/` finger tracing and the Counting Farm prompts (`farm.js`)
- `src/audio/` device voices and parent-recorded clips (IndexedDB)
- `src/ui/parent.js` the grown-up corner (gate, settings, recorder, reset)

## Voices

Device voices only. Device voices cannot say a pure "sss", so until a parent records the sound in the
grown-up corner Mithu says "s, as in sun". Missing voices are named in the corner with how to add them.
Fonts (Andika, Noto Sans Devanagari, OFL-1.1) are bundled.
