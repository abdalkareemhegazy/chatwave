/*
 * Starts the app without a connection, and shows its notifications.
 *
 * Pages always come from the network when there is one, so an update is never missed; the
 * last one is kept for when there isn't. Files in /assets have their content in their name
 * and never change, so they come from here once downloaded. The API is left alone.
 */
const CACHE = "chatwave-app-v1";
const MAX_FILES = 200;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Only this file's own caches: the speech engine keeps its models in another one.
      const old = (await caches.keys()).filter((key) => key.startsWith("chatwave-app-") && key !== CACHE);
      await Promise.all(old.map((key) => caches.delete(key)));
      await self.clients.claim();
      // The first page loaded before this was here: keep it and its files too.
      const cache = await caches.open(CACHE);
      const page = await fetch("/index.html", { cache: "no-cache" });
      if (!page.ok) return;
      const files = [...(await page.clone().text()).matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
      await cache.put("/index.html", page);
      await cache.addAll(files);
    })().catch(() => {}),
  );
});

async function page(request) {
  try {
    const response = await fetch(request);
    if (response.ok && (response.headers.get("Content-Type") || "").includes("text/html")) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put("/index.html", copy)).catch(() => {});
    }
    return response;
  } catch (error) {
    const saved = await caches.match("/index.html", { cacheName: CACHE });
    if (saved) return saved;
    throw error;
  }
}

async function file(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    cache
      .put(request, copy)
      .then(async () => {
        const keys = await cache.keys();
        await Promise.all(keys.filter((key) => !key.url.endsWith("/index.html")).slice(0, Math.max(0, keys.length - MAX_FILES)).map((key) => cache.delete(key)));
      })
      .catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || request.headers.has("Range")) return;
  if (request.mode === "navigate" && !/^\/(api|storage|broadcasting)\//.test(url.pathname)) event.respondWith(page(request));
  else if (url.pathname.startsWith("/assets/")) event.respondWith(file(request));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.path) || "/chat";
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(path);
      await open.focus();
      open.postMessage({ type: "open", path });
    })(),
  );
});
