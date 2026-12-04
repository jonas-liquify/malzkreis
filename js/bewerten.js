/* Ulmer Malzkreis – Restaurant-Umfrage (/bewerten/)
 * Name + Gruppen-Code → eigene Bewertungen laden → je Lokal Essen, Bedienung, Ambiente, Preis-Leistung (1–5) → speichern.
 * Der Code kommt über den Link aus der Gruppe (#code=…) und wird im Browser gemerkt.
 */
(function () {
  "use strict";
  const root = document.querySelector("[data-umfrage]");
  const API = window.MalzkreisUmfrage;
  if (!root || !API) return;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privat */ } },
  };
  const KAT = API.kategorien;
  const datum = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });

  const restaurants = (window.MALZKREIS_RESTAURANTS || [])
    .filter((r) => r && r.id && r.name && r.datum)
    .sort((a, b) => b.datum.localeCompare(a.datum));

  // Code aus dem Link übernehmen und aus der Adresszeile entfernen
  const hash = new URLSearchParams(location.hash.slice(1));
  const zielLokal = hash.get("r");
  if (hash.get("code")) {
    store.set("malzkreis-code", hash.get("code").trim());
    history.replaceState(null, "", location.pathname + location.search);
  }

  const form = $("[data-start]");
  const nameInput = $("#umfrage-name");
  const codeField = $("[data-code-field]");
  const codeInput = $("#umfrage-code");
  const startError = $("[data-start-error]");
  const list = $("[data-vote-list]");
  const bar = $("[data-savebar]");
  const barCount = $("[data-savebar-count]");
  const saveBtn = $("[data-save]");
  const status = $("[data-save-status]");
  const who = $("[data-who]");

  let person = "";
  let code = store.get("malzkreis-code");
  let saved = {};   // id → gespeicherte Werte
  let dirty = false;

  nameInput.value = store.get("malzkreis-name");
  codeField.hidden = !!code;
  codeInput.value = code;

  const mapsUrl = (r) => r.maps || (r.adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.adresse}`)}` : null);

  function card(r) {
    const meta = [`Stammtisch am ${datum(r.datum)}`, r.kueche, r.ort].filter(Boolean).map(esc).join(" · ");
    const links = [
      r.website && `<a href="${esc(r.website)}" target="_blank" rel="noopener">Website</a>`,
      r.speisekarte && `<a href="${esc(r.speisekarte)}" target="_blank" rel="noopener">Speisekarte</a>`,
      mapsUrl(r) && `<a href="${esc(mapsUrl(r))}" target="_blank" rel="noopener">Karte</a>`,
    ].filter(Boolean).join("");
    const rows = KAT.map((k) => `
        <fieldset class="vote-row">
          <legend>${esc(k.label)}</legend>
          <div class="vote-scale">
            ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="${esc(r.id)}-${k.key}" value="${n}" data-kat="${k.key}"><span>${n}</span></label>`).join("")}
          </div>
        </fieldset>`).join("");
    return `
      <article class="vote-card" data-id="${esc(r.id)}">
        <header class="vote-head">
          <div>
            <h3 class="vote-name">${esc(r.name)}</h3>
            <p class="vote-meta">${meta}</p>
            ${links ? `<p class="vote-links">${links}</p>` : ""}
          </div>
          <span class="vote-status label" data-status>Offen</span>
        </header>
        <p class="vote-sitzung" data-sitzung hidden></p>
        <div class="vote-rows">${rows}</div>
        <div class="vote-foot">
          <label class="vote-comment"><span class="label">Kommentar <span class="optional">optional, nur intern</span></span>
            <textarea rows="2" maxlength="280" data-kommentar placeholder="Was war gut, was nicht?"></textarea></label>
          <button type="button" class="vote-clear" data-clear>Nicht dabei / zurücksetzen</button>
        </div>
      </article>`;
  }

  function read(cardEl) {
    const v = { restaurant: cardEl.dataset.id };
    KAT.forEach((k) => {
      const c = cardEl.querySelector(`input[data-kat="${k.key}"]:checked`);
      v[k.key] = c ? Number(c.value) : null;
    });
    v.kommentar = cardEl.querySelector("[data-kommentar]").value.trim();
    return v;
  }
  const rated = (v) => KAT.some((k) => v[k.key] != null);

  function refresh() {
    let n = 0;
    list.querySelectorAll(".vote-card").forEach((c) => {
      const v = read(c);
      const done = rated(v);
      if (done) n++;
      c.classList.toggle("is-rated", done);
      c.querySelector("[data-status]").textContent = done ? "Bewertet" : "Offen";
    });
    barCount.textContent = `${n} von ${restaurants.length} bewertet`;
    saveBtn.disabled = !dirty;
  }

  function fill(rows) {
    saved = {};
    (rows || []).forEach((r) => (saved[r.restaurant] = r));
    list.querySelectorAll(".vote-card").forEach((c) => {
      const s = saved[c.dataset.id];
      KAT.forEach((k) => {
        c.querySelectorAll(`input[data-kat="${k.key}"]`).forEach((i) => (i.checked = !!s && Number(i.value) === s[k.key]));
      });
      c.querySelector("[data-kommentar]").value = (s && s.kommentar) || "";
    });
    dirty = false;
    refresh();
  }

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
      const rows = await API.meine(c, name);
      person = name; code = c;
      store.set("malzkreis-name", name);
      store.set("malzkreis-code", c);
      who.textContent = name;
      if (!list.children.length) list.innerHTML = restaurants.map(card).join("");
      fill(rows);
      root.classList.add("is-started");
      list.hidden = false; bar.hidden = false;
      $("[data-intro-done]").hidden = false;
      form.hidden = true;
      const ziel = zielLokal && list.querySelector(`.vote-card[data-id="${CSS.escape(zielLokal)}"]`);
      if (ziel) { ziel.classList.add("is-target"); setTimeout(() => ziel.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }
      else list.scrollIntoView({ behavior: "smooth", block: "start" });
      sitzungenVerknuepfen();
    } catch (err) {
      if (err.code === "28000") { codeField.hidden = false; codeInput.value = ""; showStartError("Der Code stimmt nicht. Er steht im Link aus der Malzkreis-Gruppe."); }
      else showStartError("Das hat nicht geklappt. Bitte versuch es gleich noch einmal.");
    } finally {
      btn.disabled = false;
    }
  }
  // Protokolle dazuholen: „Du warst dabei“ und Link zum Protokoll des Abends
  async function sitzungenVerknuepfen() {
    const S = window.MalzkreisSitzungen;
    if (!S) return;
    const vorname = (s) => String(s || "").trim().split(/\s+/)[0].toLowerCase();
    const anwesende = (t) => String(t || "").split(/\s*(?:,|;|\/|&|\+|\bund\b)\s*/).map(vorname).filter(Boolean);
    try {
      const liste = await S.liste(code);
      list.querySelectorAll(".vote-card").forEach((c) => {
        const r = restaurants.find((x) => x.id === c.dataset.id);
        const s = liste.find((x) => x.restaurant === c.dataset.id) || (r && liste.find((x) => x.datum === r.datum));
        const el = c.querySelector("[data-sitzung]");
        if (!s || !el) return;
        const dabei = anwesende(s.anwesend).includes(vorname(person));
        el.innerHTML = [
          dabei ? '<span class="vote-dabei">Du warst dabei</span>' : "",
          s.protokoll ? `<a href="../sitzungen/#d=${s.datum}">Protokoll vom ${new Date(s.datum + "T12:00:00").toLocaleDateString("de-DE", { day: "numeric", month: "long" })} lesen →</a>` : "",
        ].filter(Boolean).join(" ");
        el.hidden = !el.innerHTML;
        c.classList.toggle("is-dabei", dabei);
      });
    } catch { /* nur Zusatz */ }
  }

  function showStartError(msg) { startError.textContent = msg; startError.hidden = false; }

  async function save() {
    const payload = [];
    list.querySelectorAll(".vote-card").forEach((c) => {
      const v = read(c);
      if (rated(v)) payload.push(v);
      else if (saved[v.restaurant]) payload.push({ restaurant: v.restaurant }); // gelöscht
    });
    saveBtn.disabled = true;
    status.textContent = "Speichere …";
    try {
      await API.bewerten(code, person, payload);
      fill(await API.meine(code, person));
      status.textContent = "Gespeichert – danke!";
    } catch (err) {
      saveBtn.disabled = false;
      status.textContent = err.code === "28000" ? "Der Code stimmt nicht mehr – bitte Seite neu laden." : "Speichern hat nicht geklappt. Bitte noch einmal versuchen.";
    }
  }

  form.addEventListener("submit", start);
  list.addEventListener("change", () => { dirty = true; status.textContent = ""; refresh(); });
  list.addEventListener("input", (e) => { if (e.target.matches("[data-kommentar]")) { dirty = true; status.textContent = ""; refresh(); } });
  list.addEventListener("click", (e) => {
    const b = e.target.closest("[data-clear]");
    if (!b) return;
    const c = b.closest(".vote-card");
    c.querySelectorAll("input[type=radio]").forEach((i) => (i.checked = false));
    c.querySelector("[data-kommentar]").value = "";
    dirty = true; status.textContent = ""; refresh();
  });
  saveBtn.addEventListener("click", save);
  $("[data-switch]").addEventListener("click", () => {
    if (dirty && !confirm("Nicht gespeicherte Änderungen gehen verloren. Trotzdem wechseln?")) return;
    root.classList.remove("is-started");
    list.hidden = true; bar.hidden = true; form.hidden = false;
    $("[data-intro-done]").hidden = true;
    nameInput.value = ""; nameInput.focus(); dirty = false;
  });
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  // Wer schon einen Namen und Code hat, landet direkt in der Liste
  if (nameInput.value && code) start();
})();
