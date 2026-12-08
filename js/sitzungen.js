/* Ulmer Malzkreis – Tagesordnung & Protokolle (App-Tab „Protokolle“, /app/protokolle/)
 * Name + Mitglieder-Code (derselbe wie bei der Restaurant-Umfrage) → nächste Sitzung mit Tagesordnung,
 * Themen einreichen, Protokoll schreiben, Archiv aller Sitzungen. Texte lassen sich für WhatsApp kopieren.
 */
(function () {
  "use strict";
  const root = document.querySelector("[data-sitzungen]");
  const ED = window.MalzkreisEditor;
  ED.einbinden(root);
  const API = window.MalzkreisSitzungen;
  if (!root || !API) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* privat */ } },
  };
  const SEITE = "https://www.malzkreis.de/app/";

  /* ---------- Datum ---------- */
  const isoHeute = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const dt = (iso) => new Date(iso + "T12:00:00");
  const lang = (iso) => dt(iso).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const mittel = (iso) => dt(iso).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  const kurz = (iso) => dt(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const wtag = (iso) => dt(iso).toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "");
  // Stammtisch ist jeden letzten Donnerstag im Monat
  function letzterDonnerstag(y, m) {
    const d = new Date(y, m + 1, 0, 12);
    d.setDate(d.getDate() - ((d.getDay() + 3) % 7));
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function vorschlagDatum() {
    const h = new Date();
    let iso = letzterDonnerstag(h.getFullYear(), h.getMonth());
    if (iso < isoHeute()) iso = letzterDonnerstag(h.getFullYear(), h.getMonth() + 1);
    return iso;
  }

  /* ---------- Zustand ---------- */
  const hash = new URLSearchParams(location.hash.slice(1));
  let sprung = hash.get("s") || hash.get("d") ? { s: hash.get("s"), d: hash.get("d") } : null;
  if (hash.get("code")) store.set("malzkreis-code", hash.get("code").trim());
  if (location.hash) history.replaceState(null, "", location.pathname);

  let code = store.get("malzkreis-code");
  let person = store.get("malzkreis-name");
  let sitzungen = [];
  let suche = "";
  const offen = new Set();          // geöffnete Archiv-Einträge
  let zielId = null;                // per Link angesprungene Sitzung
  let weitereOffen = false;
  let statistikOffen = false;       // Statistik standardmäßig eingeklappt
  let statZeitraum = "alle";        // "alle" | "jahr" (letzte 12 Monate)
  let eintritte = {};               // Korrekturen: name_key → Eintrittsdatum (sonst erster Stammtisch in der Liste)
  let eintrittEdit = false;         // „Danach geplant“ ist standardmäßig eingeklappt
  let bewertet = new Set();         // Lokale, die die angemeldete Person schon bewertet hat
  const RESTAURANTS = (window.MALZKREIS_RESTAURANTS || []).filter((r) => r && r.id && r.name);
  const lokal = (id) => RESTAURANTS.find((r) => r.id === id);
  const vorname = (s) => String(s || "").trim().split(/\s+/)[0].toLowerCase();
  const anwesende = (txt) => String(txt || "").split(/\s*(?:,|;|\/|&|\+|\bund\b)\s*/).map((x) => x.trim()).filter(Boolean);
  const warDabei = (s) => personen(s.anwesend, s.datum).some((n) => vorname(n) === vorname(person));
  // Namen aus allen bisherigen Anwesenheitslisten – häufigste Schreibweise je Vorname
  function bekannteNamen() {
    // einheitliche Namen wie in der Statistik: „Chrisses“ → Chris, „AL“ → Anna-Lena
    const z = {};
    sitzungen.forEach((s) => personen(s.anwesend, s.datum).forEach((n) => { z[n] = (z[n] || 0) + 1; }));
    return Object.keys(z).filter((n) => z[n] >= 2).sort((a, b) => z[b] - z[a]);
  }
  // Wer ist mit einem Eintrag der Anwesenheitsliste gemeint? (für die Chips)
  const datumVon = (id) => (sitzungen.find((s) => String(s.id) === String(id)) || {}).datum;
  const istPerson = (eintrag, name, datum) => personen(eintrag, datum).includes(name);
  const metaEdit = new Set();       // Sitzungen, deren Datum/Ort/Verantwortlich gerade bearbeitet wird
  const protEdit = new Set();       // Sitzungen, deren Protokoll gerade bearbeitet wird
  let topEdit = null;               // id des Themas, das gerade bearbeitet wird
  const entwurf = {};               // ungespeicherte Protokoll-Eingaben je Sitzung

  const app = $("[data-app]");
  const status = $("[data-status]");

  function zeige(msg, fehler) {
    status.textContent = msg;
    status.classList.toggle("is-error", !!fehler);
    clearTimeout(zeige.t);
    if (msg && !fehler) zeige.t = setTimeout(() => (status.textContent = ""), 2500);
  }

  /* ---------- Laden ---------- */
  window.malzkreisAktualisieren = () => (code ? laden() : Promise.resolve()); // Pull-to-Refresh in der App
  async function laden() {
    try {
      sitzungen = await API.liste(code);
      try { eintritte = Object.fromEntries((await API.eintritte(code)).map((e) => [e.name_key, e.eintritt])); } catch { /* nur Zusatz */ }
      try { zusagen = window.MalzkreisVerein ? (await window.MalzkreisVerein.daten(code)).zusagen : []; } catch { /* nur Zusatz */ }
      try {
        const U = window.MalzkreisUmfrage;
        if (U) bewertet = new Set((await U.meine(code, person)).map((r) => r.restaurant));
      } catch { /* Bewertungen sind nur Zusatz */ }
      if (sprung) {
        const ziel = sitzungen.find((s) => String(s.id) === sprung.s || s.datum === sprung.d);
        if (ziel) { zielId = ziel.id; offen.add(ziel.id); }
      }
      render();
      if (sprung) {
        const el = zielId && root.querySelector(`[data-sitzung-id="${zielId}"]`);
        if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
        sprung = null;
      }
      return true;
    } catch (err) {
      zeige(err.code === "28000" ? "Der Gruppen-Code stimmt nicht. Bitte im Profil abmelden und neu anmelden."
        : "Laden hat nicht geklappt. Bitte noch einmal versuchen.", true);
      return false;
    }
  }

  async function aktion(fn, erfolg) {
    try {
      await fn();
      await laden();
      if (erfolg) zeige(erfolg);
    } catch (err) {
      zeige(err.code === "28000" ? "Der Code stimmt nicht mehr. Bitte neu anmelden." : (err.message || "Speichern hat nicht geklappt."), true);
    }
  }

  /* ---------- Texte für WhatsApp ---------- */
  function agendaText(s) {
    return [
      `📋 Agenda Malzkreis: ${wtag(s.datum)}, ${kurz(s.datum)}, ${s.uhrzeit || "19:00"} Uhr`,
      s.ort ? `📍 ${s.ort}` : null,
      s.verantwortlich ? `👤 Verantwortlich: ${s.verantwortlich}` : null,
      "",
      ...(s.tops.length ? s.tops.map((t, i) => `${i + 1}. ${t.titel}`) : ["(noch keine Themen)"]),
      "",
      `Weitere Themen? Hier eintragen: ${SEITE}`,
    ].filter((l) => l !== null).join("\n");
  }
  function protokollText(s) {
    return [
      `🍻 Protokoll Malzkreis vom ${kurz(s.datum)}`,
      s.anwesend ? `Anwesend: ${s.anwesend}` : null,
      s.ort ? `Ort: ${s.ort}` : null,
      s.tops.length ? "\nAgenda:\n" + s.tops.map((t) => `- ${t.titel}`).join("\n") : null,
      "",
      ED.mdZuWhatsapp(s.protokoll || ""),
    ].filter((l) => l !== null).join("\n").trim();
  }
  async function kopieren(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
      const alt = btn.textContent;
      btn.textContent = "Kopiert ✓";
      setTimeout(() => (btn.textContent = alt), 1800);
    } catch {
      window.prompt("Zum Kopieren markieren:", text);
    }
  }

  /* ---------- Darstellung ---------- */
  const ICON = {
    hoch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    runter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    stift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    weg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };

  function metaHtml(s) {
    if (metaEdit.has(s.id)) {
      return `
        <form class="sitz-meta-form" data-meta-form="${s.id}">
          <div class="field"><label>Datum</label><input type="date" name="datum" value="${esc(s.datum)}" required></div>
          <div class="field"><label>Uhrzeit</label><input type="time" name="uhrzeit" value="${esc(s.uhrzeit || "19:00")}"></div>
          <div class="field"><label>Lokal aus dem Guide</label><select name="restaurant">
            <option value="">(keins / noch offen)</option>
            ${[...RESTAURANTS].sort((a, b) => a.name.localeCompare(b.name, "de")).map((r) => `<option value="${esc(r.id)}"${r.id === s.restaurant ? " selected" : ""}>${esc(r.name)}</option>`).join("")}
          </select></div>
          <div class="field"><label>Ort</label><input type="text" name="ort" value="${esc(s.ort || "")}" maxlength="120" placeholder="z. B. Kornhäusle"></div>
          <div class="field"><label>Verantwortlich</label><input type="text" name="verantwortlich" value="${esc(s.verantwortlich || "")}" maxlength="80" placeholder="Wer organisiert?"></div>
          <div class="sitz-buttons">
            <button class="button button-small" type="submit">Speichern</button>
            <button class="link-button" type="button" data-action="meta-abbrechen" data-id="${s.id}">Abbrechen</button>
            ${!s.tops.length && !s.protokoll ? `<button class="link-button sitz-danger" type="button" data-action="sitz-loeschen" data-id="${s.id}">Sitzung löschen</button>` : ""}
          </div>
        </form>`;
    }
    const r = lokal(s.restaurant);
    const teile = [
      `<span><b>Uhrzeit</b> ${esc(s.uhrzeit || "19:00")} Uhr</span>`,
      r ? `<span><b>Lokal</b> <a href="../restaurants/#${esc(r.id)}">${esc(r.name)}</a></span>` : null,
      s.ort && (!r || s.ort !== r.name) && `<span><b>Ort</b> ${esc(s.ort)}</span>`,
      s.verantwortlich && `<span><b>Verantwortlich</b> ${esc(s.verantwortlich)}</span>`,
    ].filter(Boolean).join("");
    return `<p class="sitz-meta">${teile || '<span class="text-muted">Ort und Verantwortliche noch offen</span>'}
      <button class="link-button" type="button" data-action="meta-bearbeiten" data-id="${s.id}">Bearbeiten</button></p>${bewertenHtml(s)}`;
  }

  // Wer laut Protokoll dabei war, wird ans Bewerten des Lokals erinnert
  function bewertenHtml(s) {
    const r = lokal(s.restaurant);
    if (!r || s.datum > isoHeute() || !warDabei(s)) return "";
    return bewertet.has(r.id)
      ? `<p class="sitz-bewerten is-done">✓ Du hast ${esc(r.name)} bewertet · <a href="/app/restaurants/#r=${esc(r.id)}">ändern</a></p>`
      : `<p class="sitz-bewerten"><span>Du warst dabei. Wie war's im ${esc(r.name)}?</span>
          <a class="button button-small" href="/app/restaurants/#r=${esc(r.id)}">⭐ Jetzt bewerten</a></p>`;
  }

  function topsHtml(s, verwalten) {
    const items = s.tops.map((t, i) => {
      if (topEdit === t.id) {
        return `<li class="sitz-top is-editing"><form data-top-form="${t.id}" data-sitzung="${s.id}" class="sitz-top-form">
          <input type="text" name="titel" value="${esc(t.titel)}" maxlength="160" required aria-label="Thema">
          <input type="text" name="details" value="${esc(t.details || "")}" maxlength="2000" placeholder="Details (optional)" aria-label="Details">
          <div class="sitz-buttons"><button class="button button-small" type="submit">Speichern</button>
          <button class="link-button" type="button" data-action="top-abbrechen">Abbrechen</button></div></form></li>`;
      }
      const tools = verwalten ? `<span class="sitz-tools">
          <button type="button" data-action="top-hoch" data-id="${t.id}" data-sitzung="${s.id}" aria-label="Nach oben"${i === 0 ? " disabled" : ""}>${ICON.hoch}</button>
          <button type="button" data-action="top-runter" data-id="${t.id}" data-sitzung="${s.id}" aria-label="Nach unten"${i === s.tops.length - 1 ? " disabled" : ""}>${ICON.runter}</button>
          <button type="button" data-action="top-bearbeiten" data-id="${t.id}" aria-label="Bearbeiten">${ICON.stift}</button>
          <button type="button" data-action="top-loeschen" data-id="${t.id}" aria-label="Entfernen">${ICON.weg}</button>
        </span>` : "";
      // kompakt: „eingebracht von“ und die Knöpfe teilen sich eine Zeile
      const fuss = t.von || tools ? `<div class="sitz-top-fuss">${t.von ? `<span class="sitz-top-von">von ${esc(t.von)}</span>` : "<span></span>"}${tools}</div>` : "";
      return `<li class="sitz-top"><span class="sitz-nr">${i + 1}</span><div class="sitz-top-text">
          <span class="sitz-top-titel">${esc(t.titel)}</span>
          ${t.details ? `<span class="sitz-top-details">${esc(t.details)}</span>` : ""}
          ${fuss}
        </div></li>`;
    }).join("");
    return `<ol class="sitz-tops">${items || '<li class="sitz-leer">Noch keine Themen.</li>'}</ol>`;
  }

  function neuesThemaHtml(s) {
    return `<button type="button" class="sitz-plus" data-action="thema-neu" data-id="${s.id}"><span aria-hidden="true">＋</span> Thema hinzufügen</button>`;
  }

  /* ---------- Modal: Themen hinzufügen ---------- */
  const tModal = $("[data-thema-modal]");
  const tForm = $("[data-thema-form]");
  let tSitzung = null, tGeaendert = false;
  const melde = (offen) => { if (window.parent !== window) window.parent.postMessage({ malzkreis: "modal", offen }, location.origin); };
  function themaOeffnen(id) {
    const s = finde(id);
    if (!s) return;
    tSitzung = s.id; tGeaendert = false;
    $("[data-thema-datum]").textContent = `Tagesordnung · ${lang(s.datum)}`;
    $("[data-thema-liste]").innerHTML = ""; $("[data-thema-liste]").hidden = true;
    $("[data-thema-fehler]").hidden = true;
    tForm.reset();
    tModal.hidden = false;
    document.documentElement.classList.add("modal-offen");
    melde(true);
    requestAnimationFrame(() => { tModal.classList.add("is-offen"); setTimeout(() => tForm.titel.focus(), 280); });
  }
  function themaSchliessen() {
    tModal.classList.remove("is-offen");
    document.documentElement.classList.remove("modal-offen");
    melde(false);
    setTimeout(() => (tModal.hidden = true), 260);
    if (tGeaendert) laden();
  }
  tForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const titel = tForm.titel.value.trim();
    const fehler = $("[data-thema-fehler]");
    if (!titel) { fehler.textContent = "Bitte ein Thema eingeben."; fehler.hidden = false; tForm.titel.focus(); return; }
    const knopf = tForm.querySelector("button[type=submit]");
    knopf.disabled = true;
    try {
      await API.topSpeichern(code, person, tSitzung, null, titel, tForm.details.value);
      tGeaendert = true;
      fehler.hidden = true;
      const li = document.createElement("li");
      li.textContent = titel;
      $("[data-thema-liste]").append(li);
      $("[data-thema-liste]").hidden = false;
      tForm.reset();
      tForm.titel.focus();
      zeige("Auf der Tagesordnung ✓ Gern noch eins!");
    } catch (err) {
      fehler.textContent = err.message || "Das hat nicht geklappt.";
      fehler.hidden = false;
    } finally {
      knopf.disabled = false;
    }
  });
  tModal.addEventListener("click", (e) => { if (e.target.closest("[data-thema-zu]")) themaSchliessen(); });
  // Plus oben in der App
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data || e.data.malzkreis !== "plus" || app.hidden) return;
    const heute = isoHeute();
    const naechste = sitzungen.filter((s) => s.datum >= heute).sort((a, b) => a.datum.localeCompare(b.datum))[0];
    if (naechste) themaOeffnen(naechste.id);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !tModal.hidden) themaSchliessen(); });

  function protokollHtml(s) {
    if (protEdit.has(s.id)) {
      const e = entwurf[s.id] || { anwesend: s.anwesend || zugesagt(s).join(", "), protokoll: s.protokoll || "" };
      return `<form class="sitz-prot-form" data-prot-form="${s.id}">
          <div class="field"><label for="anw-${s.id}">Anwesend</label>
            <input id="anw-${s.id}" type="text" name="anwesend" maxlength="500" value="${esc(e.anwesend)}" placeholder="z. B. Anna, Hanna, Jonas">
            <div class="sitz-chips" role="group" aria-label="Anwesende antippen">${bekannteNamen().map((n) => {
              const an = personen(e.anwesend, s.datum).includes(n);
              return `<button type="button" class="sitz-chip" data-chip="${esc(n)}" data-id="${s.id}" aria-pressed="${an}">${esc(n)}</button>`;
            }).join("")}</div></div>
          <div class="field"><label for="prot-${s.id}">Protokoll</label>
            ${ED.feldHtml({ id: `prot-${s.id}`, name: "protokoll", wert: e.protokoll, platzhalter: "Pro Thema ein Absatz: Beschlüsse, To-dos, wer kümmert sich." })}</div>
          <div class="sitz-buttons">
            <button class="button" type="submit">Protokoll speichern</button>
            <button class="link-button" type="button" data-action="prot-abbrechen" data-id="${s.id}">Abbrechen</button>
          </div>
        </form>`;
    }
    if (!s.protokoll && !s.anwesend) {
      return `<p class="sitz-hinweis">Noch kein Protokoll.
        <button class="link-button" type="button" data-action="prot-bearbeiten" data-id="${s.id}">Protokoll schreiben</button></p>`;
    }
    const geaendert = s.geaendert_von && s.geaendert_von !== "Import aus WhatsApp"
      ? `<p class="sitz-stand">Zuletzt geändert von ${esc(s.geaendert_von)}</p>` : "";
    return `${s.anwesend ? `<p class="sitz-anwesend"><b>Anwesend</b> ${esc(s.anwesend)}</p>` : ""}
      ${s.protokoll ? `<div class="sitz-protokoll">${ED.mdZuHtml(s.protokoll)}</div>` : ""}
      ${geaendert}
      <div class="sitz-buttons">
        <button class="button button-ghost button-small" type="button" data-action="prot-bearbeiten" data-id="${s.id}">Protokoll bearbeiten</button>
        <button class="button button-ghost button-small" type="button" data-action="copy-protokoll" data-id="${s.id}">Für WhatsApp kopieren</button>
      </div>`;
  }

  // Zu- und Absagen aus der App (Start-Tab): Anzeige beim nächsten Stammtisch, Vorschlag für die Anwesenheitsliste
  let zusagen = [];
  const zugesagt = (s) => zusagen.filter((z) => z.sitzung_id === s.id && z.status === "dabei").map((z) => z.name);
  function zusagenHtml(s) {
    const z = zusagen.filter((x) => x.sitzung_id === s.id);
    if (!z.length) return "";
    const dabei = z.filter((x) => x.status === "dabei"), ab = z.filter((x) => x.status === "abgesagt");
    return `<p class="sitz-zusagen">${dabei.length ? `<span><b>✓ ${dabei.length} dabei</b> ${esc(dabei.map((x) => x.name).join(", "))}</span>` : ""}${ab.length ? `<span><b>✗ ${ab.length} abgesagt</b> ${esc(ab.map((x) => x.name + (x.krank ? " (krank)" : "")).join(", "))}</span>` : ""}</p>`;
  }
  function naechsteHtml(s) {
    if (!s) {
      return `<article class="sitz-card sitz-next">
          <p class="label">Nächster Stammtisch</p>
          <h2 class="heading-2">Noch kein Termin angelegt</h2>
          <form class="sitz-meta-form" data-neu>
            <div class="field"><label for="neu-datum">Datum</label><input id="neu-datum" type="date" name="datum" value="${vorschlagDatum()}" required></div>
            <div class="field"><label for="neu-zeit">Uhrzeit</label><input id="neu-zeit" type="time" name="uhrzeit" value="19:00"></div>
            <div class="field"><label for="neu-ort">Ort</label><input id="neu-ort" type="text" name="ort" maxlength="120" placeholder="z. B. Kornhäusle"></div>
            <div class="field"><label for="neu-verantw">Verantwortlich</label><input id="neu-verantw" type="text" name="verantwortlich" maxlength="80" placeholder="Wer organisiert?"></div>
            <div class="sitz-buttons"><button class="button" type="submit">Stammtisch anlegen</button></div>
          </form>
        </article>`;
    }
    return `<article class="sitz-card sitz-next${s.id === zielId ? " is-target" : ""}" data-sitzung-id="${s.id}">
        <p class="label">Nächster Stammtisch</p>
        <h2 class="heading-2">${esc(lang(s.datum))}</h2>
        ${metaHtml(s)}
        ${zusagenHtml(s)}
        <h3 class="sitz-h3">Tagesordnung</h3>
        ${topsHtml(s, true)}
        ${neuesThemaHtml(s)}
        <div class="sitz-buttons sitz-share">
          <button class="button button-ghost button-small" type="button" data-action="copy-agenda" data-id="${s.id}">Agenda für WhatsApp kopieren</button>
        </div>
        <h3 class="sitz-h3">Protokoll</h3>
        ${protokollHtml(s)}
      </article>`;
  }

  function archivEintrag(s) {
    const r = lokal(s.restaurant);
    const titel = (r ? r.name + ": " : "") + s.tops.map((t) => t.titel).join(" · ");
    const offenAttr = offen.has(s.id) || suche || metaEdit.has(s.id) || protEdit.has(s.id) ? " open" : "";
    const bearbeiten = metaEdit.has(s.id) || protEdit.has(s.id) || s.tops.some((t) => t.id === topEdit);
    return `<details class="sitz-item${s.id === zielId ? " is-target" : ""}" data-sitzung-id="${s.id}"${offenAttr}>
        <summary>
          <span class="sitz-datum">${esc(mittel(s.datum))}</span>
          <span class="sitz-summary">${esc(titel || "Ohne Tagesordnung")}</span>
          ${s.protokoll ? "" : '<span class="sitz-badge">ohne Protokoll</span>'}
        </summary>
        <div class="sitz-item-body">
          ${metaHtml(s)}
          ${s.tops.length || bearbeiten ? `<h3 class="sitz-h3">Tagesordnung</h3>${topsHtml(s, bearbeiten)}${metaEdit.has(s.id) ? neuesThemaHtml(s) : ""}` : ""}
          <h3 class="sitz-h3">Protokoll</h3>
          ${protokollHtml(s)}
        </div>
      </details>`;
  }

  function passt(s) {
    if (!suche) return true;
    const t = [s.datum, kurz(s.datum), mittel(s.datum), s.ort, (lokal(s.restaurant) || {}).name, s.verantwortlich, s.anwesend, s.protokoll, ...s.tops.map((x) => `${x.titel} ${x.details || ""}`)].join(" ").toLowerCase();
    return suche.split(/\s+/).every((w) => t.includes(w));
  }

  /* ---------- Statistik: Anwesenheit & Verantwortlich ---------- */
  // Schreibweisen vereinheitlichen: „AL“/„Anna Lena“ → Anna-Lena.
  // Zwei Christophs: „Chris“/„Chrises“/„Christoph B.“ = Chris (Gründungsmitglied), „Christoph S.“ = Christoph.
  // Ein einfaches „Christoph“ vor Christophs Eintritt meint Chris; steht es zweimal in einer Liste, sind es beide.
  const ALIAS = {
    "al": "Anna-Lena", "anna lena": "Anna-Lena", "annalena": "Anna-Lena",
    "chrises": "Chris", "chrisses": "Chris", "christoph b": "Chris", "christoph bueb": "Chris",
    "christoph s": "Christoph", "christoph schrödi": "Christoph", "christoph schröder": "Christoph",
  };
  const GRUENDUNG = "2024-01-19"; // Gründungsabend im Restaurant Zum Waschbären (Jahresrückblick 2024)
  const gross = (w) => w.split("-").map((t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()).join("-");
  function personen(txt, datum) {
    const ohneGaeste = String(txt || "").replace(/\([^)]*\)/g, " "); // „(Gäste: …)“ zählt nicht
    const out = new Set();
    let christoph = 0;
    for (const roh of anwesende(ohneGaeste)) {
      const k = roh.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
      if (!k || k.length > 30) continue;
      if (k === "christoph") { christoph++; continue; } // erst nach den eindeutigen Namen zuordnen
      out.add(ALIAS[k] || gross(k.split(" ")[0]));
    }
    const christophAb = eintritte.christoph || "9999-12-31";
    for (let n = 0; n < christoph; n++) {
      if (datum && datum < christophAb) out.add("Chris");
      else if (!out.has("Christoph")) out.add("Christoph");
      else out.add("Chris");
    }
    return [...out];
  }
  const monat = (iso) => dt(iso).toLocaleDateString("de-DE", { month: "short", year: "2-digit" }).replace(".", "");

  function statistikHtml(vergangen) {
    const ab = (() => { const d = dt(isoHeute()); d.setFullYear(d.getFullYear() - 1); return d.toISOString().slice(0, 10); })();
    const basis = vergangen.filter((s) => statZeitraum === "alle" || s.datum >= ab).sort((a, b) => a.datum.localeCompare(b.datum));
    const mitListe = basis.filter((s) => personen(s.anwesend, s.datum).length);
    if (!mitListe.length) return "";
    const ich = vorname(person);

    // Eintritt: Korrektur aus der Datenbank, sonst der erste Stammtisch in einer Anwesenheitsliste (über alle Jahre)
    const erster = {};
    vergangen.filter((s) => s.anwesend).sort((a, b) => a.datum.localeCompare(b.datum))
      .forEach((s) => personen(s.anwesend, s.datum).forEach((n) => { if (!erster[n]) erster[n] = s.datum; }));
    const eintrittVon = (n) => eintritte[vorname(n)] || erster[n];

    const anw = {};
    mitListe.forEach((s) => personen(s.anwesend, s.datum).forEach((n) => { if (s.datum >= eintrittVon(n)) (anw[n] = anw[n] || []).push(s.datum); }));
    // je Person: dabei / möglich (Stammtische mit Liste seit Eintritt)
    const quote = (n) => { const moeglich = mitListe.filter((s) => s.datum >= eintrittVon(n)).length; const dabei = (anw[n] || []).length; return { dabei, moeglich, pz: moeglich ? Math.round((dabei / moeglich) * 100) : 0 }; };
    const reihen = Object.entries(anw).map(([n]) => [n, quote(n)])
      .sort((a, b) => b[1].pz - a[1].pz || b[1].dabei - a[1].dabei || a[0].localeCompare(b[0]));
    const oft = reihen.filter(([, q]) => q.dabei >= 2), selten = reihen.filter(([, q]) => q.dabei < 2);
    const schnitt = mitListe.reduce((n, s) => n + personen(s.anwesend, s.datum).length, 0) / mitListe.length;

    const ver = {};
    basis.filter((s) => s.verantwortlich).forEach((s) => personen(s.verantwortlich, s.datum).forEach((n) => { (ver[n] = ver[n] || []).push(s); }));
    const verReihen = Object.entries(ver).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    const ohneVer = basis.filter((s) => !s.verantwortlich).length;
    // regelmäßig dabei (mind. ein Drittel), aber noch nie verantwortlich
    const nieVer = oft.filter(([n, q]) => !ver[n] && q.pz >= 33).map(([n]) => n);
    const zuletztVer = (n) => (ver[n] ? ver[n][ver[n].length - 1].datum : "");

    const balken = ([n, q]) => {
      const e = eintrittVon(n), korrigiert = !!eintritte[vorname(n)];
      return `<li class="stat-zeile${vorname(n) === ich ? " is-ich" : ""}">
        <span class="stat-name">${esc(n)}<small class="stat-seit${korrigiert ? " is-korrigiert" : ""}">${e === GRUENDUNG ? "Gründungsmitglied" : `seit ${esc(monat(e))}`}</small></span>
        ${eintrittEdit
          ? `<span class="stat-eintritt"><input type="date" value="${esc(e)}" data-eintritt="${esc(n)}" aria-label="Eintritt ${esc(n)}">${korrigiert ? `<button type="button" class="link-button" data-action="eintritt-auto" data-person="${esc(n)}">auto</button>` : ""}</span>`
          : `<span class="stat-balken" aria-hidden="true"><span style="width:${q.pz}%"></span></span>
             <span class="stat-wert">${q.dabei}/${q.moeglich} · ${q.pz} %</span>`}
      </li>`;
    };
    const verZeile = ([n, liste]) => `<li class="stat-ver${vorname(n) === ich ? " is-ich" : ""}">
        <span class="stat-name">${esc(n)}</span><span class="stat-wert">${liste.length}×</span>
        <span class="stat-daten">${liste.map((s) => `<button type="button" class="stat-datum" data-action="stat-springen" data-id="${s.id}" title="${esc(s.verantwortlich)} · ${esc(mittel(s.datum))}">${esc(monat(s.datum))}</button>`).join("")}</span>
      </li>`;

    return `<details class="sitz-weitere-box sitz-statistik" data-statistik-box${statistikOffen ? " open" : ""}>
      <summary><h2 class="heading-3">Statistik</h2><span class="sitz-weitere-anzahl">Anwesenheit &amp; wer verantwortlich war</span></summary>
      <div class="stat-inhalt">
        <div class="stat-zeitraum" role="group" aria-label="Zeitraum">
          <button type="button" class="sitz-chip" data-action="stat-zeitraum" data-wert="alle" aria-pressed="${statZeitraum === "alle"}">Gesamt</button>
          <button type="button" class="sitz-chip" data-action="stat-zeitraum" data-wert="jahr" aria-pressed="${statZeitraum === "jahr"}">Letzte 12 Monate</button>
        </div>
        <div class="stat-kz">
          <div class="admin-kz"><b>${mitListe.length}</b><span class="label">Stammtische${mitListe.length < basis.length ? ` (von ${basis.length})` : ""}</span></div>
          <div class="admin-kz"><b>${schnitt.toLocaleString("de-DE", { maximumFractionDigits: 1 })}</b><span class="label">Ø Leute</span></div>
          <div class="admin-kz"><b>${oft.length}</b><span class="label">Stammgäste</span></div>
        </div>

        <p class="stat-gruendung">🍺 Gegründet am ${esc(mittel(GRUENDUNG))} im Zum Waschbären. Anwesenheitslisten gibt es seit ${esc(mittel(mitListe[0].datum))}.</p>
        <div class="stat-h-zeile"><h3 class="label stat-h">Anwesenheit seit Eintritt</h3>
          <button type="button" class="link-button" data-action="eintritt-bearbeiten">${eintrittEdit ? "Fertig" : "Eintrittsdaten anpassen"}</button></div>
        ${eintrittEdit ? `<p class="small text-muted stat-hinweis">Ohne Angabe zählt der erste Stammtisch, bei dem jemand in der Anwesenheitsliste steht. Besuche vor dem Eintritt zählen als Gast und nicht mit.</p>` : ""}
        <ul class="stat-liste">${oft.map(balken).join("")}</ul>
        ${selten.length ? `<p class="small text-muted stat-selten">Einmal dabei: ${selten.map(([n]) => esc(n)).join(", ")}</p>` : ""}
        ${mitListe.length < basis.length ? `<p class="small text-muted">${basis.length - mitListe.length} Stammtisch(e) ohne Anwesenheitsliste zählen nicht mit.</p>` : ""}

        <h3 class="label stat-h">Verantwortlich</h3>
        ${verReihen.length ? `<ul class="stat-liste">${verReihen.map(verZeile).join("")}</ul>` : `<p class="small text-muted">Noch nichts eingetragen.</p>`}
        ${nieVer.length ? `<p class="stat-nie"><b>Noch nie verantwortlich:</b> ${nieVer.map((n) => `<span${vorname(n) === ich ? ' class="is-ich"' : ""}>${esc(n)}</span>`).join(", ")}</p>` : ""}
        ${ohneVer ? `<p class="small text-muted">Bei ${ohneVer} Stammtisch(en) ist niemand als verantwortlich eingetragen.</p>` : ""}
      </div>
    </details>`;
  }

  function render() {
    const heute = isoHeute();
    const kommend = sitzungen.filter((s) => s.datum >= heute).sort((a, b) => a.datum.localeCompare(b.datum));
    const naechste = kommend[0];
    const weitere = kommend.slice(1);
    const vergangen = sitzungen.filter((s) => s.datum < heute);

    $("[data-next]").innerHTML = naechsteHtml(naechste) + (naechste
      ? `<p class="sitz-neu-link"><button class="link-button" type="button" data-action="weitere">Weiteren Termin anlegen</button></p>` : "");
    // eingeklappt, außer man hat es geöffnet, springt per Link hinein oder bearbeitet gerade einen Termin darin
    const aufklappen = weitereOffen || weitere.some((s) => s.id === zielId || metaEdit.has(s.id));
    $("[data-weitere]").innerHTML = weitere.length
      ? `<details class="sitz-weitere-box" data-weitere-box${aufklappen ? " open" : ""}>
          <summary><h2 class="heading-3">Danach geplant</h2><span class="sitz-weitere-anzahl">${weitere.length} ${weitere.length === 1 ? "Termin" : "Termine"} · bis ${mittel(weitere[weitere.length - 1].datum)}</span></summary>
          <div class="sitz-weitere-liste">${weitere.map(archivEintrag).join("")}</div>
        </details>` : "";

    $("[data-statistik]").innerHTML = statistikHtml(vergangen);

    const liste = vergangen.filter(passt);
    $("[data-archiv-count]").textContent = `${vergangen.length} Sitzungen seit ${vergangen.length ? mittel(vergangen[vergangen.length - 1].datum) : "–"}`;
    $("[data-archiv]").innerHTML = liste.length ? liste.map(archivEintrag).join("")
      : `<p class="sitz-leer">${suche ? "Nichts gefunden." : "Noch keine vergangenen Sitzungen."}</p>`;
    ED.initFelder(root);
    if (window.parent !== window) window.parent.postMessage({ malzkreis: "editor", an: protEdit.size > 0 }, location.origin);
  }

  const finde = (id) => sitzungen.find((s) => s.id === Number(id));
  const findeTop = (id) => { for (const s of sitzungen) { const t = s.tops.find((x) => x.id === Number(id)); if (t) return [s, t]; } return []; };

  /* ---------- Ereignisse ---------- */
  root.addEventListener("toggle", (e) => {
    const d = e.target.closest && e.target.closest(".sitz-item");
    if (!d) return;
    const id = Number(d.dataset.sitzungId);
    d.open ? offen.add(id) : offen.delete(id);
  }, true);

  root.addEventListener("input", (e) => {
    const f = e.target.closest("[data-prot-form]");
    if (f) entwurf[f.dataset.protForm] = { anwesend: f.anwesend.value, protokoll: f.protokoll.value };
  });

  root.addEventListener("click", async (e) => {
    const chip = e.target.closest("[data-chip]");
    if (chip) {
      const f = chip.closest("[data-prot-form]");
      const liste = anwesende(f.anwesend.value);
      const name = chip.dataset.chip;
      const datum = datumVon(chip.dataset.id);
      const rest = liste.filter((x) => !istPerson(x, name, datum));
      const war = rest.length < liste.length;
      if (!war) rest.push(name);
      f.anwesend.value = rest.join(", ");
      chip.setAttribute("aria-pressed", String(!war));
      entwurf[f.dataset.protForm] = { anwesend: f.anwesend.value, protokoll: f.protokoll.value };
      return;
    }
    const b = e.target.closest("[data-action]");
    if (!b) return;
    const id = Number(b.dataset.id);
    switch (b.dataset.action) {
      case "meta-bearbeiten": metaEdit.add(id); render(); break;
      case "thema-neu": themaOeffnen(id); break;
      case "meta-abbrechen": metaEdit.delete(id); render(); break;
      case "prot-bearbeiten": protEdit.add(id); render(); { const t = $(`#prot-${id}`); if (t) t.focus(); } break;
      case "prot-abbrechen":
        if (entwurf[id] && !confirm("Änderungen am Protokoll verwerfen?")) return;
        delete entwurf[id]; protEdit.delete(id); render(); break;
      case "top-bearbeiten": topEdit = id; render(); break;
      case "top-abbrechen": topEdit = null; render(); break;
      case "top-loeschen": {
        const [, t] = findeTop(id);
        if (t && confirm(`„${t.titel}“ von der Tagesordnung nehmen?`)) aktion(() => API.topLoeschen(code, id), "Thema entfernt");
        break;
      }
      case "top-hoch": case "top-runter": {
        const s = finde(b.dataset.sitzung);
        const ids = s.tops.map((t) => t.id);
        const i = ids.indexOf(id), j = b.dataset.action === "top-hoch" ? i - 1 : i + 1;
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        s.tops = ids.map((x) => s.tops.find((t) => t.id === x));
        render();
        aktion(() => API.sortieren(code, s.id, ids));
        break;
      }
      case "sitz-loeschen":
        if (confirm("Diese leere Sitzung löschen?")) { metaEdit.delete(id); aktion(() => API.loeschen(code, id), "Sitzung gelöscht"); }
        break;
      case "copy-agenda": kopieren(agendaText(finde(id)), b); break;
      case "copy-protokoll": kopieren(protokollText(finde(id)), b); break;
      case "stat-zeitraum": statZeitraum = b.dataset.wert; render(); break;
      case "eintritt-bearbeiten": eintrittEdit = !eintrittEdit; render(); break;
      case "eintritt-auto": eintrittSpeichern(b.dataset.person, null); break;
      case "stat-springen": {
        // Datum in der Statistik → Stammtisch im Archiv aufklappen und hinscrollen
        zielId = id; offen.add(id);
        if (suche) { suche = ""; const f = $("[data-suche]"); if (f) f.value = ""; }
        render();
        const el = root.querySelector(`[data-sitzung-id="${id}"]`);
        if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
        break;
      }
      case "weitere": {
        const letzte = sitzungen.map((s) => s.datum).sort().pop() || isoHeute();
        const d = dt(letzte);
        const datum = letzterDonnerstag(d.getFullYear(), d.getMonth() + 1);
        aktion(async () => { const nid = await API.speichern(code, person, null, { datum }); metaEdit.add(nid); offen.add(nid); }, "Termin angelegt, bitte Datum prüfen");
        break;
      }
    }
  });

  root.addEventListener("toggle", (e) => {
    if (e.target.matches && e.target.matches("[data-weitere-box]")) weitereOffen = e.target.open;
    if (e.target.matches && e.target.matches("[data-statistik-box]")) statistikOffen = e.target.open;
  }, true);

  async function eintrittSpeichern(n, datum) {
    try {
      eintritte = Object.fromEntries((await API.eintrittSetzen(code, person, n, datum)).map((e) => [e.name_key, e.eintritt]));
      render();
      zeige(datum ? `Eintritt ${n}: ${kurz(datum)}` : `Eintritt ${n}: wieder automatisch`);
    } catch (err) { zeige(err.message || "Speichern hat nicht geklappt.", true); render(); }
  }
  root.addEventListener("change", (e) => {
    const el = e.target.closest && e.target.closest("[data-eintritt]");
    if (el) eintrittSpeichern(el.dataset.eintritt, el.value || null);
  });

  root.addEventListener("submit", (e) => {
    const f = e.target;
    e.preventDefault();
    if (f.matches("[data-neu]")) {
      return aktion(() => API.speichern(code, person, null, { datum: f.datum.value, uhrzeit: f.uhrzeit.value, ort: f.ort.value, verantwortlich: f.verantwortlich.value }), "Stammtisch angelegt");
    }
    if (f.dataset.metaForm) {
      const id = Number(f.dataset.metaForm);
      const r = lokal(f.restaurant.value);
      const ort = f.ort.value.trim() || (r ? r.name : "");
      return aktion(async () => { await API.speichern(code, person, id, { datum: f.datum.value, uhrzeit: f.uhrzeit.value, restaurant: f.restaurant.value, ort, verantwortlich: f.verantwortlich.value }); metaEdit.delete(id); }, "Gespeichert");
    }
    if (f.dataset.addTop) {
      const titel = f.titel.value.trim();
      if (!titel) return;
      return aktion(() => API.topSpeichern(code, person, Number(f.dataset.addTop), null, titel, f.details.value), "Thema ist auf der Tagesordnung");
    }
    if (f.dataset.topForm) {
      return aktion(async () => { await API.topSpeichern(code, person, Number(f.dataset.sitzung), Number(f.dataset.topForm), f.titel.value, f.details.value); topEdit = null; }, "Thema gespeichert");
    }
    if (f.dataset.protForm) {
      const id = Number(f.dataset.protForm);
      return aktion(async () => {
        await API.speichern(code, person, id, { anwesend: f.anwesend.value, protokoll: f.protokoll.value });
        delete entwurf[id]; protEdit.delete(id); offen.add(id);
      }, "Protokoll gespeichert");
    }
  });

  $("[data-suche]").addEventListener("input", (e) => { suche = e.target.value.trim().toLowerCase(); render(); });

  // Ungespeichertes Protokoll nicht aus Versehen verlieren
  window.addEventListener("beforeunload", (e) => { if (Object.keys(entwurf).length) { e.preventDefault(); e.returnValue = ""; } });

  // Name und Code kommen aus dem Profil der App
  if (code && person) laden(); else zeige("Bitte zuerst in der App anmelden.", true);
})();
