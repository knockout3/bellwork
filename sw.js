/* App-shell cache. Paths are relative so the worker stays inside /bellwork/ on GitHub Pages.
   Each version is installed as one set. Fetches only read that set, so a new
   index.html cannot be paired with a stale app.js from an older cache. */
const CACHE = "bellwork-shell-v10";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./model.js",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(fromShell(req));
});

async function fromShell(req) {
  const cache = await caches.open(CACHE);
  if (req.mode === "navigate") {
    const page = (await cache.match("./index.html")) || (await cache.match("./"));
    if (page) return page;
    return fetch(req);
  }
  const hit = await cache.match(req);
  if (hit) return hit;
  return fetch(req);
}
