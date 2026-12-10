// Intent (approved plan, Sarvam voice part): every fixed line Mithu says plays a pre-made clip, offline; the
// device voice says only her name and lines without a clip.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSubject } from '../src/engine/adaptive.js';
import { farmOrder, FARM_KINDS } from '../src/engine/numeracy.js';
import { buildFarmPrompt } from '../src/activities/farm.js';
import { STRINGS } from '../src/data/strings.js';
import { EN_WORDS, HI_WORDS } from '../src/data/numbers.js';
import { AKSHAR_ORDER, JOIN_WORDS, MATRA_WORDS } from '../src/data/akshar.js';
import { POND_KINDS, pondPrompt } from '../src/activities/pond.js';
import { STEADY } from '../src/engine/adaptive.js';
import { maxClipBytes } from '../scripts/voice-config.mjs';
import { statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { mp3Rate } from '../scripts/mp3.mjs';
import { toClipRate, CLIP_KBPS } from '../scripts/reencode-voices.mjs';
import { PHRASES } from '../src/data/variety.js';
import { exampleWord, soundLine, clipKey, fixedLines, resolveClips, splitAtNumber } from '../src/audio/lines.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(`${root}public/voice/manifest.json`, 'utf8'));
const has = (key) => key in manifest.clips;

function lcg(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

// Intent: approved plan KILG-47, island-frame: every voice clip is 48 kbps mono so the download stays under 80 MB
// with the new spots; a clip made or merged at a higher rate fails here until `node scripts/reencode-voices.mjs`.
describe('clip rate', () => {
  it('every clip the manifest lists is 48 kbps or less, read from its own frame headers', () => {
    const over = [...new Set(Object.values(manifest.clips))].filter((file) => mp3Rate(readFileSync(`${root}public/voice/${file}`)).maxKbps > 48);
    expect(over).toEqual([]);
  });
  it('the runaway bound counts 6,000 bytes a second', () => {
    expect(maxClipBytes('x'.repeat(10))).toBe(42000); // 10 characters: 4 + 0.3 * 10 = 7 seconds at 6,000 bytes a second
  });
  const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  it.skipIf(!hasFfmpeg)('re-encoding takes a 128 kbps clip to 48 kbps, keeps its length and is a no-op the second time', () => {
    const made = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=2', '-ar', '22050', '-ac', '1', '-b:a', '128k', '-f', 'mp3', 'pipe:1'], { maxBuffer: 1 << 24 }).stdout;
    expect(mp3Rate(made).maxKbps).toBe(128);
    const small = toClipRate(made);
    const r = mp3Rate(small);
    expect(r.maxKbps).toBe(CLIP_KBPS);
    expect(r.seconds).toBeGreaterThan(1.9);
    expect(r.seconds).toBeLessThan(2.2);
    expect(small.length).toBeLessThan(made.length * 0.45);
  });
});

describe('every line has a clip', () => {
  // Review finding: a 63 s clip for a 37-character line must never ship; the bound is the maker's own.
  it('no clip is a runaway for its text, and the bound rejects the 63 s one', () => {
    const long = Object.entries(manifest.clips).filter(([key, file]) => statSync(`${root}public/voice/${file}`).size > maxClipBytes(key.slice(key.indexOf('|') + 1)));
    expect(long).toEqual([]);
    expect(1009789).toBeGreaterThan(maxClipBytes('नमस्ते! मैं मिठू हूँ। चलो कहाँ खेलें?'));
  });
  it('each fixed line, in both languages, is a clip file that exists', () => {
    const missing = fixedLines().filter((l) => !l.rung).filter((l) => !has(clipKey(l.lang, l.text)) || !existsSync(`${root}public/voice/${manifest.clips[clipKey(l.lang, l.text)]}`));
    expect(missing).toEqual([]);
  });

  it('the manifest lists no clip for a line the game no longer says', () => {
    const wanted = new Set(fixedLines().map((l) => clipKey(l.lang, l.text)));
    expect(Object.keys(manifest.clips).filter((k) => !wanted.has(k))).toEqual([]);
  });

  // The farm builds its sentences from templates and numbers, so run the real builders at every number.
  it.each(['en', 'hi'])('every sentence a farm prompt speaks in %s resolves to clips', (lang) => {
    const unresolved = new Set();
    for (const kind of FARM_KINDS) {
      const order = farmOrder(kind, 100);
      const sub = createSubject(order);
      for (const id of order) { sub.introduced.includes(id) || sub.introduced.push(id); sub.items[id] ??= { step: 0, seen: 0, right: 0, missed: 0 }; }
      const rng = lcg(5);
      const vrng = lcg(11);
      for (let i = 0; i < 400; i++) {
        const spec = buildFarmPrompt(kind, sub, { lang, T: STRINGS[lang], cap: 100, rng, vrng, w: 1180, h: 820 });
        const said = [...spec.parts, ...spec.script.flatMap((s) => s.say ?? [])];
        said.forEach((p) => resolveClips(p.text, p.lang, has) || unresolved.add(p.text));
        // the sentence she hears after a right tap and after a miss is spoken from clips too
        const api = { world: { wiggle() {}, glow() {}, moveCard() {}, bloom() {} }, say: (parts) => parts.forEach((p) => resolveClips(p.text, p.lang, has) || unresolved.add(p.text)), succeed: (m, lead = []) => lead.forEach((p) => resolveClips(p.text, p.lang, has) || unresolved.add(p.text)) };
        if (kind === 'feed') { spec.tap('bunny', api); for (let k = 0; k < spec.target; k++) spec.tap(`b${k}`, api); spec.tap('bunny', api); }
      }
    }
    expect([...unresolved]).toEqual([]);
  });

  // The pond builds its sentences in pond.js, so run the real builder for every kind and letter, with and without a parent recording.
  it('every sentence a pond prompt speaks in Hindi resolves to clips', () => {
    const subject = (ids, steady) => {
      const sub = createSubject(ids);
      for (const id of ids) { sub.introduced.includes(id) || sub.introduced.push(id); sub.items[id] ??= { step: 0, seen: 0, right: 0, missed: 0 }; }
      ids.slice(0, steady).forEach((id) => { sub.items[id].step = STEADY; });
      return sub;
    };
    const unresolved = new Set();
    for (const kind of POND_KINDS) {
      for (const [steady, clips] of [[0, null], [99, null], [0, new Set(AKSHAR_ORDER.slice(0, 20))]]) {
        const rng = lcg(7);
        const vrng = lcg(13);
        for (let i = 0; i < 400; i++) {
          const p = pondPrompt(kind, {
            akshar: subject(AKSHAR_ORDER, steady),
            join: subject(JOIN_WORDS.map((w) => w.word), steady),
            matra: subject(MATRA_WORDS.map((w) => w.word), steady),
            hi: true, clips, rng, vrng,
          });
          [...p.parts, ...(p.afterWord ? [p.afterWord] : [])].filter((x) => x.text)
            .forEach((x) => resolveClips(x.text, x.lang, has) || unresolved.add(`${kind}: ${x.text}`));
        }
      }
    }
    expect([...unresolved]).toEqual([]);
  });

  it('the garden sound line is the one the game says, and x falls back to the box picture word', () => {
    expect(soundLine('s')).toBe('s, as in sun');
    expect(exampleWord('x')).toBe('box');
    expect(has(clipKey('en', soundLine('x')))).toBe(true);
  });

  it('a line without a clip resolves to nothing, so the device voice speaks it', () => {
    expect(resolveClips('A line nobody recorded', 'en', has)).toBeNull();
    expect(resolveClips('Can you find the number forty-five?', 'en', () => false)).toBeNull();
  });
});

describe('numbers past twenty are joined from two clips', () => {
  it('"Can you find the number forty-five?" is the sentence clip then the number clip', () => {
    expect(splitAtNumber('Can you find the number forty-five?', 'en')).toEqual(['Can you find the number', 'forty-five']);
    expect(splitAtNumber('क्या तुम संख्या पैंतालीस ढूँढ सकते हो?', 'hi')).toEqual(['क्या तुम संख्या', 'पैंतालीस', 'ढूँढ सकते हो?']);
  });
  it('at every number from 21 to 100 the split keeps the number word and drops nothing else', () => {
    for (const lang of ['en', 'hi']) {
      const words = lang === 'en' ? EN_WORDS : HI_WORDS;
      for (let n = 21; n <= 100; n++) {
        for (const template of PHRASES[lang].findNumber) {
          const line = template.replace('{x}', words[n]);
          const pieces = splitAtNumber(line, lang);
          expect(pieces).toContain(words[n]);
          expect(pieces.join(' ').replace(/[.?!।,\s]/g, '')).toBe(line.replace(/[.?!।,\s]/g, ''));
        }
      }
    }
  });
  it('a number up to twenty is not split: the whole sentence is one clip', () => {
    for (const [lang, w] of [['en', 'twenty'], ['hi', 'बीस']]) {
      for (const template of PHRASES[lang].findNumber) expect(splitAtNumber(template.replace('{x}', w), lang)).toBeNull();
    }
  });
});

describe("her name is the only thing the device voice says in a greeting", () => {
  it.each(['en', 'hi'])('the lead, her name and the tail read as the whole %s line', (lang) => {
    const T = STRINGS[lang];
    expect(T.hello('Anya')).toBe(`${T.helloLead} Anya! ${T.helloTail}`);
    expect(T.sunset('Anya')).toBe(`${T.sunsetLead} Anya${lang === 'hi' ? '।' : '.'} ${T.sunsetTail}`);
  });
});

// Source: the Hindi Wikipedia article on Hindustani numerals (hi.wikipedia.org/wiki/हिंदोस्तानी_अंक), read once.
// Where it lists two spellings, or misspells one, both accepted spellings are given.
describe('Hindi number words 21 to 100', () => {
  const reference = {
    21: 'इक्कीस', 22: 'बाईस', 23: 'तेईस', 24: 'चौबीस', 25: 'पच्चीस', 26: 'छब्बीस', 27: 'सत्ताईस', 28: 'अट्ठाईस', 29: 'उनतीस', 30: 'तीस',
    31: 'इकतीस', 32: 'बत्तीस', 33: 'तैंतीस', 34: 'चौंतीस', 35: 'पैंतीस', 36: 'छत्तीस', 37: 'सैंतीस', 38: 'अड़तीस', 39: 'उनतालीस', 40: 'चालीस',
    41: 'इकतालीस', 42: 'बयालीस', 43: 'तैंतालीस', 44: ['चवालीस', 'चौवालीस'], 45: 'पैंतालीस', 46: 'छियालीस', 47: 'सैंतालीस', 48: 'अड़तालीस', 49: 'उनचास', 50: 'पचास',
    51: 'इक्यावन', 52: 'बावन', 53: 'तिरपन', 54: 'चौवन', 55: 'पचपन', 56: 'छप्पन', 57: 'सत्तावन', 58: 'अट्ठावन', 59: 'उनसठ', 60: 'साठ',
    61: 'इकसठ', 62: 'बासठ', 63: 'तिरसठ', 64: 'चौंसठ', 65: 'पैंसठ', 66: 'छियासठ', 67: 'सड़सठ', 68: 'अड़सठ', 69: 'उनहत्तर', 70: 'सत्तर',
    71: ['इकहत्तर', 'इकहत्तार'], 72: 'बहत्तर', 73: 'तिहत्तर', 74: 'चौहत्तर', 75: 'पचहत्तर', 76: 'छिहत्तर', 77: 'सतहत्तर', 78: 'अठहत्तर', 79: ['उनासी', 'उन्यासी'], 80: 'अस्सी',
    81: 'इक्यासी', 82: 'बयासी', 83: 'तिरासी', 84: 'चौरासी', 85: 'पचासी', 86: 'छियासी', 87: 'सत्तासी', 88: 'अट्ठासी', 89: 'नवासी', 90: 'नब्बे',
    91: 'इक्यानवे', 92: 'बानवे', 93: 'तिरानवे', 94: 'चौरानवे', 95: ['पचनवे', 'पचानवे'], 96: 'छियानवे', 97: 'सत्तानवे', 98: 'अट्ठानवे', 99: 'निन्यानवे', 100: 'सौ',
  };
  it('each word is one the reference gives', () => {
    for (let n = 21; n <= 100; n++) expect([reference[n]].flat(), `number ${n}`).toContain(HI_WORDS[n]);
  });
  it('no two numbers share a word, so a clip names one number', () => {
    expect(new Set(HI_WORDS).size).toBe(HI_WORDS.length);
  });
});
