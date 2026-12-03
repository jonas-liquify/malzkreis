/* Ulmer Malzkreis – Zugriff auf Supabase (nur über die Funktionen malzkreis_*):
 * Shirt-Bestand (malzkreis_bestand, malzkreis_bestellen) und Restaurant-Umfrage. */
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

  window.MalzkreisUmfrage = {
    kategorien: (C.umfrage || {}).kategorien || [],
    ergebnisse: () => rpc("malzkreis_ergebnisse"),
    meine: (code, name) => rpc("malzkreis_meine", { p_code: code, p_name: name }),
    bewerten: (code, name, bewertungen) => rpc("malzkreis_bewerten", { p_code: code, p_name: name, p_bewertungen: bewertungen }),
  };
})();
