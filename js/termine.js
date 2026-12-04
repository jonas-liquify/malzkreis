/* Ulmer Malzkreis – Termine (/termine/, intern)
 * Kommende Stammtische und Termine, Termine anlegen/bearbeiten/löschen, Kalender abonnieren.
 */
(function () {
  "use strict";
  const root = document.querySelector("[data-termine]");
  const API = window.MalzkreisTermine;
  if (!root || !API) return;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* privat */ } },
  };

  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("code")) { store.set("malzkreis-code", hash.get("code").trim()); history.replaceState(null, "", location.pathname); }
  let code = store.get("malzkreis-code");
  let person = store.get("malzkreis-name");
  let daten = { termine: [], stammtische: [] };
  let bearbeiten = null; // id des Termins im Bearbeiten-Modus

  const login = $("[data-login]");
  const app = $("[data-app]");
  const status = $("[data-status]");
  const nameInput = $("#termin-name");
  const codeField = $("[data-code-field]");
  const codeInput = $("#termin-code");
  const loginError = $("[data-login-error]");

  function zeige(msg, fehler) {
    status.textContent = msg;
    status.classList.toggle("is-error", !!fehler);
    clearTimeout(zeige.t);
    if (msg && !fehler) zeige.t = setTimeout(() => (status.textContent = ""), 2500);
  }

  /* ---------- Datum ---------- */
  const isoHeute = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const dt = (iso) => new Date(iso + "T12:00:00");
  const fmt = (iso, o) => dt(iso).toLocaleDateString("de-DE", o);
  const uhr = (t) => (t ? t.slice(0, 5) + " Uhr" : "");
  function zeitraum(e) {
    if (e.bis) {
      const gleichesJahr = e.datum.slice(0, 4) === e.bis.slice(0, 4);
      return `${fmt(e.datum, { day: "numeric", month: "long", ...(gleichesJahr ? {} : { year: "numeric" }) })} – ${fmt(e.bis, { day: "numeric", month: "long", year: "numeric" })}`;
    }
    return fmt(e.datum, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
  function bisWann(e) {
    const tage = Math.round((dt(e.datum) - dt(isoHeute())) / 864e5);
    if (tage === 0) return "heute";
    if (tage === 1) return "morgen";
    if (tage > 1 && tage < 14) return `in ${tage} Tagen`;
    if (tage >= 14 && tage < 60) return `in ${Math.round(tage / 7)} Wochen`;
    return "";
  }

  /* ---------- Kalender abonnieren ---------- */
  // Kalender-Hinweis lässt sich wegklicken (oder verschwindet nach dem Abonnieren); kleiner Link holt ihn zurück
  const KAL_WEG = "malzkreis-kal-hinweis-weg";
  function kalenderHinweis(weg) {
    if (weg != null) store.set(KAL_WEG, weg ? "1" : "");
    const versteckt = !!store.get(KAL_WEG);
    $("[data-kal-karte]").hidden = versteckt;
    $("[data-kal-zeigen]").hidden = !versteckt;
  }
  kalenderHinweis();

  function kalenderLinks() {
    const https = `https://www.malzkreis.de/kalender/${encodeURIComponent(code)}.ics`;
    const webcal = https.replace(/^https:/, "webcal:");
    $("[data-kal-apple]").href = webcal;
    $("[data-kal-google]").href = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
    $("[data-kal-link]").dataset.url = https;
  }

  /* ---------- Laden ---------- */
  window.malzkreisAktualisieren = () => laden(); // Pull-to-Refresh in der App
  async function laden() {
    try {
      daten = await API.kalender(code);
      login.hidden = true;
      app.hidden = false;
      kalenderLinks();
      if (window.MalzkreisApp) { window.MalzkreisApp.manifestAktualisieren(); window.MalzkreisApp.karten(); }
      render();
    } catch (err) {
      if (err.code === "28000") {
        store.set("malzkreis-code", ""); code = "";
        app.hidden = true; login.hidden = false; codeField.hidden = false;
        loginError.textContent = "Der Code stimmt nicht. Du findest ihn im Link aus der Malzkreis-Gruppe.";
        loginError.hidden = false;
      } else {
        zeige("Laden hat nicht geklappt – bitte noch einmal versuchen.", true);
      }
    }
  }

  async function aktion(fn, erfolg) {
    try { await fn(); await laden(); if (erfolg) zeige(erfolg); }
    catch (err) { zeige(err.message || "Speichern hat nicht geklappt.", true); }
  }

  /* ---------- Darstellung ---------- */
  function formular(t, id) {
    t = t || {};
    return `<form class="termin-form" data-termin-form="${id ?? ""}">
        <div class="field termin-titel"><label>Was?</label><input type="text" name="titel" maxlength="120" required value="${esc(t.titel || "")}" placeholder="z. B. Ski-Wochenende"></div>
        <div class="field"><label>Datum</label><input type="date" name="datum" required value="${esc(t.datum || "")}"></div>
        <div class="field"><label>Bis <span class="optional">(optional)</span></label><input type="date" name="bis" value="${esc(t.bis || "")}"></div>
        <div class="field"><label>Uhrzeit <span class="optional">(optional)</span></label><input type="time" name="uhrzeit" value="${esc((t.uhrzeit || "").slice(0, 5))}"></div>
        <div class="field"><label>Ort <span class="optional">(optional)</span></label><input type="text" name="ort" maxlength="120" value="${esc(t.ort || "")}" placeholder="z. B. Pitztal"></div>
        <div class="field termin-beschreibung"><label>Infos <span class="optional">(optional)</span></label><textarea name="beschreibung" rows="2" maxlength="2000" placeholder="Treffpunkt, wer organisiert, was mitbringen …">${esc(t.beschreibung || "")}</textarea></div>
        <p class="form-error termin-fehler" data-termin-fehler hidden></p>
        <div class="rate-fuss termin-buttons">
          ${id ? `<button class="link-button sitz-danger" type="button" data-action="loeschen" data-id="${id}">Löschen</button>` : '<button class="link-button" type="button" data-action="schliessen">Abbrechen</button>'}
          <button class="button" type="submit">${id ? "Speichern" : "Eintragen"}</button>
        </div>
      </form>`;
  }

  function eintrag(e) {
    const d = dt(e.datum);
    const kalTag = `<div class="termin-kal" aria-hidden="true"><span>${fmt(e.datum, { month: "short" }).replace(".", "")}</span><b>${d.getDate()}</b><span>${fmt(e.datum, { weekday: "short" }).replace(".", "")}</span></div>`;
    if (e.art === "stammtisch") {
      const meta = [uhr(e.uhrzeit), e.ort, e.verantwortlich && `organisiert von ${e.verantwortlich}`].filter(Boolean).map(esc).join(" · ");
      const themen = e.tops.length ? `${e.tops.length} ${e.tops.length === 1 ? "Thema" : "Themen"} auf der Tagesordnung` : "Noch keine Themen";
      return `<li class="termin termin-stammtisch">${kalTag}<div class="termin-text">
          <p class="termin-art">Stammtisch${bisWann(e) ? ` · ${bisWann(e)}` : ""}</p>
          <h3 class="termin-titel-h">🍻 Malzkreis-Stammtisch</h3>
          <p class="termin-meta">${meta || "Ort und Uhrzeit folgen"}</p>
          <p class="termin-meta"><a href="../sitzungen/">${themen} →</a></p></div></li>`;
    }
    const meta = [zeitraum(e) !== fmt(e.datum, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) ? zeitraum(e) : null, uhr(e.uhrzeit) || (e.bis ? null : "ganztägig"), e.ort]
      .filter(Boolean).map(esc).join(" · ");
    return `<li class="termin">${kalTag}<div class="termin-text">
        <p class="termin-art">Termin${bisWann(e) ? ` · ${bisWann(e)}` : ""}</p>
        <h3 class="termin-titel-h">${esc(e.titel)}</h3>
        ${meta ? `<p class="termin-meta">${meta}</p>` : ""}
        ${e.beschreibung ? `<p class="termin-beschr">${esc(e.beschreibung)}</p>` : ""}
        ${e.von ? `<p class="termin-von">eingetragen von ${esc(e.von)}</p>` : ""}
      </div>
      <button class="link-button termin-edit" type="button" data-action="bearbeiten" data-id="${e.id}">Bearbeiten</button></li>`;
  }

  function render() {
    const heute = isoHeute();
    const alle = [
      ...daten.stammtische.map((s) => ({ ...s, art: "stammtisch" })),
      ...daten.termine.map((t) => ({ ...t, art: "termin" })),
    ].sort((a, b) => a.datum.localeCompare(b.datum) || (a.uhrzeit || "").localeCompare(b.uhrzeit || ""));
    const kommend = alle.filter((e) => (e.bis || e.datum) >= heute);
    const vergangen = alle.filter((e) => (e.bis || e.datum) < heute && e.art === "termin").reverse();

    $("[data-who]").innerHTML = `Angemeldet als <b>${esc(person)}</b> · <button class="link-button" type="button" data-action="abmelden">Abmelden</button>`;
    $("[data-kommend]").innerHTML = kommend.length ? kommend.map(eintrag).join("") : '<li class="sitz-leer">Gerade nichts geplant.</li>';
    $("[data-vergangen-box]").hidden = !vergangen.length;
    $("[data-vergangen]").innerHTML = vergangen.map(eintrag).join("");
  }

  /* ---------- Modal: Termin anlegen / bearbeiten ---------- */
  const tModal = $("[data-termin-modal]");
  const melde = (offen) => { if (window.parent !== window) window.parent.postMessage({ malzkreis: "modal", offen }, location.origin); };
  function oeffneTermin(t) {
    bearbeiten = t ? t.id : null;
    $("[data-termin-modal-label]").textContent = t ? `eingetragen von ${t.von || "–"}` : "Termine";
    $("[data-termin-modal-titel]").textContent = t ? "Termin bearbeiten" : "Neuer Termin";
    $("[data-termin-modal-form]").innerHTML = formular(t, t ? t.id : null);
    tModal.hidden = false;
    document.documentElement.classList.add("modal-offen");
    melde(true);
    requestAnimationFrame(() => { tModal.classList.add("is-offen"); if (!t) setTimeout(() => $("[data-termin-modal-form] [name=titel]").focus(), 280); });
  }
  function schliesseTermin() {
    tModal.classList.remove("is-offen");
    document.documentElement.classList.remove("modal-offen");
    melde(false);
    bearbeiten = null;
    setTimeout(() => (tModal.hidden = true), 260);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !tModal.hidden) schliesseTermin(); });
  // Plus oben in der App
  window.addEventListener("message", (e) => {
    if (e.origin === location.origin && e.data && e.data.malzkreis === "plus" && !app.hidden) oeffneTermin(null);
  });

  const leseFormular = (f) => ({ titel: f.titel.value, datum: f.datum.value, bis: f.bis.value, uhrzeit: f.uhrzeit.value, ort: f.ort.value, beschreibung: f.beschreibung.value });

  root.addEventListener("submit", (e) => {
    const f = e.target.closest("[data-termin-form]");
    if (!f) return;
    e.preventDefault();
    const id = f.dataset.terminForm ? Number(f.dataset.terminForm) : null;
    const d = leseFormular(f);
    const fehler = $("[data-termin-fehler]", f);
    if (!d.titel.trim() || !d.datum) { fehler.textContent = "Bitte mindestens „Was?“ und ein Datum angeben."; fehler.hidden = false; return; }
    const knopf = f.querySelector("button[type=submit]");
    knopf.disabled = true;
    API.speichern(code, person, id, d)
      .then(async () => { schliesseTermin(); await laden(); zeige(id ? "Termin gespeichert" : "Termin eingetragen – alle mit Push bekommen Bescheid"); })
      .catch((err) => { fehler.textContent = err.message || "Speichern hat nicht geklappt."; fehler.hidden = false; })
      .finally(() => (knopf.disabled = false));
  });

  root.addEventListener("click", async (e) => {
    if (e.target.closest("[data-kal-weg]")) return kalenderHinweis(true);
    if (e.target.closest("[data-kal-zeigen]")) return kalenderHinweis(false);
    if (e.target.closest("[data-kal-apple], [data-kal-google]")) setTimeout(() => kalenderHinweis(true), 600);
    const b = e.target.closest("[data-action], [data-kal-link]");
    if (!b) return;
    if (b.matches("[data-kal-link]")) {
      try { await navigator.clipboard.writeText(b.dataset.url); b.textContent = "Kopiert ✓"; setTimeout(() => (b.textContent = "Link kopieren"), 1800); }
      catch { window.prompt("Kalender-Link:", b.dataset.url); }
      return;
    }
    const id = Number(b.dataset.id);
    switch (b.dataset.action) {
      case "abmelden": store.set("malzkreis-code", ""); location.reload(); break;
      case "neu": oeffneTermin(null); break;
      case "bearbeiten": oeffneTermin(daten.termine.find((x) => x.id === id)); break;
      case "schliessen": schliesseTermin(); break;
      case "loeschen": {
        const t = daten.termine.find((x) => x.id === id);
        if (t && confirm(`„${t.titel}“ löschen?`)) { schliesseTermin(); aktion(() => API.loeschen(code, id), "Termin gelöscht"); }
        break;
      }
    }
  });

  /* ---------- Anmeldung ---------- */
  nameInput.value = person;
  codeField.hidden = !!code;
  codeInput.value = code;
  login.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    const n = nameInput.value.trim().replace(/\s+/g, " ");
    const c = (codeField.hidden ? code : codeInput.value).trim();
    if (!n) { loginError.textContent = "Bitte gib deinen Vornamen an."; loginError.hidden = false; return; }
    if (!c) { codeField.hidden = false; loginError.textContent = "Bitte gib den Code aus der Gruppe ein."; loginError.hidden = false; return; }
    person = n; code = c;
    store.set("malzkreis-name", n); store.set("malzkreis-code", c);
    await laden();
  });

  if (code && person) laden(); else login.hidden = false;
})();
