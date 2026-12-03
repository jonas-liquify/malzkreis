/* Ulmer Malzkreis – Animationen & Interaktionen
 * - Wort-für-Wort-Einblendung von Überschriften ([data-split])
 * - Einblenden beim Scrollen (.reveal)
 * - Bild öffnet sich mit der Scrollbewegung ([data-scroll-reveal]), Parallax ([data-parallax])
 * - Kreis-Cursor, mobiles Menü, Header blendet beim Runterscrollen aus
 * - Zähler, schwebender Button, E-Mail kopieren, Siegeltext
 */
(function () {
  "use strict";
  const C = window.SHOP_CONFIG || {};
  const doc = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const io = (cb, opts) => ("IntersectionObserver" in window ? new IntersectionObserver(cb, opts) : null);

  /* ---------- Siegeltext und Kurzdatum (Produktseite) ---------- */
  if (C.shirt && C.shirt.bestellschluss) {
    const d = new Date(C.shirt.bestellschluss + "T12:00:00");
    const short = d.toLocaleDateString("de-DE", { day: "2-digit", month: "short" }).replace(".", "").replace(/\s/, ". ");
    const long = d.toLocaleDateString("de-DE", { day: "numeric", month: "long" });
    $$('[data-bind="bestellschluss-kurz"]').forEach((el) => (el.textContent = short));
    $$('[data-bind="seal-text"]').forEach((el) => (el.textContent = `Vorbestellung · bis ${long} · Ulmer Malzkreis · `));
  }

  /* ---------- Wort-für-Wort-Einblendung ---------- */
  function makeWord(i) {
    const w = document.createElement("span");
    w.className = "w";
    const inner = document.createElement("span");
    inner.className = "w-i";
    inner.style.setProperty("--i", i);
    w.appendChild(inner);
    return { w, inner };
  }
  function splitWords(el) {
    let i = 0;
    let last = null; // zuletzt erzeugtes Wort – Satzzeichen direkt dahinter kommen mit hinein
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    Array.from(el.childNodes).forEach((node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part, idx) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); last = null; return; }
          // „Anziehen.“ – der Punkt hängt am Wort davor und bricht nicht allein um
          if (idx === 0 && last) { last.appendChild(document.createTextNode(part)); return; }
          const { w, inner } = makeWord(i++);
          inner.textContent = part;
          frag.appendChild(w);
          last = inner;
        });
        el.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        // <mark> u. ä. als Ganzes animieren
        const { w, inner } = makeWord(i++);
        el.insertBefore(w, node);
        inner.appendChild(node);
        last = inner;
      }
    });
    Array.from(el.children).forEach((c) => c.setAttribute("aria-hidden", "true"));
  }
  $$("[data-split]").forEach((el) => {
    if (reduce) { el.classList.add("is-in"); return; }
    splitWords(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-in")));
  });

  /* ---------- Einblenden beim Scrollen ---------- */
  const revealer = !reduce && io((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in-view"); revealer.unobserve(e.target); }
  }), { threshold: .12, rootMargin: "0px 0px -8% 0px" });
  if (revealer) $$(".reveal").forEach((el) => revealer.observe(el));
  else doc.classList.add("no-reveal");

  /* ---------- Zähler ---------- */
  function countUp(el) {
    const raw = el.textContent.trim();
    const m = raw.match(/^([\d.,]+)(.*)$/);
    if (!m) return;
    const target = parseFloat(m[1].replace(".", "").replace(",", "."));
    const dec = (m[1].split(",")[1] || "").length;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 1600);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * e).toLocaleString("de-DE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[2];
      if (p < 1) requestAnimationFrame(step); else el.textContent = raw;
    };
    requestAnimationFrame(step);
  }
  const counter = !reduce && io((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { countUp(e.target); counter.unobserve(e.target); }
  }), { threshold: .6 });
  if (counter) $$("[data-count]").forEach((el) => counter.observe(el));

  /* ---------- Schwebender Button: ab dem Bestellbereich ausblenden ---------- */
  const fab = document.querySelector(".fab");
  const fabTarget = fab && fab.dataset.hideFrom ? document.querySelector(fab.dataset.hideFrom) : null;
  function updateFab() {
    if (!fab || !fabTarget) return;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    fab.classList.toggle("is-hidden", fabTarget.getBoundingClientRect().top < vh);
  }

  /* ---------- Scroll-gesteuerte Bilder, Header ---------- */
  const scrollMedia = $$("[data-scroll-reveal]");
  const parallax = $$("[data-parallax]");
  const header = document.querySelector(".navbar");
  let lastY = window.scrollY;
  let ticking = false;

  function onScroll() {
    const vh = window.innerHeight;
    const y = window.scrollY;
    if (!reduce) {
      scrollMedia.forEach((el) => {
        const r = el.getBoundingClientRect();
        // 0, wenn die Oberkante unten ins Bild kommt; 1, wenn sie 15 % unter dem oberen Rand steht
        const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * .85)));
        el.style.setProperty("--p", (1 - Math.pow(1 - p, 2)).toFixed(4));
      });
      parallax.forEach((img) => {
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const p = (r.top + r.height / 2 - vh / 2) / vh;
        img.style.transform = `translate3d(0, ${(p * -9).toFixed(2)}%, 0)`;
      });
    }
    if (header && !doc.classList.contains("menu-open")) {
      header.classList.toggle("is-hidden", y > lastY && y > 240);
    }
    lastY = y;
    updateFab();
    ticking = false;
  }
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- Mobiles Menü ---------- */
  const burger = document.querySelector(".burger");
  const nav = document.getElementById("site-nav");
  if (burger && nav) {
    const setMenu = (open) => {
      doc.classList.toggle("menu-open", open);
      burger.setAttribute("aria-expanded", String(open));
      if (open && header) header.classList.remove("is-hidden");
    };
    burger.addEventListener("click", () => setMenu(!doc.classList.contains("menu-open")));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.querySelector(".nav-cta")?.addEventListener("click", () => setMenu(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  }

  /* ---------- Kreis-Cursor (nur mit Maus) ---------- */
  const cursor = document.querySelector(".cursor");
  if (cursor && !reduce && window.matchMedia("(pointer: fine)").matches) {
    let x = -100, y = -100, cx = -100, cy = -100;
    window.addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; cursor.classList.add("is-visible"); }, { passive: true });
    document.addEventListener("mouseleave", () => cursor.classList.remove("is-visible"));
    document.addEventListener("mouseover", (e) => {
      cursor.classList.toggle("is-active", !!e.target.closest("a, button, summary, label, select"));
    });
    const loop = () => {
      cx += (x - cx) * .18;
      cy += (y - cy) * .18;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      requestAnimationFrame(loop);
    };
    loop();
  } else if (cursor) {
    cursor.hidden = true;
  }

  /* ---------- E-Mail kopieren ---------- */
  $$("[data-copy-email]").forEach((btn) => btn.addEventListener("click", async () => {
    const mail = C.stammtisch && C.stammtisch.email;
    if (!mail) return;
    const old = btn.innerHTML;
    try {
      await navigator.clipboard.writeText(mail);
      btn.textContent = "Kopiert ✓";
      setTimeout(() => (btn.innerHTML = old), 1800);
    } catch {
      window.location.href = `mailto:${mail}`;
    }
  }));
})();
