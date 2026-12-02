/* Malzkreis Restaurantführer – hier tragt ihr eure Besuche ein.
 *
 * Ein Eintrag pro Restaurant (bei mehreren Besuchen: letzter Besuch und aktuelle Bewertung).
 * Pflicht sind name, datum und bewertung, alles andere ist optional.
 *
 *   {
 *     name: "Name des Restaurants",
 *     datum: "2025-03-14",                  // Tag des Besuchs, Format JJJJ-MM-TT
 *     bewertung: 4.5,                       // 1 bis 5, halbe Punkte erlaubt
 *     kueche: "Schwäbisch",                 // optional
 *     ort: "Fischerviertel",                // optional, z. B. Stadtteil
 *     notiz: "Die Kässpätzle waren legendär.", // optional, ein Satz vom Stammtisch
 *     link: "https://maps.app.goo.gl/…",    // optional, Website oder Google Maps
 *   },
 *
 * Solange die Liste leer ist, zeigt die Seite einen Hinweis „Die ersten Bewertungen sind in Arbeit“.
 */
window.MALZKREIS_RESTAURANTS = [
];
