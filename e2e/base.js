import { test as base, expect } from '@playwright/test';

// Source: the captain asked that no end-to-end run play sound on the machine, as it
// cut into their phone calls. --mute-audio (playwright.config.js) silences the page's
// own audio, but speechSynthesis goes to the operating system's speech service, which
// that flag does not reach. Every spec imports `test` from here, so no run can reach it.
function silence() {
  const probe = { spoken: [], mediaPlays: 0, mutedPlays: 0 };
  Object.defineProperty(window, '__silence', { value: probe });

  // Replaces the native speak on the prototype: a spec's own stub on the instance still wins.
  SpeechSynthesis.prototype.speak = function speak(u) {
    probe.spoken.push(u?.text ?? '');
    // as long as the cards need to finish popping in, as real speech is
    setTimeout(() => { u?.onend?.(); }, 250);
  };
  SpeechSynthesis.prototype.cancel = function cancel() {};

  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function mutedPlay(...a) {
    probe.mediaPlays++;
    this.muted = true;
    this.volume = 0;
    if (this.muted && this.volume === 0) probe.mutedPlays++;
    return play.apply(this, a);
  };
}

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(silence);
    await use(context);
  },
});
export { expect };
