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
    mitglieder: "11,5",
    bierverbrauch: "692 l",
    email: "jonas.schaeuffelens@icloud.com",  // Bestellmails & Kontakt
  },

  // --- PayPal -------------------------------------------------
  // PayPal.me-Link OHNE Betrag, z. B. "https://paypal.me/ulmermalzkreis"
  // Der Betrag wird automatisch angehängt (…/25EUR).
  paypalMe: "https://www.paypal.me/jonasfilms",

  // --- Shirt --------------------------------------------------
  shirt: {
    name: "Dear Barcelona – das Malzkreis-Shirt",
    preis: 35,                 // Euro pro Shirt
    versand: 0,                // Euro Versandpauschale; 0 = keine Versandoption im Formular (Übergabe wird persönlich geklärt)
    material: "Oversize-Schnitt, schwere Bio-Baumwolle, Siebdruck",
    groessen: ["S", "M", "L", "XL", "XXL"],
    farben: [
      // hex = Shirtfarbe, print = Druckfarbe (für die SVG-Vorschau).
      // Bei nur einer Farbe wird die Farbauswahl automatisch ausgeblendet.
      { name: "Creme", hex: "#ece3d0", print: "#1f1f1f" },
    ],
    // Echte Mockup-Fotos: einfach unter diesen Pfaden ablegen, die Seite tauscht die
    // SVG-Vorschau dann automatisch gegen die Fotos aus.
    fotos: { front: "assets/shirt-front-ulmer.jpg", back: "assets/shirt-back-spatz.jpg" },
    bestellschluss: "2026-11-15",   // Ende der Vorbestellphase, ISO-Datum; leer lassen für "offen"
    produktion: "November 2026",    // Wann die Shirts produziert werden (Text, frei formulierbar)
    lieferung: "rechtzeitig vor Weihnachten",   // Wann die Shirts voraussichtlich da sind (Text)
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
      status: "vorbestellung",
    },
  ],
  // Platzhalter-Karte "Nächstes Design" anzeigen, solange es nur wenige Produkte gibt
  platzhalterKarte: true,

  // --- Bestell-Übermittlung ----------------------------------
  // "mailto"  : öffnet das Mailprogramm des Bestellers mit fertiger Bestellmail (funktioniert überall, kein Setup)
  // "webhook" : schickt die Bestellung als JSON an orderWebhook (Make.com, n8n, Formspree, Zapier …)
  // "netlify" : nutzt Netlify Forms (nur wenn die Seite auf Netlify gehostet ist)
  orderMode: "mailto",
  orderWebhook: "",   // z. B. "https://hook.eu1.make.com/xxxxxxxx" oder "https://formspree.io/f/xxxx"

  // Restaurant-Umfrage (/bewerten/) und Durchschnitte im Restaurantführer.
  // Gespeichert in Supabase (Tabelle malzkreis_bewertungen). Der Schlüssel ist öffentlich gedacht:
  // Lesen/Schreiben geht nur über die Funktionen malzkreis_*, Abstimmen nur mit dem Code aus dem Gruppenlink.
  umfrage: {
    supabaseUrl: "https://cyzrgqudvdwnkqdhjafw.supabase.co",
    supabaseKey: "sb_publishable_ogxV530jNomHSP4nMHaL4A_IkcLiTIn",
    kategorien: [
      { key: "essen", label: "Essen" },
      { key: "bedienung", label: "Bedienung" },
      { key: "ambiente", label: "Ambiente" },
      { key: "preis", label: "Preis-Leistung", kurz: "Preis" },
    ],
  },
};
