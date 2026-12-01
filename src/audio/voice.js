import { getClip } from './clips.js';

// Device voices only: nothing is fetched. Parts are spoken in order; a part is
// { text, lang } or { clip: key } (a parent recording).
const synth = globalThis.speechSynthesis;
let voices = [];
const spokenLog = [];

function refresh() {
  voices = synth?.getVoices?.() ?? [];
}
refresh();
synth?.addEventListener?.('voiceschanged', refresh);

export function findVoice(lang) {
  const want = lang === 'hi' ? 'hi' : 'en';
  const pool = voices.filter((v) => v.localService && v.lang.toLowerCase().replace('_', '-').startsWith(want));
  const regional = pool.find((v) => v.lang.toLowerCase().replace('_', '-') === (want === 'hi' ? 'hi-in' : 'en-in'));
  return regional ?? pool[0] ?? null;
}

export function voiceStatus() {
  refresh();
  return { available: !!synth, en: findVoice('en'), hi: findVoice('hi'), enIN: voices.some((v) => v.lang.toLowerCase().replace('_', '-') === 'en-in') };
}

let current = { cancel: null };

function speakText(text, lang) {
  return new Promise((resolve) => {
    spokenLog.push(text);
    if (!synth) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    // Only on-device voices: an online voice would send her name and the prompts away.
    // Once the voice list has loaded, a language without one stays silent.
    const v = findVoice(lang);
    if (!v && voices.length > 0) return resolve();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    u.rate = 0.85;
    u.pitch = 1.15;
    // Some browsers never fire `end` for an empty voice list; do not leave her waiting.
    const guard = setTimeout(done, 1500 + text.length * 120);
    function done() { clearTimeout(guard); resolve(); }
    u.onend = done;
    u.onerror = done;
    current.cancel = () => { synth.cancel(); done(); };
    synth.speak(u);
  });
}

function playBlob(blob) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    // Recordings are at most 3 seconds; do not wait forever if the browser never reports the end.
    const guard = setTimeout(() => done(true), 4500);
    const done = (ok = true) => { clearTimeout(guard); URL.revokeObjectURL(url); resolve(ok); };
    a.onended = () => done(true);
    a.onerror = () => done(false);
    current.cancel = () => { a.pause(); done(true); };
    spokenLog.push(`[clip:${blob.size}]`);
    // Safari can refuse to play without a tap; then the spoken sound takes over.
    a.play().catch(() => done(false));
  });
}

let token = 0;
export function stopSpeaking() {
  token++;
  current.cancel?.();
  current.cancel = null;
}

export async function say(parts, hooks = {}) {
  stopSpeaking();
  const mine = token;
  hooks.onStart?.();
  for (const part of parts) {
    if (mine !== token) return false;
    if (part.clip) {
      const blob = await getClip(part.clip);
      const played = blob ? await playBlob(blob) : false;
      if (!played && mine === token) await speakText(part.fallback ?? part.clip, 'en');
    } else {
      await speakText(part.text, part.lang);
    }
  }
  if (mine === token) hooks.onEnd?.();
  return mine === token;
}

export const spoken = () => spokenLog;
