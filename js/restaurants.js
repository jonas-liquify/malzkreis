/* Malzkreis Restaurantführer – hier tragt ihr eure Besuche ein.
 *
 * Ein Eintrag pro Stammtisch-Besuch. Pflicht sind id, name und datum, alles andere ist optional.
 * Die Bewertungen aus der Umfrage (/bewerten/) werden automatisch über die id zugeordnet.
 *
 *   {
 *     id: "name-des-restaurants",  // feste Kennung für die Umfrage: Kleinbuchstaben, Zahlen, Bindestriche – nie mehr ändern
 *     name: "Name des Restaurants",
 *     datum: "2025-03-14",        // Tag des Stammtischs, Format JJJJ-MM-TT
 *     bewertung: 4.5,             // optional, feste Gesamtnote 1–5 – gilt nur, solange es noch keine Umfrage-Stimmen gibt
 *     bier: 3,                    // optional: Bier, 1 bis 5
 *     website: "https://…",      // optional
 *     speisekarte: "https://…",  // optional
 *     adresse: "Straße 1, 89073 Ulm", // optional
 *     kueche: "Schwäbisch",       // optional
 *     ort: "Söflingen",           // optional, Stadtteil oder Ort
 *     notiz: "Ein Satz vom Stammtisch.", // optional
 *     maps: "https://…",          // optional, eigener Kartenlink
 *   },
 *
 * Quellen: Datum aus Ankündigungen und Protokollen der Stammtisch-Gruppe; Adresse, Website und Speisekarte
 * aus einer Web-Recherche (Dezember 2026). Ohne „maps“ wird der Kartenlink aus Name und Adresse gebaut.
 */
window.MALZKREIS_RESTAURANTS = [
  { id: "waschbaeren", name: "Zum Waschbären", datum: "2024-01-19", kueche: "Gastrokneipe", adresse: "Zinglerstraße 42, 89077 Ulm",
    website: "https://zum-waschbaeren.de/", speisekarte: "https://zum-waschbaeren.de/speisekarte/",
    notiz: "Hier hat alles angefangen: Gründungsabend mit Bierdeckel und Satzung." },
  { id: "cafe-ambiente", name: "Café Ambiente", datum: "2024-03-28", kueche: "Italienisches Café & Restaurant", ort: "Söflingen", adresse: "Gemeindeplatz 11, 89077 Ulm",
    website: "http://www.cafe-ambiente.eu/" },
  { id: "haberfelder", name: "Zum Haberfelder", datum: "2024-05-30", kueche: "Schwäbisch · Wirtshaus", adresse: "Neue Straße 56, 89073 Ulm" },
  { id: "biergarten-butzental", name: "Wirtshaus im Butzental", datum: "2024-07-25", kueche: "Schwäbisch · Biergarten", ort: "Butzental", adresse: "Butzental 1, 89081 Ulm",
    website: "https://wirtshaus-im-butzental.de/", speisekarte: "https://wirtshaus-im-butzental.de/wp-content/uploads/2026/08/Butzental-speisekarte-Sommer-2026.pdf" },
  { id: "del-tufo", name: "Del Tufo", datum: "2024-10-31", kueche: "Neapolitanische Pizza", adresse: "Bleichstraße 9, 89077 Ulm",
    website: "https://www.del-tufo.de/", notiz: "Fantastische Pizza und die Pläne für 2025 gleich mit." },
  { id: "wilder-mann", name: "Wilder Mann", datum: "2025-01-30", kueche: "Schwäbisch", ort: "Fischerviertel", adresse: "Fischergasse 2, 89073 Ulm",
    website: "https://www.wildermannulm.info/" },
  { id: "peppers", name: "Peppers", datum: "2025-03-27", kueche: "Mexikanisch", adresse: "Deinselsgasse 8, 89073 Ulm",
    website: "https://peppersulm.de/" },
  { id: "sripaka", name: "Sripaka", datum: "2025-04-24", kueche: "Südindisch & Tamilisch", ort: "Neu-Ulm", adresse: "Kasernstraße 24, 89231 Neu-Ulm",
    website: "https://sripaka.de/" },
  { id: "pflugbrauerei", name: "Pflugbrauerei Hörvelsingen", datum: "2025-07-31", kueche: "Brauereiwirtshaus", ort: "Hörvelsingen", adresse: "Wirtsgasse 7, 89129 Langenau",
    website: "https://www.pflugbrauerei.de/", speisekarte: "https://www.pflugbrauerei.de/?page_id=85",
    notiz: "Donnerstags gibt's hausgemachten Kartoffelsalat mit Leberkäs." },
  { id: "krone-soeflingen", name: "Brauerei-Gaststätte Krone", datum: "2025-08-28", kueche: "Schwäbisch · eigenes Bier", ort: "Söflingen", adresse: "Schlossergasse 31, 89077 Ulm",
    website: "https://kronenbier.de/", speisekarte: "https://kronenbier.de/gaststaette/speisekarte" },
  { id: "abyssinia", name: "Abyssinia", datum: "2025-09-25", kueche: "Äthiopisch & Eritreisch", adresse: "Kohlgasse 21, 89073 Ulm",
    website: "https://abyssinia-ulm.de/", speisekarte: "https://abyssinia-ulm.de/hauptspeisen" },
  { id: "portico", name: "Portico – RistoBar & Pizza", datum: "2025-10-30", kueche: "Pizza", adresse: "Kornhausplatz 3, 89073 Ulm",
    maps: "https://www.google.de/maps/place/Portico+-+RistoBar+%26+Pizza/@48.3998725,9.9942891,116m/data=!3m1!1e3!4m14!1m7!3m6!1s0x4799672439500bfb:0x57b6f652e352a647!2sPortico+-+RistoBar+%26+Pizza!8m2!3d48.3998359!4d9.9943556!16s%2Fg%2F11r4lrplbs!3m5!1s0x4799668f5197bba9:0x7348b5b395c72763!8m2!3d48.3997432!4d9.9943996!16s%2Fg%2F11vzfrqqy6",
    notiz: "Laut Stammtisch: Ulms beste Pizza." },
  { id: "marrakesch", name: "Marrakech Argana", datum: "2026-01-29", kueche: "Marokkanisch", adresse: "Olgastraße 91, 89073 Ulm",
    website: "https://marrakech-argana-ulm.de/" },
  { id: "krone-ulm", name: "Gaststätte Krone", datum: "2026-02-26", kueche: "Schwäbisch", ort: "Altstadt", adresse: "Kronengasse 4, 89073 Ulm",
    website: "https://krone-ulm.com/", speisekarte: "https://krone-ulm.com/wp-content/uploads/2025/03/250316_Krone-SpeisekartemitLogo_WEB.pdf" },
  { id: "barrel-house", name: "BarrelHouse", datum: "2026-03-26", kueche: "Steakhouse & BBQ", ort: "Neu-Ulm", adresse: "Wileystraße 4/1, 89231 Neu-Ulm",
    website: "https://www.barrel-house.de/" },
  { id: "schatten", name: "Zum Schatten", datum: "2026-04-30", kueche: "Schwäbisch", ort: "Söflingen", adresse: "Weihgasse 11, 89077 Ulm",
    website: "https://www.zum-schatten.de/", speisekarte: "https://www.zum-schatten.de/speisekarte" },
  { id: "suedtiroler-speckstuben", name: "Südtiroler Speckstube im Adler", datum: "2026-05-28", kueche: "Südtiroler", ort: "Holzheim", adresse: "Neuhauser Straße 4, 89291 Holzheim",
    website: "https://adler-holzheim.de/" },
  { id: "robos-waldblick", name: "Robo's Waldblick", datum: "2026-08-27", kueche: "Schwäbisch · Wild", ort: "Markbronn", adresse: "Am Krotenberg 3, 89134 Blaustein",
    website: "https://www.robos-waldblick.de/", speisekarte: "https://www.robos-waldblick.de/speisekarte" },
  { id: "gasthaus-schloessle", name: "Brauerei-Gasthaus Schlössle", datum: "2026-09-24", bewertung: 3.5, bier: 3, kueche: "Traditionswirtschaft mit Bierkultur", ort: "Offenhausen", adresse: "Schlößleweg 3, 89231 Neu-Ulm",
    website: "https://www.schloessle.com/", speisekarte: "https://schloessle.com/fileadmin/user_upload/Schloessle/Speisekarten/Speisekarte25-26.pdf" },
  { id: "kornhaeusle", name: "Crêperie Kornhäusle", datum: "2026-10-29", kueche: "Crêpes & Galettes", adresse: "Kornhausgasse 8, 89073 Ulm",
    website: "https://www.kornhaeusle.com/" },
  { id: "myha", name: "MyHa", datum: "2026-11-26", kueche: "Vietnamesisch", adresse: "Olgastraße 64, 89073 Ulm" },
];
