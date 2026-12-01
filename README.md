# Mithu's Island

A calm, pressure-free 3D island for a UKG child, built with plain JavaScript, three.js 0.187 and Vite.
A unicorn guide, Mithu, speaks every prompt. Piece A, the **Sound Garden** (English phonics), is built;
Akshar Pond (Hindi) and Counting Farm (maths) show a sleeping friend until they land.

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

## Layout

- `src/engine/` adaptive practice, round, progress store, settings, wind-down (pure, unit tested; shared by later play spots)
- `src/data/` phonics content and Mithu's words (English and Hindi)
- `src/world/` three.js island, unicorn guide and choice cards
- `src/activities/` finger tracing
- `src/audio/` device voices and parent-recorded clips (IndexedDB)
- `src/ui/parent.js` the grown-up corner (gate, settings, recorder, reset)

## Voices

Device voices only. Device voices cannot say a pure "sss", so until a parent records the sound in the
grown-up corner Mithu says "s, as in sun". Missing voices are named in the corner with how to add them.
Fonts (Andika, Noto Sans Devanagari, OFL-1.1) are bundled.
