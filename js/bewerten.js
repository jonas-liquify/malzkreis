/* Ulmer Malzkreis – Restaurants bewerten (/bewerten/, in der App: Tab „Restaurants“)
 * Liste aller Stammtisch-Lokale mit Schnitt der Gruppe und eigenem Stand; „Bewerten“ öffnet ein Modal
 * mit Essen, Bedienung, Ambiente, Preis-Leistung (1–5) und Kommentar. Gespeichert wird je Lokal.
 * Name + Gruppen-Code wie überall (Link aus der Gruppe: #code=…, Sprung zu einem Lokal: #r=<id>).
 */
(function () {
  "use strict";
  const root = document.querySelector("[data-umfrage]");
  const API = window.MalzkreisUmfrage;
  if (!root || !API) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privat */ } },
  };
  const KAT = API.kategorien;
  const datum = (iso, o = { day: "numeric", month: "long", year: "numeric" }) => new Date(iso + "T12:00:00").toLocaleDateString("de-DE", o);
  const zahl = (n) => Number(n).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const vorname = (s) => String(s || "").trim().split(/\s+/)[0].toLowerCase();
  const anwesende = (t) => String(t || "").split(/\s*(?:,|;|\/|&|\+|\bund\b)\s*/).map(vorname).filter(Boolean);
  const ALIAS = {
    "al": "anna-lena", "anna lena": "anna-lena", "annalena": "anna-lena",
    "chrises": "chris", "chrisses": "chris", "christoph b": "chris", "christoph bueb": "chris",
  };
  let christophAb = "9999-12-31"; // Eintritt von Christoph S.; davor meint „Christoph“ Chris
  const teile = (t) => String(t || "").split(/\s*(?:,|;|\/|&|\+|\bund\b)\s*/).map((x) => x.trim()).filter(Boolean);
  const schluessel = (roh) => { const k = roh.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim(); return ALIAS[k] || k.split(" ")[0]; };
  // Wer war laut Liste da? Gäste in Klammern zählen fürs Bewerten mit
  function warDa(txt, datum, ich) {
    const haupt = String(txt || "").replace(/\([^)]*\)/g, " ");
    const gaeste = (String(txt || "").match(/\(([^)]*)\)/g) || []).join(",").replace(/[()]/g, "").replace(/g(ä|ae)ste\s*:/gi, "");
    const keys = new Set([...teile(haupt), ...teile(gaeste)].map(schluessel));
    const christoph = teile(haupt).filter((x) => x.toLowerCase() === "christoph").length;
    if (christoph && (datum < christophAb || christoph > 1)) keys.add("chris");
    return keys.has(vorname(ich));
  }
  const schnittVon = (v) => { const w = KAT.map((k) => v && v[k.key]).filter((x) => x != null); return w.length ? w.reduce((a, b) => a + Number(b), 0) / w.length : null; };
  const mapsUrl = (r) => r.maps || (r.adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.adresse}`)}` : null);

  const restaurants = (window.MALZKREIS_RESTAURANTS || [])
    .filter((r) => r && r.id && r.name && r.datum)
    .sort((a, b) => b.datum.localeCompare(a.datum));

  // Code aus dem Link übernehmen und aus der Adresszeile entfernen
  const hash = new URLSearchParams(location.hash.slice(1));
  let zielLokal = hash.get("r");
  if (hash.get("code")) {
    store.set("malzkreis-code", hash.get("code").trim());
    history.replaceState(null, "", location.pathname + location.search);
  }

  const form = $("[data-start]");
  const nameInput = $("#umfrage-name");
  const codeField = $("[data-code-field]");
  const codeInput = $("#umfrage-code");
  const startError = $("[data-start-error]");
  const bereich = $("[data-rest]");
  const liste = $("[data-rest-liste]");
  const modal = $("[data-modal]");
  const status = $("[data-status]");
  const who = $("[data-who]");

  let person = "";
  let code = store.get("malzkreis-code");
  let meine = {};     // id → eigene Bewertung
  let schnitt = {};   // id → Schnitt der Gruppe
  let sitz = {};      // id → { datum, protokoll, dabei }
  let filter = "alle";
  let offenId = null;

  nameInput.value = store.get("malzkreis-name");
  codeField.hidden = !!code;
  codeInput.value = code;

  function zeige(msg, fehler) {
    status.textContent = msg;
    status.classList.toggle("is-error", !!fehler);
    clearTimeout(zeige.t);
    if (msg && !fehler) zeige.t = setTimeout(() => (status.textContent = ""), 2500);
  }

  // Bewerten nur, wer beim Stammtisch im Lokal dabei war (gilt, sobald es eine Anwesenheitsliste gibt)
  const darf = (id) => { const z = sitz[id]; return !z || !z.liste || z.dabei; };

  /* ---------- Liste ---------- */
  function zeile(r) {
    const m = meine[r.id], s = schnitt[r.id], z = sitz[r.id];
    const info = [
      s && s.stimmen ? `<span class="rest-schnitt">★ ${zahl(schnittVon(s))}</span><span>${s.stimmen} ${s.stimmen === 1 ? "Bewertung" : "Bewertungen"}</span>` : '<span>noch keine Bewertung</span>',
      z && z.dabei ? '<span class="vote-dabei">Du warst dabei</span>' : "",
      z && z.protokoll ? `<a href="../sitzungen/#d=${esc(z.datum)}">Protokoll</a>` : "",
    ].filter(Boolean).join("");
    const knopf = m
      ? `<button type="button" class="rest-knopf is-done" data-bewerten="${esc(r.id)}"><b>★ ${zahl(schnittVon(m))}</b><span>${darf(r.id) ? "Ändern" : "Deine"}</span></button>`
      : darf(r.id)
        ? `<button type="button" class="button button-small rest-knopf" data-bewerten="${esc(r.id)}">Bewerten</button>`
        : '<span class="rest-knopf is-gesperrt">Nicht dabei</span>';
    return `<li class="rest${m ? " is-rated" : ""}${z && z.dabei && !m ? " is-offen" : ""}" data-id="${esc(r.id)}">
        <div class="rest-text">
          <h3 class="rest-name">${esc(r.name)}</h3>
          <p class="rest-meta">${esc(datum(r.datum, { day: "numeric", month: "short", year: "numeric" }))}${r.kueche ? ` · ${esc(r.kueche)}` : ""}</p>
          <p class="rest-info">${info}</p>
        </div>
        ${knopf}
      </li>`;
  }

  function render() {
    const passt = (r) => filter === "offen" ? !meine[r.id] && darf(r.id) : filter === "dabei" ? sitz[r.id] && sitz[r.id].dabei : true;
    const sichtbar = restaurants.filter(passt);
    const n = restaurants.filter((r) => meine[r.id]).length;
    const moeglich = restaurants.filter((r) => darf(r.id) || meine[r.id]).length;
    const offenDabei = restaurants.filter((r) => sitz[r.id] && sitz[r.id].dabei && !meine[r.id]).length;
    $("[data-rest-summary]").innerHTML = `<b>${n}</b> von ${moeglich} bewertet${offenDabei ? ` · <span class="rest-hinweis">${offenDabei} offen, wo du dabei warst</span>` : ""}`;
    $$("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
    liste.innerHTML = sichtbar.length ? sichtbar.map(zeile).join("") : '<li class="rest-leer">Hier ist gerade nichts offen. 🍻</li>';
  }

  /* ---------- Modal ---------- */
  // In der App: Tab-Leiste ausblenden, solange das Modal offen ist
  const melde = (offen) => { if (window.parent !== window) window.parent.postMessage({ malzkreis: "modal", offen }, location.origin); };
  // modus "detail": Schnitt je Kategorie + Links · modus "bewerten": eigene Bewertung abgeben
  function oeffne(id, modus = "detail") {
    const r = restaurants.find((x) => x.id === id);
    if (!r) return;
    offenId = id;
    const m = meine[id] || {};
    const s = schnitt[id];
    const z = sitz[id];
    $("[data-m-kopf]").innerHTML = `<p class="label">Stammtisch am ${esc(datum(r.datum))}</p>
      <h2 class="rate-name" id="rate-titel">${esc(r.name)}</h2>
      <p class="rate-meta">${[r.kueche, r.ort].filter(Boolean).map(esc).join(" · ")}</p>`;

    // Details
    const balken = s && s.stimmen ? KAT.map((k) => {
      const w = s[k.key] != null ? Number(s[k.key]) : null;
      return `<div class="rate-bar"><span class="rate-bar-label">${esc(k.label)}</span>
        <span class="rate-bar-spur"><span style="width:${w ? (w / 5) * 100 : 0}%"></span></span>
        <b>${w != null ? zahl(w) : "–"}</b></div>`;
    }).join("") : "";
    const links = [
      mapsUrl(r) && `<a class="rate-link" href="${esc(mapsUrl(r))}" target="_blank" rel="noopener"><span aria-hidden="true">📍</span>Google Maps</a>`,
      r.speisekarte && `<a class="rate-link" href="${esc(r.speisekarte)}" target="_blank" rel="noopener"><span aria-hidden="true">🍽</span>Speisekarte</a>`,
      r.website && `<a class="rate-link" href="${esc(r.website)}" target="_blank" rel="noopener"><span aria-hidden="true">🌐</span>Website</a>`,
    ].filter(Boolean).join("");
    const eigen = meine[id]
      ? `<p class="rate-eigen">Deine Bewertung: <b>★ ${zahl(schnittVon(m))}</b>${m.kommentar ? ` · „${esc(m.kommentar)}“` : ""}</p>`
      : z && z.dabei ? '<p class="rate-eigen"><span class="vote-dabei">Du warst dabei</span> Noch nicht bewertet.</p>' : "";
    $("[data-m-detail]").innerHTML = `
      ${s && s.stimmen
        ? `<div class="rate-gesamt"><b>★ ${zahl(schnittVon(s))}</b><span>Schnitt aus ${s.stimmen} ${s.stimmen === 1 ? "Bewertung" : "Bewertungen"}</span></div>
           <div class="rate-bars">${balken}</div>`
        : `<p class="rate-leer">${darf(id) ? "Noch keine Bewertungen – sei die oder der Erste." : "Noch keine Bewertungen."}</p>`}
      ${links ? `<div class="rate-linkliste">${links}</div>` : ""}
      ${eigen}
      ${r.notiz ? `<p class="rate-notiz">${esc(r.notiz)}</p>` : ""}
      ${z && z.protokoll ? `<a class="rate-protokoll" href="../sitzungen/#d=${esc(z.datum)}">Protokoll vom ${esc(datum(z.datum, { day: "numeric", month: "long" }))} lesen →</a>` : ""}
      <div class="rate-fuss rate-fuss-detail">
        ${darf(id)
          ? `<button type="button" class="button" data-zum-bewerten>${meine[id] ? "Bewertung ändern" : "Jetzt bewerten"}</button>`
          : `<p class="rate-gesperrt">Bewerten können nur die, die beim Stammtisch am ${esc(datum(z.datum, { day: "numeric", month: "long", year: "numeric" }))} dabei waren.</p>`}
      </div>`;

    // Bewerten
    $("[data-m-rows]").innerHTML = KAT.map((k) => `
      <fieldset class="vote-row">
        <legend>${esc(k.label)}</legend>
        <div class="vote-scale">
          ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="m-${k.key}" value="${n}" data-kat="${k.key}"${m[k.key] === n ? " checked" : ""}><span>${n}</span></label>`).join("")}
        </div>
      </fieldset>`).join("");
    $("[data-m-kommentar]").value = m.kommentar || "";
    $("[data-m-fehler]").hidden = true;
    $("[data-m-loeschen]").hidden = !meine[id];
    ansicht(modus === "bewerten" && !darf(id) ? "detail" : modus);
    modal.hidden = false;
    document.documentElement.classList.add("modal-offen");
    melde(true);
    requestAnimationFrame(() => modal.classList.add("is-offen"));
  }
  function ansicht(modus) {
    $("[data-m-detail]").hidden = modus !== "detail";
    $("[data-rate-form]").hidden = modus !== "bewerten";
    $(".rate-panel", modal).scrollTop = 0;
  }
  function schliesse() {
    modal.classList.remove("is-offen");
    document.documentElement.classList.remove("modal-offen");
    melde(false);
    offenId = null;
    setTimeout(() => { if (!offenId) modal.hidden = true; }, 260);
  }

  async function speichern(werte, meldung) {
    const btns = $$("button", modal);
    btns.forEach((b) => (b.disabled = true));
    try {
      await API.bewerten(code, person, [werte]);
      await ladeMeine();
      schliesse();
      render();
      zeige(meldung);
      ladeSchnitt();
    } catch (err) {
      const f = $("[data-m-fehler]");
      f.textContent = err.code === "28000" ? "Der Code stimmt nicht mehr – bitte neu anmelden."
        : /dabei war/.test(err.message || "") ? err.message : "Speichern hat nicht geklappt. Bitte noch einmal versuchen.";
      f.hidden = false;
    } finally {
      btns.forEach((b) => (b.disabled = false));
    }
  }

  $("[data-rate-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = { restaurant: offenId };
    KAT.forEach((k) => { const c = $(`input[data-kat="${k.key}"]:checked`, modal); v[k.key] = c ? Number(c.value) : null; });
    v.kommentar = $("[data-m-kommentar]").value.trim();
    if (!KAT.some((k) => v[k.key] != null)) {
      const f = $("[data-m-fehler]");
      f.textContent = "Bitte mindestens eine Kategorie bewerten.";
      f.hidden = false;
      return;
    }
    speichern(v, "Gespeichert – danke! 🍻");
  });
  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-zu]")) return schliesse();
    if (e.target.closest("[data-zum-bewerten]")) return darf(offenId) ? ansicht("bewerten") : null;
    if (e.target.closest("[data-m-loeschen]") && confirm("Deine Bewertung für dieses Lokal löschen?")) speichern({ restaurant: offenId }, "Bewertung gelöscht");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) schliesse(); });

  // Tipp auf das Lokal → Details; Knopf rechts → direkt bewerten
  liste.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    const b = e.target.closest("[data-bewerten]");
    if (b) return oeffne(b.dataset.bewerten, "bewerten");
    const zeileEl = e.target.closest(".rest[data-id]");
    if (zeileEl) oeffne(zeileEl.dataset.id, "detail");
  });
  $$("[data-filter]").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.filter; render(); }));

  /* ---------- Daten ---------- */
  async function ladeMeine() {
    meine = {};
    (await API.meine(code, person) || []).forEach((r) => (meine[r.restaurant] = r));
  }
  async function ladeSchnitt() {
    try {
      schnitt = {};
      (await API.ergebnisse() || []).forEach((r) => (schnitt[r.restaurant] = r));
      render();
    } catch { /* nur Zusatz */ }
  }
  // Protokolle: „Du warst dabei“ und Link zum Protokoll des Abends
  async function ladeSitzungen() {
    const S = window.MalzkreisSitzungen;
    if (!S) return;
    try {
      const [alle, eintritte] = await Promise.all([S.liste(code), S.eintritte ? S.eintritte(code).catch(() => []) : []]);
      const ch = (eintritte || []).find((e) => e.name_key === "christoph");
      if (ch) christophAb = ch.eintritt;
      sitz = {};
      restaurants.forEach((r) => {
        const s = alle.find((x) => x.restaurant === r.id) || alle.find((x) => x.datum === r.datum);
        const liste = !!String(s && s.anwesend || "").trim();
        if (s) sitz[r.id] = { datum: s.datum, protokoll: !!s.protokoll, liste, dabei: liste && warDa(s.anwesend, s.datum, person) };
      });
      render();
    } catch { /* nur Zusatz */ }
  }

  /* ---------- Anmeldung ---------- */
  async function start(e) {
    e && e.preventDefault();
    startError.hidden = true;
    const name = nameInput.value.trim().replace(/\s+/g, " ");
    const c = (codeInput.value || code).trim();
    if (name.length < 2) { showStartError("Bitte gib deinen Namen ein."); return; }
    if (!c) { codeField.hidden = false; showStartError("Bitte gib den Gruppen-Code ein."); return; }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      person = name; code = c;
      await ladeMeine();
      store.set("malzkreis-name", name);
      store.set("malzkreis-code", c);
      who.textContent = name;
      root.classList.add("is-started");
      bereich.hidden = false;
      $("[data-intro-done]").hidden = false;
      form.hidden = true;
      render();
      await Promise.all([ladeSchnitt(), ladeSitzungen()]);
      if (zielLokal) { const id = zielLokal; zielLokal = null; liste.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center" }); oeffne(id, "bewerten"); }
    } catch (err) {
      if (err.code === "28000") { codeField.hidden = false; codeInput.value = ""; showStartError("Der Code stimmt nicht. Er steht im Link aus der Malzkreis-Gruppe."); }
      else showStartError("Das hat nicht geklappt. Bitte versuch es gleich noch einmal.");
    } finally {
      btn.disabled = false;
    }
  }
  function showStartError(msg) { startError.textContent = msg; startError.hidden = false; }

  form.addEventListener("submit", start);
  $("[data-switch]").addEventListener("click", () => {
    root.classList.remove("is-started");
    bereich.hidden = true; form.hidden = false;
    $("[data-intro-done]").hidden = true;
    nameInput.value = ""; nameInput.focus();
  });

  // Wer schon einen Namen und Code hat, landet direkt in der Liste
  if (nameInput.value && code) start();
})();
