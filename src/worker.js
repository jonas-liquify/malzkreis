/**
 * Malzkreis Shirts – Cloudflare Worker
 * - leitet malzkreis.de dauerhaft auf die Hauptadresse www.malzkreis.de um
 * - liefert die statischen Dateien aus dist/ aus (ASSETS-Binding)
 * - setzt Sicherheits- und Cache-Header, sperrt die internen Seiten für Suchmaschinen
 * - /kalender/<code>.ics: abonnierbarer Kalender, /app.webmanifest: Manifest der Home-Bildschirm-App
 */
import { CODE_MUSTER, ics, kalenderDaten, manifest } from "./kalender.js";

const CANONICAL_HOST = "www.malzkreis.de"; // Hauptadresse
const APEX_HOST = "malzkreis.de";             // wird auf die Hauptadresse umgeleitet

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN", // App-Tabs betten die internen Seiten ein
  "Content-Security-Policy": "frame-ancestors 'self'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // malzkreis.de → www.malzkreis.de (Pfad und Parameter bleiben erhalten)
    if (url.hostname === APEX_HOST) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    // Frühere interne Seiten laufen jetzt in der App → auf den passenden Tab weiterleiten
    const ALT = { sitzungen: "protokolle", termine: "termine", bewerten: "restaurants", bestellungen: "shop" };
    const alt = url.pathname.match(/^\/(sitzungen|termine|bewerten|bestellungen)(\/|\/index\.html)?$/);
    // /sitzungen/ war die Startadresse der ersten Home-Bildschirm-App → dort auf Start (302, nicht zwischenspeichern)
    if (alt && alt[1] === "sitzungen") return Response.redirect(`https://${CANONICAL_HOST}/app/${url.search}`, 302);
    if (alt) return Response.redirect(`https://${CANONICAL_HOST}/app/#t=${ALT[alt[1]]}`, 301);

    // Abonnierbarer Kalender: /kalender/<Mitglieder-Code>.ics
    const kal = url.pathname.match(/^\/kalender\/([^/]+)\.ics$/);
    if (kal) {
      const code = decodeURIComponent(kal[1]);
      const kopf = { ...SECURITY_HEADERS, "X-Robots-Tag": "noindex, nofollow" };
      if (!CODE_MUSTER.test(code)) return new Response("Nicht gefunden", { status: 404, headers: kopf });
      try {
        const daten = await kalenderDaten(code);
        if (!daten) return new Response("Nicht gefunden", { status: 404, headers: kopf });
        return new Response(request.method === "HEAD" ? null : ics(daten), {
          headers: { ...kopf, "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="malzkreis.ics"', "Cache-Control": "public, max-age=900" },
        });
      } catch {
        return new Response("Kalender gerade nicht erreichbar", { status: 503, headers: { ...kopf, "Retry-After": "600" } });
      }
    }

    // Manifest der Home-Bildschirm-App (Start-Adresse mit Mitglieder-Code)
    if (url.pathname === "/app.webmanifest") {
      return new Response(JSON.stringify(manifest(url.searchParams.get("code"))), {
        headers: { ...SECURITY_HEADERS, "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600", "X-Robots-Tag": "noindex" },
      });
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const response = new Response(assetResponse.body, assetResponse);

    for (const [key, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(key, value);

    // Sommerfest-Einladung und App: nur per Link, nicht in Suchmaschinen
    if (/^\/(sommerfest|app)(\/|$)/.test(url.pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");

    // HTML immer frisch prüfen, versionierte CSS/JS und Bilder länger cachen
    const type = response.headers.get("Content-Type") || "";
    if (url.pathname === "/sw.js") {
      response.headers.set("Cache-Control", "no-cache"); // Service Worker immer frisch prüfen
    } else if (type.includes("text/html")) {
      response.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    } else if (url.searchParams.has("v") && /\.(css|js)$/.test(url.pathname)) {
      response.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    } else if (/\.(jpe?g|png|webp|avif|svg)$/.test(url.pathname)) {
      response.headers.set("Cache-Control", "public, max-age=86400"); // 1 Tag – neue Bilder am besten unter neuem Dateinamen ablegen
    }

    return response;
  },
};
