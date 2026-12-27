const CACHE = "five-cards-" + "BUILD_ID";
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const manifest = await (
        await fetch("/asset-manifest.json", { cache: "no-store" })
      ).json();
      const cache = await caches.open(CACHE);
      await cache.addAll([
        ...new Set([
          "/",
          "/manifest.json",
          "/icon-192.png",
          "/icon-512.png",
          "/track0.mp3",
          "/track1.mp3",
          ...Object.values(manifest.files).filter((x) => !x.endsWith(".map")),
        ]),
      ]);
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("five-cards-") && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api")
  )
    return;
  e.respondWith(
    (async () => {
      const hit = await (await caches.open(CACHE)).match(req);
      if (!hit) return fetch(req);
      const m = req.headers.get("Range")?.match(/^bytes=(\d+)-(\d*)$/);
      if (!m) return hit;
      const data = await hit.arrayBuffer(),
        start = +m[1],
        end = m[2] ? Math.min(+m[2] + 1, data.byteLength) : data.byteLength;
      return new Response(data.slice(start, end), {
        status: 206,
        headers: {
          "Content-Type": hit.headers.get("Content-Type"),
          "Content-Range":
            "bytes " + start + "-" + (end - 1) + "/" + data.byteLength,
          "Content-Length": end - start,
        },
      });
    })(),
  );
});
