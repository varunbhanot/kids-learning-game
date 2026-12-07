// The build (vite.config.js) fills in the two placeholders below: this build's cache name and every file in dist/.
const CACHE = '__CACHE__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  // Relative URLs resolve against the worker, so the same file works from any repository path.
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Page loads go to the network first so a new publish shows on the first open; only offline do they fall back to
  // the saved copy. Hashed assets stay cache first: a new publish names new files, so a saved one is never stale.
  // Any query (?hooks=1) gets index.html. ignoreVary: module scripts ask in CORS mode, and a Vary header on the
  // stored copy would otherwise make them miss offline.
  const saved = () => caches.match(req, { ignoreSearch: true, ignoreVary: true });
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => saved().then((hit) => hit || Response.error())));
    return;
  }
  event.respondWith(saved().then((hit) => hit || fetch(req)));
});
