/* Ulmer Malzkreis – Bestellübersicht im Shop-Tab der App (/app/shop/)
 * Mitglieder-Code aus dem App-Profil → Bestellungen und Bestand laden → abhaken (bezahlt, übergeben, storniert,
 * Mitglied/EK), Notizen, Bestand ändern. Änderungen werden mit dem Namen aus dem Profil gespeichert.
 */
(function () {
  "use strict";
  const root = document.querySelector("[data-admin]");
  const MS = window.MalzkreisMitgliedShop;
  const KEY = "malzkreis-code";
  const API = MS && { daten: (c) => MS.daten(c), bestellung: (c, id, a) => MS.bestellung(c, localStorage.getItem("malzkreis-name") || "", id, a), bestand: (c, g, b) => MS.bestand(c, g, b),
    groessen: (c, id, pos) => MS.groessen(c, localStorage.getItem("malzkreis-name") || "", id, pos) };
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

  let code = store.get();
  let daten = { bestellungen: [], bestand: [] };
  let filter = "alle";
  let suche = "";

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
      render();
    } catch (err) {
      zeige(err.code === "28000" ? "Der Gruppen-Code stimmt nicht. Bitte im Profil abmelden und neu anmelden."
        : "Laden hat nicht geklappt. Bitte noch einmal versuchen.", true);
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
    const breakEven = breakEvenHtml({ aktiv, bezahlt, offen, rest: anfang ? anfang - weg : null });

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
        ${breakEven}
        <div class="kz-mini">
          <div><b>${aktiv.length}</b><span>Bestellungen</span></div>
          <div class="${zuUebergeben ? "is-todo" : ""}"><b>${zuUebergeben}</b><span>zu übergeben</span></div>
          <div><b>${mitglieder}</b><span>an Mitglieder (EK)</span></div>
        </div>
      </div>`;
  }

  // Break-even: Einnahmen aus Shirts (ohne Versand) gegen die Einkaufsrechnung
  function breakEvenHtml({ bezahlt, offen, rest }) {
    const p = daten.preise || {};
    const kosten = Number(p.kosten) || 0;
    const preis = Number(p.shirt) || 0;
    if (!kosten || !preis) return "";
    const shirts = (l) => l.reduce((x, b) => x + Number(b.summe_shirts ?? b.gesamt), 0);
    const euroBez = shirts(bezahlt), euroOff = shirts(offen), bestellt = euroBez + euroOff;
    const moeglich = rest != null ? rest * preis : 0;
    const ende = bestellt + moeglich;
    const skala = Math.max(ende, kosten) * 1.04;
    const w = (x) => `${Math.max(0, Math.min(100, (x / skala) * 100)).toFixed(2)}%`;
    const stand = euroBez - kosten;
    const fehlt = Math.max(0, kosten - bestellt);
    const nochShirts = Math.ceil(fehlt / preis);
    const vz = (x) => (x > 0.005 ? "+" : x < -0.005 ? "−" : "") + eur(Math.abs(x));
    const ziel = fehlt > 0
      ? `Plus ab ca. <b>${nochShirts} weiteren Shirts</b> zum Normalpreis`
      : `<b>Im Plus</b>, die Rechnung ist mit den Bestellungen gedeckt`;
    return `<section class="kz-karte kz-be">
        <div class="kz-be-kopf">
          <p class="kz-titel">Break-even</p>
          <p class="kz-be-kosten">Einkauf ${esc(eur(kosten))}</p>
        </div>
        <p class="kz-gross ${stand >= 0 ? "is-plus" : "is-minus"}">${esc(vz(stand))}<small> aktuell</small></p>
        <div class="kz-be-balken" role="img" aria-label="Bezahlt ${esc(eur(euroBez))}, offen ${esc(eur(euroOff))}, Einkauf ${esc(eur(kosten))}, bei Verkauf aller Shirts ${esc(eur(ende))}">
          <span class="kz-be-teil is-bezahlt" style="width:${w(euroBez)}"></span>
          <span class="kz-be-teil is-offen" style="width:${w(euroOff)}"></span>
          <span class="kz-be-teil is-moeglich" style="width:${w(moeglich)}"></span>
          <i class="kz-be-marke" style="left:${w(kosten)}"></i>
        </div>
        <p class="kz-legende">
          <span><i class="kz-punkt is-bez"></i>bezahlt ${esc(eur(euroBez))}</span>
          <span><i class="kz-punkt is-off"></i>offen ${esc(eur(euroOff))}</span>
          ${rest != null ? `<span><i class="kz-punkt is-mog"></i>Rest ${rest} Shirts</span>` : ""}
        </p>
        <ul class="kz-be-fakten">
          <li>${ziel}</li>
          ${rest != null ? `<li>Alle ${rest} übrigen verkauft: <b>${esc(vz(ende - kosten))}</b> <span>(zum Normalpreis, Shirts an Mitglieder zum EK senken das)</span></li>` : ""}
        </ul>
      </section>`;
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

  const offeneKarten = new Set(); // aufgeklappte Bestellungen bleiben nach dem Speichern offen

  /* ---------- Größen einer Bestellung ändern ---------- */
  let groessenEdit = null;   // id der Bestellung, deren Größen gerade geändert werden
  let groessenEntwurf = {};  // { "M": 1, "S": 2 }
  const REIHE = ["XS", "S", "M", "L", "XL", "XXL"];
  const sortiert = (l) => [...l].sort((a, b) => (REIHE.indexOf(a) + 1 || 99) - (REIHE.indexOf(b) + 1 || 99));
  const mengeIn = (b, g) => (b.positionen || []).filter((p) => String(p.groesse).toUpperCase() === g).reduce((n, p) => n + Number(p.anzahl), 0);
  function groessenHtml(b) {
    const groessen = sortiert(daten.bestand.map((s) => s.groesse));
    const p = daten.preise || {};
    const preis = Number(b.mitglied ? p.ek : p.shirt) || 0;
    const anzahl = Object.values(groessenEntwurf).reduce((n, x) => n + x, 0);
    const neu = groessen.filter((g) => groessenEntwurf[g]).map((g) => `${groessenEntwurf[g]}× ${g}`).join(", ");
    return `<div class="admin-gr" data-gr="${b.id}">
        <p class="admin-gr-titel">Größen ändern</p>
        <div class="admin-gr-liste">${groessen.map((g) => {
          const s = daten.bestand.find((x) => x.groesse === g) || {};
          const frei = s.bestand == null ? Infinity : s.bestand + mengeIn(b, g);
          const n = groessenEntwurf[g] || 0;
          return `<div class="admin-gr-zeile">
              <span class="admin-gr-g">${esc(g)}</span>
              <span class="admin-gr-frei">${frei === Infinity ? "" : `${frei} frei`}</span>
              <button type="button" class="admin-gr-knopf" data-gr-minus="${esc(g)}" aria-label="${esc(g)} weniger"${n <= 0 ? " disabled" : ""}>−</button>
              <b class="admin-gr-n">${n}</b>
              <button type="button" class="admin-gr-knopf" data-gr-plus="${esc(g)}" aria-label="${esc(g)} mehr"${n >= frei ? " disabled" : ""}>+</button>
            </div>`;
        }).join("")}</div>
        <p class="admin-gr-neu">${anzahl ? `Neu: ${esc(neu)} · ${esc(eur(anzahl * preis + Number(b.versand || 0)))}` : "Mindestens ein Shirt auswählen."}</p>
        <div class="admin-gr-knoepfe">
          <button type="button" class="button button-small" data-gr-speichern="${b.id}"${anzahl ? "" : " disabled"}>Speichern</button>
          <button type="button" class="link-button" data-gr-abbrechen>Abbrechen</button>
        </div>
      </div>`;
  }
  function karte(b) {
    const adresse = [b.strasse, [b.plz, b.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const maps = adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}` : "";
    const zustand = b.storniert ? "storniert" : b.uebergeben && b.bezahlt ? "erledigt" : b.bezahlt ? "bezahlt" : "offen";
    const zahlung = ZAHLUNG[b.zahlung] || b.zahlung || "PayPal";
    const lieferung = LIEFERUNG[b.lieferung] || b.lieferung;
    return `
      <details class="admin-order is-${zustand}" data-id="${b.id}"${offeneKarten.has(b.id) ? " open" : ""}>
        <summary class="admin-zeile">
          <div class="admin-zeile-text">
            <p class="admin-zeile-kopf"><span class="admin-name">${esc(b.name)}</span>${b.mitglied ? ` <span class="admin-state admin-mitglied">Mitglied</span>` : ""}</p>
            <p class="admin-zeile-meta">${esc(b.nummer)} · ${esc(shirts(b))} · ${esc(lieferung)} · ${esc(zahlung)}</p>
            ${b.bemerkung ? `<p class="admin-zeile-bem">${esc(b.bemerkung)}</p>` : ""}
          </div>
          <div class="admin-zeile-rechts">
            <b class="admin-sum">${eur(b.gesamt)}</b>
            <span class="admin-state">${zustand}</span>
          </div>
        </summary>
        <div class="admin-details">
          <p class="admin-meta">${esc(zeit(b.erstellt))}${b.email ? ` · <a href="mailto:${esc(b.email)}?subject=${encodeURIComponent("Deine Malzkreis-Bestellung " + b.nummer)}">${esc(b.email)}</a>` : ""}${b.geaendert_von ? ` · zuletzt geändert von ${esc(b.geaendert_von)}` : ""}${b.mitglied ? ` · EK ${eur(Number(b.summe_shirts) / (b.anzahl || 1))} je Shirt` : ""}${Number(b.versand) ? ` · inkl. ${eur(b.versand)} Versand` : ""}</p>
          ${adresse ? `<p class="admin-meta">Lieferadresse: <a href="${maps}" target="_blank" rel="noopener">${esc(adresse)}</a></p>` : ""}
          <div class="admin-toggles">
            <label class="admin-toggle"><input type="checkbox" data-feld="bezahlt"${b.bezahlt ? " checked" : ""}><span>Bezahlt</span></label>
            <label class="admin-toggle"><input type="checkbox" data-feld="uebergeben"${b.uebergeben ? " checked" : ""}><span>Übergeben</span></label>
            <label class="admin-toggle admin-toggle-mitglied"><input type="checkbox" data-feld="mitglied"${b.mitglied ? " checked" : ""}><span>Mitglied</span></label>
            <label class="admin-toggle admin-toggle-storno"><input type="checkbox" data-feld="storniert"${b.storniert ? " checked" : ""}><span>Storniert</span></label>
          </div>
          ${b.storniert ? "" : groessenEdit === b.id ? groessenHtml(b) : `<button type="button" class="link-button admin-gr-start" data-gr-start="${b.id}">Größen ändern</button>`}
          <input class="admin-notiz" type="text" maxlength="1000" data-feld="notiz" aria-label="Notiz" placeholder="Notiz, z. B. Geld am 4.12. erhalten" value="${esc(b.notiz || "")}">
        </div>
      </details>`;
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
        ? `${neu.nummer}: ${neu.mitglied ? "Mitgliedspreis" : "normaler Preis"}, jetzt ${eur(neu.gesamt)}`
        : `${neu.nummer} gespeichert`);
    } catch (err) {
      zeige(err.message || "Speichern hat nicht geklappt.", true);
      render();
    }
  }

  $("[data-liste]").addEventListener("click", async (e) => {
    const start = e.target.closest("[data-gr-start]");
    if (start) {
      const b = daten.bestellungen.find((x) => x.id === Number(start.dataset.grStart));
      groessenEdit = b.id;
      groessenEntwurf = {};
      (b.positionen || []).forEach((p) => { const g = String(p.groesse).toUpperCase(); groessenEntwurf[g] = (groessenEntwurf[g] || 0) + Number(p.anzahl); });
      return liste();
    }
    if (e.target.closest("[data-gr-abbrechen]")) { groessenEdit = null; return liste(); }
    const plus = e.target.closest("[data-gr-plus]"), minus = e.target.closest("[data-gr-minus]");
    if (plus || minus) {
      const g = (plus || minus).dataset[plus ? "grPlus" : "grMinus"];
      groessenEntwurf[g] = Math.max(0, (groessenEntwurf[g] || 0) + (plus ? 1 : -1));
      return liste();
    }
    const sp = e.target.closest("[data-gr-speichern]");
    if (sp) {
      const id = Number(sp.dataset.grSpeichern);
      const pos = Object.entries(groessenEntwurf).filter(([, n]) => n > 0).map(([groesse, anzahl]) => ({ anzahl, groesse }));
      sp.disabled = true;
      try {
        const neu = await API.groessen(code, id, pos);
        groessenEdit = null;
        daten = await API.daten(code); // Bestand hat sich geändert
        render();
        zeige(`${neu.nummer}: jetzt ${shirts(neu)} · ${eur(neu.gesamt)}`);
      } catch (err) {
        zeige(err.message || "Ändern hat nicht geklappt.", true);
        sp.disabled = false;
      }
    }
  });
  $("[data-liste]").addEventListener("toggle", (e) => {
    const d = e.target.closest && e.target.closest(".admin-order");
    if (!d || e.target !== d) return;
    const id = Number(d.dataset.id);
    d.open ? offeneKarten.add(id) : offeneKarten.delete(id);
  }, true);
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
  window.malzkreisAktualisieren = () => (code ? laden() : Promise.resolve()); // Pull-to-Refresh in der App

  if (code) laden(); else zeige("Bitte zuerst in der App anmelden.", true);
})();
