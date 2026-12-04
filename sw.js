/* Ulmer Malzkreis – Service Worker der Home-Bildschirm-App.
 * Nur für Push-Nachrichten; Seiten werden nicht zwischengespeichert (immer aktueller Stand). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Ulmer Malzkreis", {
    body: d.body || "",
    icon: "/assets/app-icon-192.png",
    badge: "/assets/app-badge-96.png",
    tag: d.tag,
    data: { url: d.url || "/sitzungen/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const ziel = new URL((e.notification.data && e.notification.data.url) || "/sitzungen/", self.location.origin).href;
  e.waitUntil((async () => {
    const fenster = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const f of fenster) {
      if (f.url.startsWith(self.location.origin) && "focus" in f) {
        await f.focus();
        if ("navigate" in f) await f.navigate(ziel);
        return;
      }
    }
    await self.clients.openWindow(ziel);
  })());
});
