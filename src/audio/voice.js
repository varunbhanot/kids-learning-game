import { getClip } from './clips.js';
import { resolveClips, MAX_CLIP_SECONDS } from './lines.js';

// Mithu's fixed lines are Sarvam clips shipped with the game (public/voice, listed in manifest.json);
// a line without one, and her name, go to the device voice. Parts are spoken in order; a part is
// { text, lang }, { text, lang, device: true } (never a clip: a name) or { clip: key } (a parent recording).
const synth = globalThis.speechSynthesis;
let voices = [];
const spokenLog = [];
const playedLog = [];
let manifest = { clips: {} };

const hasLine = (key) => key in manifest.clips;
const hasClipsFor = (lang) => Object.keys(manifest.clips).some((k) => k.startsWith(`${lang}|`));
export function setManifest(m) { manifest = m?.clips ? m : { clips: {} }; }
// The manifest ships in the build, so a missing or broken one only means no clips: the device voice speaks.
export const manifestReady = (typeof document === 'undefined' ? Promise.resolve() : fetch(new URL('voice/manifest.json', document.baseURI))
  .then((r) => (r.ok ? r.json() : null)).then(setManifest).catch(() => {}));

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
  return { available: !!synth, en: findVoice('en'), hi: findVoice('hi') };
}

// Mithu can speak a language when the device has a voice for it or the game ships clips in it. Only the
// language she speaks is chosen from this; the grown-up corner still reports device voices alone.
export function canSpeak(lang) {
  refresh();
  return !!findVoice(lang) || hasClipsFor(lang);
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

const clipUrl = (file) => new URL(`voice/${file}`, document.baseURI);
async function fetchClip(key) {
  try {
    const r = await fetch(clipUrl(manifest.clips[key]));
    return r.ok ? await r.blob() : null;
  } catch {
    return null;
  }
}

function playBlob(blob, key = null) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    // Parent recordings are at most 3 seconds, a shipped clip under 20; do not wait forever if the browser never reports the end.
    const guard = setTimeout(() => done(true), key ? MAX_CLIP_SECONDS * 1000 : 4500);
    const done = (ok = true) => { clearTimeout(guard); URL.revokeObjectURL(url); resolve(ok); };
    a.onended = () => done(true);
    a.onerror = () => done(false);
    current.cancel = () => { a.pause(); done(true); };
    if (key) playedLog.push(key);
    else spokenLog.push(`[clip:${blob.size}]`);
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
      if (mine !== token) return false;
      const played = blob ? await playBlob(blob) : false;
      if (!played && mine === token) await speakText(part.fallback ?? part.clip, part.fallbackLang ?? 'en');
    } else {
      const keys = part.device ? null : resolveClips(part.text, part.lang, hasLine);
      let played = false;
      if (keys) {
        played = true;
        for (const key of keys) {
          if (mine !== token) return false;
          const blob = await fetchClip(key);
          // Stopped while the clip was loading: it must not start over whatever is being said now.
          if (mine !== token) return false;
          if (!blob || !(await playBlob(blob, key))) { played = false; break; }
        }
      }
      if (played) spokenLog.push(part.text);
      else if (mine === token) await speakText(part.text, part.lang);
    }
  }
  if (mine === token) hooks.onEnd?.();
  return mine === token;
}

export const spoken = () => spokenLog;
export const playedClips = () => playedLog;
