// Makes Mithu's voice clips once, on this computer, with Sarvam Bulbul v4 Flash. The key lives only in the
// environment (SARVAM_API_KEY) and never reaches the game or the repository: the game ships the finished files.
//   node scripts/make-voices.mjs             make every clip that is missing, then list what was spent
//   node scripts/make-voices.mjs --dry       count the characters a run would send, spend nothing
//   node scripts/make-voices.mjs --audition <folder>   four candidate voices say three test lines into <folder>
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixedLines, clipKey } from '../src/audio/lines.js';
import { MODEL, LANGUAGE_CODE, SPEAKERS, AUDITION, AUDITION_LINES, maxClipBytes } from './voice-config.mjs';

// When --log <file> (or VOICES_LOG) names a file, every step is appended to it, so a run whose output is not shown can be read back.
const LOG = process.argv.includes('--log') ? process.argv[process.argv.indexOf('--log') + 1] : process.env.VOICES_LOG;
const trace = (m) => { if (LOG) appendFileSync(LOG, `${new Date().toISOString()} ${m}\n`); };
trace(`start args=${process.argv.slice(2).join(' ')} key=${process.env.SARVAM_API_KEY ? 'set' : 'missing'}`);
process.on('uncaughtException', (e) => { trace(`crashed: ${e.message}`); throw e; });

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'voice');
const MANIFEST = join(OUT, 'manifest.json');
const RUPEES_PER_CHARACTER = 2 / 1000;

async function synthesize(text, lang, speaker, key) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(process.env.SARVAM_URL ?? 'https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-subscription-key': key },
      body: JSON.stringify({
        text, language_code: LANGUAGE_CODE[lang], speaker, model: MODEL,
        output_audio_codec: 'mp3', speech_sample_rate: 22050, pace: 0.95,
      }),
    });
    trace(`${lang} "${text.slice(0, 20)}" -> HTTP ${res.status}`);
    if (res.ok) {
      const { audios } = await res.json();
      return Buffer.concat(audios.map((a) => Buffer.from(a, 'base64')));
    }
    if (res.status === 402) throw new Error('Sarvam says the credits have run out. Clips made so far are kept; run again after adding credits.');
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt)); continue; }
    throw new Error(`Sarvam refused ${lang} "${text.slice(0, 30)}": ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
  throw new Error('Sarvam stayed busy after five tries; run again.');
}

const spend = (chars) => `${chars} characters, about ₹${(chars * RUPEES_PER_CHARACTER).toFixed(2)} (${(chars * RUPEES_PER_CHARACTER).toFixed(1)} credits)`;

async function audition(folder, key) {
  mkdirSync(folder, { recursive: true });
  let chars = 0;
  // The log is written after every call, so a run whose output was lost can be reconciled from the folder.
  const log = (m) => { console.log(m); appendFileSync(join(folder, 'log.txt'), m + '\n'); };
  try {
    for (const [name, speakers] of Object.entries(AUDITION)) {
      for (const line of AUDITION_LINES) {
        const audio = await synthesize(line.text, line.lang, speakers[line.lang], key);
        writeFileSync(join(folder, `${name}-${line.id}.mp3`), audio);
        chars += line.text.length;
        log(`${name}-${line.id}: ${line.text.length} characters sent`);
      }
    }
  } catch (e) {
    log(`stopped: ${e.message}`);
    throw e;
  } finally {
    log(`Audition spent ${spend(chars)}.`);
  }
}

// Every mp3 under public/voice that the manifest does not list. They are removed only once a run has made
// the whole set, so a run that stops early (no key, a refusal, credits gone) never takes clips away.
function unlisted(clips) {
  const listed = new Set(Object.values(clips));
  return ['en', 'hi'].flatMap((d) => (existsSync(join(OUT, d)) ? readdirSync(join(OUT, d)) : []).map((f) => `${d}/${f}`)).filter((f) => !listed.has(f));
}

// What the captain approved for one full run (about ₹26); re-asks for runaway clips must fit inside it.
const APPROVED_CHARS = 13000;

async function make({ dry }) {
  const previous = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { clips: {} };
  const sameVoice = !!SPEAKERS && previous.model === MODEL && previous.speakers?.en === SPEAKERS.en && previous.speakers?.hi === SPEAKERS.hi;
  const lines = fixedLines();
  const wanted = new Set(lines.map((l) => clipKey(l.lang, l.text)));
  // A new voice remakes every line; a line the game no longer says is not kept.
  const clips = Object.fromEntries(Object.entries(sameVoice ? previous.clips : {}).filter(([k]) => wanted.has(k)));
  const todo = lines.filter((l) => !clips[clipKey(l.lang, l.text)] || !existsSync(join(OUT, clips[clipKey(l.lang, l.text)])));
  const chars = todo.reduce((a, l) => a + l.text.length, 0);
  console.log(`${lines.length} lines, ${todo.length} to make: ${spend(chars)}.`);
  if (dry) return;
  if (!SPEAKERS) throw new Error('Pick a voice first: set SPEAKERS in scripts/voice-config.mjs.');
  const key = todo.length ? process.env.SARVAM_API_KEY : null;
  if (todo.length && !key) throw new Error('SARVAM_API_KEY is not set.');
  let made = 0;
  let sent = 0;
  const save = () => {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(MANIFEST, JSON.stringify({ model: MODEL, speakers: SPEAKERS, clips }, null, 1) + '\n');
  };
  try {
    for (const l of todo) {
      const speaker = SPEAKERS[l.lang];
      const name = createHash('sha1').update([l.lang, l.text, speaker, MODEL].join('|')).digest('hex').slice(0, 12);
      const file = `${l.lang}/${name}.mp3`;
      if (sent + l.text.length > APPROVED_CHARS) throw new Error(`Stopping before ${APPROVED_CHARS} characters sent (the approved spend); the clips made so far are kept.`);
      let audio = await synthesize(l.text, l.lang, speaker, key);
      sent += l.text.length;
      // A runaway clip is asked for again (and paid for) at most twice, then the run stops with the clips already made kept.
      for (let again = 0; audio.length > maxClipBytes(l.text); again++) {
        if (again === 2) throw new Error(`Sarvam keeps returning a runaway clip for "${l.text}" (${audio.length} bytes).`);
        if (sent + l.text.length > APPROVED_CHARS) throw new Error(`Stopping before ${APPROVED_CHARS} characters sent (the approved spend); the clips made so far are kept.`);
        audio = await synthesize(l.text, l.lang, speaker, key);
        sent += l.text.length;
      }
      mkdirSync(join(OUT, l.lang), { recursive: true });
      writeFileSync(join(OUT, file), audio);
      clips[clipKey(l.lang, l.text)] = file;
      if (++made % 25 === 0) { save(); console.log(`${made}/${todo.length}`); }
    }
  } finally {
    // A run whose first call failed made nothing, so the manifest it found stays as it was.
    if (made || !todo.length) save();
    console.log(`Made ${made} clips; spent ${spend(sent)}.`);
  }
  for (const f of unlisted(clips)) rmSync(join(OUT, f), { force: true });
}

const args = process.argv.slice(2).filter((a, i, all) => a !== '--log' && all[i - 1] !== '--log');
if (args[0] === '--audition') {
  if (!args[1] || !process.env.SARVAM_API_KEY) throw new Error('Usage: SARVAM_API_KEY=... node scripts/make-voices.mjs --audition <folder>');
  await audition(args[1], process.env.SARVAM_API_KEY);
} else await make({ dry: args.includes('--dry') });
