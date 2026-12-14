// 5 Cards service worker: network-first, with a cached copy as the offline fallback.
// Every same-origin file the app loads (JS, CSS, fonts, icons) is stored as it is fetched,
// so after one online visit the game opens offline (AI mode). Online rooms still need a connection.
const CACHE = "five-cards-v2";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add("/")).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return; // never touch Firebase/other origins
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("/") : undefined)))
  );
});
