// version and files are injected after Vite emits the hashed assets.
const root = self.registration.scope;
const prefix = "notes-shell:" + root;
const shell = prefix + version;
const saved = "notes-pdf:" + root;
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      for (let i = 0; i < files.length; i += 16) {
        await cache.addAll(
          files
            .slice(i, i + 16)
            .map((f) => new Request(new URL(f, root), { cache: "reload" })),
        );
      }
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== shell) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const r = event.request;
  if (r.method !== "GET" || !r.url.startsWith(root)) return;
  const path = r.url.slice(root.length).split(/[?#]/)[0];
  if (path.startsWith("pdf/")) {
    if (r.cache === "reload") return;
    event.respondWith(
      (async () => {
        const cache = await caches.open(saved);
        const hit = await cache.match(r.url);
        if (hit) return hit;
        try {
          const response = await fetch(r);
          if (response.ok) return response;
          return (await cache.match(r.url, { ignoreSearch: true })) ?? response;
        } catch (error) {
          const old = await cache.match(r.url, { ignoreSearch: true });
          if (old) return old;
          throw error;
        }
      })(),
    );
  } else if (!path || path === "index.html") {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(r, { cache: "no-cache" });
          if (res.ok) return res;
        } catch {}
        return (await caches.open(shell)).match(new URL("index.html", root));
      })(),
    );
  } else if (files.includes(path)) {
    event.respondWith(
      (async () =>
        (await (
          await caches.open(shell)
        ).match(r.url, { ignoreSearch: true })) ?? fetch(r))(),
    );
  }
});
