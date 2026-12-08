/* Ulmer Malzkreis – App (/app/): einmal anmelden, Tabs unten, Profil oben rechts.
 * Start ist eine eigene Übersicht; Protokolle, Termine, Restaurants und Shop sind die internen Seiten im App-Modus (?app=1).
 */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* privat */ } },
  };
  const code = () => store.get("malzkreis-code");
  const name = () => store.get("malzkreis-name");
  const S = window.MalzkreisSitzungen, K = window.MalzkreisTermine, U = window.MalzkreisUmfrage, SHOP = window.MalzkreisMitgliedShop, KASSE = window.MalzkreisKasse, V = window.MalzkreisVerein;
  const euro = (x) => Number(x).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const mitVz = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + euro(Math.abs(x));
  const RESTAURANTS = window.MALZKREIS_RESTAURANTS || [];

  const TABS = {
    start: { titel: "Start" },
    protokolle: { titel: "Protokolle", plus: "Thema hinzufügen" },
    termine: { titel: "Termine", plus: "Neuer Termin" },
    restaurants: { titel: "Restaurants" },
    shop: { titel: "Shop" },
  };
  let aktiv = null;

  /* ---------- Hilfen ---------- */
  const isoHeute = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const dt = (iso) => new Date(iso + "T12:00:00");
  const fmt = (iso, o) => dt(iso).toLocaleDateString("de-DE", o);
  const vorname = (s) => String(s || "").trim().split(/\s+/)[0].toLowerCase();
  const anwesende = (t) => String(t || "").split(/\s*(?:,|;|\/|&|\+|\bund\b)\s*/).map(vorname).filter(Boolean);
  const initial = (n) => (String(n || "?").trim()[0] || "?").toUpperCase();
  function bisWann(iso) {
    const tage = Math.round((dt(iso) - dt(isoHeute())) / 864e5);
    return tage === 0 ? "heute" : tage === 1 ? "morgen" : tage < 14 ? `in ${tage} Tagen` : `in ${Math.round(tage / 7)} Wochen`;
  }
  function zeige(msg, fehler) {
    const el = $("[data-status]");
    el.textContent = msg;
    el.classList.toggle("is-error", !!fehler);
    clearTimeout(zeige.t);
    if (msg && !fehler) zeige.t = setTimeout(() => (el.textContent = ""), 2500);
  }

  /* ---------- Tabs ---------- */
  function linse() {
    const b = $(`.app-tabbar [data-tab="${aktiv}"]`);
    const bar = $(".app-tabbar");
    if (!b) return;
    bar.style.setProperty("--x", `${b.offsetLeft}px`);
    bar.style.setProperty("--w", `${b.offsetWidth}px`);
  }

  function zeigeTab(tab, hash, { neuLaden = false } = {}) {
    if (!TABS[tab]) tab = "start";
    const warAktiv = aktiv === tab;
    aktiv = tab;
    $$(".app-tabbar [data-tab]").forEach((b) => b.setAttribute("aria-current", String(b.dataset.tab === tab)));
    $$("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== tab));
    $("[data-titel]").textContent = tab === "start" ? `Servus, ${name()}` : TABS[tab].titel;
    const plus = $("[data-plus]");
    plus.hidden = !TABS[tab].plus;
    $("[data-kal-knopf]").hidden = tab !== "termine";
    if (TABS[tab].plus) plus.setAttribute("aria-label", TABS[tab].plus);
    linse();
    const frame = $(`[data-pane="${tab}"] iframe`);
    if (frame) {
      const basis = frame.dataset.src;
      if (!frame.src || neuLaden || hash) {
        frame.src = basis + (hash ? `&_=${Date.now()}#${hash}` : "");
      } else if (warAktiv) {
        try { frame.contentWindow.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* egal */ }
      }
    } else if (tab === "start") {
      if (warAktiv) $("[data-start]").scrollTo({ top: 0, behavior: "smooth" });
      start();
    }
    // Tab nicht in der Adresse merken – beim nächsten Öffnen startet die App immer auf „Start“
    // (nur Push-Links mit #t=… springen gezielt in einen Tab)
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }

  // Push-Link, während die App schon offen ist: nur der #t=…-Teil ändert sich
  window.addEventListener("hashchange", () => {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get("t") && !$("[data-app]").hidden) zeigeTab(h.get("t"), h.get("h") || "");
  });

  // Lag die App länger im Hintergrund, beim Zurückkommen wieder auf „Start“
  let wegSeit = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { wegSeit = Date.now(); return; }
    if (wegSeit && Date.now() - wegSeit > 30 * 60 * 1000 && aktiv !== "start" && !$(".app").classList.contains("is-modal")) zeigeTab("start");
    wegSeit = 0;
  });

  $(".app-tabbar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) zeigeTab(b.dataset.tab);
  });
  window.addEventListener("resize", linse);

  // Links aus den eingebetteten Seiten wechseln den Tab
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.malzkreis === "modal") return $(".app").classList.toggle("is-modal", !!e.data.offen);
    if (e.data.malzkreis === "tippen") return $(".app").classList.toggle("is-tippen", !!e.data.an);
    if (e.data.malzkreis === "editor") return $(".app").classList.toggle("is-editor", !!e.data.an);
    if (e.data.malzkreis !== "tab") return;
    zeigeTab(e.data.tab, e.data.hash || "");
  });

  /* ---------- Start ---------- */
  async function start() {
    const box = $("[data-start]");
    if (!box.dataset.fertig) box.innerHTML = '<p class="app-laden">Lade …</p>';
    const c = code();
    const [sitz, kal, meine, shop, kasse, verein, eintr] = await Promise.allSettled([S.liste(c), K.kalender(c), U.meine(c, name()), SHOP.daten(c), KASSE.liste(c), V.daten(c), S.eintritte(c)]);
    vereinStand = {
      daten: verein.status === "fulfilled" && verein.value && Array.isArray(verein.value.zusagen) ? verein.value : null,
      mitglieder: eintr.status === "fulfilled" ? eintr.value : [],
      sitzungen: sitz.status === "fulfilled" ? sitz.value : [],
    };
    if (sitz.status === "rejected" && sitz.reason && sitz.reason.code === "28000") return abmelden(true);
    const heute = isoHeute();
    const karten = [];

    // Nächster Stammtisch
    const sitzungen = sitz.status === "fulfilled" ? sitz.value : [];
    const naechste = sitzungen.filter((s) => s.datum >= heute).sort((a, b) => a.datum.localeCompare(b.datum))[0];
    if (naechste) {
      const lokal = RESTAURANTS.find((r) => r.id === naechste.restaurant);
      const meta = [`${naechste.uhrzeit || "19:00"} Uhr`, lokal ? lokal.name : naechste.ort, naechste.verantwortlich && `organisiert von ${naechste.verantwortlich}`].filter(Boolean).map(esc).join(" · ");
      karten.push(`<div class="app-kachel app-kachel-gross app-naechster">
          <button class="app-naechster-klick" type="button" data-geh="protokolle">
            <span class="app-kachel-label">Nächster Stammtisch · ${esc(bisWann(naechste.datum))}</span>
            <span class="app-kachel-titel">${esc(fmt(naechste.datum, { weekday: "long", day: "numeric", month: "long" }))}</span>
            <span class="app-kachel-meta">${meta}</span>
            <span class="app-kachel-fuss">${naechste.tops.length ? `${naechste.tops.length} ${naechste.tops.length === 1 ? "Thema" : "Themen"} auf der Tagesordnung` : "Noch keine Themen"} · Thema einbringen →</span>
          </button>
          ${vereinStand.daten ? zusageHtml(naechste) : ""}
        </div>`);
    }

    // Vereinskasse: Beiträge + bezahlte Shirt-Verkäufe + eigene Buchungen (Einkauf, Ausgaben …)
    if (shop.status === "fulfilled" && shop.value.preise && shop.value.preise.beitrag) {
      kasseStand = kasseBerechnen(shop.value, kasse.status === "fulfilled" ? kasse.value : [], vereinStand.daten ? vereinStand.daten.strafen : []);
      const k = kasseStand;
      karten.push(`<button class="app-kachel app-kasse" type="button" data-kasse-oeffnen>
          <span class="app-kachel-label">💰 Vereinskasse</span>
          <span class="app-kasse-summe${k.saldo < 0 ? " is-minus" : ""}">${esc(mitVz(k.saldo).replace(/^\+/, ""))}</span>
          <span class="app-kasse-zeilen">
            <span><small>Mitgliedsbeiträge · ${k.mitglieder} × ${esc(euro(k.beitrag))}</small><b>${esc(mitVz(k.beitraege))}</b></span>
            <span><small>Shirt-Verkäufe an Nicht-Mitglieder · bezahlt</small><b>${esc(mitVz(k.shirts))}</b></span>
            ${k.strafen ? `<span><small>Bezahlte Strafen</small><b>${esc(mitVz(k.strafen))}</b></span>` : ""}
            ${k.ein ? `<span><small>Weitere Einnahmen</small><b>${esc(mitVz(k.ein))}</b></span>` : ""}
            ${k.aus ? `<span><small>Ausgaben · u. a. Einkauf Shirts</small><b>${esc(mitVz(k.aus))}</b></span>` : ""}
          </span>
          <span class="app-kachel-fuss">${k.offen ? `Noch ${esc(euro(k.offen))} aus offenen Shirt-Bestellungen · ` : ""}Verlauf ansehen und eintragen →</span>
        </button>`);
    }

    // Runden-Buch: Deckel, offene Runden und Strafen, Interessenten
    if (vereinStand.daten) karten.push(rundenKachelHtml());

    // Noch zu bewerten
    const bewertet = new Set(meine.status === "fulfilled" ? meine.value.map((r) => r.restaurant) : []);
    const offen = sitzungen.filter((s) => s.restaurant && s.datum < heute && anwesende(s.anwesend).includes(vorname(name())) && !bewertet.has(s.restaurant))
      .map((s) => ({ s, r: RESTAURANTS.find((r) => r.id === s.restaurant) })).filter((x) => x.r).slice(0, 4);
    if (offen.length) {
      karten.push(`<div class="app-kachel">
          <span class="app-kachel-label">⭐ Noch zu bewerten</span>
          <ul class="app-liste">${offen.map(({ s, r }) => `<li><button type="button" data-geh="restaurants" data-hash="r=${esc(r.id)}">
            <span>${esc(r.name)}</span><small>${esc(fmt(s.datum, { day: "numeric", month: "short", year: "numeric" }))} · du warst dabei</small></button></li>`).join("")}</ul>
        </div>`);
    }

    // Termine
    if (kal.status === "fulfilled") {
      const termine = kal.value.termine.filter((t) => (t.bis || t.datum) >= heute).slice(0, 3);
      karten.push(`<div class="app-kachel">
          <span class="app-kachel-label">📅 Termine</span>
          ${termine.length ? `<ul class="app-liste">${termine.map((t) => `<li><button type="button" data-geh="termine">
            <span>${esc(t.titel)}</span><small>${esc(fmt(t.datum, { weekday: "short", day: "numeric", month: "short" }))}${t.uhrzeit ? ` · ${esc(t.uhrzeit.slice(0, 5))} Uhr` : ""}${t.ort ? ` · ${esc(t.ort)}` : ""}</small></button></li>`).join("")}</ul>`
            : '<p class="app-kachel-meta">Gerade nichts außer Stammtisch geplant.</p>'}
          <button class="app-kachel-link" type="button" data-geh="termine">Termin eintragen →</button>
        </div>`);
    }

    // Shop
    if (shop.status === "fulfilled") {
      const b = shop.value.bestellungen.filter((x) => !x.storniert);
      const zuUebergeben = b.filter((x) => !x.uebergeben).length;
      const unbezahlt = b.filter((x) => !x.bezahlt).length;
      const stueck = b.reduce((n, x) => n + x.anzahl, 0);
      karten.push(`<button class="app-kachel" type="button" data-geh="shop">
          <span class="app-kachel-label">🛍 Shop · Dear Barcelona</span>
          <span class="app-zahlen">
            <span><b>${stueck}</b><small>Shirts verkauft</small></span>
            <span><b>${zuUebergeben}</b><small>zu übergeben</small></span>
            <span><b>${unbezahlt}</b><small>nicht bezahlt</small></span>
          </span>
          <span class="app-kachel-fuss">Bestellungen ansehen →</span>
        </button>`);
    }

    // Satzung
    karten.push(`<button class="app-kachel app-kachel-satzung" type="button" data-satzung-oeffnen>
        <span class="app-kachel-label">📜 Satzung</span>
        <span class="app-kachel-meta">Name, Mitgliedschaft, Treffen, Strafen und Finanzen: alle Regeln des Ulmer Malzkreis.</span>
        <span class="app-kachel-fuss">Lesen →</span>
      </button>`);

    // Push-Hinweis
    if (window.MalzkreisApp) {
      const st = await window.MalzkreisApp.status();
      if (st === "aus" || st === "ios-installieren") {
        karten.push(`<button class="app-kachel app-kachel-hinweis" type="button" data-profil>
            <span class="app-kachel-label">🔔 Nichts verpassen</span>
            <span class="app-kachel-meta">${st === "aus" ? "Push-Nachrichten für neue Themen, Protokolle und Termine einschalten." : "Zum Home-Bildschirm hinzufügen, dann gibt's Push-Nachrichten."}</span>
          </button>`);
      }
    }

    box.innerHTML = `<p class="app-datum">${esc(fmt(heute, { weekday: "long", day: "numeric", month: "long" }))}</p>${karten.join("")}`;
    box.dataset.fertig = "1";
  }

  /* ---------- Vereinskasse ---------- */
  let kasseStand = null;
  function kasseBerechnen(shopDaten, buchungen, strafenListe = []) {
    const p = shopDaten.preise || {};
    const mitglieder = Number(p.mitglieder) || 0, beitrag = Number(p.beitrag) || 0;
    // Shirts für Mitglieder (zum EK) sind schon in den Mitgliedsbeiträgen enthalten, zählen hier also nicht extra
    const aktiv = shopDaten.bestellungen.filter((x) => !x.storniert && !x.mitglied);
    const betragShirts = (b) => Number(b.summe_shirts ?? b.gesamt);
    const verkauft = aktiv.filter((x) => x.bezahlt);
    const shirts = verkauft.reduce((x, b) => x + betragShirts(b), 0);
    const offen = aktiv.filter((x) => !x.bezahlt).reduce((x, b) => x + betragShirts(b), 0);
    const ein = buchungen.filter((x) => Number(x.betrag) > 0).reduce((x, b) => x + Number(b.betrag), 0);
    const aus = buchungen.filter((x) => Number(x.betrag) < 0).reduce((x, b) => x + Number(b.betrag), 0);
    const beitraege = mitglieder * beitrag;
    // Geldstrafen (z. B. 50 € fürs unentschuldigte Fehlen) zählen, sobald sie bezahlt sind
    const strafenBezahlt = strafenListe.filter((x) => x.betrag != null && x.erledigt);
    const strafen = strafenBezahlt.reduce((x, b) => x + Number(b.betrag), 0);
    // Verlauf: eigene Buchungen + bezahlte Shirt-Bestellungen, neueste zuerst; Beiträge als Sammelposten
    const verlauf = [
      ...buchungen.map((b) => ({ datum: b.datum, text: b.text, betrag: Number(b.betrag), von: b.von, id: b.id })),
      ...verkauft.map((b) => ({ datum: String(b.erstellt).slice(0, 10), text: `Shirt-Verkauf ${b.nummer} · ${b.name}${b.anzahl > 1 ? ` (${b.anzahl} Stück)` : ""}`, betrag: betragShirts(b), shirt: true })),
      ...strafenBezahlt.map((x) => ({ datum: String(x.erledigt_am || x.datum).slice(0, 10), text: `Strafe · ${x.name}${x.text ? ` (${x.text})` : ""}`, betrag: Number(x.betrag), strafe: true })),
    ].sort((x, y) => y.datum.localeCompare(x.datum) || (y.id || 0) - (x.id || 0));
    return { mitglieder, beitrag, beitraege, shirts, strafen, offen, ein, aus, verlauf, saldo: beitraege + shirts + strafen + ein + aus };
  }

  const kasseSheet = $("[data-kasse-sheet]");
  function kasseZeichnen() {
    const k = kasseStand;
    if (!k) return;
    const zeile = (v) => `<li class="kasse-buchung${v.betrag < 0 ? " is-aus" : ""}">
        <div><p class="kasse-text">${esc(v.text)}</p>
          <p class="kasse-meta">${v.datum ? esc(fmt(v.datum, { day: "numeric", month: "short", year: "numeric" })) : "Sammelposten"}${v.von ? ` · eingetragen von ${esc(v.von)}` : ""}${v.shirt ? " · aus dem Shop" : ""}${v.strafe ? " · aus dem Runden-Buch" : ""}
          ${v.id ? ` · <button type="button" class="link-button kasse-loeschen" data-kasse-loeschen="${v.id}">Löschen</button>` : ""}</p></div>
        <b>${esc(mitVz(v.betrag))}</b></li>`;
    $("[data-kasse-inhalt]").innerHTML = `
      <div class="kasse-saldo">
        <p class="app-kachel-label">Kassenstand · Kassenwartin: Ronja</p>
        <p class="app-kasse-summe${k.saldo < 0 ? " is-minus" : ""}">${esc(mitVz(k.saldo).replace(/^\+/, ""))}</p>
        ${k.offen ? `<p class="kasse-meta">Dazu kommen noch ${esc(euro(k.offen))} aus offenen Shirt-Bestellungen.</p>` : ""}
      </div>
      <h3 class="kasse-h3">Verlauf</h3>
      <ul class="kasse-liste">
        ${k.verlauf.map(zeile).join("")}
        ${k.beitraege ? zeile({ text: `Mitgliedsbeiträge (${k.mitglieder} × ${euro(k.beitrag)}, inklusive eigenem Shirt)`, betrag: k.beitraege }) : ""}
      </ul>`;
  }
  async function kasseLaden() {
    const c = code();
    const [shop, kasse, verein] = await Promise.all([SHOP.daten(c), KASSE.liste(c), V.daten(c).catch(() => null)]);
    kasseStand = kasseBerechnen(shop, kasse, verein ? verein.strafen : []);
    kasseZeichnen();
  }
  function kasseOeffnen() {
    kasseZeichnen();
    kasseSheet.hidden = false;
    requestAnimationFrame(() => kasseSheet.classList.add("is-offen"));
    kasseLaden().catch(() => {});
  }
  function kasseSchliessen() {
    kasseSheet.classList.remove("is-offen");
    setTimeout(() => (kasseSheet.hidden = true), 280);
    $("[data-kasse-form]").hidden = true;
    start();
  }
  function kasseFormular(zeigen) {
    const f = $("[data-kasse-form]");
    f.hidden = !zeigen;
    if (zeigen) {
      f.reset();
      f.datum.value = isoHeute();
      f.betrag.focus();
    }
  }
  kasseSheet.addEventListener("click", async (e) => {
    if (e.target.closest("[data-kasse-zu]")) return kasseSchliessen();
    if (e.target.closest("[data-kasse-plus]")) return kasseFormular($("[data-kasse-form]").hidden);
    if (e.target.closest("[data-kasse-abbrechen]")) return kasseFormular(false);
    const l = e.target.closest("[data-kasse-loeschen]");
    if (l) {
      if (!confirm("Diese Buchung löschen?")) return;
      l.disabled = true;
      try { await KASSE.loeschen(code(), Number(l.dataset.kasseLoeschen), name()); await kasseLaden(); }
      catch (err) { alert(err.message || "Löschen hat nicht geklappt."); l.disabled = false; }
    }
  });
  $("[data-kasse-form]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const zahl = parseFloat(String(f.betrag.value).replace(/\s|€/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    if (!(zahl > 0)) { f.betrag.focus(); f.betrag.classList.add("is-invalid"); return; }
    f.betrag.classList.remove("is-invalid");
    const betrag = f.art.value === "aus" ? -zahl : zahl;
    const knopf = f.querySelector("[type=submit]");
    knopf.disabled = true;
    try {
      await KASSE.buchen(code(), name(), f.datum.value || isoHeute(), Math.round(betrag * 100) / 100, f.text.value.trim());
      kasseFormular(false);
      await kasseLaden();
    } catch (err) {
      alert(err.message || "Eintragen hat nicht geklappt.");
    } finally {
      knopf.disabled = false;
    }
  });

  $("[data-start]").addEventListener("click", (e) => {
    const g = e.target.closest("[data-geh]");
    if (g) return zeigeTab(g.dataset.geh, g.dataset.hash || "");
    if (e.target.closest("[data-profil]")) oeffneProfil();
    if (e.target.closest("[data-kasse-oeffnen]")) kasseOeffnen();
    if (e.target.closest("[data-satzung-oeffnen]")) satzungOeffnen();
    if (e.target.closest("[data-runden-oeffnen]")) rundenOeffnen();
    const z = e.target.closest("[data-zusage]");
    if (z) zusageSetzen(Number(z.dataset.sitzung), z.dataset.zusage, z);
  });

  /* ---------- Verein: Zu- und Absagen, Runden-Buch, Deckel, Interessenten ---------- */
  let vereinStand = { daten: null, mitglieder: [], sitzungen: [] };
  const ich = () => vorname(name());
  const kurzDatum = (iso) => fmt(String(iso).slice(0, 10), { day: "numeric", month: "short" });
  const beginnVon = (s) => new Date(`${s.datum}T${String(s.uhrzeit || "19:00").slice(0, 5)}:00`);
  const fristVon = (s) => new Date(beginnVon(s).getTime() - 7 * 864e5);
  const krankBisVon = (s) => new Date(`${s.datum}T18:00:00`);
  const zeitText = (d) => d.toLocaleString("de-DE", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) + " Uhr";

  function zusageHtml(s) {
    const z = vereinStand.daten.zusagen.filter((x) => x.sitzung_id === s.id);
    const dabei = z.filter((x) => x.status === "dabei"), ab = z.filter((x) => x.status === "abgesagt");
    const meine = z.find((x) => x.name_key === ich());
    const jetzt = new Date();
    const frist = fristVon(s);
    const hinweis = meine && meine.status === "abgesagt"
      ? (meine.rechtzeitig ? `Du hast abgesagt${meine.krank ? " (krank)" : ""}.` : "Du hast nach Ablauf der Frist abgesagt (50 € laut § 4.3).")
      : meine ? "Du bist dabei. 🍻"
      : jetzt <= frist ? `Absagen ohne Strafe bis ${zeitText(frist)}.` : "Die Absagefrist ist vorbei. Bei Krankheit bis 18 Uhr am selben Tag.";
    const namen = (l) => l.map((x) => esc(x.name)).join(", ");
    return `<div class="app-rsvp">
        <div class="app-rsvp-knoepfe" role="group" aria-label="Zusage">
          <button type="button" data-zusage="dabei" data-sitzung="${s.id}" aria-pressed="${!!meine && meine.status === "dabei"}">Bin dabei</button>
          <button type="button" data-zusage="abgesagt" data-sitzung="${s.id}" aria-pressed="${!!meine && meine.status === "abgesagt"}">Sage ab</button>
        </div>
        <p class="app-rsvp-hinweis">${esc(hinweis)}</p>
        ${z.length ? `<p class="app-rsvp-stand">${dabei.length ? `<span>✓ ${dabei.length} dabei: ${namen(dabei)}</span>` : ""}${ab.length ? `<span>✗ ${ab.length} abgesagt: ${namen(ab)}</span>` : ""}</p>` : ""}
      </div>`;
  }

  async function zusageSetzen(id, status, knopf) {
    const s = vereinStand.sitzungen.find((x) => x.id === id);
    if (!s) return;
    let krank = false;
    if (status === "abgesagt") {
      const jetzt = new Date();
      if (jetzt > fristVon(s)) {
        if (jetzt <= krankBisVon(s)) {
          krank = confirm("Die Absagefrist (eine Woche vorher) ist vorbei.\n\nBist du krank? Dann gilt die Absage bis 18 Uhr am selben Tag als rechtzeitig.\n\nOK = Ja, ich bin krank\nAbbrechen = Nein");
          if (!krank && !confirm("Ohne Krankheit ist die Absage zu spät. Laut § 4.3 werden 50 € für die Stammtischkasse fällig.\n\nTrotzdem absagen?")) return;
        } else if (!confirm("Die Absagefrist ist vorbei. Laut § 4.3 werden 50 € für die Stammtischkasse fällig.\n\nTrotzdem absagen?")) return;
      }
    }
    if (knopf) knopf.disabled = true;
    try {
      await V.zusage(code(), name(), id, status, krank);
      await start();
    } catch (err) {
      alert(err.message || "Das hat nicht geklappt.");
      if (knopf) knopf.disabled = false;
    }
  }

  // Stammtisch, auf den sich ein neuer Eintrag bezieht: heute oder der letzte vergangene
  function letzterStammtisch() {
    const heute = isoHeute();
    return vereinStand.sitzungen.filter((x) => x.datum <= heute).sort((a, b) => b.datum.localeCompare(a.datum))[0];
  }
  const ARTEN = {
    zuspaet: "Mundschenk (zu spät)", bierdeckel: "Bierdeckel vergessen", gefehlt: "Ohne rechtzeitige Absage gefehlt",
    entschuldigt: "Entschuldigt gefehlt", probe: "Weiterer Besuch vor der Aufnahme", einladung: "Einladung zum Essen",
    neumitglied: "Runde als neues Mitglied", sonstiges: "Sonstiges",
  };
  const schuld = (x) => (x.betrag != null ? euro(x.betrag) : x.runde ? "1 Runde" : x.art === "einladung" ? "Einladung" : "");

  function rundenKachelHtml() {
    const d = vereinStand.daten;
    const offen = d.strafen.filter((x) => !x.erledigt);
    const runden = offen.filter((x) => x.runde).length;
    const geld = offen.filter((x) => x.betrag != null).reduce((n, x) => n + Number(x.betrag), 0);
    const inter = d.interessenten.filter((x) => !x.aufgenommen).length;
    const meine = offen.filter((x) => x.name_key === ich());
    const deckel = d.deckel[0];
    return `<button class="app-kachel app-runden" type="button" data-runden-oeffnen>
        <span class="app-kachel-label">🍺 Runden-Buch</span>
        ${deckel ? `<span class="app-runden-deckel">Den Stammtischdeckel hat <b>${esc(deckel.name)}</b></span>` : ""}
        <span class="app-zahlen">
          <span><b>${runden}</b><small>${runden === 1 ? "Runde" : "Runden"} offen</small></span>
          <span><b>${esc(euro(geld).replace(",00", ""))}</b><small>Strafen offen</small></span>
          <span><b>${inter}</b><small>${inter === 1 ? "Interessent" : "Interessenten"}</small></span>
        </span>
        ${meine.length ? `<span class="app-runden-du">Du schuldest: ${esc(meine.map(schuld).filter(Boolean).join(" · "))}</span>` : ""}
        ${d.vorschlaege.length ? `<span class="app-kachel-fuss">${d.vorschlaege.length} ${d.vorschlaege.length === 1 ? "Fehlender" : "Fehlende"} ohne Absage prüfen →</span>` : `<span class="app-kachel-fuss">Öffnen →</span>`}
      </button>`;
  }

  const rundenSheet = $("[data-runden-sheet]");
  let deckelWahl = false, interessentForm = false;
  function rundenZeichnen() {
    const d = vereinStand.daten;
    if (!d) return;
    const mitglieder = vereinStand.mitglieder.filter((m) => m.eintritt <= isoHeute()).map((m) => m.name).sort((a, b) => a.localeCompare(b, "de"));
    const deckel = d.deckel[0];
    const naechste = vereinStand.sitzungen.filter((x) => x.datum >= isoHeute()).sort((a, b) => a.datum.localeCompare(b.datum))[0];
    const offen = d.strafen.filter((x) => !x.erledigt);
    const erledigt = d.strafen.filter((x) => x.erledigt).slice(0, 15);
    const letzter = letzterStammtisch();
    const eintrag = (x) => `<li class="rb-eintrag">
        <div><p class="kasse-text"><b>${esc(x.name)}</b> · ${esc(ARTEN[x.art] || x.art)}</p>
          <p class="kasse-meta">${esc(kurzDatum(x.datum))}${x.text ? ` · ${esc(x.text)}` : ""}${x.von ? ` · eingetragen von ${esc(x.von)}` : ""}
            · <button type="button" class="link-button kasse-loeschen" data-rb-loeschen="${x.id}">Löschen</button></p></div>
        <div class="rb-rechts">${schuld(x) ? `<span class="rb-tag">${esc(schuld(x))}</span>` : ""}
          <button type="button" class="rb-knopf" data-rb-erledigt="${x.id}">${x.betrag != null ? "Bezahlt" : "Erledigt"}</button></div>
      </li>`;
    const inter = d.interessenten.map((i) => {
      const n = i.besuche.length;
      const status = i.aufgenommen ? `Aufgenommen am ${kurzDatum(i.aufgenommen)}`
        : n === 0 ? "Noch nicht zur Probe da" : n === 1 ? `Probe am ${kurzDatum(i.besuche[0])} · nächster Besuch kostet eine Runde`
        : `${n} Besuche (Probe am ${kurzDatum(i.besuche[0])}) · jeder weitere kostet eine Runde`;
      return `<li class="rb-eintrag">
          <div><p class="kasse-text"><b>${esc(i.name)}</b>${i.notiz ? ` · ${esc(i.notiz)}` : ""}</p><p class="kasse-meta">${esc(status)}</p></div>
          ${i.aufgenommen ? "" : `<div class="rb-rechts rb-rechts-reihe">
            <button type="button" class="rb-knopf" data-rb-besuch="${i.id}">War da</button>
            <button type="button" class="rb-knopf" data-rb-aufnehmen="${i.id}">Aufnehmen</button></div>`}
        </li>`;
    }).join("");
    $("[data-runden-inhalt]").innerHTML = `
      <section class="rb-deckel">
        <p class="app-kachel-label">Stammtischdeckel · § 4.4</p>
        <p class="rb-deckel-name">${deckel ? esc(deckel.name) : "Noch niemand"}</p>
        <p class="kasse-meta">${deckel ? `hat den Deckel seit ${esc(kurzDatum(deckel.seit))}` : ""}${deckel && naechste ? ` und organisiert den Stammtisch am ${esc(fmt(naechste.datum, { day: "numeric", month: "long" }))}` : ""}.</p>
        ${deckelWahl ? `<div class="rb-deckel-form">
            <select data-deckel-an aria-label="An wen?">${mitglieder.filter((m) => !deckel || vorname(m) !== vorname(deckel.name)).map((m) => `<option>${esc(m)}</option>`).join("")}</select>
            <button type="button" class="button button-small" data-deckel-ok>Übergeben</button>
            <button type="button" class="link-button" data-deckel-abbrechen>Abbrechen</button>
          </div>` : `<button type="button" class="button button-ghost button-small" data-deckel-wahl>Deckel übergeben</button>`}
      </section>
      ${d.vorschlaege.length ? `<h3 class="kasse-h3">Gefehlt ohne rechtzeitige Absage?</h3>
        <ul class="kasse-liste">${d.vorschlaege.map((v) => `<li class="rb-eintrag">
          <div><p class="kasse-text"><b>${esc(v.name)}</b> fehlt in der Liste vom ${esc(kurzDatum(v.datum))}</p><p class="kasse-meta">Keine rechtzeitige Absage in der App</p></div>
          <div class="rb-rechts rb-rechts-reihe">
            <button type="button" class="rb-knopf" data-rb-vorschlag="gefehlt" data-name="${esc(v.name)}" data-sitzung="${v.sitzung_id}" data-datum="${v.datum}">50 €</button>
            <button type="button" class="rb-knopf" data-rb-vorschlag="entschuldigt" data-name="${esc(v.name)}" data-sitzung="${v.sitzung_id}" data-datum="${v.datum}">Entschuldigt</button>
          </div></li>`).join("")}</ul>` : ""}
      <h3 class="kasse-h3">Offen</h3>
      ${offen.length ? `<ul class="kasse-liste">${offen.map(eintrag).join("")}</ul>` : '<p class="kasse-meta">Alle Runden und Strafen sind erledigt. 🍻</p>'}
      <h3 class="kasse-h3">Interessenten · § 3</h3>
      ${inter ? `<ul class="kasse-liste">${inter}</ul>` : '<p class="kasse-meta">Gerade keine Interessenten.</p>'}
      ${interessentForm ? `<form class="rb-inter-form" data-inter-form>
          <input type="text" name="name" maxlength="60" required placeholder="Name" aria-label="Name">
          <label class="rb-check"><input type="checkbox" name="probe" checked> <span>war schon zur Probe da${letzter ? ` (${esc(kurzDatum(letzter.datum))})` : ""}</span></label>
          <div class="sitz-buttons"><button class="button button-small" type="submit">Hinzufügen</button><button class="link-button" type="button" data-inter-abbrechen>Abbrechen</button></div>
        </form>` : `<button type="button" class="link-button rb-inter-neu" data-inter-neu>+ Interessent hinzufügen</button>`}
      ${erledigt.length ? `<h3 class="kasse-h3">Erledigt</h3><ul class="kasse-liste rb-erledigt">${erledigt.map((x) => `<li class="rb-eintrag">
          <div><p class="kasse-text">${esc(x.name)} · ${esc(ARTEN[x.art] || x.art)}</p><p class="kasse-meta">${esc(kurzDatum(x.datum))}${x.text ? ` · ${esc(x.text)}` : ""}</p></div>
          <div class="rb-rechts">${schuld(x) ? `<span class="rb-tag is-erledigt">${esc(schuld(x))}</span>` : ""}
            ${x.art !== "zuspaet" && x.art !== "entschuldigt" ? `<button type="button" class="link-button kasse-loeschen" data-rb-wieder="${x.id}">Wieder offen</button>` : `<button type="button" class="link-button kasse-loeschen" data-rb-loeschen="${x.id}">Löschen</button>`}</div>
        </li>`).join("")}</ul>` : ""}`;
  }

  async function rundenLaden() {
    const c = code();
    const [daten, mitglieder, sitzungen] = await Promise.all([V.daten(c), S.eintritte(c), S.liste(c)]);
    vereinStand = { daten, mitglieder, sitzungen };
    rundenZeichnen();
  }
  function rundenOeffnen() {
    deckelWahl = false; interessentForm = false;
    rundenZeichnen();
    rundenSheet.hidden = false;
    requestAnimationFrame(() => rundenSheet.classList.add("is-offen"));
    rundenLaden().catch(() => {});
  }
  function rundenSchliessen() {
    rundenSheet.classList.remove("is-offen");
    setTimeout(() => (rundenSheet.hidden = true), 280);
    $("[data-runden-form]").hidden = true;
    start();
  }
  async function rundenAktion(fn, knopf) {
    if (knopf) knopf.disabled = true;
    try { await fn(); await rundenLaden(); }
    catch (err) { alert(err.message || "Das hat nicht geklappt."); if (knopf) knopf.disabled = false; }
  }
  function rundenFormular(zeigen) {
    const f = $("[data-runden-form]");
    f.hidden = !zeigen;
    if (!zeigen) return;
    f.reset();
    const mitglieder = vereinStand.mitglieder.filter((m) => m.eintritt <= isoHeute()).map((m) => m.name).sort((a, b) => a.localeCompare(b, "de"));
    const gaeste = vereinStand.daten.interessenten.filter((i) => !i.aufgenommen).map((i) => i.name);
    f.person.innerHTML = `<option value="">Bitte wählen</option>${mitglieder.map((m) => `<option>${esc(m)}</option>`).join("")}${gaeste.length ? `<optgroup label="Interessenten">${gaeste.map((g) => `<option>${esc(g)}</option>`).join("")}</optgroup>` : ""}`;
    const l = letzterStammtisch();
    f.datum.value = l ? l.datum : isoHeute();
    artUmschalten();
  }
  function artUmschalten() {
    const f = $("[data-runden-form]");
    const sonst = f.art.value === "sonstiges";
    $("[data-rb-betrag]").hidden = !sonst;
    $("[data-rb-runde]").hidden = !sonst;
  }
  $("[data-runden-form]").addEventListener("change", (e) => { if (e.target.name === "art") artUmschalten(); });
  $("[data-runden-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const betragText = String(f.betrag.value || "").replace(/\s|€/g, "").replace(",", ".");
    const sitzung = vereinStand.sitzungen.find((x) => x.datum === f.datum.value);
    const daten = { name: f.person.value, art: f.art.value, datum: f.datum.value, text: f.text.value.trim(), sitzung_id: sitzung ? sitzung.id : null,
      betrag: f.art.value === "sonstiges" && betragText ? Number(betragText) : null, runde: f.art.value === "sonstiges" && f.runde.checked };
    rundenAktion(async () => { await V.strafeNeu(code(), name(), daten); rundenFormular(false); }, f.querySelector("[type=submit]"));
  });
  rundenSheet.addEventListener("submit", (e) => {
    const f = e.target.closest("[data-inter-form]");
    if (!f) return;
    e.preventDefault();
    const l = letzterStammtisch();
    rundenAktion(async () => { await V.interessentNeu(code(), name(), f.name.value.trim(), f.probe.checked && l ? l.datum : null); interessentForm = false; }, f.querySelector("[type=submit]"));
  });
  rundenSheet.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-runden-zu]")) return rundenSchliessen();
    if (t.closest("[data-runden-plus]")) return rundenFormular($("[data-runden-form]").hidden);
    if (t.closest("[data-runden-abbrechen]")) return rundenFormular(false);
    if (t.closest("[data-deckel-wahl]")) { deckelWahl = true; return rundenZeichnen(); }
    if (t.closest("[data-deckel-abbrechen]")) { deckelWahl = false; return rundenZeichnen(); }
    if (t.closest("[data-inter-neu]")) { interessentForm = true; rundenZeichnen(); const i = rundenSheet.querySelector("[data-inter-form] [name=name]"); if (i) i.focus(); return; }
    if (t.closest("[data-inter-abbrechen]")) { interessentForm = false; return rundenZeichnen(); }
    const ok = t.closest("[data-deckel-ok]");
    if (ok) {
      const an = rundenSheet.querySelector("[data-deckel-an]").value;
      const naechste = vereinStand.sitzungen.filter((x) => x.datum >= isoHeute()).sort((a, b) => a.datum.localeCompare(b.datum))[0];
      if (!confirm(`Deckel an ${an} übergeben?${naechste ? `\n\n${an} organisiert dann den Stammtisch am ${fmt(naechste.datum, { day: "numeric", month: "long" })}.` : ""}`)) return;
      return rundenAktion(async () => { await V.deckel(code(), name(), an); deckelWahl = false; }, ok);
    }
    const erl = t.closest("[data-rb-erledigt]");
    if (erl) {
      const x = vereinStand.daten.strafen.find((y) => y.id === Number(erl.dataset.rbErledigt));
      if (x && x.betrag != null && !confirm(`Hat ${x.name} die ${euro(x.betrag)} bezahlt?\n\nDer Betrag landet in der Vereinskasse.`)) return;
      return rundenAktion(() => V.strafeErledigt(code(), name(), Number(erl.dataset.rbErledigt), true), erl);
    }
    const wieder = t.closest("[data-rb-wieder]");
    if (wieder) return rundenAktion(() => V.strafeErledigt(code(), name(), Number(wieder.dataset.rbWieder), false), wieder);
    const los = t.closest("[data-rb-loeschen]");
    if (los) { if (!confirm("Diesen Eintrag löschen?")) return; return rundenAktion(() => V.strafeLoeschen(code(), name(), Number(los.dataset.rbLoeschen)), los); }
    const vor = t.closest("[data-rb-vorschlag]");
    if (vor) {
      return rundenAktion(() => V.strafeNeu(code(), name(), { name: vor.dataset.name, art: vor.dataset.rbVorschlag, datum: vor.dataset.datum, sitzung_id: Number(vor.dataset.sitzung),
        text: vor.dataset.rbVorschlag === "gefehlt" ? "Ohne rechtzeitige Absage gefehlt (§ 4.3)" : "" }), vor);
    }
    const bes = t.closest("[data-rb-besuch]");
    if (bes) {
      const l = letzterStammtisch();
      const datum = l ? l.datum : isoHeute();
      const i = vereinStand.daten.interessenten.find((y) => y.id === Number(bes.dataset.rbBesuch));
      const runde = i && i.besuche.length >= 1 && !i.besuche.includes(datum);
      if (!confirm(`${i ? i.name : "Interessent"} war am ${kurzDatum(datum)} dabei?${runde ? "\n\nDas ist nicht mehr der Probebesuch: laut § 3.1 ist eine Runde fällig." : ""}`)) return;
      return rundenAktion(() => V.interessentBesuch(code(), name(), Number(bes.dataset.rbBesuch), datum), bes);
    }
    const auf = t.closest("[data-rb-aufnehmen]");
    if (auf) {
      const i = vereinStand.daten.interessenten.find((y) => y.id === Number(auf.dataset.rbAufnehmen));
      if (!confirm(`${i ? i.name : "Interessent"} ist ab heute Mitglied?\n\nLaut § 3.2 stehen dann im Runden-Buch: alle zum Essen einladen und eine Runde bei der ersten Sitzung.`)) return;
      return rundenAktion(() => V.interessentAufnehmen(code(), name(), Number(auf.dataset.rbAufnehmen), isoHeute()), auf);
    }
  });

  /* ---------- Satzung ---------- */
  const satzungSheet = $("[data-satzung-sheet]");
  // Text → HTML: „§n Titel“ wird Überschrift, „n. …“ ein nummerierter Absatz, Folgezeilen gehören dazu
  function satzungHtml(text) {
    const zeilen = String(text || "").replace(/\r\n?/g, "\n").split("\n");
    let html = "", liste = false, titel = "";
    const zu = () => { if (liste) { html += "</li></ol>"; liste = false; } };
    zeilen.forEach((roh, i) => {
      const z = roh.trim();
      if (!z) return;
      if (i === 0 && !/^§/.test(z)) { titel = z; return; }
      const p = z.match(/^§\s*(\d+)\s*(.*)$/);
      if (p) { zu(); html += `<h3 class="satzung-par"><span>§ ${esc(p[1])}</span>${esc(p[2])}</h3>`; return; }
      const n = z.match(/^(\d+)\.\s+(.*)$/);
      if (n) { html += liste ? `</li><li value="${esc(n[1])}">` : `<ol><li value="${esc(n[1])}">`; liste = true; html += esc(n[2]); return; }
      html += liste ? `<br>${esc(z)}` : `<p>${esc(z)}</p>`;
    });
    zu();
    return (titel ? `<p class="satzung-titel">${esc(titel)}</p>` : "") + html;
  }
  async function satzungOeffnen() {
    satzungSheet.hidden = false;
    requestAnimationFrame(() => satzungSheet.classList.add("is-offen"));
    const box = $("[data-satzung-inhalt]");
    if (box.dataset.fertig) return;
    try {
      box.innerHTML = satzungHtml(await window.MalzkreisVerein.satzung(code()));
      box.dataset.fertig = "1";
    } catch (err) {
      box.innerHTML = '<p class="app-laden">Die Satzung konnte nicht geladen werden. Bitte später noch einmal versuchen.</p>';
    }
  }
  satzungSheet.addEventListener("click", (e) => {
    if (!e.target.closest("[data-satzung-zu]")) return;
    satzungSheet.classList.remove("is-offen");
    setTimeout(() => (satzungSheet.hidden = true), 280);
  });

  /* ---------- Profil ---------- */
  const sheet = $("[data-sheet]");
  function profilFuellen() {
    $$("[data-initial]").forEach((el) => (el.textContent = initial(name())));
    const voll = store.get("malzkreis-voller-name");
    $("[data-name]").textContent = voll || name();
    $("[data-rolle]").textContent = store.get("malzkreis-person") ? `In den Protokollen: ${name()}` : "Mitglied im Ulmer Malzkreis";
    const https = `https://www.malzkreis.de/kalender/${encodeURIComponent(code())}.ics`;
    const webcal = https.replace(/^https:/, "webcal:");
    $("[data-kal-apple]").href = webcal;
    $("[data-kal-google]").href = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
    $("[data-kal-link]").dataset.url = https;
  }
  function oeffneProfil() {
    profilFuellen();
    installHinweis();
    if (window.MalzkreisApp) window.MalzkreisApp.karten();
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add("is-offen"));
  }
  function schliesseProfil() {
    sheet.classList.remove("is-offen");
    setTimeout(() => (sheet.hidden = true), 280);
  }
  $("[data-konto]").addEventListener("click", oeffneProfil);
  // Plus: im aktiven Tab „hinzufügen“ öffnen (Termin bzw. Thema)
  $("[data-kal-knopf]").addEventListener("click", () => {
    const frame = $('[data-pane="termine"] iframe');
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ malzkreis: "kalender" }, location.origin);
  });
  $("[data-plus]").addEventListener("click", () => {
    const frame = $(`[data-pane="${aktiv}"] iframe`);
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ malzkreis: "plus" }, location.origin);
  });
  sheet.addEventListener("click", async (e) => {
    if (e.target.closest("[data-sheet-zu]")) return schliesseProfil();
    const k = e.target.closest("[data-kal-link]");
    if (k) {
      try { await navigator.clipboard.writeText(k.dataset.url); k.textContent = "Kopiert ✓"; setTimeout(() => (k.textContent = "Link kopieren"), 1800); }
      catch { window.prompt("Kalender-Link:", k.dataset.url); }
    }
    if (e.target.closest("[data-abmelden]") && confirm("Abmelden? Name und Code werden auf diesem Gerät gelöscht.")) abmelden();
    if (e.target.closest("[data-install-knopf]") && installEvent) { installEvent.prompt(); installEvent = null; installHinweis(); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) schliesseProfil(); });

  function abmelden(codeFalsch) {
    store.set("malzkreis-code", "");
    if (!codeFalsch) ["malzkreis-name", "malzkreis-person", "malzkreis-voller-name", "malzkreis-verknuepft"].forEach((k) => store.set(k, ""));
    location.replace(location.pathname);
  }

  // App installieren: Android (beforeinstallprompt) oder Anleitung fürs iPhone
  let installEvent = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; installHinweis(); });
  function installHinweis() {
    const el = $("[data-installieren]");
    const A = window.MalzkreisApp;
    if (!A || A.istApp()) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<div class="app-karte-kopf"><span class="app-karte-icon" aria-hidden="true">📲</span><h2 class="heading-3">Zum Home-Bildschirm</h2></div>
      ${installEvent ? '<p>Die Malzkreis-App wie eine normale App installieren.</p><div class="sitz-buttons"><button class="button button-small" type="button" data-install-knopf>App installieren</button></div>'
        : A.istIOS ? '<ol class="app-schritte"><li>Unten in Safari auf <b>Teilen</b> tippen</li><li><b>Zum Home-Bildschirm</b> wählen</li><li>Ab dann die App vom Home-Bildschirm öffnen</li></ol>'
        : "<p>Im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.</p>"}`;
  }

  /* ---------- Anmeldung ---------- */
  const anmelden = $("[data-anmelden]");
  /* ---------- Anmelden: Person aus der Mitgliederliste wählen (verknüpft App-Profil ↔ Protokollname) ---------- */
  let mitglieder = null, gewaehlt = "", modus = "neu"; // modus: "neu" | "verknuepfen" | "aendern"
  const vornameKey = (s) => String(s || "").trim().split(/\s+/)[0].toLowerCase();

  async function ladeMitglieder(c) {
    const alle = await S.eintritte(c);
    mitglieder = alle.filter((m) => m.voller_name);
    $("[data-wer-liste]").innerHTML = mitglieder.map((m) => {
      const ruf = m.name, vorn = m.voller_name.split(" ")[0];
      return `<button type="button" class="app-wer-person" role="radio" aria-checked="false" data-person="${esc(m.name_key)}">
        <span class="app-avatar app-wer-avatar">${esc(initial(ruf))}</span>
        <span><b>${esc(m.voller_name)}</b>${ruf !== vorn ? `<small>in Protokollen: ${esc(ruf)}</small>` : ""}</span>
      </button>`;
    }).join("");
    $("[data-wer]").hidden = false;
    // passende Person vorauswählen (bisheriger Name)
    const passend = name() ? mitglieder.find((m) => vornameKey(m.name) === vornameKey(name())) : null;
    waehle(store.get("malzkreis-person") || (passend ? passend.name_key : ""));
  }
  function waehle(key) {
    gewaehlt = key || "";
    document.querySelectorAll("[data-person]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.person === gewaehlt)));
    if (gewaehlt) $("[data-name-felder]").hidden = true;
  }
  $("[data-wer-liste]").addEventListener("click", (e) => { const b = e.target.closest("[data-person]"); if (b) waehle(b.dataset.person); });
  $("[data-wer-anders]").addEventListener("click", () => {
    waehle("");
    $("[data-name-felder]").hidden = false;
    setTimeout(() => $("#a-vorname").focus(), 50);
  });

  function willkommen(m = "neu") {
    modus = m;
    $("[data-onboarding]").hidden = false;
    $("[data-fehler]").hidden = true;
    $("[data-code-feld]").hidden = !!code();
    $("[data-willkommen-text]").textContent = m === "neu"
      ? "Einmal anmelden: Tippe auf deinen Namen. So weiß die App, wer du in den Protokollen bist."
      : "Tippe auf deinen Namen, damit die App dich mit den Protokollen verknüpft (Anwesenheit, Statistik, Erinnerungen).";
    $("[data-anmelden-knopf]").textContent = m === "neu" ? "Los geht's" : "Speichern";
    if (code()) ladeMitglieder(code()).catch(() => { $("[data-code-feld]").hidden = false; });
    else setTimeout(() => $("#a-code").focus(), 50);
  }

  anmelden.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fehler = $("[data-fehler]");
    const zeigeFehler = (t) => { fehler.textContent = t; fehler.hidden = false; };
    fehler.hidden = true;
    const c = ($("[data-code-feld]").hidden ? code() : $("#a-code").value).trim();
    if (!c) { $("[data-code-feld]").hidden = false; return zeigeFehler("Bitte gib den Code aus der Gruppe ein."); }
    const btn = $("[data-anmelden-knopf]");
    btn.disabled = true;
    try {
      // Schritt 1: Code prüfen und Mitgliederliste laden
      if (!mitglieder) { await ladeMitglieder(c); store.set("malzkreis-code", c); $("[data-code-feld]").hidden = true; return; }
      // Schritt 2: Person übernehmen
      let ruf, voll;
      const key = gewaehlt;
      if (key) {
        const m = mitglieder.find((x) => x.name_key === key);
        ruf = m.name; voll = m.voller_name;
      } else {
        if ($("[data-name-felder]").hidden) return zeigeFehler("Bitte tippe auf deinen Namen oder auf „Ich bin nicht in der Liste“.");
        const vn = $("#a-vorname").value.trim().replace(/\s+/g, " "), nn = $("#a-nachname").value.trim().replace(/\s+/g, " ");
        if (vn.length < 2 || nn.length < 2) return zeigeFehler("Bitte gib Vor- und Nachnamen an.");
        ruf = vn; voll = `${vn} ${nn}`;
      }
      const alt = name();
      store.set("malzkreis-code", c);
      store.set("malzkreis-name", ruf);
      store.set("malzkreis-voller-name", voll);
      store.set("malzkreis-person", key || "");
      store.set("malzkreis-verknuepft", "1");
      $("[data-onboarding]").hidden = true;
      if (modus === "neu" || $("[data-app]").hidden) return los();
      // Person geändert/verknüpft: Profil, Titel und geladene Tabs auffrischen
      profilFuellen();
      if (window.MalzkreisApp && window.MalzkreisApp.auffrischen) window.MalzkreisApp.auffrischen();
      if (alt !== ruf) document.querySelectorAll(".app-pane iframe").forEach((f) => { if (f.src) f.src = f.dataset.src; });
      $("[data-titel]").textContent = aktiv === "start" ? `Servus, ${ruf}` : TABS[aktiv].titel;
      if (aktiv === "start") start();
      zeige(`Verknüpft als ${voll}`);
    } catch (err) {
      $("[data-code-feld]").hidden = false;
      zeigeFehler(err.code === "28000" ? "Der Code stimmt nicht. Er steht im Link aus der Malzkreis-Gruppe." : "Das hat nicht geklappt. Bitte noch einmal versuchen.");
    } finally {
      btn.disabled = false;
    }
  });

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-person-aendern]")) { schliesseProfil(); willkommen("aendern"); }
  });

  function los() {
    $("[data-app]").hidden = false;
    profilFuellen();
    if (window.MalzkreisApp) { window.MalzkreisApp.manifestAktualisieren(); window.MalzkreisApp.auffrischen && window.MalzkreisApp.auffrischen(); }
    const h = new URLSearchParams(location.hash.slice(1));
    zeigeTab(h.get("t") || "start", h.get("h") || "");
  }

  if (code() && name()) {
    los();
    // Schon angemeldet, aber noch nicht mit der Mitgliederliste verknüpft → einmal fragen
    if (!store.get("malzkreis-verknuepft")) willkommen("verknuepfen");
  } else willkommen();
})();
