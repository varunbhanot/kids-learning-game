// One pass that brings every shipped clip to 48 kbps mono, with ffmpeg and no Sarvam call: the voice and the
// words stay the same, only the bytes shrink (about 40% of them are kept), so the download stays under 80 MB.
// A clip already at 48 kbps or less is left alone, so the pass can run again after a rebase.
//   node scripts/reencode-voices.mjs           re-encode in place
//   node scripts/reencode-voices.mjs --dry     list what would change
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mp3Rate } from './mp3.mjs';

export const CLIP_KBPS = 48;

// A 48 kbps mono MP3 of `audio`, at the sample rate it came with; any tags are dropped.
export function toClipRate(audio) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', `${CLIP_KBPS}k`, '-ac', '1', '-f', 'mp3', 'pipe:1'], { input: audio, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr?.toString().slice(0, 200) || r.error?.message}`);
  return r.stdout;
}

const needsWork = (audio) => mp3Rate(audio).maxKbps > CLIP_KBPS;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'voice');
  const manifest = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8'));
  const dry = process.argv.includes('--dry');
  let changed = 0, before = 0, after = 0;
  for (const file of new Set(Object.values(manifest.clips))) {
    const path = join(OUT, file);
    if (!existsSync(path)) continue;
    const audio = readFileSync(path);
    if (!needsWork(audio)) continue;
    changed += 1;
    before += audio.length;
    if (dry) continue;
    const small = toClipRate(audio);
    writeFileSync(path, small);
    after += small.length;
  }
  console.log(`${changed} clips ${dry ? 'would change' : `re-encoded: ${(before / 1e6).toFixed(1)} MB to ${(after / 1e6).toFixed(1)} MB`}.`);
}
