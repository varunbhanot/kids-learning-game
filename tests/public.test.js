// Intent (approved plan, piece D): the published game "contains no personal data".
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { problemsIn, listedClips, scan, buildBytes, MAX_BUILD_BYTES } from '../scripts/check-public.mjs';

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
  // Intent (approved plan, Sarvam voice part): recordings stay off the public site except the clips the voice manifest lists.
  describe('voice clips', () => {
    const manifest = JSON.stringify({ clips: { 'en|Hello': 'en/ab12.mp3', 'hi|नमस्ते': 'hi/cd34.mp3', 'en|escape': '../secret.mp3', 'en|wav': 'en/x.wav' } });
    const clips = listedClips(manifest);
    it('lists only mp3 files under voice/', () => {
      expect([...clips].sort()).toEqual(['voice/en/ab12.mp3', 'voice/hi/cd34.mp3']);
    });
    it('lets a listed clip through and rejects a recording the manifest does not list', () => {
      expect(problemsIn('public/voice/en/ab12.mp3', null, clips, 'voice/en/ab12.mp3')).toEqual([]);
      expect(problemsIn('public/voice/en/zz99.mp3', null, clips, 'voice/en/zz99.mp3')).toEqual(['public/voice/en/zz99.mp3: a recording']);
      expect(problemsIn('public/voice/en/x.wav', null, clips, 'voice/en/x.wav')).toEqual(['public/voice/en/x.wav: a recording']);
      expect(problemsIn('public/clips/s.mp3', null, clips, 'clips/s.mp3')).toEqual(['public/clips/s.mp3: a recording']);
    });
    it('does not mistake audio bytes for an email address, but does reject one outside a clip', () => {
      const bytes = `ID3 \u0001${['xx', 'yy.zz'].join('@')}\u0002 audio`;
      expect(problemsIn('public/voice/en/ab12.mp3', bytes, clips, 'voice/en/ab12.mp3')).toEqual([]);
      expect(problemsIn('src/data/note.js', bytes, clips)).toEqual(['src/data/note.js: an email address']);
    });
    it('rejects a listed clip whose bytes carry a home-folder path, and one in the built folder that is not listed', () => {
      const dir = mkdtempSync(join(tmpdir(), 'voice-'));
      const rel = (p) => join(dir, p);
      mkdirSync(rel('public/voice/en'), { recursive: true });
      mkdirSync(rel('dist/voice/en'), { recursive: true });
      writeFileSync(rel('public/voice/en/ab12.mp3'), Buffer.from(`ID3 ${homePath} audio`, 'latin1'));
      writeFileSync(rel('dist/voice/en/ab12.mp3'), 'ID3 fine');
      writeFileSync(rel('dist/voice/en/other.mp3'), 'ID3 fine');
      const cwd = process.cwd();
      process.chdir(dir);
      try {
        expect(scan(['public/voice/en/ab12.mp3', 'dist/voice/en/ab12.mp3', 'dist/voice/en/other.mp3'], { clips, roots: ['public', 'dist'] }))
          .toEqual(['public/voice/en/ab12.mp3: a home-folder path', 'dist/voice/en/other.mp3: a recording']);
      } finally { process.chdir(cwd); }
    });
  });
  // Intent (approved plan KILG-47, island frame): "the built download measures under 80 MB".
  it('measures the built download and holds it to 80 MB', () => {
    const dir = mkdtempSync(join(tmpdir(), 'size-'));
    writeFileSync(join(dir, 'a.bin'), Buffer.alloc(1500));
    writeFileSync(join(dir, 'b.bin'), Buffer.alloc(2500));
    expect(buildBytes([join(dir, 'a.bin'), join(dir, 'b.bin')])).toBe(4000);
    expect(MAX_BUILD_BYTES).toBe(83886080);
  });
  // Intent: the publish workflow runs this script on every tracked file, so npm test must catch what would stop it.
  it('passes on every tracked file, its own tests included', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    expect(execFileSync('node', ['scripts/check-public.mjs'], { cwd: root, encoding: 'utf8' })).toMatch(/no personal data/);
  });
});
