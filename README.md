# Mithu's Island

A calm, pressure-free 3D island for a UKG child, built with plain JavaScript, three.js 0.187 and Vite.
Every 5 prompts she picks one of 96 stickers (six sets of 16; the picker offers ones she lacks) and the 📖 book on the island keeps them all, newest first; Mithu names each in English or Hindi.
A unicorn guide, Mithu, speaks every prompt. The **Sound Garden** (English phonics), **Akshar Pond**
(Hindi) and the **Counting Farm** (maths) are all built.

The Counting Farm has seven activities: feed the bunny (give N bananas while Mithu counts each one aloud),
which number, more or less, ducks come (adding within 9), birds fly away (taking away within 9), finish a
bead pattern, and find every shape at any size or turn. Mithu counts in English, or in Hindi (एक, दो, तीन)
when the grown-up picks Hindi. Counting reaches 20; numerals 1 to 9, then
10 up to the number range set in the grown-up corner (10, 20, 50 or 100; default 100). Each new number joins
only after the earlier ones are steady, so numbers past 20 come late.

Akshar Pond teaches the 13 स्वर, then the 33 व्यंजन and क्ष त्र ज्ञ श्र. She can catch a letter, find the
picture that starts with a letter (कमल for क), trace it (top line last), join letters into two-letter words
(जल, घर, नल, फल, कप, बस; they wake after 12 aksharas are right on two different days) and read आ matra words (राजा, गाना, पापा; they wake
after 4 two-letter words are right on two different days). Mithu speaks Hindi on every device, from her own clips.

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

An item counts as **known** only after first-try right answers on 4 different days spanning at least 11 days: the day
she gets it (two in a row), the next day, 3 days later, a week later. Each right answer on or after the day an item
is due moves it up one box; a miss moves it down one, never below "got it today". Known items return every 3 to 4
weeks. Practice asks what is due today first (at most 20 different items a session), then what she is still
learning (new, getting it and got it today); an item in the 3-day, week or known box that is not due comes at most
once a session, and only when nothing else is left. Harder games (Blend train, joining letters, आ
words) open when enough items have been right on two different days. Days come from the tablet's own date. Progress is
saved as version 2 (`mithu.progress.v2`); a version 1 save moves over on first load (steady becomes "asked next day"
and due today, getting it and meeting become new), the old entry stays in place, and stickers carry over. The
grown-up corner lists per play spot what is Known, Learning, Next up and Often mixed up; the child never sees it.

### Rungs that wake up

Each play spot has a ladder of further rungs (`src/engine/ladder.js`): Sound Garden reads a word, then sh/ch/th
sounds, words with them, tricky words and phrases; Akshar Pond goes to 2- and 3-letter words, short then long matras
and phrases; Counting Farm adds before/after/between, same groups, longer/shorter/taller, finding a shape,
add and take away within 20, tens and ones to 99, and counting in 2s, 5s and 10s. A rung opens when 12 items of the
rung before it (all of them, if there are fewer) have been right on two different days. An open rung shows as a
🌱 door in its play spot's menu, and Mithu says once on the island that something new woke up (`progress.woke`
remembers which). Each word list names its source in `src/data/phonics.js` and `src/data/akshar.js`; the new
lines are listed by `rungLines()` in `src/audio/lines.js` and play in the device voice until `npm run voices`
makes their clips.

## The play spot registry and the learning map

`src/engine/spots.js` lists every play spot once: name, place on the island, subjects and NEP tags. The island buttons (up to 7, in two rows on a narrow screen), the tap places, the learning map, the
suggestion and the home ideas all read it. Story Nest and the Art and Music corner are
registered with `open: false`, so they stay off the island until each one's own activity is built and sets `open: true`.
`?hooks=1&open=story,rainbow,woods,art` forces them open for the browser journey only.

Every item carries an NEP tag, a goal and a competency code from NCERT's "Learning Outcomes at the Foundational
Stage" (`src/data/nep.js`; a test checks each tag exists in that list and sits under its goal). The grown-up corner's
"Learning map" shows one row per NCF-FS goal: the spots that practise it, what is Known, Learning, Next up and Often
mixed up, minutes per spot over the last 7 days (`progress.played`, kept 14 days), and for goals a tap cannot judge
fairly a Balvatika 3 example left to the grown-up. A red/green note appears when the pair was mixed up on 3 or more days.

The corner also shows one try-at-home idea a day (`src/data/home.js`, picked from what she played last) and, said at
sunset after goodnight, one goodnight mission that is never checked; a switch in the corner turns missions off. Once
a session on the island Mithu names one spot and it glows: the weekly focus the grown-up set (it lasts 7 days) or the spot
with the most skills due. She still chooses where to play.

## Wonder Woods

Wonder Woods (back left, among the trees) asks about the world around her, in 87 skills over 7 doors: animals (homes, babies, who hatches from an egg, who says moo), plants (fruit, vegetable, on a tree or under the ground, what a plant needs), weather and what to wear, the order of the day and the night sky, body and senses, safe and healthy choices, and why things float, sink or melt. `src/data/woods.js` lists every skill; `src/activities/woods.js` builds a prompt. Each question is a tap on one of three pictures (no reading): a "map" question has its own right picture ("Where does the fish live?"), a "class" question has one right member and two foils ("Which one is a fruit?"). Each kind of question is its own engine subject in each language (`woods:homes:hi`), so due skills, new skills, mix-ups and "known" work as everywhere else, and the English skill never marks the Hindi one. Nothing asks what her family eats, wears or does. Each kind carries an NEP tag; the competency codes C-1.2, C-1.3 and C-2.4 are the nearest codes under their goals and were not re-read against NCERT's PDF.
## Rainbow Hill

Under the rainbow arch (`src/activities/rainbow.js`, `src/engine/rainbow.js`, `src/data/rainbow.js`). Five games, each a KILG-41
subject tracked apart in each language (`rainbow:name:en`, `rainbow:name:hi`, and so on) and tagged with NCERT Balvatika 3
competencies: **Name the colour** (ten colours, CG-2 C-2.1), **On, under, behind** (CG-8 C-8.8), **Odd one out** by colour,
size or kind (CG-7 C-7.1), **Sort into baskets** by kind or colour, two then three baskets (CG-8 C-8.1) and the **Colour hunt**
(find every red thing among six; CG-2 C-2.1), a 🌱 door that wakes by the ladder's rule once every colour name is right on two days.
Sorting by colour uses only colours she has got. Fairness: every round has one clear right answer taken by a tap, Mithu says the
question aloud, and no round sets red against green (or another lookalike pair) where only colour tells the cards apart; a lasting
red and green mix-up shows as a plain note in the grown-up corner. The new lines play in the device voice until `npm run voices`
makes their clips (they are listed as rung lines, so the clip test does not require them yet).

## The island grows with her

A letter, akshara or farm skill shows on the island as a bud once she has got it (box 1, "got it today") and as a bloom once she knows it (box 4): flowers in the Sound Garden, lotuses in Akshar Pond, plants and animals in front of the barn. Each item keeps the highest stage it ever reached (`grown`), so a later slip never takes a bud or bloom away; saves from before it fall back to the box. The island never shows a number, count or empty place; the pond and farm have 24 places each and share them between neighbouring items (`src/engine/garden.js`). Flowers and lotuses are instanced meshes (a few draw calls however many grow). When she is back on the island after an item first blooms, Mithu makes her cheer face and says a cheer line, at most once a session.

## Publishing and installing

`.github/workflows/pages.yml` publishes `dist/` to GitHub Pages on every push to `main`, after the unit tests and
`node scripts/check-public.mjs dist`, which fails if a file carries an email address, a home-folder path, a recording
or a saved progress file. The one recording it lets through is a voice clip: an `.mp3` listed in `public/voice/manifest.json`. In the repository settings, set Pages source to GitHub Actions once.

On the tablet, open the address once while online, then use Share, Add to Home Screen (Safari) or Install app (Chrome).
A service worker caches every built file, so the game then plays with no network. Opening the game while online
loads the newest publish, and the cache is replaced behind it; offline it opens the saved copy. Progress, settings and recordings stay in that browser only.

## Layout

- `src/engine/` adaptive practice and spaced boxes, grown-up view (`overview.js`), farm prompt generators (`numeracy.js`), rung opening (`ladder.js`), round, progress store, settings, wind-down (pure, unit tested; shared by the play spots)
- `src/data/` phonics and akshar content, tracing strokes and Mithu's words (English and Hindi)
- `src/world/` three.js island, unicorn guide and choice cards
- `src/activities/` Rainbow Hill's games (`rainbow.js`), finger tracing, the Akshar Pond prompts (`pond.js`), the Sound Garden rungs (`garden.js`) and the Counting Farm prompts (`farm.js`)
- `src/audio/` Mithu's voice clips and device voices (`voice.js`), the list of every line she says (`lines.js`) and parent-recorded sounds (`clips.js`, IndexedDB)
- `src/engine/spots.js` the play spot registry; `learningmap.js` and `home.js` feed the grown-up corner
- `scripts/make-voices.mjs` makes the voice clips; `public/voice/` holds them and their manifest
- `src/ui/parent.js` the grown-up corner (gate, settings, recorder, reset)

## Voices

Every fixed line Mithu says is a pre-made clip from Sarvam's Bulbul v4 Flash voice, in English and in Hindi. The
clips ship with the game (`public/voice/`, about 1,100 small 48 kbps mono MP3s listed in `manifest.json`), so they play offline and
nothing is sent anywhere while a child plays. The device voice says only her name and any line without a clip, so
the grown-up corner still names a missing device voice. A parent's recording of a letter plays instead of its clip.

Counting sentences are whole clips up to 20. Past 20 a number is joined on: "Can you find the number" and
"forty-five" are two clips played back to back.

The clips are made once, on a computer, by `npm run voices`. It lists every line from the game's own strings and
data (`src/audio/lines.js`), sends only the lines that have no clip yet, and writes the clips and manifest. A new
line costs a few paise; `npm run voices -- --dry` counts the characters without spending any. It needs a Sarvam key
in `SARVAM_API_KEY` (never in the game or the repository), and the voice named in `scripts/voice-config.mjs`; a new
voice remakes every line and removes the old files once the whole set is made. Bulbul v4 Flash costs 2 rupees per
1,000 characters; the whole set is about 12,900 characters.

Every clip is re-encoded to 48 kbps mono (`scripts/reencode-voices.mjs`, which needs `ffmpeg`; `npm run voices` does
the same to each new clip), and a test fails any clip above that rate. The built download is held under 80 MB by
`scripts/check-public.mjs dist`.

Device voices cannot say a pure "sss", and neither do the clips, so until a parent records the sound in the grown-up
corner Mithu says "s, as in sun".
Fonts (Andika, Noto Sans Devanagari, OFL-1.1) are bundled.

## Akshar tracing guides

`src/data/akshar-strokes.js` is generated: `node tools/make-akshar-strokes.mjs` thins the bundled Noto Sans
Devanagari glyphs to strokes (top line last) and `node tools/strokes-sheet.mjs out.png` draws them over the font
for a look. Pass `FIT=<file>` to both. The font skeleton cannot draw every letter (dots, loops, tails), so
hand corrections live in `tools/akshar-stroke-fixes.mjs`; the generator applies them, so a rerun keeps them.

`npm run e2e` serves on port 4173; set `E2E_PORT` when something else holds it. Runs are silent: Chromium is launched with `--mute-audio` and every spec imports `test` from `e2e/base.js`, which replaces speech and mutes audio clips, so a new spec must do the same.
