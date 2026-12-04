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

  /* ---------- Liste ---------- */
  function zeile(r) {
    const m = meine[r.id], s = schnitt[r.id], z = sitz[r.id];
    const info = [
      s && s.stimmen ? `<span class="rest-schnitt">★ ${zahl(schnittVon(s))}</span><span>${s.stimmen} ${s.stimmen === 1 ? "Bewertung" : "Bewertungen"}</span>` : '<span>noch keine Bewertung</span>',
      z && z.dabei ? '<span class="vote-dabei">Du warst dabei</span>' : "",
      z && z.protokoll ? `<a href="../sitzungen/#d=${esc(z.datum)}">Protokoll</a>` : "",
    ].filter(Boolean).join("");
    const knopf = m
      ? `<button type="button" class="rest-knopf is-done" data-bewerten="${esc(r.id)}"><b>★ ${zahl(schnittVon(m))}</b><span>Ändern</span></button>`
      : `<button type="button" class="button button-small rest-knopf" data-bewerten="${esc(r.id)}">Bewerten</button>`;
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
    const passt = (r) => filter === "offen" ? !meine[r.id] : filter === "dabei" ? sitz[r.id] && sitz[r.id].dabei : true;
    const sichtbar = restaurants.filter(passt);
    const n = restaurants.filter((r) => meine[r.id]).length;
    const offenDabei = restaurants.filter((r) => sitz[r.id] && sitz[r.id].dabei && !meine[r.id]).length;
    $("[data-rest-summary]").innerHTML = `<b>${n}</b> von ${restaurants.length} bewertet${offenDabei ? ` · <span class="rest-hinweis">${offenDabei} offen, wo du dabei warst</span>` : ""}`;
    $$("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
    liste.innerHTML = sichtbar.length ? sichtbar.map(zeile).join("") : '<li class="rest-leer">Hier ist gerade nichts offen. 🍻</li>';
  }

  /* ---------- Modal ---------- */
  // In der App: Tab-Leiste ausblenden, solange das Modal offen ist
  const melde = (offen) => { if (window.parent !== window) window.parent.postMessage({ malzkreis: "modal", offen }, location.origin); };
  function oeffne(id) {
    const r = restaurants.find((x) => x.id === id);
    if (!r) return;
    offenId = id;
    const m = meine[id] || {};
    const links = [
      r.website && `<a href="${esc(r.website)}" target="_blank" rel="noopener">Website</a>`,
      r.speisekarte && `<a href="${esc(r.speisekarte)}" target="_blank" rel="noopener">Speisekarte</a>`,
      mapsUrl(r) && `<a href="${esc(mapsUrl(r))}" target="_blank" rel="noopener">Karte</a>`,
    ].filter(Boolean).join("");
    $("[data-m-kopf]").innerHTML = `<p class="label">Stammtisch am ${esc(datum(r.datum))}</p>
      <h2 class="rate-name" id="rate-titel">${esc(r.name)}</h2>${links ? `<p class="rate-links">${links}</p>` : ""}`;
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
    modal.hidden = false;
    document.documentElement.classList.add("modal-offen");
    melde(true);
    requestAnimationFrame(() => modal.classList.add("is-offen"));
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
      f.textContent = err.code === "28000" ? "Der Code stimmt nicht mehr – bitte neu anmelden." : "Speichern hat nicht geklappt. Bitte noch einmal versuchen.";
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
    if (e.target.closest("[data-m-loeschen]") && confirm("Deine Bewertung für dieses Lokal löschen?")) speichern({ restaurant: offenId }, "Bewertung gelöscht");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) schliesse(); });

  liste.addEventListener("click", (e) => {
    const b = e.target.closest("[data-bewerten]");
    if (b) oeffne(b.dataset.bewerten);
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
      const alle = await S.liste(code);
      sitz = {};
      restaurants.forEach((r) => {
        const s = alle.find((x) => x.restaurant === r.id) || alle.find((x) => x.datum === r.datum);
        if (s) sitz[r.id] = { datum: s.datum, protokoll: !!s.protokoll, dabei: anwesende(s.anwesend).includes(vorname(person)) };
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
      if (zielLokal) { const id = zielLokal; zielLokal = null; liste.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center" }); oeffne(id); }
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
