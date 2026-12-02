/* Ulmer Malzkreis – Restaurantführer: Liste aus js/restaurants.js darstellen und sortieren */
(function () {
  "use strict";
  const list = document.querySelector("[data-guide-list]");
  if (!list) return;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  // Nur gültige Einträge übernehmen, Bewertung auf halbe Punkte zwischen 1 und 5 runden
  const entries = (window.MALZKREIS_RESTAURANTS || [])
    .filter((r) => r && r.name && /^\d{4}-\d{2}-\d{2}$/.test(r.datum || "") && !isNaN(parseFloat(r.bewertung)))
    .map((r) => ({ ...r, bewertung: Math.min(5, Math.max(1, Math.round(parseFloat(r.bewertung) * 2) / 2)) }));

  const datum = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  const score = (n) => n.toLocaleString("de-DE", { minimumFractionDigits: n % 1 ? 1 : 0 });
  const dots = (n) => Array.from({ length: 5 }, (_, i) =>
    `<i class="${n >= i + 1 ? "full" : n >= i + .5 ? "half" : ""}"></i>`).join("");

  const sorters = {
    datum: (a, b) => b.datum.localeCompare(a.datum) || b.bewertung - a.bewertung,
    bewertung: (a, b) => b.bewertung - a.bewertung || b.datum.localeCompare(a.datum),
    name: (a, b) => a.name.localeCompare(b.name, "de"),
  };

  function item(r, i) {
    const name = r.link
      ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.name)}<span class="guide-link">${ARROW}</span></a>`
      : esc(r.name);
    const meta = [r.kueche, r.ort].filter(Boolean).map(esc).join(" · ");
    return `
      <li class="guide-item">
        <span class="guide-index">${String(i + 1).padStart(2, "0")}</span>
        <div class="guide-main">
          <h3 class="guide-name">${name}</h3>
          ${meta ? `<p class="guide-meta">${meta}</p>` : ""}
          ${r.notiz ? `<p class="guide-note">${esc(r.notiz)}</p>` : ""}
        </div>
        <p class="guide-date"><span class="label">Besucht</span><time datetime="${esc(r.datum)}">${datum(r.datum)}</time></p>
        <div class="guide-rating" role="img" aria-label="Bewertung ${score(r.bewertung)} von 5">
          <span class="guide-score">${score(r.bewertung)}<small>/5</small></span>
          <span class="guide-dots" aria-hidden="true">${dots(r.bewertung)}</span>
        </div>
      </li>`;
  }

  function render(key) {
    list.innerHTML = entries.slice().sort(sorters[key]).map(item).join("");
    document.querySelectorAll("[data-sort]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sort === key)));
  }

  document.querySelectorAll("[data-guide-count]").forEach((el) => (el.textContent = `${entries.length} ${entries.length === 1 ? "Restaurant" : "Restaurants"}`));
  if (!entries.length) {
    document.querySelector("[data-guide-empty]")?.removeAttribute("hidden");
    document.querySelector(".guide-sort")?.setAttribute("hidden", "");
    return;
  }
  document.querySelectorAll("[data-sort]").forEach((b) => b.addEventListener("click", () => render(b.dataset.sort)));
  render("datum");
})();
