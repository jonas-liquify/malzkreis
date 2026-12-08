/* Ulmer Malzkreis – Service Worker der Home-Bildschirm-App.
 * Nur für Push-Nachrichten; Seiten werden nicht zwischengespeichert (immer aktueller Stand). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Ältere Home-Bildschirm-Apps starten noch unter /sitzungen/ → zur App-Startseite (nicht zu den Protokollen).
// Läuft im Service Worker, damit auch eine früher zwischengespeicherte Weiterleitung umgangen wird.
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  const u = new URL(e.request.url);
  if (u.origin === self.location.origin && /^\/sitzungen(\/|\/index\.html)?$/.test(u.pathname)) {
    e.respondWith(Response.redirect(`${self.location.origin}/app/${u.search}`, 302));
  }
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Ulmer Malzkreis", {
    body: d.body || "",
    icon: "/assets/app-icon-192.png",
    badge: "/assets/app-badge-96.png",
    tag: d.tag,
    data: { url: d.url || "/app/protokolle/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const TAB = {
    "/app/protokolle/": "protokolle", "/app/termine/": "termine", "/app/restaurants/": "restaurants", "/app/shop/": "shop",
    "/sitzungen/": "protokolle", "/termine/": "termine", "/bewerten/": "restaurants", // ältere Nachrichten
  };
  const u = new URL((e.notification.data && e.notification.data.url) || "/app/protokolle/", self.location.origin);
  const ziel = TAB[u.pathname]
    ? `${self.location.origin}/app/#t=${TAB[u.pathname]}${u.hash.length > 1 ? `&h=${encodeURIComponent(u.hash.slice(1))}` : ""}`
    : u.href;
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
