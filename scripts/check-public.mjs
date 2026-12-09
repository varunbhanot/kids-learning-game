// Fails when a file bound for the public web address carries personal data: an email address,
// a home-folder path, a recording or a saved progress file. Run on tracked files and on dist/.
// The one recording allowed is a Mithu voice clip: an .mp3 listed in public/voice/manifest.json and kept under voice/.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const BINARY = /\.(png|woff2?|ico|jpg|jpeg|webp|mp3)$/i;
const RECORDING = /\.(wav|mp3|m4a|ogg|webm|aac|flac|mp4)$/i;
const PROGRESS = /(^|\/)(progress|settings|clips?)[^/]*\.json$/i;
const EMAIL = /[A-Za-z0-9._%+-]+@(?!example\.(com|org)\b)[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
const HOME_PATH = /\/(Users|home)\/[A-Za-z0-9._-]+\//;
// Addresses that appear inside licences or library code are not personal.
const ALLOWED_EMAIL_FILES = /(^|\/)(node_modules|package-lock\.json)/;

// The clip files the voice manifest lists, as served paths such as voice/en/ab12.mp3. Anything else under
// voice/, or listed outside it, is not a clip.
const CLIP_FILE = /^voice\/[a-z0-9_-]+(\/[a-z0-9_-]+)*\.mp3$/;
export function listedClips(manifestText) {
  let files = [];
  try { files = Object.values(JSON.parse(manifestText).clips ?? {}); } catch { /* an unreadable manifest lists nothing */ }
  return new Set(files.map((f) => `voice/${f}`).filter((f) => CLIP_FILE.test(f)));
}

export function problemsIn(path, text, clips = new Set(), servedAs = path) {
  const out = [];
  const isClip = clips.has(servedAs) && /\.mp3$/i.test(path);
  if (RECORDING.test(path) && !isClip) out.push(`${path}: a recording`);
  if (PROGRESS.test(path)) out.push(`${path}: a saved progress or settings file`);
  if (text !== null) {
    // Audio bytes match the email pattern by chance, so a clip is checked for a home-folder path only.
    if (!isClip && !ALLOWED_EMAIL_FILES.test(path) && EMAIL.test(text)) out.push(`${path}: an email address`);
    if (HOME_PATH.test(text)) out.push(`${path}: a home-folder path`);
  }
  return out;
}

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

// The built download stays under 80 MB so it installs and caches on a tablet with little free space.
export const MAX_BUILD_BYTES = 80 * 1024 * 1024;
export const buildBytes = (files) => files.reduce((sum, p) => sum + statSync(p).size, 0);

// `roots` are the folders whose contents are served from the site's top, so public/voice/x.mp3 and dist/voice/x.mp3 are both voice/x.mp3.
export function scan(paths, { clips = new Set(), roots = ['public'] } = {}) {
  const served = (p) => { const r = roots.find((d) => p.startsWith(`${d}/`)); return r ? p.slice(r.length + 1) : p; };
  return paths.flatMap((p) => {
    const asClip = clips.has(served(p)) && /\.mp3$/i.test(p);
    // A clip is audio, but its bytes are still read as text so a home-folder path inside one is caught.
    const text = asClip ? readFileSync(p, 'latin1') : BINARY.test(p) ? null : readFileSync(p, 'utf8');
    return problemsIn(p, text, clips, served(p));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const built = process.argv[2] ? walk(process.argv[2]) : [];
  const manifest = existsSync('public/voice/manifest.json') ? readFileSync('public/voice/manifest.json', 'utf8') : '{}';
  const found = scan([...tracked.filter((p) => p !== 'package-lock.json'), ...built], {
    clips: listedClips(manifest),
    roots: ['public', ...(process.argv[2] ? [process.argv[2].replace(/\/$/, '')] : [])],
  });
  if (found.length) {
    console.error('Not safe to publish:\n' + found.join('\n'));
    process.exit(1);
  }
  const bytes = buildBytes(built);
  if (bytes > MAX_BUILD_BYTES) {
    console.error(`The built download is ${(bytes / 1048576).toFixed(1)} MB, over the ${MAX_BUILD_BYTES / 1048576} MB limit.`);
    process.exit(1);
  }
  console.log(`Checked ${tracked.length + built.length} files: no personal data.`);
}
