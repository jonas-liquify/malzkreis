/*
 * ============================================================
 *  ULMER MALZKREIS – KONFIGURATION (Startseite, Shop, Produktseite)
 *  Hier alle Texte, Preise, Größen, Produkte und Links anpassen.
 *  Die HTML- und JS-Dateien müssen dafür nicht angefasst werden.
 * ============================================================
 */
window.SHOP_CONFIG = {
  // --- Stammtisch -------------------------------------------
  stammtisch: {
    name: "Ulmer Malzkreis",
    ort: "Ulm",
    gruendung: 2024,
    mitglieder: "12,5",
    bierverbrauch: "692 l",
    email: "jonas.schaeuffelens@icloud.com",  // Bestellmails & Kontakt
  },

  // --- PayPal -------------------------------------------------
  // PayPal.me-Link OHNE Betrag, z. B. "https://paypal.me/ulmermalzkreis"
  // Der Betrag wird automatisch angehängt (…/25EUR).
  paypalMe: "https://www.paypal.me/jonasfilms",

  // --- Überweisung (GiroCode) ----------------------------------
  // Ohne Kontoinhaber oder IBAN wird „Überweisung“ im Formular ausgeblendet.
  // Der Kontoinhaber muss genau so heißen wie bei der Bank (Empfängerüberprüfung).
  bank: {
    inhaber: "Jonas Schäuffelen",
    iban: "DE67 1001 1001 2626 5629 59",
    bic: "NTSBDEB1XXX",
  },

  // --- Shirt --------------------------------------------------
  shirt: {
    name: "Dear Barcelona – das Malzkreis-Shirt",
    preis: 35,                 // Euro pro Shirt
    versand: 4.90,             // Euro Versandpauschale pro Bestellung; 0 = keine Versandoption im Formular
    // Lieferung „wir bringen's vorbei“ nur an diese Postleitzahlen (Ulm und Neu-Ulm)
    lieferPlz: ["89073", "89075", "89077", "89079", "89081", "89231", "89233"],
    lieferGebiet: "Ulm & Neu-Ulm",
    material: "Oversize-Schnitt, schwere Bio-Baumwolle, Siebdruck",
    groessen: ["XS", "S", "M", "L", "XL", "XXL"],
    farben: [
      // hex = Shirtfarbe, print = Druckfarbe (für die SVG-Vorschau).
      // Bei nur einer Farbe wird die Farbauswahl automatisch ausgeblendet.
      { name: "Creme", hex: "#ece3d0", print: "#1f1f1f" },
    ],
    // Echte Mockup-Fotos: einfach unter diesen Pfaden ablegen, die Seite tauscht die
    // SVG-Vorschau dann automatisch gegen die Fotos aus.
    fotos: { front: "assets/shirt-front-ulmer.jpg", back: "assets/shirt-back-spatz.jpg" },
    // Verkauf aus dem Bestand: Stückzahlen pro Größe stehen in Supabase (Tabelle malzkreis_bestand)
    // und werden bei jeder Bestellung automatisch reduziert. Siehe README → „Bestand“.
    verkauf: "Sofort lieferbar · solange der Vorrat reicht",
    bestellschluss: "",             // nur für Vorbestellungen: Ende der Vorbestellphase (ISO-Datum)
  },

  // --- Malzkreis Collection: Produkte im Shop ------------------
  // Jedes Produkt bekommt eine Karte auf der Startseite und unter /shop/.
  // Pfade relativ zur Website-Wurzel. Ohne "preis" wird der Preis aus "shirt" übernommen.
  // status: "vorbestellung" | "verfuegbar" | "ausverkauft" | "demnaechst"
  produkte: [
    {
      slug: "dear-barcelona",
      name: "Dear Barcelona",
      untertitel: "Oversize-Shirt in Creme, Druck in Schwarz",
      bild: "assets/shirt-back-spatz.jpg",
      bildHover: "assets/shirt-front-ulmer.jpg",
      url: "shop/dear-barcelona/",
      status: "verfuegbar",
    },
  ],
  // Platzhalter-Karte "Nächstes Design" anzeigen, solange es nur wenige Produkte gibt
  platzhalterKarte: true,

  // --- Bestell-Übermittlung ----------------------------------
  // "mailto"  : öffnet das Mailprogramm des Bestellers mit fertiger Bestellmail (funktioniert überall, kein Setup)
  // "webhook" : schickt die Bestellung als JSON an orderWebhook (Make.com, n8n, Formspree, Zapier …)
  // "netlify" : nutzt Netlify Forms (nur wenn die Seite auf Netlify gehostet ist)
  // --- Push-Nachrichten (Home-Bildschirm-App) ----------------
  // Öffentlicher VAPID-Schlüssel; der private liegt im Supabase Vault.
  push: { publicKey: "BAz93G-1bwvCrZOuumaLmxv6ReFzwRnEE_Et3H2ytlzZf0Y2jI8BW7zyxs9ST5leHabi3MY1X8n2_nQI1Ye_Xt8" },

  orderMode: "supabase", // Bestellungen landen in Supabase (malzkreis_bestellungen); nur im Notfall per E-Mail
  orderWebhook: "",   // z. B. "https://hook.eu1.make.com/xxxxxxxx" oder "https://formspree.io/f/xxxx"

  // Supabase (Projekt „peakaboo“): Shirt-Bestand und Restaurant-Umfrage.
  // Der Schlüssel ist öffentlich gedacht – Lesen/Schreiben geht nur über die Funktionen malzkreis_*.
  supabase: {
    url: "https://cyzrgqudvdwnkqdhjafw.supabase.co",
    key: "sb_publishable_ogxV530jNomHSP4nMHaL4A_IkcLiTIn",
  },

  // Restaurant-Umfrage (/bewerten/) und Durchschnitte im Restaurantführer (Tabelle malzkreis_bewertungen).
  // Abstimmen nur mit dem Code aus dem Gruppenlink.
  umfrage: {
    kategorien: [
      { key: "essen", label: "Essen" },
      { key: "bedienung", label: "Bedienung" },
      { key: "ambiente", label: "Ambiente" },
      { key: "preis", label: "Preis-Leistung", kurz: "Preis" },
    ],
  },
};
