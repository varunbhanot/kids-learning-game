import { test as base, expect } from '@playwright/test';

// --mute-audio (playwright.config.js) silences Chromium's own output, but
// speechSynthesis hands text to the operating system's voices, which that flag
// does not reach. Every spec imports this test so no run can speak aloud.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => {
      speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 20);
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
    });
    await use(context);
  },
});
export { expect };
