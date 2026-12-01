// Fails when a file bound for the public web address carries personal data: an email address,
// a home-folder path, a recording or a saved progress file. Run on tracked files and on dist/.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const BINARY = /\.(png|woff2?|ico|jpg|jpeg|webp)$/i;
const RECORDING = /\.(wav|mp3|m4a|ogg|webm|aac|flac|mp4)$/i;
const PROGRESS = /(^|\/)(progress|settings|clips?)[^/]*\.json$/i;
const EMAIL = /[A-Za-z0-9._%+-]+@(?!example\.(com|org)\b)[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
const HOME_PATH = /\/(Users|home)\/[A-Za-z0-9._-]+\//;
// Addresses that appear inside licences or library code are not personal.
const ALLOWED_EMAIL_FILES = /(^|\/)(node_modules|package-lock\.json)/;

export function problemsIn(path, text) {
  const out = [];
  if (RECORDING.test(path)) out.push(`${path}: a recording`);
  if (PROGRESS.test(path)) out.push(`${path}: a saved progress or settings file`);
  if (text !== null) {
    if (!ALLOWED_EMAIL_FILES.test(path) && EMAIL.test(text)) out.push(`${path}: an email address`);
    if (HOME_PATH.test(text)) out.push(`${path}: a home-folder path`);
  }
  return out;
}

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

export function scan(paths) {
  return paths.flatMap((p) => problemsIn(p, BINARY.test(p) ? null : readFileSync(p, 'utf8')));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const built = process.argv[2] ? walk(process.argv[2]) : [];
  const found = scan([...tracked.filter((p) => p !== 'package-lock.json'), ...built]);
  if (found.length) {
    console.error('Not safe to publish:\n' + found.join('\n'));
    process.exit(1);
  }
  console.log(`Checked ${tracked.length + built.length} files: no personal data.`);
}
