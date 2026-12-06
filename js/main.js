/* Ulmer Malzkreis – Shirt-Shop Logik. Konfiguration in js/config.js. */
(function () {
  "use strict";
  const C = window.SHOP_CONFIG;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const fmtEur = (n) =>
    new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n);
  const fmtDate = (iso) =>
    iso ? new Date(iso + "T12:00:00").toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" }) : "";
  const esc = (str) => String(str).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const bind = (key, value, attr) =>
    $$(`[data-bind="${key}"]`).forEach((el) => (attr ? el.setAttribute(attr, value) : (el.textContent = value)));

  const singleColor = C.shirt.farben.length === 1;
  // Seiten in Unterordnern setzen <html data-root="../../">, damit Bildpfade aus der Config stimmen
  const ROOT = document.documentElement.dataset.root || "";
  const foto = (side) => ROOT + C.shirt.fotos[side];
  let currentColor = 0;

  /* ---------- Statische Texte aus der Config ---------- */
  function applyConfig() {
    const s = C.shirt, st = C.stammtisch;
    bind("shirt-name", s.name);
    bind("preis", fmtEur(s.preis).replace(",00", ""));
    bind("preis-kurz", fmtEur(s.preis).replace(",00", ""));
    bind("versand", fmtEur(s.versand));
    bind("versand-note", s.versand > 0 ? `, zzgl. ${fmtEur(s.versand)} bei Versand` : "");
    bind("material", s.material);
    bind("groessen-liste", `${s.groessen[0]} bis ${s.groessen[s.groessen.length - 1]}`);
    bind("farben-anzahl", String(s.farben.length));
    bind("mitglieder", st.mitglieder);
    bind("gruendung", String(st.gruendung));
    bind("bierverbrauch", st.bierverbrauch);
    $$('[data-bind="email-link"]').forEach((a) => {
      a.href = `mailto:${st.email}`;
      if (a.textContent.trim() === "unsere Kassen-Adresse") a.textContent = st.email;
    });

    bind("produktion", s.produktion || "November");
    bind("lieferung", s.lieferung || "nach der Produktion");
    if (s.bestellschluss) {
      bind("bestellschluss", fmtDate(s.bestellschluss));
      const kurz = new Date(s.bestellschluss + "T12:00:00").toLocaleDateString("de-DE", { day: "numeric", month: "long" });
      bind("tag-bestellschluss", `Vorbestellung bis ${kurz} · Produktion im ${(s.produktion || "November").replace(/\s*\d{4}$/, "")}`);
    } else {
      bind("tag-bestellschluss", s.verkauf || "Sofort lieferbar");
    }
    bind("liefer-gebiet", s.lieferGebiet || "Ulm");
    $("#versand-option").hidden = !(s.versand > 0); // ohne Versandpauschale kein Versand

    // Farb-Chips in der Shirt-Sektion
    $("#shirt-colors").innerHTML = s.farben
      .map((f) => `<span class="color-chip"><i style="background:${f.hex}"></i>${esc(f.name)}</span>`)
      .join("");
    $("#shirt-colors").hidden = singleColor;

    // Swatches im Hero (nur bei mehreren Farben)
    const sw = $("#hero-swatches");
    sw.hidden = singleColor;
    sw.innerHTML = s.farben
      .map((f, i) => `<button type="button" class="swatch" style="background:${f.hex}" title="${esc(f.name)}" aria-label="${esc(f.name)}" aria-pressed="${i === 0}" data-index="${i}"></button>`)
      .join("");
    sw.addEventListener("click", (e) => {
      const b = e.target.closest(".swatch");
      if (b) setShirtColor(+b.dataset.index);
    });

    // SVG-Shirts rendern
    $$(".shirt-stage, .shirt-photo-placeholder").forEach((el) => {
      el.innerHTML = window.shirtSVG(el.dataset.side || "front");
    });
    setShirtColor(0);

    // Vorne/Hinten-Umschalter im Hero
    $$(".shirt-side-toggle button").forEach((btn) =>
      btn.addEventListener("click", () => {
        const side = btn.dataset.side;
        const stage = $("#hero-shirt");
        stage.dataset.side = side;
        if (stage.dataset.photo) {
          stage.innerHTML = `<img src="${foto(side)}" alt="Shirt ${side === "back" ? "Rückseite" : "Vorderseite"}">`;
        } else {
          stage.innerHTML = window.shirtSVG(side);
          setShirtColor(currentColor);
        }
        $$(".shirt-side-toggle button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      })
    );

    loadPhotos();
  }

  function setShirtColor(i) {
    const f = C.shirt.farben[i];
    if (!f) return;
    currentColor = i;
    $$(".shirt-stage, .shirt-photo-placeholder").forEach((el) => {
      el.style.setProperty("--shirt", f.hex);
      el.style.setProperty("--print", f.print);
    });
    $$("#hero-swatches .swatch").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.index === i)));
  }

  function loadPhotos() {
    const fotos = C.shirt.fotos || {};
    ["front", "back"].forEach((side) => {
      if (!fotos[side]) return;
      const img = new Image();
      img.onload = () => {
        $$(`.shirt-photo-placeholder[data-side="${side}"]`).forEach((el) => {
          el.classList.remove("shirt-photo-placeholder");
          el.innerHTML = `<img src="${foto(side)}" alt="Shirt ${side === "back" ? "Rückseite" : "Vorderseite"}">`;
        });
        const stage = $("#hero-shirt");
        stage.dataset.photo = "1";
        stage.classList.add("has-photo");
        if (stage.dataset.side === side) {
          stage.innerHTML = `<img src="${foto(side)}" alt="Shirt ${side === "back" ? "Rückseite" : "Vorderseite"}">`;
        }
        $("#hero-swatches").hidden = true; // Fotos zeigen die echte Farbe
      };
      img.src = foto(side);
    });
  }

  /* ---------- Positionen (mehrere Größen) ---------- */
  const positions = $("#positions");
  const tpl = $("#position-template");

  /* ---------- Bestand (Supabase, Tabelle malzkreis_bestand) ---------- */
  // stock = { S: 4, M: 0, XL: null } – 0 = ausverkauft, null = nicht gepflegt (bestellbar, ohne Zahl)
  let stock = null;
  const avail = (g) => (stock && Object.prototype.hasOwnProperty.call(stock, g) ? stock[g] : null);
  const soldOut = (g) => avail(g) === 0;
  const stockText = (g) => { const n = avail(g); return n === 0 ? "ausverkauft" : n == null ? "" : `noch ${n}`; };

  function fillSizeOptions(sel) {
    const cur = sel.value;
    sel.innerHTML = `<option value="" disabled${cur ? "" : " selected"}>Bitte wählen</option>` +
      C.shirt.groessen.map((g) => {
        const t = stockText(g);
        return `<option value="${esc(g)}"${soldOut(g) ? " disabled" : ""}>${esc(g)}${t ? " (" + t + ")" : ""}</option>`;
      }).join("");
    sel.value = cur && !soldOut(cur) ? cur : "";
  }

  function renderStock() {
    $$("[data-stock]").forEach((el) => {
      el.innerHTML = C.shirt.groessen.map((g) => {
        const n = avail(g);
        const t = n === 0 ? "ausverkauft" : n == null ? "verfügbar" : `noch ${n}`;
        return `<span class="stock-item${n === 0 ? " is-out" : ""}"><b>${esc(g)}</b><span>${t}</span></span>`;
      }).join("");
      el.hidden = false;
    });
    const alles = C.shirt.groessen.every(soldOut);
    bind("stock-summary", alles ? "leider ausverkauft" : "solange der Vorrat reicht");
    $$('select[name="groesse[]"]', positions).forEach(fillSizeOptions);
    updateSummary();
  }

  function setStock(rows) {
    stock = {};
    (rows || []).forEach((r) => (stock[r.groesse] = r.verfuegbar));
    renderStock();
  }

  async function loadStock() {
    if (!window.MalzkreisShop) return;
    try { setStock(await window.MalzkreisShop.bestand()); }
    catch (err) { console.warn("Bestand konnte nicht geladen werden", err); }
  }

  // Wie viele Stück dieser Position noch möglich sind (Bestand minus andere Positionen gleicher Größe)
  function maxFor(row) {
    const g = $('select[name="groesse[]"]', row).value;
    const n = avail(g);
    if (!g || n == null) return 20;
    const andere = $$(".position", positions).filter((r) => r !== row && $('select[name="groesse[]"]', r).value === g)
      .reduce((sum, r) => sum + (parseInt($('input[name="anzahl[]"]', r).value, 10) || 0), 0);
    return Math.max(1, Math.min(20, n - andere));
  }

  function addPosition(preset = {}) {
    const node = tpl.content.firstElementChild.cloneNode(true);
    const sizeSel = $('select[name="groesse[]"]', node);
    fillSizeOptions(sizeSel);
    if (preset.groesse && !soldOut(preset.groesse)) sizeSel.value = preset.groesse;

    const colorWrap = $(".position-color", node);
    const colorSel = $('select[name="farbe[]"]', node);
    colorSel.innerHTML = C.shirt.farben.map((f) => `<option value="${esc(f.name)}">${esc(f.name)}</option>`).join("");
    if (singleColor) {
      colorWrap.hidden = true;
    } else {
      colorSel.required = true;
      colorSel.insertAdjacentHTML("afterbegin", '<option value="" disabled selected>Bitte wählen</option>');
    }
    if (preset.farbe) colorSel.value = preset.farbe;
    if (preset.anzahl) $('input[name="anzahl[]"]', node).value = preset.anzahl;

    positions.appendChild(node);
    updateSummary();
    return node;
  }

  positions.classList.toggle("single-color", singleColor);

  positions.addEventListener("click", (e) => {
    const rm = e.target.closest(".remove-position");
    if (rm) {
      if (positions.children.length > 1) rm.closest(".position").remove();
      updateSummary();
      return;
    }
    const step = e.target.closest(".qty-btn");
    if (step) {
      const input = $("input", step.parentElement);
      const max = maxFor(step.closest(".position"));
      const v = Math.max(1, Math.min(max, (parseInt(input.value, 10) || 1) + +step.dataset.step));
      input.value = v;
      updateSummary();
    }
  });

  positions.addEventListener("change", (e) => {
    // Hero-Shirt in der gewählten Farbe zeigen
    if (e.target.name === "farbe[]") {
      const idx = C.shirt.farben.findIndex((f) => f.name === e.target.value);
      if (idx >= 0) setShirtColor(idx);
    }
  });

  $("#add-position").addEventListener("click", () => {
    const node = addPosition();
    $("select", node).focus();
  });

  /* ---------- Formular ---------- */
  const form = $("#order-form");
  const success = $("#order-success");
  const errBox = $("#form-error");

  function readOrder() {
    const fd = new FormData(form);
    const items = $$(".position", positions).map((row) => ({
      groesse: $('select[name="groesse[]"]', row).value,
      farbe: singleColor ? C.shirt.farben[0].name : $('select[name="farbe[]"]', row).value,
      anzahl: Math.max(1, Math.min(20, parseInt($('input[name="anzahl[]"]', row).value, 10) || 1)),
      row,
    }));
    const anzahl = items.reduce((n, it) => n + it.anzahl, 0);
    const art = fd.get("lieferung") || "abholung";
    const zahlung = fd.get("zahlung") || "paypal";
    const versand = art === "versand" && C.shirt.versand > 0;
    const mitAdresse = art === "versand" || art === "ulm";
    const strasse = (fd.get("strasse") || "").trim();
    const plz = (fd.get("plz") || "").trim();
    const ort = (fd.get("ort") || "").trim();
    const shirts = anzahl * C.shirt.preis;
    const total = shirts + (versand ? C.shirt.versand : 0);
    return {
      name: (fd.get("name") || "").trim(),
      email: (fd.get("email") || "").trim(),
      items, anzahl, art, zahlung, mitAdresse, strasse, plz, ort,
      lieferung: LIEFERUNG[art] || LIEFERUNG.abholung,
      adresse: mitAdresse ? [strasse, [plz, ort].filter(Boolean).join(" ")].filter(Boolean).join(", ") : "",
      bemerkung: (fd.get("bemerkung") || "").trim(),
      shirts, versand: versand ? C.shirt.versand : 0, total,
    };
  }

  const LIEFERUNG = {
    abholung: "Abholung vor Ort",
    ulm: `Lieferung in ${C.shirt.lieferGebiet || "Ulm"} (wir bringen's vorbei)`,
    versand: "Versand",
  };
  const ZAHLUNG = { paypal: "PayPal (Freunde & Familie)", ueberweisung: "Überweisung", bar: "Bar bei der Übergabe" };
  const bank = C.bank || {};
  const mitUeberweisung = !!(bank.inhaber && bank.iban);
  const ZAHLUNG_HINWEIS = {
    paypal: ["danach weiter zu PayPal", "Mit dem Absenden reservieren wir deine Shirts. Im nächsten Schritt bekommst du den PayPal-Link."],
    ueberweisung: ["danach bekommst du die Bankdaten", "Mit dem Absenden reservieren wir deine Shirts. Im nächsten Schritt bekommst du Bankdaten und QR-Code."],
    bar: ["bezahlt wird bei der Übergabe", "Mit dem Absenden reservieren wir deine Shirts. Bezahlt wird bar, wenn wir uns sehen."],
  };

  // Barzahlung nur bei Abholung oder Lieferung in Ulm – beim Versand ausgegraut
  function syncZahlung(o) {
    const barOk = o.art !== "versand";
    const bar = form.querySelector('input[name="zahlung"][value="bar"]');
    bar.disabled = !barOk;
    bar.closest(".radio").classList.toggle("is-disabled", !barOk);
    $("[data-bar-hint]").textContent = barOk ? `bei Abholung oder Lieferung in ${C.shirt.lieferGebiet || "Ulm"}` : "nicht beim Versand möglich";
    if (!barOk && o.zahlung === "bar") {
      form.querySelector('input[name="zahlung"][value="paypal"]').checked = true;
      o.zahlung = "paypal";
    }
    const [sub, note] = ZAHLUNG_HINWEIS[o.zahlung] || ZAHLUNG_HINWEIS.paypal;
    $("#submit-sub").textContent = sub;
    $("#submit-note").textContent = note;
  }

  const plzImGebiet = (plz) => (C.shirt.lieferPlz || []).includes(plz);

  const itemLabel = (it) => `${it.anzahl} × ${it.groesse || "?"}${singleColor ? "" : ", " + (it.farbe || "?")}`;
  const itemsShort = (o) => o.items.map((it) => `${it.anzahl}x ${it.groesse}${singleColor ? "" : " " + it.farbe}`).join(", ");

  function updateSummary() {
    const o = readOrder();
    $("#sum-lines").innerHTML = o.items
      .map((it) => {
        const label = it.groesse ? `${itemLabel(it)} Shirt` : `${it.anzahl} × Shirt <span class="text-muted">(Größe wählen)</span>`;
        return `<div class="summary-line"><span>${it.groesse ? esc(label) : label}</span><span>${fmtEur(it.anzahl * C.shirt.preis)}</span></div>`;
      })
      .join("");
    bind("sum-versand", fmtEur(o.versand));
    bind("sum-total", fmtEur(o.total));
    $("#sum-versand-row").hidden = !o.versand;
    $("#adresse-field").hidden = !o.mitAdresse;
    syncZahlung(o);
    ["#strasse", "#plz", "#ort"].forEach((id) => ($(id).required = o.mitAdresse));
    // Hinweis: Versand gewählt, aber Adresse liegt im Liefergebiet – bzw. Lieferung gewählt, PLZ außerhalb
    const hint = $("#plz-hint");
    const plzFertig = /^\d{5}$/.test(o.plz);
    const gebiet = esc(C.shirt.lieferGebiet || "Ulm");
    let hintHtml = "";
    if (o.art === "versand" && plzFertig && plzImGebiet(o.plz)) {
      hintHtml = `Die Adresse liegt in ${gebiet.replace(" &amp; ", " oder ")}, da bringen wir's dir kostenlos vorbei. <button type="button" class="link-button" data-lieferung="ulm">Lieferung wählen</button>`;
    } else if (o.art === "ulm" && plzFertig && !plzImGebiet(o.plz)) {
      hintHtml = `Vorbeibringen geht nur in ${gebiet}. <button type="button" class="link-button" data-lieferung="versand">Versand wählen</button>`;
    }
    // nur neu aufbauen, wenn sich etwas ändert – sonst geht ein Klick auf den Link verloren
    if (hint.dataset.html !== hintHtml) { hint.innerHTML = hintHtml; hint.dataset.html = hintHtml; }
    hint.hidden = !hintHtml;
    $$(".position", positions).forEach((row) => {
      const input = $('input[name="anzahl[]"]', row);
      input.max = maxFor(row);
    });
    $("#positionen-hidden").value = itemsShort(o);
  }

  function validate(o) {
    const problems = [];
    $$(".is-invalid", form).forEach((el) => el.classList.remove("is-invalid"));
    const mark = (el) => el && el.classList.add("is-invalid");
    if (!o.name) { problems.push("Bitte gib deinen Namen an."); mark($("#name")); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) { problems.push("Bitte gib eine gültige E-Mail-Adresse an."); mark($("#email")); }
    let missingSize = false, missingColor = false;
    o.items.forEach((it) => {
      if (!it.groesse) { missingSize = true; mark($('select[name="groesse[]"]', it.row)); }
      if (!singleColor && !it.farbe) { missingColor = true; mark($('select[name="farbe[]"]', it.row)); }
    });
    if (missingSize) problems.push(o.items.length > 1 ? "Bitte wähle für jede Position eine Größe." : "Bitte wähle eine Größe.");
    if (missingColor) problems.push("Bitte wähle für jede Position eine Farbe.");
    // Bestand: pro Größe nicht mehr als verfügbar
    const proGroesse = {};
    o.items.forEach((it) => { if (it.groesse) proGroesse[it.groesse] = (proGroesse[it.groesse] || 0) + it.anzahl; });
    Object.entries(proGroesse).forEach(([g, n]) => {
      const frei = avail(g);
      if (frei != null && n > frei) {
        problems.push(frei === 0 ? `Größe ${g} ist leider ausverkauft.` : `Von Größe ${g} sind nur noch ${frei} Stück da.`);
        o.items.filter((it) => it.groesse === g).forEach((it) => mark($('select[name="groesse[]"]', it.row)));
      }
    });
    if (o.mitAdresse) {
      if (o.strasse.length < 3) { problems.push("Bitte gib Straße und Hausnummer an."); mark($("#strasse")); }
      if (!/^\d{5}$/.test(o.plz)) { problems.push("Bitte gib eine gültige Postleitzahl an."); mark($("#plz")); }
      else if (o.art === "ulm" && !plzImGebiet(o.plz)) {
        problems.push(`Vorbeibringen geht nur in ${C.shirt.lieferGebiet || "Ulm"}. Bitte wähle Versand oder Abholung.`); mark($("#plz"));
      }
      if (o.ort.length < 2) { problems.push("Bitte gib den Ort an."); mark($("#ort")); }
    }
    if (!$("#einverstaendnis").checked) problems.push("Bitte bestätige den Hinweis zur Bestellung.");
    if (o.zahlung === "bar" && o.art === "versand") problems.push("Barzahlung geht nur bei Abholung oder Lieferung.");
    if (form.elements.website.value) problems.push("Spam-Schutz ausgelöst."); // Honeypot
    return problems;
  }

  const verwendungszweck = (o) => `${o.nummer ? o.nummer + " " : ""}Shirt ${itemsShort(o)} von ${o.name}`;

  function orderText(o) {
    return [
      `Neue Shirt-Bestellung beim ${C.stammtisch.name}`,
      ``,
      `Hinweis: Nachdem du deine Bestellung per E-Mail abgeschickt hast, kehre wieder zur Webseite zurück. Dort stehen die Zahlungsdaten.`,
      ``,
      `Name:       ${o.name}`,
      `E-Mail:     ${o.email}`,
      `Shirt:      ${C.shirt.name}`,
      ``,
      `Positionen:`,
      ...o.items.map((it) => `  - ${itemLabel(it)}`),
      `  = ${o.anzahl} Shirt${o.anzahl === 1 ? "" : "s"} gesamt`,
      ``,
      `Lieferung:  ${o.lieferung}`,
      o.adresse ? `Adresse:    ${o.adresse.replace(/\n/g, ", ")}` : null,
      o.bemerkung ? `Bemerkung:  ${o.bemerkung}` : null,
      ``,
      `Shirts:     ${fmtEur(o.shirts)}`,
      o.versand ? `Versand:    ${fmtEur(o.versand)}` : null,
      `GESAMT:     ${fmtEur(o.total)}`,
      ``,
      `Zahlung:    ${ZAHLUNG[o.zahlung] || ZAHLUNG.paypal}`,
      o.zahlung === "bar" ? null : `Verwendungszweck: ${verwendungszweck(o)}`,
    ].filter((l) => l !== null).join("\n");
  }

  function paypalUrl(o) {
    const base = (C.paypalMe || "").replace(/\/+$/, "");
    return `${base}/${o.total.toFixed(2)}EUR`;
  }

  async function submitOrder(o) {
    const mode = C.orderMode;
    const payload = {
      name: o.name, email: o.email, shirt: C.shirt.name,
      positionen: o.items.map(({ groesse, farbe, anzahl }) => ({ groesse, farbe, anzahl })),
      positionenText: itemsShort(o), anzahl: o.anzahl,
      lieferung: o.lieferung, zahlung: ZAHLUNG[o.zahlung], adresse: o.adresse, bemerkung: o.bemerkung,
      shirts: o.shirts, versand: o.versand, gesamt: o.total,
      verwendungszweck: verwendungszweck(o), zeitpunkt: new Date().toISOString(),
    };
    if (mode === "webhook" && C.orderWebhook) {
      const res = await fetch(C.orderWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`Webhook antwortete mit ${res.status}`);
      return "webhook";
    }
    if (mode === "netlify") {
      const body = new URLSearchParams(new FormData(form));
      body.set("gesamt", o.total.toFixed(2));
      const res = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
      if (!res.ok) throw new Error(`Netlify antwortete mit ${res.status}`);
      return "netlify";
    }
    // Fallback: mailto
    const subject = `Shirt-Bestellung von ${o.name}: ${itemsShort(o)}`;
    window.location.href = `mailto:${encodeURIComponent(C.stammtisch.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(orderText(o))}`;
    return "mailto";
  }

  const versandLabel = (o) => o.lieferung;

  /* ---------- Überweisung: GiroCode (EPC-QR) ---------- */
  // Verwendungszweck nur mit Zeichen, die jede Bank im SEPA-Verkehr annimmt
  const sepaText = (s) => s
    .replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 /\-?:().,'+]/g, " ").replace(/\s+/g, " ").trim();
  const bankZweck = (o) => sepaText(`${o.nummer ? o.nummer + " " : ""}Shirt ${itemsShort(o)} ${o.name}`).slice(0, 140);
  const girocodeText = (o) => ["BCD", "002", "1", "SCT", (bank.bic || "").replace(/\s/g, ""), bank.inhaber.slice(0, 70),
    bank.iban.replace(/\s/g, ""), "EUR" + o.total.toFixed(2), "", "", bankZweck(o)].join("\n");

  let qrLib;
  function loadQr() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    if (!qrLib) {
      const main = $('script[src*="js/main.js"]');
      const src = (main ? main.getAttribute("src") : "/js/main.js").replace("main.js", "vendor/qrcode.js");
      qrLib = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = () => resolve(window.qrcode);
        s.onerror = () => { qrLib = null; reject(new Error("QR-Code konnte nicht geladen werden")); };
        document.head.appendChild(s);
      });
    }
    return qrLib;
  }

  async function renderGirocode(o) {
    const box = $("#girocode");
    box.innerHTML = "";
    try {
      const qrcode = await loadQr();
      qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
      const qr = qrcode(0, "M");
      qr.addData(girocodeText(o), "Byte");
      qr.make();
      const n = qr.getModuleCount(), q = 4;
      let d = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
      box.innerHTML = `<svg viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" shape-rendering="crispEdges" aria-hidden="true"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
      box.closest(".bank-qr").hidden = false;
    } catch (err) {
      console.warn(err);
      box.closest(".bank-qr").hidden = true; // Bankdaten stehen trotzdem da
    }
  }

  function showSuccess(o, mode) {
    bind("success-name", o.name.split(" ")[0] || "du");
    bind("success-total", fmtEur(o.total));
    $("#success-summary").innerHTML = [
      o.nummer ? ["Bestellnummer", o.nummer] : null,
      ...o.items.map((it, i) => [i === 0 ? "Shirts" : "", itemLabel(it)]),
      ["Übergabe", versandLabel(o)],
      ["Zahlung", ZAHLUNG[o.zahlung] || ZAHLUNG.paypal],
      o.adresse ? ["Adresse", o.adresse.replace(/\n/g, ", ")] : null,
      ["Gesamt", `<strong>${fmtEur(o.total)}</strong>`],
    ].filter(Boolean).map(([k, v]) => `<div><span>${esc(k)}</span><span>${k === "Gesamt" ? v : esc(v)}</span></div>`).join("");
    $("#paypal-link").href = paypalUrl(o);
    $("#verwendungszweck").textContent = verwendungszweck(o);
    $$("[data-pay]", success).forEach((el) => (el.hidden = el.dataset.pay !== o.zahlung));
    $("#success-intro").textContent = o.zahlung === "bar"
      ? "Deine Bestellung ist bei uns eingegangen und die Shirts sind für dich reserviert. Bezahlt wird bar, wenn wir uns sehen."
      : "Deine Bestellung ist bei uns eingegangen und die Shirts sind für dich reserviert. Jetzt fehlt nur noch die Zahlung:";
    if (o.zahlung === "ueberweisung") {
      const set = (k, v) => ($(`[data-bank="${k}"]`).textContent = v);
      set("inhaber", bank.inhaber);
      set("iban", bank.iban);
      set("bic", bank.bic || "");
      set("zweck", bankZweck(o));
      renderGirocode(o);
    }
    $("#mailto-hint").hidden = mode !== "mailto";
    form.hidden = true;
    success.hidden = false;
    success.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lieferung]");
    if (!b) return;
    const r = form.querySelector(`input[name="lieferung"][value="${b.dataset.lieferung}"]`);
    if (r) { r.checked = true; updateSummary(); }
  });
  // Nach einer Korrektur: Markierung am Feld und alte Fehlermeldung ausblenden
  const clearError = (e) => {
    if (e.target.classList) e.target.classList.remove("is-invalid");
    if (e.target.name === "lieferung") $$("#plz", form).forEach((el) => el.classList.remove("is-invalid"));
    errBox.hidden = true;
  };
  form.addEventListener("input", (e) => { clearError(e); updateSummary(); });
  form.addEventListener("change", (e) => { clearError(e); updateSummary(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const o = readOrder();
    const problems = validate(o);
    if (problems.length) {
      errBox.innerHTML = problems.map((p) => `<div>${esc(p)}</div>`).join("");
      errBox.hidden = false;
      errBox.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    errBox.hidden = true;
    const btn = $("#submit-btn");
    const mainLabel = $(".button-main", btn);
    btn.disabled = true;
    const label = mainLabel.textContent;
    mainLabel.textContent = "Wird gesendet …";
    try {
      let mode = "supabase";
      try {
        if (!window.MalzkreisShop) throw new Error("Supabase-Anbindung fehlt");
        // Bestellung landet in der Liste (Supabase) und reserviert den Bestand – alles oder nichts
        const res = await window.MalzkreisShop.bestellungAnlegen({
          name: o.name, email: o.email, lieferung: o.art, zahlung: o.zahlung,
          strasse: o.strasse, plz: o.plz, ort: o.ort, bemerkung: o.bemerkung,
          positionen: o.items.map(({ groesse, anzahl }) => ({ groesse, anzahl })),
        });
        o.nummer = res.nummer;
        if (res.gesamt != null) { o.total = Number(res.gesamt); o.versand = Number(res.versand || 0); }
        if (res.bestand) setStock(res.bestand);
      } catch (err) {
        if (err.code === "P0001" || err.code === "22023") {
          // Angaben oder Bestand passen nicht – nichts wurde gespeichert
          await loadStock();
          errBox.textContent = err.code === "P0001" ? `${err.message}. Bitte passe deine Auswahl an.` : err.message;
          errBox.hidden = false;
          errBox.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        // Supabase nicht erreichbar: Bestellung wie früher per E-Mail, damit nichts verloren geht
        console.warn("Bestellung konnte nicht gespeichert werden, Rückfall auf E-Mail", err);
        mode = await submitOrder(o);
      }
      showSuccess(o, mode);
    } catch (err) {
      console.error(err);
      errBox.textContent = "Das hat leider nicht geklappt. Bitte versuch es noch einmal oder schreib uns direkt an " + C.stammtisch.email + ".";
      errBox.hidden = false;
    } finally {
      btn.disabled = false;
      mainLabel.textContent = label;
    }
  });

  success.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    const text = $(`[data-bank="${b.dataset.copy}"]`).textContent;
    try {
      await navigator.clipboard.writeText(b.dataset.copy === "iban" ? text.replace(/\s/g, "") : text);
      b.textContent = "Kopiert ✓";
      setTimeout(() => (b.textContent = "Kopieren"), 1800);
    } catch { /* Clipboard nicht verfügbar */ }
  });

  $("#copy-vz").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText($("#verwendungszweck").textContent);
      e.target.textContent = "Kopiert ✓";
      setTimeout(() => (e.target.textContent = "Kopieren"), 1800);
    } catch { /* Clipboard nicht verfügbar */ }
  });

  $("#order-again").addEventListener("click", () => {
    form.reset();
    positions.innerHTML = "";
    addPosition();
    success.hidden = true;
    form.hidden = false;
    updateSummary();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  applyConfig();
  if (!mitUeberweisung) {
    $('[data-zahlart="ueberweisung"]').remove();
    $("#zahlung-group").classList.remove("radio-group-3");
  }
  addPosition();
  loadStock();
})();
