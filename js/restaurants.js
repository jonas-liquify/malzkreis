/* Malzkreis Restaurantführer – hier tragt ihr eure Besuche ein.
 *
 * Ein Eintrag pro Stammtisch-Besuch. Pflicht sind name und datum, alles andere ist optional.
 *
 *   {
 *     name: "Name des Restaurants",
 *     datum: "2025-03-14",        // Tag des Stammtischs, Format JJJJ-MM-TT
 *     bewertung: 4.5,             // Essen, 1 bis 5, halbe Punkte erlaubt – fehlt sie, steht „Bewertung folgt“
 *     bier: 3,                    // optional: Bier, 1 bis 5
 *     kueche: "Schwäbisch",       // optional
 *     ort: "Söflingen",           // optional, Stadtteil oder Ort
 *     notiz: "Ein Satz vom Stammtisch.", // optional
 *     link: "https://…",          // optional, Website oder Google Maps
 *   },
 *
 * Quelle der bisherigen Einträge: Ankündigungen und Protokolle aus der Stammtisch-Gruppe.
 */
window.MALZKREIS_RESTAURANTS = [
  { name: "Waschbären", datum: "2024-01-19", notiz: "Hier hat alles angefangen: Gründungsabend mit Bierdeckel und Satzung." },
  { name: "Café Ambiente", datum: "2024-03-28", kueche: "Café", ort: "Söflingen" },
  { name: "Biergarten im Butzental", datum: "2024-07-25", kueche: "Biergarten", ort: "Maienwald" },
  { name: "Del Tufo", datum: "2024-10-31", kueche: "Pizza", notiz: "Fantastische Pizza – und die Pläne für 2025 gleich mit." },
  { name: "Zum Wilden Mann", datum: "2025-01-30" },
  { name: "Peppers", datum: "2025-03-27" },
  { name: "Sripaka", datum: "2025-04-24", kueche: "Südindisch & Tamilisch", ort: "Neu-Ulm" },
  { name: "Krone", datum: "2025-08-28", ort: "Söflingen" },
  { name: "Abyssinia", datum: "2025-09-25", kueche: "Äthiopisch", ort: "Kohlgasse" },
  { name: "Portico", datum: "2025-10-30", kueche: "Pizza", notiz: "Laut Stammtisch: Ulms beste Pizza." },
  { name: "Marrakesch", datum: "2026-01-29", kueche: "Marokkanisch" },
  { name: "Krone", datum: "2026-02-26", ort: "Ulm" },
  { name: "Barrel House", datum: "2026-03-26", ort: "Neu-Ulm" },
  { name: "Schatten", datum: "2026-04-30", ort: "Söflingen" },
  { name: "Südtiroler Speckstuben", datum: "2026-05-28", kueche: "Südtiroler", ort: "Holzheim" },
  { name: "Robos Waldblick", datum: "2026-08-27" },
  { name: "Gasthaus Schlössle", datum: "2026-09-24", bewertung: 3.5, bier: 3, kueche: "Traditionslokal mit Bierkultur", ort: "Offenhausen" },
  { name: "Kornhäusle", datum: "2026-10-29" },
];
