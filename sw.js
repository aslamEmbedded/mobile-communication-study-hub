// Network first: always show the newest version when online, saved copy when offline.
const PREFIX = "mob-study-hub-";
const CACHE = PREFIX + "v2";
const ASSETS = ["./", "./index.html", "./manifest.json"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    // All study hubs share one web address, so only delete THIS site's old copies.
    const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (old.length) {
      // Pages opened from an old saved copy are refreshed once.
      const pages = await self.clients.matchAll({ type: "window" });
      await Promise.all(pages.map((p) => p.navigate(p.url).catch(() => {})));
    }
  })());
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = () => cache.match(e.request, { ignoreSearch: true });
    const live = fetch(e.request, { cache: "no-cache" }).then((res) => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    });
    // On a very slow connection, use the saved copy after 4 seconds.
    const slow = new Promise((r) => setTimeout(r, 4000)).then(saved);
    try {
      return (await Promise.race([live, slow])) || (await live);
    } catch {
      return (await saved()) || Response.error();
    }
  })());
});
