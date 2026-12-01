// Intent (approved plan, piece D): the published game "contains no personal data".
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { problemsIn } from '../scripts/check-public.mjs';

// The checker scans this file too, so the personal-looking fixtures are joined at runtime.
const email = ['someone', 'gmail.com'].join('@');
const homePath = ['', 'Users', 'anita', 'Library', 'x'].join('/');

describe('public check', () => {
  it('flags an email address in a source file', () => {
    expect(problemsIn('src/data/strings.js', `const owner = "${email}";`)).toEqual(['src/data/strings.js: an email address']);
  });
  it('flags a home-folder path', () => {
    expect(problemsIn('dist/assets/index.js', `fetch("${homePath}")`)).toEqual(['dist/assets/index.js: a home-folder path']);
  });
  it('flags a recording and a saved progress file', () => {
    expect(problemsIn('public/clips/s.wav', null)).toEqual(['public/clips/s.wav: a recording']);
    expect(problemsIn('progress.json', '{}')).toEqual(['progress.json: a saved progress or settings file']);
  });
  it('lets ordinary game code and the placeholder example address through', () => {
    expect(problemsIn('src/main.js', 'const a = 1; // mail@example.com')).toEqual([]);
  });
  // Intent: the publish workflow runs this script on every tracked file, so npm test must catch what would stop it.
  it('passes on every tracked file, its own tests included', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    expect(execFileSync('node', ['scripts/check-public.mjs'], { cwd: root, encoding: 'utf8' })).toMatch(/no personal data/);
  });
});
