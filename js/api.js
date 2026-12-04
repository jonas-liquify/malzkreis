/* Ulmer Malzkreis – Zugriff auf Supabase (nur über die Funktionen malzkreis_*):
 * Shirt-Bestand, Bestellungen, Restaurant-Umfrage, Tagesordnung & Protokolle. */
(function () {
  "use strict";
  const C = window.SHOP_CONFIG || {};
  const S = C.supabase || {};

  async function rpc(fn, body) {
    if (!S.url || !S.key) throw new Error("Supabase ist nicht eingerichtet");
    const res = await fetch(`${S.url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: S.key, "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const err = new Error((data && data.message) || `Fehler ${res.status}`);
      err.code = data && data.code;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // Bestand: [{groesse, verfuegbar}] – verfuegbar = null heißt „nicht gepflegt“ (bestellbar, ohne Zahl)
  window.MalzkreisShop = {
    bestand: () => rpc("malzkreis_bestand"),
    // Bestellung speichern + Bestand reservieren in einem Schritt → { nummer, gesamt, versand, bestand }
    bestellungAnlegen: (bestellung) => rpc("malzkreis_bestellung_anlegen", { p_bestellung: bestellung }),
  };

  // Interne Bestellübersicht (/bestellungen/) – jede Funktion prüft den Admin-Code
  window.MalzkreisAdmin = {
    daten: (code) => rpc("malzkreis_admin_daten", { p_code: code }),
    bestellung: (code, id, aenderung) => rpc("malzkreis_admin_bestellung", { p_code: code, p_id: id, p_aenderung: aenderung }),
    bestand: (code, groesse, bestand) => rpc("malzkreis_admin_bestand", { p_code: code, p_groesse: groesse, p_bestand: bestand }),
  };

  // Tagesordnung & Protokolle (/sitzungen/) – Mitglieder-Code wie bei der Umfrage
  window.MalzkreisSitzungen = {
    liste: (code) => rpc("malzkreis_sitzungen", { p_code: code }),
    speichern: (code, name, id, daten) => rpc("malzkreis_sitzung_speichern", { p_code: code, p_name: name, p_id: id, p_daten: daten }),
    loeschen: (code, id) => rpc("malzkreis_sitzung_loeschen", { p_code: code, p_id: id }),
    topSpeichern: (code, name, sitzung, id, titel, details) => rpc("malzkreis_top_speichern", { p_code: code, p_name: name, p_sitzung: sitzung, p_id: id, p_titel: titel, p_details: details }),
    topLoeschen: (code, id) => rpc("malzkreis_top_loeschen", { p_code: code, p_id: id }),
    sortieren: (code, sitzung, ids) => rpc("malzkreis_tops_sortieren", { p_code: code, p_sitzung: sitzung, p_ids: ids }),
    eintritte: (code) => rpc("malzkreis_eintritte", { p_code: code }),
    eintrittSetzen: (code, name, person, datum) => rpc("malzkreis_eintritt_setzen", { p_code: code, p_name: name, p_person: person, p_eintritt: datum || null }),
  };

  // Shop-Tab der App: Bestellungen & Bestand für Mitglieder (Gruppen-Code)
  window.MalzkreisMitgliedShop = {
    daten: (code) => rpc("malzkreis_shop_daten", { p_code: code }),
    bestellung: (code, name, id, aenderung) => rpc("malzkreis_shop_bestellung", { p_code: code, p_name: name, p_id: id, p_aenderung: aenderung }),
    bestand: (code, groesse, bestand) => rpc("malzkreis_shop_bestand", { p_code: code, p_groesse: groesse, p_bestand: bestand }),
  };

  // Termine & Kalender (/termine/)
  window.MalzkreisTermine = {
    kalender: (code) => rpc("malzkreis_kalender", { p_code: code }),
    speichern: (code, name, id, daten) => rpc("malzkreis_termin_speichern", { p_code: code, p_name: name, p_id: id, p_daten: daten }),
    loeschen: (code, id) => rpc("malzkreis_termin_loeschen", { p_code: code, p_id: id }),
  };

  // Push-Nachrichten der Home-Bildschirm-App
  window.MalzkreisPushApi = {
    abonnieren: (code, name, abo) => rpc("malzkreis_push_abonnieren", { p_code: code, p_name: name, p_abo: abo }),
    abbestellen: (code, endpoint) => rpc("malzkreis_push_abbestellen", { p_code: code, p_endpoint: endpoint }),
    test: (code, endpoint) => rpc("malzkreis_push_test", { p_code: code, p_endpoint: endpoint }),
  };

  window.MalzkreisUmfrage = {
    kategorien: (C.umfrage || {}).kategorien || [],
    ergebnisse: () => rpc("malzkreis_ergebnisse"),
    meine: (code, name) => rpc("malzkreis_meine", { p_code: code, p_name: name }),
    bewerten: (code, name, bewertungen) => rpc("malzkreis_bewerten", { p_code: code, p_name: name, p_bewertungen: bewertungen }),
  };
})();
