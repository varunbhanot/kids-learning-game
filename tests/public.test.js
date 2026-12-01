// Intent (approved plan, piece D): the published game "contains no personal data".
import { describe, it, expect } from 'vitest';
import { problemsIn } from '../scripts/check-public.mjs';

describe('public check', () => {
  it('flags an email address in a source file', () => {
    expect(problemsIn('src/data/strings.js', 'const owner = "someone@gmail.com";')).toEqual(['src/data/strings.js: an email address']);
  });
  it('flags a home-folder path', () => {
    expect(problemsIn('dist/assets/index.js', 'fetch("/Users/anita/Library/x")')).toEqual(['dist/assets/index.js: a home-folder path']);
  });
  it('flags a recording and a saved progress file', () => {
    expect(problemsIn('public/clips/s.wav', null)).toEqual(['public/clips/s.wav: a recording']);
    expect(problemsIn('progress.json', '{}')).toEqual(['progress.json: a saved progress or settings file']);
  });
  it('lets ordinary game code and the placeholder example address through', () => {
    expect(problemsIn('src/main.js', 'const a = 1; // mail@example.com')).toEqual([]);
  });
});
