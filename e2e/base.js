import { test as base, expect } from '@playwright/test';

// Source: the captain asked that no end-to-end run play sound on the machine, as it
// cut into their phone calls. --mute-audio (playwright.config.js) silences the page's
// own audio, but speechSynthesis goes to the operating system's speech service, which
// that flag does not reach. Every spec imports `test` from here, so no run can reach it.
function silence({ realMedia }) {
  const probe = { spoken: [] };
  Object.defineProperty(window, '__silence', { value: probe });

  // Replaces the native speak on the prototype: a spec's own stub on the instance still wins.
  SpeechSynthesis.prototype.speak = function speak(u) {
    probe.spoken.push(u?.text ?? '');
    // short, so a run is fast; waitPrompt, not this delay, waits for the cards to finish popping in
    setTimeout(() => { u?.onend?.(); }, 250);
  };
  SpeechSynthesis.prototype.cancel = function cancel() {};

  // Shipped clips last seconds; a run neither plays nor waits for them, it ends them as speech ends.
  // A spec that sets realMedia lets the browser decode and play them (still muted by --mute-audio); speech stays stubbed.
  if (realMedia) return;
  HTMLMediaElement.prototype.play = function mutedPlay() {
    this.muted = true;
    this.volume = 0;
    // A spec that sets window.__speechMs to hold speech open holds clips open for as long.
    setTimeout(() => { this.dispatchEvent(new Event('ended')); }, window.__speechMs ?? 250);
    return Promise.resolve();
  };
}

export const test = base.extend({
  realMedia: [false, { option: true }],
  context: async ({ context, realMedia }, use) => {
    await context.addInitScript(silence, { realMedia });
    await use(context);
  },
});
export { expect };
