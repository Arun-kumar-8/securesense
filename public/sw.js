/* SecureSense messaging + offline-fallback worker.
   - Push: shows a security alert notification (payload-less VAPID push) and opens Alerts.
   - Background Sync: wakes open app windows to flush the queued-event outbox.
   - Offline: navigations always go to the network; only when offline is /offline.html served.
   No app assets or pages are cached, so this worker can never serve stale app code. */
const CACHE = "ss-offline-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request("/offline.html", { cache: "reload" }))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("ss-offline-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.mode !== "navigate" || req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.startsWith("/~oauth")) return;
  e.respondWith(fetch(req).catch(async () => (await caches.match("/offline.html")) || Response.error()));
});

self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (_) { /* payload-less push */ }
  e.waitUntil(self.registration.showNotification(data.title || "SecureSense security alert", {
    body: data.body || "A suspicious item was detected. Tap to view the analysis.",
    icon: "/favicon.ico",
    badge: "/favicon.ico",
    tag: "ss-alert",
    renotify: true,
    data: { url: data.url || "/alerts" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "/alerts";
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) { if ("focus" in w) { await w.navigate(target).catch(() => {}); return w.focus(); } }
    return self.clients.openWindow(target);
  })());
});

self.addEventListener("sync", (e) => {
  if (e.tag !== "ss-flush") return;
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((ws) => ws.forEach((w) => w.postMessage({ type: "flush-queue" }))));
});
