/* Ulmer Malzkreis – Zugriff auf die Restaurant-Umfrage (Supabase, nur über die Funktionen malzkreis_*) */
(function () {
  "use strict";
  const U = (window.SHOP_CONFIG || {}).umfrage || {};

  async function rpc(fn, body) {
    if (!U.supabaseUrl || !U.supabaseKey) throw new Error("Umfrage ist nicht eingerichtet");
    const res = await fetch(`${U.supabaseUrl}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: U.supabaseKey, "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const err = new Error((data && data.message) || `Fehler ${res.status}`);
      err.code = data && data.code;
      throw err;
    }
    return data;
  }

  window.MalzkreisUmfrage = {
    kategorien: U.kategorien || [],
    ergebnisse: () => rpc("malzkreis_ergebnisse"),
    meine: (code, name) => rpc("malzkreis_meine", { p_code: code, p_name: name }),
    bewerten: (code, name, bewertungen) => rpc("malzkreis_bewerten", { p_code: code, p_name: name, p_bewertungen: bewertungen }),
  };
})();
