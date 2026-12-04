# Ulmer Malzkreis – Website & Malzkreis Collection

Website des Ulmer Malzkreis mit kleinem Shop für eigene Shirt-Designs.

| Seite | Datei | Inhalt |
|---|---|---|
| `/` | `index.html` | Startseite: Über uns, Was wir machen, Collection-Teaser, Kontakt |
| `/shop/` | `shop/index.html` | Malzkreis Collection: alle Produkte als Karten |
| `/shop/dear-barcelona/` | `shop/dear-barcelona/index.html` | Produktseite mit Bestellformular und PayPal-Link |
| `/restaurants/` | `restaurants/index.html` | Restaurantführer Ulm, Daten in `js/restaurants.js` |
| `/sommerfest/` | `sommerfest/index.html` | Sommerfest-Einladung, nicht verlinkt und nicht indiziert |
| `/app/` | `app/index.html` | Malzkreis-App für Mitglieder (Protokolle, Termine, Restaurants, Shop), nicht verlinkt und nicht indiziert |

Alles Interne läuft über die App. Die früheren Adressen `/sitzungen/`, `/termine/`, `/bewerten/` und `/bestellungen/`
leiten im Worker per 301 auf den passenden App-Tab weiter (`/app/#t=…`).

## Gestaltung

Angelehnt an konture.studio: warmes Creme mit Ulmer Schwarz als Akzent (wie der Druck auf dem Shirt), große ruhige Überschriften
mit schwarz hinterlegten Wörtern, Mono-Beschriftungen und sanfte Animationen.

| Was | Wo |
|---|---|
| Farben, Abstände, Radien | CSS-Variablen am Anfang von `css/style.css` |
| Schriften (selbst gehostet, OFL) | `assets/fonts/` – Instrument Sans, IBM Plex Mono, Unbounded (Wortmarke) |
| Animationen | `js/ui.js` – Wort-Einblendung (`data-split`), Scroll-Reveal (`.reveal`), Bild öffnet sich beim Scrollen (`data-scroll-reveal`), Parallax (`data-parallax`), Kreis-Cursor |

Schwarze Hinterlegung einzelner Wörter: `<mark>Wort</mark>`. Die Akzentfarbe steht in `css/style.css` unter `--accent`
(Fläche), `--on-accent` (Schrift darauf) und `--accent-on-dark` (Akzent auf dunklem Grund) – für eine andere Farbe nur diese ändern. Wer Animationen im Betriebssystem reduziert hat,
sieht alles statisch.

### Fotos auf der Startseite

| Datei | Einsatz |
|---|---|
| `assets/gruppenbild.webp` | Großes Bild oben |
| `assets/stammtisch-lagerfeuer.webp` | Karte „Stammtisch“ |
| `assets/sommerfest-garten.webp` | Karte „Feste feiern“ |
| `assets/sommerfest-bierpong.webp` | Kontaktkarte |
| `assets/og-malzkreis.jpg` | Vorschaubild beim Teilen der Startseite (1200×630) |

Übernommen von der Sommerfest-Seite. Austauschen: Datei mit gleichem Namen ersetzen.

## Anpassen

Alles Wichtige steht in **`js/config.js`**:

| Was | Wo |
|---|---|
| Produkte im Shop (Name, Bild, Link, Status) | `produkte` |
| Preis, Größen, Bestellschluss, Produktion des aktuellen Shirts | `shirt` |
| PayPal.me-Link | `paypalMe` |
| E-Mail für Bestellungen & Kontakt, Kennzahlen | `stammtisch` |
| Übermittlung der Bestellungen | `orderMode`, `orderWebhook` |

### Neues Produkt hinzufügen

1. Fotos nach `assets/` legen.
2. In `js/config.js` einen Eintrag unter `produkte` ergänzen (mit eigenem `preis`).
3. Für die Produktseite `shop/dear-barcelona/` als Vorlage nach `shop/<neuer-slug>/` kopieren.
   Bestellformular und Texte sind aktuell noch auf ein Shirt (`shirt` in der Config) zugeschnitten;
   bei mehreren gleichzeitig bestellbaren Produkten sollte die Bestelllogik auf Produkt-IDs umgestellt werden.

## Sommerfest-Seite (nur per Einladungslink)

`/sommerfest/` ist die Einladungsseite fürs Sommerfest – ohne Datum, Ort und Anmeldung, die stehen in der Einladung selbst.
Die Seite ist **nirgends verlinkt** und für Suchmaschinen gesperrt (`<meta name="robots" content="noindex, nofollow">`
und zusätzlich der Header `X-Robots-Tag` aus `src/worker.js`). Den Link `https://www.malzkreis.de/sommerfest/`
einfach in die Einladung schreiben. Vorschaubild beim Teilen: `assets/og-sommerfest.jpg`.

## Restaurantführer

`/restaurants/` listet alle Lokale, in denen der Malzkreis schon Stammtisch hatte – mit Datum und Bewertung von 1 bis 5
(halbe Punkte erlaubt, zusätzlich optional fürs Bier). Ohne Bewertung zeigt die Seite „Bewertung folgt“. Die Einträge stehen in **`js/restaurants.js`**, das Format ist dort oben beschrieben.
Sortierung nach Datum, Bewertung oder Name erledigt `js/guide.js`. Solange die Liste leer ist, zeigt die Seite einen Hinweis.

## Bestand & Lieferung (Shirt-Bestellung)

Die Shirts werden aus dem Bestand verkauft („Sofort lieferbar · solange der Vorrat reicht“).

- **Bestand pflegen:** Supabase-Projekt „peakaboo“ → Table Editor → Tabelle `malzkreis_bestand`, Spalte `bestand`
  = noch verfügbare Stück pro Größe. `0` = ausverkauft (Größe wird ausgegraut), leer = nicht gepflegt (bestellbar, ohne Zahl).
- **Automatisch:** Jede abgeschickte Bestellung zieht die Stückzahlen sofort ab (Funktion `malzkreis_bestellung_anlegen`, atomar –
  es kann nie mehr verkauft werden als da ist). Jede Abbuchung steht in `malzkreis_bestand_log` (ohne Personendaten).
- **Nicht bezahlt?** Dann den Bestand in `malzkreis_bestand` von Hand wieder erhöhen.
- **Ist Supabase nicht erreichbar,** zeigt die Seite keinen Bestand an und nimmt Bestellungen trotzdem an.
- **Lieferung:** Abholung vor Ort (kostenlos), Lieferung in Ulm & Neu-Ulm (kostenlos, nur PLZ aus `shirt.lieferPlz`)
  oder Versand (`shirt.versand`, derzeit 4,90 €) – alles in `js/config.js`.

## Bezahlung

Im Bestellformular stehen drei Zahlungsarten zur Wahl:

- **PayPal** (Freunde & Familie) – Link mit Betrag aus `paypalMe` in `js/config.js`.
- **Überweisung** – nach dem Absenden erscheinen Bankdaten und ein GiroCode (EPC-QR), den Banking-Apps scannen; Empfänger, Betrag und Verwendungszweck sind ausgefüllt. Daten unter `bank` in `js/config.js`. Ohne `inhaber` wird die Option ausgeblendet. Der Inhaber muss so heißen wie bei der Bank (Empfängerüberprüfung). Der QR-Code wird im Browser erzeugt (`js/vendor/qrcode.js`, MIT, nur bei Bedarf geladen).
- **Bar bei Übergabe** – nur bei Abholung oder Lieferung in Ulm & Neu-Ulm; beim Versand ausgegraut. Die Datenbank prüft das ebenfalls.

Die Zahlungsart steht in der Bestellliste (`zahlung`) und im Shop-Tab der App.

## Restaurants bewerten (App-Tab „Restaurants“, `app/restaurants/`)

Mitglieder bewerten jedes Stammtisch-Lokal in vier Kategorien (Essen, Bedienung, Ambiente, Preis-Leistung, je 1–5).
Der öffentliche Restaurantführer zeigt automatisch die Durchschnitte – ohne Namen, Kommentare und Stimmenzahl
(die Anzahl sieht man nur in der App).

- **Nur wer dabei war:** Gibt es zum Lokal einen Stammtisch mit Anwesenheitsliste, können nur Anwesende (inkl. Gäste)
  bewerten – die App zeigt sonst „Nicht dabei“, `malzkreis_bewerten` lehnt ebenfalls ab.
- **Speicher:** Supabase-Projekt „peakaboo“, Tabelle `malzkreis_bewertungen`. Die Website kommt nur über drei Funktionen
  an die Daten: `malzkreis_bewerten` (mit Code), `malzkreis_meine` (mit Code, eigene Stimmen) und `malzkreis_ergebnisse`
  (öffentliche Durchschnitte). Direkter Tabellenzugriff ist gesperrt. Zugangsdaten stehen in `js/config.js` unter `supabase`.
- **Code ändern:** in Supabase `update public.malzkreis_config set value = '<neuer-code>' where key = 'code';`
- **Ein Name = eine Stimme pro Lokal.** Der Name kommt aus dem App-Profil.
- Neue Lokale brauchen in `js/restaurants.js` eine feste `id` – sie erscheinen dann automatisch in der Umfrage.

## Tagesordnung & Protokolle (App-Tab „Protokolle“, `app/protokolle/`)

- **Nächster Stammtisch** mit Datum, Ort und Verantwortlichen; jedes Mitglied kann Themen auf die Tagesordnung setzen, umsortieren, bearbeiten oder entfernen.
- **Protokoll** direkt auf der Seite schreiben (Anwesende + Freitext). Agenda und Protokoll lassen sich als Text für WhatsApp kopieren.
- **Archiv** aller Sitzungen seit Juli 2024 (aus dem WhatsApp-Chat importiert) mit Suche.
- **Lokal je Sitzung** (Auswahl aus `js/restaurants.js`): verlinkt Sitzung ↔ Restaurantführer ↔ Umfrage. Wer laut Protokoll anwesend war, sieht „Jetzt bewerten“ und bekommt eine Push-Erinnerung (einmal je Sitzung, nur wenn noch nicht bewertet, Sitzungen der letzten 14 Tage). Zuordnung über den Vornamen – die Namens-Chips im Protokoll-Editor sorgen für einheitliche Schreibweise.
- Direktlinks: `/app/#t=protokolle&h=d%3D2026-10-29` (Sitzung nach Datum), `/app/#t=restaurants&h=r%3D<lokal-id>`, `/restaurants/#<lokal-id>`.
- **Statistik** (eingeklappt): Anwesenheit je Person ab Eintrittsdatum (`malzkreis_eintritt`, auch volle Namen für die Anmeldung) und wer wann verantwortlich war.
- Daten in Supabase (`malzkreis_sitzungen`, `malzkreis_tops`), Zugriff nur über die Funktionen `malzkreis_sitzung*`/`malzkreis_top*`. Jede Änderung an einer Sitzung legt den alten Stand in `malzkreis_sitzungen_log` ab. Sitzungen lassen sich nur löschen, solange sie leer sind.

## Die App (`/app/`)

Nur für Mitglieder (Gruppen-Code). Einmal auf den eigenen Namen in der Mitgliederliste tippen, dann gilt das Profil überall
(Name = Protokollname, z. B. „Chris“ für Christoph Bueb).

- **Oben** Titel des Bereichs und Profil-Knopf (Name ändern, Push, Kalender-Abo, Installieren, Abmelden).
- **Unten** schwebende Tab-Leiste (Glas-Optik): Start · Protokolle · Termine · Restaurants · Shop.
- **Start**: nächster Stammtisch, noch zu bewertende Lokale (wo man laut Protokoll dabei war), Termine, Shop-Zahlen.
- Die Tabs laden die Bausteine `app/protokolle/`, `app/termine/`, `app/restaurants/` und `app/shop/` (reine App-Seiten ohne Website-Kopf, -Fuß und eigene Anmeldung). Direkt im Browser geöffnet, leiten sie in die App um. Links zwischen Bereichen wechseln den Tab; Deep-Links: `/app/#t=restaurants&h=r%3Dkornhaeusle`.
- **Shop-Tab** (`app/shop/`): alle Bestellungen und der Bestand für Mitglieder (`malzkreis_shop_*`, Mitglieder-Code); Änderungen werden mit Namen gespeichert (`geaendert_von`).
- Manifest startet in `/app/`. Push-Nachrichten öffnen den passenden Tab.

## Malzkreis-App (Home-Bildschirm), Termine & Push

Die App (`/app/`) ist eine installierbare Web-App (PWA): „Teilen → Zum Home-Bildschirm“ (iPhone) bzw. „App installieren“ (Android). Kein App Store nötig.

- **Manifest** kommt vom Worker (`/app.webmanifest?code=…`), die Start-Adresse enthält den Mitglieder-Code – auf dem iPhone hat die Home-Bildschirm-App einen eigenen Speicher, so ist man beim ersten Öffnen gleich angemeldet. Icons: `assets/app-icon-*.png`, `assets/apple-touch-icon.png`.
- **Service Worker** `/sw.js`: nur Push-Nachrichten, kein Offline-Cache.
- **Termine** (App-Tab, `app/termine/`): kommende Stammtische und Termine, vergangene Events, Termine anlegen/bearbeiten/löschen (`malzkreis_termine`).
- **Kalender-Abo**: `webcal://www.malzkreis.de/kalender/<Code>.ics` (Worker, `src/kalender.js`) – Stammtische (Standard 19 Uhr) und Termine, Zeitzone Europe/Berlin.
- **Push-Nachrichten** (iPhone ab iOS 16.4 nur aus der Home-Bildschirm-App): bei neuem Thema, erstem Protokoll, neuem Termin oder Stammtisch und am Vortag (pg_cron, täglich 9 Uhr UTC). Wer etwas einträgt, bekommt dazu selbst keine Nachricht.
  - Ablauf: Trigger legen Nachrichten in `malzkreis_push_queue` → pg_net ruft die Edge Function `malzkreis-push` auf → Versand per Web Push (VAPID + aes128gcm, eigene WebCrypto-Umsetzung) an `malzkreis_push_abos`; abgelaufene Abos werden entfernt.
  - Schlüssel liegen im Supabase Vault (`malzkreis_vapid_private`, `malzkreis_vapid_public`, `malzkreis_push_secret`); der öffentliche VAPID-Schlüssel steht zusätzlich in `js/config.js` (`push.publicKey`).

## Bestellungen

Bestellungen landen direkt in Supabase (Projekt „peakaboo“ → Table Editor → Tabelle **`malzkreis_bestellungen`**),
ein Mail-Fenster öffnet sich nicht mehr. Jede Bestellung bekommt eine Nummer (`MK-0001` …), die der Besteller
auch als PayPal-Hinweis angibt – so lassen sich Zahlungen zuordnen.

- Spalten zum Abhaken: `bezahlt`, `uebergeben`, `storniert`, dazu `notiz` für eigene Vermerke.
- Preis, Versand und Liefer-PLZ rechnet der Server selbst (Tabelle `malzkreis_config`: `shirt_preis`, `versand`, `liefer_plz`).
- Speichern und Bestand reservieren passieren in einem Schritt (Funktion `malzkreis_bestellung_anlegen`) – alles oder nichts.
- Storniert? Bestand in `malzkreis_bestand` von Hand wieder erhöhen.
- Ist Supabase nicht erreichbar, fällt die Seite auf die alte Bestellung per E-Mail an `stammtisch.email` zurück.

**Bestellübersicht:** im Shop-Tab der App – Kennzahlen, Bestand pro Größe (eingeklappt), Bestellungen filtern und suchen,
bezahlt/übergeben/storniert/Mitglied (EK) abhaken, Notizen. Stornieren gibt die Shirts automatisch in den Bestand zurück.
Einen CSV-Export gibt es nicht mehr in der Oberfläche – bei Bedarf direkt aus Supabase exportieren.

Nach dem Absenden bekommt der Besteller den PayPal-Link mit dem exakten Betrag sowie den Verwendungszweck
mit Bestellnummer zum Kopieren.

## Hosting: Cloudflare Workers unter www.malzkreis.de

Die Seite läuft als Cloudflare Worker mit Static Assets.

| Datei | Zweck |
|---|---|
| `wrangler.jsonc` | Worker-Konfiguration, Custom Domains `www.malzkreis.de` (Hauptadresse) und `malzkreis.de` |
| `src/worker.js` | Leitet `malzkreis.de` auf `www.malzkreis.de` um, setzt Sicherheits- und Cache-Header |
| `scripts/build.mjs` | Kopiert Startseite, Shop und Dateien nach `dist/` und setzt in allen Seiten den Cache-Buster (`?v=dev` → Commit-SHA) |

`wrangler deploy` baut automatisch vorher (`"build"` in `wrangler.jsonc`).

### Einmalige Einrichtung

1. **Domain in Cloudflare aufnehmen**: Im Cloudflare-Dashboard *Domain hinzufügen* → `malzkreis.de`,
   Free-Plan wählen. Cloudflare zeigt zwei Nameserver an.
2. **Nameserver beim Registrar umstellen** auf die beiden Cloudflare-Nameserver. Sobald die Zone
   in Cloudflare als *aktiv* angezeigt wird, kann es weitergehen (meist Minuten, selten bis 24 h).
   Vorhandene DNS-Einträge für `malzkreis.de` und `www` vorher löschen, sonst kann Cloudflare die
   Custom Domains nicht anlegen. E-Mail-Einträge (MX) bleiben stehen.
3. **Repo verbinden**: *Workers & Pages* → *Erstellen* → *Repository importieren* →
   `jonas-liquify/malzkreis`. Einstellungen:
   - Projektname: `malzkreis` (muss mit `name` in `wrangler.jsonc` übereinstimmen)
   - Build-Befehl: leer lassen
   - Deploy-Befehl: `npx wrangler deploy` (Standard)
   - Produktions-Branch: `main`
4. Der erste Build deployt den Worker und legt DNS-Einträge und SSL-Zertifikate für
   `malzkreis.de` und `www.malzkreis.de` automatisch an.

Ab dann deployt jeder Push auf `main` automatisch. Vor der DNS-Umstellung ist der Worker unter
`https://malzkreis.<account>.workers.dev` erreichbar.

### Lokal entwickeln

```bash
npm install
npm run dev      # Worker lokal unter http://localhost:8787
npm run check    # Probe-Deploy ohne Upload
```

### Übergang von GitHub Pages

Bis die Domain umgezogen ist, veröffentlicht `.github/workflows/pages.yml` die Seite weiterhin unter
https://jonas-liquify.github.io/malzkreis/. Sobald `www.malzkreis.de` läuft, kann der Workflow
gelöscht und GitHub Pages unter *Settings → Pages* deaktiviert werden.
