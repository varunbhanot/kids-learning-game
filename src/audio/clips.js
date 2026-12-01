// Parent-recorded sounds, kept on the device only. IndexedDB holds the audio;
// if it is unavailable the clips live for the session in memory.
const DB = 'mithu-clips';
const STORE = 'clips';
const memory = new Map();
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function run(db, mode, fn) {
  return new Promise((resolve) => {
    try {
      const store = db.transaction(STORE, mode).objectStore(STORE);
      const req = fn(store);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveClip(key, blob) {
  memory.set(key, blob);
  const db = await open();
  if (db) await run(db, 'readwrite', (s) => s.put(blob, key));
}
export async function getClip(key) {
  if (memory.has(key)) return memory.get(key);
  const db = await open();
  const blob = db ? await run(db, 'readonly', (s) => s.get(key)) : null;
  if (blob) memory.set(key, blob);
  return blob;
}
export async function deleteClip(key) {
  memory.delete(key);
  const db = await open();
  if (db) await run(db, 'readwrite', (s) => s.delete(key));
}
export async function listClipKeys() {
  const db = await open();
  const keys = db ? await run(db, 'readonly', (s) => s.getAllKeys()) : null;
  return [...new Set([...(keys ?? []), ...memory.keys()])];
}
