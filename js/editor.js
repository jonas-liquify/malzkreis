/* Ulmer Malzkreis: kleiner Text-Editor für Protokolle.
 *
 * Gespeichert wird weiter als einfacher Text (Markdown-Untermenge), damit alte Protokolle,
 * die Suche und „Für WhatsApp kopieren“ funktionieren:
 *   ## Überschrift      **fett**      *kursiv*
 *   - Punkt             1. Punkt      eingerückt mit 4 Leerzeichen je Ebene
 * Angezeigt und bearbeitet wird formatiert (contenteditable mit Werkzeugleiste).
 */
(function () {
  "use strict";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Text → HTML ---------- */
  function inline(txt) {
    return esc(txt)
      .replace(/\*\*(?=\S)([^*]*?\S)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?![*\w])/g, "$1<em>$2</em>");
  }
  const breite = (s) => s.replace(/\t/g, "    ").length;

  function mdZuHtml(md) {
    const zeilen = String(md || "").replace(/\r\n?/g, "\n").split("\n");
    let html = "";
    let absatz = [];
    const stapel = []; // offene Listen: { tag, einzug }
    const absatzZu = () => { if (absatz.length) { html += `<p>${absatz.join("<br>")}</p>`; absatz = []; } };
    const listenZu = (bis = 0) => { while (stapel.length > bis) { html += `</li></${stapel.pop().tag}>`; } };

    for (const roh of zeilen) {
      const m = roh.match(/^([ \t]*)([-*•]|\d+[.)])\s+(.*)$/);
      if (m) {
        absatzZu();
        const einzug = breite(m[1]);
        const tag = /^\d/.test(m[2]) ? "ol" : "ul";
        // passende Ebene finden: tiefer → neue Liste, flacher → Listen schließen
        while (stapel.length && einzug < stapel[stapel.length - 1].einzug) html += `</li></${stapel.pop().tag}>`;
        const oben = stapel[stapel.length - 1];
        if (!oben || einzug > oben.einzug) {
          html += `<${tag}><li>`;
          stapel.push({ tag, einzug });
        } else if (oben.tag !== tag) {
          html += `</li></${stapel.pop().tag}><${tag}><li>`;
          stapel.push({ tag, einzug });
        } else {
          html += "</li><li>";
        }
        html += inline(m[3]);
        continue;
      }
      if (!roh.trim()) { absatzZu(); listenZu(); continue; }
      const h = roh.match(/^\s*(#{1,3})\s+(.*)$/);
      if (h) { absatzZu(); listenZu(); html += `<h3>${inline(h[2])}</h3>`; continue; }
      // eingerückter Text unter einem Listenpunkt gehört noch zum Punkt
      if (stapel.length && /^\s+\S/.test(roh)) { html += "<br>" + inline(roh.trim()); continue; }
      listenZu();
      absatz.push(inline(roh.trim()));
    }
    absatzZu(); listenZu();
    return html;
  }

  /* ---------- HTML (Editor) → Text ---------- */
  const BLOCK = /^(P|DIV|H1|H2|H3|H4|H5|H6|UL|OL|LI|BLOCKQUOTE|PRE)$/;
  function inlineMd(node) {
    let out = "";
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) { out += n.nodeValue.replace(/ /g, " "); return; }
      if (n.nodeType !== 1) return;
      const t = n.tagName;
      if (t === "BR") { out += "\n"; return; }
      if (BLOCK.test(t)) return; // Blöcke behandelt blockMd
      const innen = inlineMd(n);
      const fett = t === "B" || t === "STRONG" || /font-weight:\s*(bold|[6-9]00)/.test(n.getAttribute("style") || "");
      const kursiv = t === "I" || t === "EM" || /font-style:\s*italic/.test(n.getAttribute("style") || "");
      let w = innen;
      if (w.trim()) {
        const [, vor, kern, nach] = w.match(/^(\s*)([\s\S]*?)(\s*)$/);
        w = kern;
        if (kursiv) w = `*${w}*`;
        if (fett) w = `**${w}**`;
        w = vor + w + nach;
      }
      out += w;
    });
    return out;
  }
  function blockMd(node, tiefe, zeilen) {
    let lose = null; // Inline-Inhalt direkt im Block (ohne <p>)
    const loseZu = () => {
      if (lose === null) return;
      lose.split("\n").forEach((z) => zeilen.push(z.replace(/\s+$/, "")));
      lose = null;
    };
    node.childNodes.forEach((n) => {
      if (n.nodeType === 1 && BLOCK.test(n.tagName)) {
        loseZu();
        const t = n.tagName;
        if (t === "UL" || t === "OL") {
          if (zeilen.length && zeilen[zeilen.length - 1] !== "" && tiefe === 0 && !/^\s*([-*]|\d+\.)\s/.test(zeilen[zeilen.length - 1])) zeilen.push("");
          let nr = 0;
          n.childNodes.forEach((li) => {
            if (li.nodeType !== 1) return;
            if (li.tagName === "UL" || li.tagName === "OL") { blockMd({ childNodes: [li] }, tiefe + 1, zeilen); return; }
            if (li.tagName !== "LI") return;
            nr++;
            const marke = t === "OL" ? `${nr}.` : "-";
            const unter = [];
            const text = inlineMd(li).replace(/\n+/g, " ").trim();
            zeilen.push(`${"    ".repeat(tiefe)}${marke} ${text}`);
            li.childNodes.forEach((k) => { if (k.nodeType === 1 && (k.tagName === "UL" || k.tagName === "OL")) blockMd({ childNodes: [k] }, tiefe + 1, unter); else if (k.nodeType === 1 && BLOCK.test(k.tagName)) { const t2 = inlineMd(k).trim(); if (t2) zeilen[zeilen.length - 1] += (zeilen[zeilen.length - 1].endsWith(" ") ? "" : " ") + t2; } });
            zeilen.push(...unter);
          });
          if (tiefe === 0) zeilen.push("");
          return;
        }
        if (/^H[1-6]$/.test(t)) {
          const text = inlineMd(n).replace(/\n+/g, " ").replace(/\*\*/g, "").trim();
          if (text) { if (zeilen.length && zeilen[zeilen.length - 1] !== "") zeilen.push(""); zeilen.push(`## ${text}`); }
          return;
        }
        // P / DIV / …: Inhalt kann selbst Blöcke enthalten
        const hatBlock = [...n.childNodes].some((k) => k.nodeType === 1 && BLOCK.test(k.tagName));
        if (hatBlock) { blockMd(n, tiefe, zeilen); return; }
        const text = inlineMd(n);
        text.split("\n").forEach((z) => zeilen.push(z.replace(/\s+$/, "")));
        if (t === "P") zeilen.push("");
        return;
      }
      if (n.nodeType === 3 || n.nodeType === 1) {
        const stueck = n.nodeType === 3 ? n.nodeValue.replace(/ /g, " ") : n.tagName === "BR" ? "\n" : inlineMd({ childNodes: [n] });
        lose = (lose || "") + stueck;
      }
    });
    loseZu();
  }
  function htmlZuMd(el) {
    const zeilen = [];
    blockMd(el, 0, zeilen);
    return zeilen.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  /* ---------- Text → WhatsApp ---------- */
  function mdZuWhatsapp(md) {
    return String(md || "").split("\n").map((z) => {
      const h = z.match(/^\s*#{1,3}\s+(.*)$/);
      if (h) return `*${h[1].replace(/\*\*/g, "")}*`;
      return z
        .replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?![*\w])/g, "$1_$2_")
        .replace(/\*\*(?=\S)([^*]*?\S)\*\*/g, "*$1*");
    }).join("\n");
  }

  /* ---------- Editor ---------- */
  const ICON = {
    h: '<span class="ed-h">H</span>',
    b: "<b>F</b>",
    i: "<i>K</i>",
    ul: '<svg viewBox="0 0 24 24"><circle cx="5" cy="7" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="5" cy="17" r="1.3"/><path d="M9.5 7h10M9.5 12h10M9.5 17h10"/></svg>',
    ol: '<svg viewBox="0 0 24 24"><path d="M4 5.5h1.5V10M4 10h3M4 14.5c0-1 2.8-1 2.8.4 0 1.2-2.8 2-2.8 3.1h3M10 7h10M10 12h10M10 17h10"/></svg>',
    rein: '<svg viewBox="0 0 24 24"><path d="M10 6h10M10 12h10M10 18h10M4 9l3 3-3 3"/></svg>',
    raus: '<svg viewBox="0 0 24 24"><path d="M10 6h10M10 12h10M10 18h10M7 9l-3 3 3 3"/></svg>',
  };
  const KNOEPFE = [
    ["h", "Überschrift"], ["b", "Fett"], ["i", "Kursiv"], ["ul", "Aufzählung"], ["ol", "Nummerierte Liste"], ["rein", "Einrücken"], ["raus", "Ausrücken"],
  ];

  // Feld für ein Formular: Werkzeugleiste + editierbare Fläche + verstecktes Textfeld mit dem Text
  function feldHtml({ id, name, wert, platzhalter }) {
    return `<div class="ed" data-ed>
        <div class="ed-leiste" role="toolbar" aria-label="Formatierung">${KNOEPFE.map(([k, t]) =>
          `<button type="button" class="ed-knopf" data-ed-cmd="${k}" aria-label="${t}" title="${t}">${ICON[k]}</button>`).join("")}</div>
        <div class="ed-flaeche" id="${esc(id)}" contenteditable="true" role="textbox" aria-multiline="true" data-ed-flaeche
          data-platzhalter="${esc(platzhalter || "")}">${mdZuHtml(wert) || "<p><br></p>"}</div>
        <textarea name="${esc(name)}" hidden>${esc(wert || "")}</textarea>
      </div>`;
  }

  function sync(ed) {
    const f = ed.querySelector("[data-ed-flaeche]");
    const md = htmlZuMd(f);
    ed.querySelector("textarea").value = md;
    f.classList.toggle("ist-leer", !md);
    return md;
  }

  function inListe() {
    const sel = getSelection();
    let n = sel && sel.anchorNode;
    while (n && n.nodeType !== 1) n = n.parentNode;
    return !!(n && n.closest && n.closest("li"));
  }
  function inUeberschrift() {
    const sel = getSelection();
    let n = sel && sel.anchorNode;
    while (n && n.nodeType !== 1) n = n.parentNode;
    return !!(n && n.closest && n.closest("h1,h2,h3,h4"));
  }

  function befehl(ed, cmd) {
    const f = ed.querySelector("[data-ed-flaeche]");
    if (document.activeElement !== f) f.focus();
    try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { /* älterer Browser */ }
    switch (cmd) {
      case "h": document.execCommand("formatBlock", false, inUeberschrift() ? "<p>" : "<h3>"); break;
      case "b": document.execCommand("bold"); break;
      case "i": document.execCommand("italic"); break;
      case "ul": document.execCommand("insertUnorderedList"); break;
      case "ol": document.execCommand("insertOrderedList"); break;
      case "rein": if (inListe()) document.execCommand("indent"); break;
      case "raus": if (inListe()) document.execCommand("outdent"); break;
    }
    sync(ed);
    zustand(ed);
    f.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function zustand(ed) {
    const an = (cmd) => { try { return document.queryCommandState(cmd); } catch (e) { return false; } };
    const s = { h: inUeberschrift(), b: an("bold"), i: an("italic"), ul: an("insertUnorderedList"), ol: an("insertOrderedList") };
    ed.querySelectorAll("[data-ed-cmd]").forEach((b) => {
      const k = b.dataset.edCmd;
      if (k in s) b.setAttribute("aria-pressed", String(!!s[k]));
      if (k === "rein" || k === "raus") b.disabled = !inListe();
    });
  }

  // Einmal für eine Wurzel anmelden; funktioniert auch für später neu gezeichnete Formulare
  function einbinden(root) {
    // Knöpfe dürfen den Fokus (und damit die Auswahl) nicht aus dem Textfeld nehmen
    root.addEventListener("pointerdown", (e) => { if (e.target.closest("[data-ed-cmd]")) e.preventDefault(); });
    root.addEventListener("mousedown", (e) => { if (e.target.closest("[data-ed-cmd]")) e.preventDefault(); });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ed-cmd]");
      if (!b) return;
      e.preventDefault();
      befehl(b.closest("[data-ed]"), b.dataset.edCmd);
    });
    // vor allen anderen input-Lauschern: verstecktes Textfeld aktuell halten
    root.addEventListener("input", (e) => {
      const ed = e.target.closest && e.target.closest("[data-ed]");
      if (ed && e.target.matches("[data-ed-flaeche]")) sync(ed);
    }, true);
    root.addEventListener("keydown", (e) => {
      const f = e.target.closest && e.target.closest("[data-ed-flaeche]");
      if (!f) return;
      const ed = f.closest("[data-ed]");
      // Tab rückt Listenpunkte ein und aus
      if (e.key === "Tab" && inListe()) { e.preventDefault(); befehl(ed, e.shiftKey ? "raus" : "rein"); return; }
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "b") { e.preventDefault(); befehl(ed, "b"); }
        if (k === "i") { e.preventDefault(); befehl(ed, "i"); }
      }
    });
    // Einfügen nur als Text (keine fremden Formate aus WhatsApp, Mail, Word …), Listen bleiben Listen
    root.addEventListener("paste", (e) => {
      const f = e.target.closest && e.target.closest("[data-ed-flaeche]");
      if (!f) return;
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData("text/plain") || "";
      const html = /^\s*([-*•]|\d+[.)])\s|^\s*#{1,3}\s|\*\*/m.test(text) ? mdZuHtml(text) : esc(text).replace(/\n/g, "<br>");
      document.execCommand("insertHTML", false, html);
      sync(f.closest("[data-ed]"));
    });
    document.addEventListener("selectionchange", () => {
      const a = document.activeElement;
      if (a && a.matches && a.matches("[data-ed-flaeche]")) zustand(a.closest("[data-ed]"));
    });
  }

  function initFelder(root) {
    root.querySelectorAll("[data-ed]").forEach((ed) => {
      const f = ed.querySelector("[data-ed-flaeche]");
      f.classList.toggle("ist-leer", !ed.querySelector("textarea").value.trim());
    });
  }

  window.MalzkreisEditor = { mdZuHtml, htmlZuMd, mdZuWhatsapp, feldHtml, einbinden, initFelder, sync };
})();
