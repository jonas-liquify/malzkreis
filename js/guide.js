/* Ulmer Malzkreis – Restaurantführer: Liste aus js/restaurants.js darstellen und sortieren */
(function () {
  "use strict";
  const list = document.querySelector("[data-guide-list]");
  if (!list) return;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  // Bewertung auf halbe Punkte zwischen 1 und 5 runden; fehlt sie, bleibt sie leer
  const rate = (v) => {
    const n = parseFloat(v);
    return isNaN(n) ? null : Math.min(5, Math.max(1, Math.round(n * 2) / 2));
  };
  const entries = (window.MALZKREIS_RESTAURANTS || [])
    .filter((r) => r && r.name && /^\d{4}-\d{2}-\d{2}$/.test(r.datum || ""))
    .map((r) => ({ ...r, bewertung: rate(r.bewertung), bier: rate(r.bier) }));

  const datum = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  const score = (n) => n.toLocaleString("de-DE", { minimumFractionDigits: n % 1 ? 1 : 0 });
  const dots = (n) => Array.from({ length: 5 }, (_, i) =>
    `<i class="${n >= i + 1 ? "full" : n >= i + .5 ? "half" : ""}"></i>`).join("");
  const API = window.MalzkreisUmfrage;
  const KAT = API ? API.kategorien : [];
  // Gesamtnote: aus der Umfrage (Mittel der Kategorien), sonst die feste Note aus restaurants.js
  const gesamt = (r) => {
    if (r.umfrage) {
      const werte = KAT.map((k) => r.umfrage[k.key]).filter((v) => v != null).map(Number);
      if (werte.length) return werte.reduce((a, b) => a + b, 0) / werte.length;
    }
    return r.bewertung;
  };
  const score1 = (n) => n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const byScore = (a, b) => (gesamt(b) ?? -1) - (gesamt(a) ?? -1);

  const sorters = {
    datum: (a, b) => b.datum.localeCompare(a.datum),
    bewertung: (a, b) => byScore(a, b) || b.datum.localeCompare(a.datum),
    name: (a, b) => a.name.localeCompare(b.name, "de") || b.datum.localeCompare(a.datum),
  };

  function rating(r) {
    const g = gesamt(r);
    if (r.umfrage && g != null) {
      const cats = KAT.filter((k) => r.umfrage[k.key] != null)
        .map((k) => `<span>${esc(k.kurz || k.label)}</span><b>${score1(Number(r.umfrage[k.key]))}</b>`).join("");
      const n = r.umfrage.stimmen;
      const label = `Gesamt ${score1(g)} von 5 aus ${n} ${n === 1 ? "Stimme" : "Stimmen"}`;
      return `
        <div class="guide-rating" role="img" aria-label="${label}">
          <span class="guide-score">${score1(g)}<small>/5</small></span>
          <span class="guide-dots" aria-hidden="true">${dots(Math.round(g * 2) / 2)}</span>
          <span class="guide-beer label">${n} ${n === 1 ? "Stimme" : "Stimmen"}</span>
          <span class="guide-cats" aria-hidden="true">${cats}</span>
        </div>`;
    }
    if (r.bewertung == null) {
      return '<div class="guide-rating is-open"><span class="label">Bewertung folgt</span></div>';
    }
    const bier = r.bier != null ? `<span class="guide-beer label">Bier ${score(r.bier)}/5</span>` : "";
    const label = `Essen ${score(r.bewertung)} von 5` + (r.bier != null ? `, Bier ${score(r.bier)} von 5` : "");
    return `
        <div class="guide-rating" role="img" aria-label="${label}">
          <span class="guide-score">${score(r.bewertung)}<small>/5</small></span>
          <span class="guide-dots" aria-hidden="true">${dots(r.bewertung)}</span>
          ${bier}
        </div>`;
  }

  const mapsUrl = (r) => r.maps || (r.adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.adresse}`)}` : null);

  function item(r, i) {
    const web = r.website || r.link;
    const name = web
      ? `<a href="${esc(web)}" target="_blank" rel="noopener">${esc(r.name)}<span class="guide-link">${ARROW}</span></a>`
      : esc(r.name);
    const maps = mapsUrl(r);
    const links = [
      r.speisekarte && `<a href="${esc(r.speisekarte)}" target="_blank" rel="noopener">Speisekarte</a>`,
      maps && `<a href="${esc(maps)}" target="_blank" rel="noopener">Karte</a>`,
    ].filter(Boolean).join("");
    const meta = [r.kueche, r.ort].filter(Boolean).map(esc).join(" · ");
    return `
      <li class="guide-item" id="${esc(r.id || "")}">
        <span class="guide-index">${String(i + 1).padStart(2, "0")}</span>
        <div class="guide-main">
          <h3 class="guide-name">${name}</h3>
          ${meta ? `<p class="guide-meta">${meta}</p>` : ""}
          ${r.notiz ? `<p class="guide-note">${esc(r.notiz)}</p>` : ""}
          ${links ? `<p class="guide-links">${links}</p>` : ""}
        </div>
        <p class="guide-date"><span class="label">Stammtisch</span><time datetime="${esc(r.datum)}">${datum(r.datum)}</time></p>
        ${rating(r)}
      </li>`;
  }

  let current = "datum";
  function render(key) {
    current = key;
    list.innerHTML = entries.slice().sort(sorters[key]).map(item).join("");
    document.querySelectorAll("[data-sort]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sort === key)));
  }

  const n = entries.length;
  document.querySelectorAll("[data-guide-count]").forEach((el) => (el.textContent = `${n} ${n === 1 ? "Besuch" : "Besuche"}`));
  if (!n) {
    document.querySelector("[data-guide-empty]")?.removeAttribute("hidden");
    document.querySelector(".guide-sort")?.setAttribute("hidden", "");
    return;
  }
  document.querySelectorAll("[data-sort]").forEach((b) => b.addEventListener("click", () => render(b.dataset.sort)));
  render("datum");
  // Sprung von der Sitzungsseite: /restaurants/#lokal-id
  const ziel = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (ziel) setTimeout(() => ziel.scrollIntoView({ behavior: "smooth", block: "center" }), 100);

  // Umfrage-Ergebnisse nachladen (ohne sie bleibt die Liste wie sie ist)
  if (API) {
    API.ergebnisse().then((rows) => {
      const map = {};
      (rows || []).forEach((r) => (map[r.restaurant] = r));
      let found = false;
      entries.forEach((e) => { if (e.id && map[e.id] && map[e.id].stimmen > 0) { e.umfrage = map[e.id]; found = true; } });
      if (found) render(current);
    }).catch(() => {});
  }
})();
