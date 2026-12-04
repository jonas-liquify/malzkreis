/* Ulmer Malzkreis – interne Bestellübersicht (/bestellungen/)
 * Admin-Code → Bestellungen und Bestand laden → abhaken (bezahlt, übergeben, storniert), Notizen, Bestand ändern, CSV.
 * Der Code kommt per Eingabe oder Link (#code=…) und wird nur in diesem Browser gemerkt.
 */
(function () {
  "use strict";
  const root = document.querySelector("[data-admin]");
  // Mitglieder-Modus (Shop-Tab der App): Mitglieder-Code statt Admin-Code, Änderungen mit Namen
  const MITGLIED = !!root && root.dataset.modus === "mitglied";
  const MS = window.MalzkreisMitgliedShop;
  const KEY = MITGLIED ? "malzkreis-code" : "malzkreis-admin";
  const API = MITGLIED
    ? MS && { daten: (c) => MS.daten(c), bestellung: (c, id, a) => MS.bestellung(c, localStorage.getItem("malzkreis-name") || "", id, a), bestand: (c, g, b) => MS.bestand(c, g, b) }
    : window.MalzkreisAdmin;
  if (!root || !API) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const eur = (n) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(Number(n) || 0);
  const store = {
    get: () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } },
    set: (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* privat */ } },
  };
  const LIEFERUNG = { abholung: "Abholung vor Ort", ulm: "Lieferung Ulm/Neu-Ulm", versand: "Versand" };
  const ZAHLUNG = { paypal: "PayPal", ueberweisung: "Überweisung", bar: "Bar bei Übergabe" };
  const zeit = (iso) => new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const shirts = (b) => (b.positionen || []).map((p) => `${p.anzahl}× ${p.groesse}`).join(", ");

  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("code") && !MITGLIED) { store.set(hash.get("code").trim()); history.replaceState(null, "", location.pathname); }

  let code = store.get();
  let daten = { bestellungen: [], bestand: [] };
  let filter = "alle";
  let suche = "";

  const login = $("[data-login]");
  const loginError = $("[data-login-error]");
  const app = $("[data-app]");
  const status = $("[data-status]");

  function zeige(msg, fehler) {
    status.textContent = msg;
    status.classList.toggle("is-error", !!fehler);
    clearTimeout(zeige.t);
    if (msg && !fehler) zeige.t = setTimeout(() => (status.textContent = ""), 2500);
  }

  /* ---------- Laden ---------- */
  async function laden() {
    try {
      daten = await API.daten(code);
      login.hidden = true;
      app.hidden = false;
      render();
    } catch (err) {
      if (err.code === "28000" && MITGLIED) {
        app.hidden = true;
        loginError.textContent = "Der Gruppen-Code stimmt nicht – bitte im Profil neu anmelden.";
        loginError.hidden = false;
        login.hidden = false;
      } else if (err.code === "28000") {
        store.set("");
        code = "";
        app.hidden = true;
        login.hidden = false;
        loginError.textContent = "Der Admin-Code stimmt nicht.";
        loginError.hidden = false;
      } else {
        zeige("Laden hat nicht geklappt – bitte noch einmal versuchen.", true);
      }
    }
  }

  /* ---------- Darstellung ---------- */
  function passt(b) {
    if (suche) {
      const t = `${b.nummer} ${b.name} ${b.email} ${b.ort || ""}`.toLowerCase();
      if (!t.includes(suche)) return false;
    }
    switch (filter) {
      case "offen": return !b.storniert && !b.bezahlt;
      case "uebergeben": return !b.storniert && b.bezahlt && !b.uebergeben;
      case "erledigt": return !b.storniert && b.bezahlt && b.uebergeben;
      case "mitglied": return !b.storniert && b.mitglied;
      case "storniert": return b.storniert;
      default: return true;
    }
  }

  function kennzahlen() {
    const aktiv = daten.bestellungen.filter((b) => !b.storniert);
    const stueck = aktiv.reduce((n, b) => n + b.anzahl, 0);
    const offen = aktiv.filter((b) => !b.bezahlt);
    const bezahlt = aktiv.filter((b) => b.bezahlt);
    const summe = (l) => l.reduce((x, b) => x + Number(b.gesamt), 0);
    const euroOffen = summe(offen), euroBezahlt = summe(bezahlt), euroGesamt = euroOffen + euroBezahlt;
    const zuUebergeben = aktiv.filter((b) => !b.uebergeben).length;
    const mitglieder = aktiv.filter((b) => b.mitglied).reduce((n, b) => n + b.anzahl, 0);
    // Shirts: aus dem Bestand (Anfang − noch da), sonst verkaufte Stück
    const mitAnfang = daten.bestand.filter((s) => s.anfang != null);
    const anfang = mitAnfang.reduce((n, s) => n + s.anfang, 0);
    const weg = anfang ? anfang - mitAnfang.reduce((n, s) => n + (s.bestand || 0), 0) : stueck;
    const pz = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);

    $("[data-kennzahlen]").innerHTML = `
      <div class="kz-board">
        <section class="kz-karte kz-geld">
          <p class="kz-titel">Einnahmen</p>
          <p class="kz-gross">${esc(eur(euroBezahlt))}<small> bezahlt</small></p>
          <div class="kz-balken kz-balken-geld" aria-hidden="true"><span style="width:${pz(euroBezahlt, euroGesamt)}%"></span></div>
          <p class="kz-legende">
            <span><i class="kz-punkt is-bezahlt"></i>${bezahlt.length} bezahlt</span>
            <span><i class="kz-punkt is-offen"></i>${esc(eur(euroOffen))} offen (${offen.length})</span>
          </p>
        </section>
        <section class="kz-karte kz-shirts">
          <p class="kz-titel">Shirts</p>
          <p class="kz-gross">${weg}${anfang ? `<small> von ${anfang} weg</small>` : "<small> verkauft</small>"}</p>
          ${anfang ? `<div class="kz-balken" aria-hidden="true"><span style="width:${pz(weg, anfang)}%"></span></div>
          <p class="kz-legende"><span>noch ${anfang - weg} da</span><span>${pz(weg, anfang)} %</span></p>` : ""}
        </section>
        <div class="kz-mini">
          <div><b>${aktiv.length}</b><span>Bestellungen</span></div>
          <div class="${zuUebergeben ? "is-todo" : ""}"><b>${zuUebergeben}</b><span>zu übergeben</span></div>
          <div><b>${mitglieder}</b><span>an Mitglieder (EK)</span></div>
        </div>
      </div>`;
  }

  function bestand() {
    $("[data-bestand]").innerHTML = daten.bestand.map((s) => `
      <label class="admin-stock${s.bestand != null && s.bestand <= 2 ? " is-knapp" : ""}">
        <span class="label">${esc(s.groesse)}</span>
        <input type="number" min="0" max="9999" inputmode="numeric" value="${s.bestand ?? ""}" placeholder="–" data-groesse="${esc(s.groesse)}">
        ${s.anfang != null ? `<span class="admin-stock-anfang">von ${s.anfang}</span>` : ""}
      </label>`).join("");
    // Kurzfassung für die eingeklappte Zeile
    const mit = daten.bestand.filter((s) => s.bestand != null);
    const da = mit.reduce((n, s) => n + s.bestand, 0), anfang = daten.bestand.reduce((n, s) => n + (s.anfang || 0), 0);
    const knapp = mit.filter((s) => s.bestand <= 2).map((s) => `${s.groesse} ${s.bestand}`);
    const kurz = $("[data-bestand-kurz]");
    if (kurz) kurz.innerHTML = `noch <b>${da}</b>${anfang ? ` von ${anfang}` : ""}${knapp.length ? ` · knapp: ${esc(knapp.join(", "))}` : ""}`;
  }

  function karte(b) {
    const adresse = [b.strasse, [b.plz, b.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const maps = adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}` : "";
    const zustand = b.storniert ? "storniert" : b.uebergeben && b.bezahlt ? "erledigt" : b.bezahlt ? "bezahlt" : "offen";
    return `
      <article class="admin-order is-${zustand}" data-id="${b.id}">
        <header class="admin-order-head">
          <div>
            <p class="admin-nr">${esc(b.nummer)} <span class="admin-state">${zustand}</span>${b.mitglied ? ` <span class="admin-state admin-mitglied">Mitglied</span>` : ""}</p>
            <h3 class="admin-name">${esc(b.name)}</h3>
            <p class="admin-meta">${esc(zeit(b.erstellt))}${b.email ? ` · <a href="mailto:${esc(b.email)}?subject=${encodeURIComponent("Deine Malzkreis-Bestellung " + b.nummer)}">${esc(b.email)}</a>` : ""}${b.geaendert_von ? ` · zuletzt geändert von ${esc(b.geaendert_von)}` : ""}</p>
          </div>
          <p class="admin-sum">${eur(b.gesamt)}${b.mitglied ? `<small>EK ${eur(Number(b.summe_shirts) / (b.anzahl || 1))} je Shirt</small>` : ""}${Number(b.versand) ? `<small>inkl. ${eur(b.versand)} Versand</small>` : ""}</p>
        </header>
        <dl class="admin-facts">
          <div><dt>Shirts</dt><dd>${esc(shirts(b))}</dd></div>
          <div><dt>Lieferung</dt><dd>${esc(LIEFERUNG[b.lieferung] || b.lieferung)}${adresse ? `<br><a href="${maps}" target="_blank" rel="noopener">${esc(adresse)}</a>` : ""}</dd></div>
          <div><dt>Zahlung</dt><dd>${esc(ZAHLUNG[b.zahlung] || b.zahlung || "PayPal")}</dd></div>
          ${b.bemerkung ? `<div><dt>Bemerkung</dt><dd>${esc(b.bemerkung)}</dd></div>` : ""}
        </dl>
        <div class="admin-toggles">
          <label class="admin-toggle"><input type="checkbox" data-feld="bezahlt"${b.bezahlt ? " checked" : ""}><span>Bezahlt</span></label>
          <label class="admin-toggle"><input type="checkbox" data-feld="uebergeben"${b.uebergeben ? " checked" : ""}><span>Übergeben</span></label>
          <label class="admin-toggle admin-toggle-mitglied"><input type="checkbox" data-feld="mitglied"${b.mitglied ? " checked" : ""}><span>Malzkreis-Mitglied</span></label>
          <label class="admin-toggle admin-toggle-storno"><input type="checkbox" data-feld="storniert"${b.storniert ? " checked" : ""}><span>Storniert</span></label>
        </div>
        <label class="admin-note"><span class="label">Notiz</span>
          <textarea rows="1" maxlength="1000" data-feld="notiz" placeholder="z. B. Geld am 4.12. erhalten">${esc(b.notiz || "")}</textarea></label>
      </article>`;
  }

  function liste() {
    const items = daten.bestellungen.filter(passt);
    $("[data-liste]").innerHTML = items.length ? items.map(karte).join("")
      : `<p class="admin-leer">${daten.bestellungen.length ? "Keine Bestellung passt zu diesem Filter." : "Noch keine Bestellungen."}</p>`;
    // Dropdown: Anzahl je Filter in Klammern
    const wahl = $("[data-filter-wahl]");
    if (wahl) {
      const merk = filter;
      [...wahl.options].forEach((o) => {
        filter = o.value;
        const n = daten.bestellungen.filter((b) => { const s = suche; suche = ""; const ok = passt(b); suche = s; return ok; }).length;
        o.textContent = `${o.textContent.replace(/ \(\d+\)$/, "")} (${n})`;
      });
      filter = merk;
      wahl.value = filter;
    }
  }

  function render() { kennzahlen(); bestand(); liste(); }

  /* ---------- Ändern ---------- */
  async function aendern(id, aenderung, el) {
    const karteEl = el.closest(".admin-order");
    karteEl.classList.add("is-saving");
    try {
      const neu = await API.bestellung(code, id, aenderung);
      daten.bestellungen = daten.bestellungen.map((b) => (b.id === neu.id ? neu : b));
      if ("storniert" in aenderung) daten = await API.daten(code); // Bestand hat sich geändert
      render();
      zeige("mitglied" in aenderung
        ? `${neu.nummer}: ${neu.mitglied ? "Mitgliedspreis" : "normaler Preis"} – jetzt ${eur(neu.gesamt)}`
        : `${neu.nummer} gespeichert`);
    } catch (err) {
      zeige(err.message || "Speichern hat nicht geklappt.", true);
      render();
    }
  }

  $("[data-liste]").addEventListener("change", (e) => {
    const el = e.target.closest("[data-feld]");
    if (!el) return;
    const id = Number(el.closest(".admin-order").dataset.id);
    const feld = el.dataset.feld;
    if (feld === "notiz") return aendern(id, { notiz: el.value }, el);
    if (feld === "storniert") {
      const frage = el.checked
        ? "Bestellung stornieren? Die Shirts gehen zurück in den Bestand."
        : "Stornierung zurücknehmen? Die Shirts werden wieder reserviert.";
      if (!confirm(frage)) { el.checked = !el.checked; return; }
    }
    aendern(id, { [feld]: el.checked }, el);
  });

  $("[data-bestand]").addEventListener("change", async (e) => {
    const el = e.target.closest("[data-groesse]");
    if (!el) return;
    const wert = el.value === "" ? null : Math.max(0, parseInt(el.value, 10) || 0);
    try {
      daten.bestand = await API.bestand(code, el.dataset.groesse, wert);
      bestand(); kennzahlen();
      zeige(`Bestand ${el.dataset.groesse} gespeichert`);
    } catch (err) {
      zeige(err.message || "Speichern hat nicht geklappt.", true);
    }
  });

  $("[data-filter-wahl]")?.addEventListener("change", (e) => { filter = e.target.value; liste(); });
  $("[data-suche]").addEventListener("input", (e) => { suche = e.target.value.trim().toLowerCase(); liste(); });
  $("[data-neu-laden]")?.addEventListener("click", () => laden().then(() => zeige("Aktualisiert")));
  $("[data-abmelden]")?.addEventListener("click", () => { store.set(""); code = ""; location.reload(); });
  window.malzkreisAktualisieren = () => (code ? laden() : Promise.resolve()); // Pull-to-Refresh in der App

  $("[data-csv]")?.addEventListener("click", () => {
    const kopf = ["Nummer", "Datum", "Name", "E-Mail", "Shirts", "Anzahl", "Lieferung", "Zahlung", "Straße", "PLZ", "Ort", "Bemerkung", "Gesamt", "Versand", "Bezahlt", "Übergeben", "Storniert", "Mitglied (EK)", "Notiz"];
    const zeilen = daten.bestellungen.map((b) => [b.nummer, zeit(b.erstellt), b.name, b.email, shirts(b), b.anzahl, LIEFERUNG[b.lieferung] || b.lieferung,
      ZAHLUNG[b.zahlung] || b.zahlung, b.strasse, b.plz, b.ort, b.bemerkung, String(b.gesamt).replace(".", ","), String(b.versand).replace(".", ","),
      b.bezahlt ? "ja" : "nein", b.uebergeben ? "ja" : "nein", b.storniert ? "ja" : "nein", b.mitglied ? "ja" : "nein", b.notiz]);
    const csv = [kopf, ...zeilen].map((z) => z.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `malzkreis-bestellungen-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  login.addEventListener("submit", (e) => {
    e.preventDefault();
    loginError.hidden = true;
    code = $("#admin-code").value.trim();
    if (!code) return;
    store.set(code);
    laden();
  });

  if (MITGLIED) {
    $("[data-abmelden]")?.remove();
    login.querySelector(".field")?.remove();
    login.querySelector("button[type=submit]")?.remove();
  }
  if (code) laden();
  else if (MITGLIED) { loginError.textContent = "Bitte zuerst in der App anmelden."; loginError.hidden = false; login.hidden = false; }
  else login.hidden = false;
})();
