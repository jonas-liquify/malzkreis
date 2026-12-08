/* Ulmer Malzkreis – gemeinsamer Teil der App (Hülle /app/ und Bausteine Protokolle, Termine, Restaurants, Shop):
 * Home-Bildschirm-App (Manifest mit Mitglieder-Code, Service Worker), Push-Nachrichten an/aus/testen,
 * Hinweis zum Installieren auf dem iPhone. Karten mit [data-app-karte] werden hier befüllt.
 */
(function () {
  "use strict";
  const C = window.SHOP_CONFIG || {};
  const API = window.MalzkreisPushApi;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = { get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } } };

  // Code aus dem Link schon hier übernehmen, damit das Manifest ihn kennt
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("code")) { try { localStorage.setItem("malzkreis-code", hash.get("code").trim()); } catch { /* privat */ } }

  const code = () => store.get("malzkreis-code");
  const name = () => store.get("malzkreis-name");

  /* ---------- Manifest + Service Worker ---------- */
  function manifestAktualisieren() {
    const link = $('link[rel="manifest"]');
    if (link && code()) link.href = `/app.webmanifest?code=${encodeURIComponent(code())}`;
  }
  manifestAktualisieren();

  const swBereit = "serviceWorker" in navigator
    ? navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(() => navigator.serviceWorker.ready).catch(() => null)
    : Promise.resolve(null);

  /* ---------- Umgebung ---------- */
  const istIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const istApp = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const kannPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  function schluessel() {
    const s = ((C.push || {}).publicKey || "").replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(s + "===".slice((s.length + 3) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  }

  async function abo() {
    const reg = await swBereit;
    return reg && reg.pushManager ? reg.pushManager.getSubscription() : null;
  }

  // "aktiv" | "aus" | "blockiert" | "ios-installieren" | "nicht-unterstuetzt"
  async function status() {
    if (istIOS && !istApp()) return "ios-installieren";
    if (!kannPush()) return "nicht-unterstuetzt";
    if (Notification.permission === "denied") return "blockiert";
    return (await abo()) ? "aktiv" : "aus";
  }

  async function aktivieren() {
    const erlaubt = await Notification.requestPermission(); // muss direkt aus dem Klick kommen
    if (erlaubt !== "granted") throw new Error(erlaubt === "denied" ? "Benachrichtigungen sind blockiert." : "Nicht erlaubt.");
    const reg = await swBereit;
    if (!reg) throw new Error("Service Worker nicht verfügbar.");
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluessel() });
    await API.abonnieren(code(), name(), sub.toJSON());
  }

  async function deaktivieren() {
    const sub = await abo();
    if (!sub) return;
    try { await API.abbestellen(code(), sub.endpoint); } catch { /* egal */ }
    await sub.unsubscribe();
  }

  async function testen() {
    const sub = await abo();
    if (!sub) throw new Error("Dieses Gerät ist nicht angemeldet.");
    await API.test(code(), sub.endpoint);
  }

  // Angemeldete Geräte bei jedem Besuch auffrischen (Name, Schlüssel)
  async function auffrischen() {
    try { const sub = await abo(); if (sub && code() && name() && Notification.permission === "granted") await API.abonnieren(code(), name(), sub.toJSON()); } catch { /* still */ }
  }

  /* ---------- Karte „App & Benachrichtigungen“ ---------- */
  const TEXT = {
    "ios-installieren": `<p>Push-Nachrichten gibt es auf dem iPhone nur in der App vom Home-Bildschirm:</p>
      <ol class="app-schritte"><li>Unten in Safari auf <b>Teilen</b> <span aria-hidden="true">⬆︎</span> tippen</li>
      <li><b>Zum Home-Bildschirm</b> wählen</li><li>Die Malzkreis-App öffnen und hier Benachrichtigungen einschalten</li></ol>`,
    "nicht-unterstuetzt": "<p>Dieser Browser kann keine Push-Nachrichten. Am besten die Seite in Safari (iPhone) oder Chrome (Android) öffnen.</p>",
    blockiert: "<p>Benachrichtigungen sind für diese Seite blockiert. Du kannst sie in den Einstellungen deines Geräts wieder erlauben.</p>",
    aus: "<p>Lass dich benachrichtigen, wenn jemand ein Thema einbringt, ein Protokoll oder ein Termin dazukommt, und am Vortag des Stammtischs.</p>",
    aktiv: "<p><b>Benachrichtigungen sind an.</b> Du bekommst Bescheid bei neuen Themen, Protokollen und Terminen und am Vortag des Stammtischs. Deine eigenen Einträge melden wir dir nicht.</p>",
  };

  async function karteRendern(el) {
    const s = await status();
    const kompakt = el.dataset.appKarte === "kompakt";
    if (kompakt && (s === "aktiv" || s === "nicht-unterstuetzt")) { el.hidden = true; return; }
    el.hidden = false;
    const knoepfe = {
      aus: `<button class="button" type="button" data-push="an">Benachrichtigungen einschalten</button>`,
      aktiv: `<button class="button button-ghost button-small" type="button" data-push="test">Test-Nachricht schicken</button>
              <button class="link-button" type="button" data-push="aus">Ausschalten</button>`,
    }[s] || "";
    el.innerHTML = `<div class="app-karte-kopf"><span class="app-karte-icon" aria-hidden="true">🔔</span>
        <h2 class="heading-3">${kompakt ? "Push-Nachrichten aufs Handy" : "Benachrichtigungen"}</h2></div>
      ${TEXT[s]}<div class="sitz-buttons">${knoepfe}</div><p class="app-karte-status" data-push-status aria-live="polite"></p>`;
  }

  function alleKarten() { document.querySelectorAll("[data-app-karte]").forEach(karteRendern); }

  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-push]");
    if (!b) return;
    const karte = b.closest("[data-app-karte]");
    const meldung = (t, fehler) => { const p = $("[data-push-status]", karte); if (p) { p.textContent = t; p.classList.toggle("is-error", !!fehler); } };
    if (!code() || !name()) return meldung("Bitte zuerst oben mit Name und Code anmelden.", true);
    b.disabled = true;
    try {
      if (b.dataset.push === "an") { await aktivieren(); await karteRendern(karte); meldung("Eingeschaltet! Probier gleich die Test-Nachricht."); }
      else if (b.dataset.push === "aus") { await deaktivieren(); await karteRendern(karte); meldung("Ausgeschaltet."); }
      else if (b.dataset.push === "test") { await testen(); meldung("Test-Nachricht ist unterwegs …"); }
    } catch (err) {
      meldung(err.message || "Das hat nicht geklappt.", true);
    } finally {
      b.disabled = false;
    }
  });

  /* ---------- Zusammenspiel mit der App (/app/) ---------- */
  const BAUSTEINE = { "/app/protokolle/": "protokolle", "/app/termine/": "termine", "/app/restaurants/": "restaurants", "/app/shop/": "shop" };
  const TAB_VON_PFAD = { ...BAUSTEINE, "/restaurants/": "restaurants" };
  const imApp = window.parent !== window && !!BAUSTEINE[location.pathname];

  // In der App: Links auf andere interne Bereiche wechseln den Tab statt die Seite im Rahmen zu laden
  if (imApp) {
    // Tastatur offen → Tab-Leiste ausblenden, damit sie nicht über dem Eingabefeld hängt
    const istTextfeld = (el) => !!el && (el.tagName === "TEXTAREA" || el.isContentEditable ||
      (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|reset|file|range|color|hidden)$/i.test(el.type)));
    let tippen = false;
    const meldeTippen = () => {
      const jetzt = istTextfeld(document.activeElement);
      if (jetzt === tippen) return;
      tippen = jetzt;
      window.parent.postMessage({ malzkreis: "tippen", an: jetzt }, location.origin);
    };
    document.addEventListener("focusin", meldeTippen);
    document.addEventListener("focusout", () => setTimeout(meldeTippen, 120));
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a || a.target === "_blank" || e.defaultPrevented) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      const tab = TAB_VON_PFAD[url.pathname];
      if (!tab || url.pathname === location.pathname && !url.hash) return;
      e.preventDefault();
      let hash = url.hash.slice(1);
      if (url.pathname === "/restaurants/" && hash) hash = `r=${hash}`; // Guide-Anker → Lokal in der Bewertung
      window.parent.postMessage({ malzkreis: "tab", tab, hash }, location.origin);
    });
  }

  // Baustein direkt geöffnet (nicht in der App) → in die App auf den passenden Tab
  if (window.parent === window && BAUSTEINE[location.pathname]) {
    const h = new URLSearchParams(location.hash.slice(1));
    h.delete("code");
    location.replace(`/app/#t=${BAUSTEINE[location.pathname]}${h.toString() ? `&h=${encodeURIComponent(h.toString())}` : ""}`);
  }

  window.MalzkreisApp = { status, aktivieren, deaktivieren, testen, istApp, istIOS, karten: alleKarten, manifestAktualisieren, auffrischen, code, name };

  alleKarten();
  auffrischen();

  /* ---------- Pull-to-Refresh in den App-Tabs ---------- */
  // Ganz oben nach unten ziehen → Seite lädt ihre Daten neu (window.malzkreisAktualisieren), sonst komplett neu laden
  (function pullToRefresh() {
    if (!imApp) return;
    const SCHWELLE = 70;
    const ind = document.createElement("div");
    ind.className = "ptr";
    ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = '<span class="ptr-kreis"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4"/></svg></span>';
    document.body.appendChild(ind);
    let start = null, weg = 0, laeuft = false;
    const modalOffen = () => document.querySelector(".rate-modal:not([hidden]), [data-thema-modal]:not([hidden]), [data-termin-modal]:not([hidden])");
    const setze = (y, klasse) => {
      ind.style.setProperty("--y", `${Math.min(y, 110)}px`);
      ind.style.setProperty("--dreh", `${Math.min(y / SCHWELLE, 1) * 270}deg`);
      ind.className = `ptr${klasse ? " " + klasse : ""}`;
    };
    addEventListener("touchstart", (e) => {
      if (laeuft || window.scrollY > 0 || e.touches.length !== 1 || modalOffen()) { start = null; return; }
      start = e.touches[0].clientY; weg = 0;
    }, { passive: true });
    addEventListener("touchmove", (e) => {
      if (start == null) return;
      weg = (e.touches[0].clientY - start) * 0.55;
      if (weg <= 0 || window.scrollY > 0) { setze(0); return; }
      setze(weg, weg >= SCHWELLE ? "is-bereit" : "is-ziehen");
    }, { passive: true });
    addEventListener("touchend", async () => {
      if (start == null) return;
      start = null;
      if (weg < SCHWELLE) { setze(0); return; }
      laeuft = true;
      setze(56, "is-laden");
      try {
        if (typeof window.malzkreisAktualisieren === "function") await window.malzkreisAktualisieren();
        else { location.reload(); return; }
      } catch { /* Fehler zeigt die Seite selbst */ }
      setze(0);
      laeuft = false;
    });
  })();
})();
