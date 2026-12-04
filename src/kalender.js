/**
 * Malzkreis – abonnierbarer Kalender (iCalendar/ICS) und Web-App-Manifest.
 * Daten kommen aus Supabase (Funktion malzkreis_kalender, geschützt mit dem Mitglieder-Code).
 */
const SUPABASE_URL = "https://cyzrgqudvdwnkqdhjafw.supabase.co";
const SUPABASE_KEY = "sb_publishable_ogxV530jNomHSP4nMHaL4A_IkcLiTIn"; // öffentlicher Schlüssel, wie im Browser
const SEITE = "https://www.malzkreis.de";
export const CODE_MUSTER = /^[A-Za-z0-9_-]{4,64}$/;

export async function kalenderDaten(code) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/malzkreis_kalender`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ p_code: code }),
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return res.json();
}

/* ---------- iCalendar ---------- */
const TZ = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Berlin",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE",
];

const text = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const tag = (iso) => iso.replace(/-/g, "");                       // 2027-01-28 → 20270128
const zeit = (hhmm) => (hhmm || "19:00").slice(0, 5).replace(":", "") + "00";
function plus(iso, hhmm, { tage = 0, stunden = 0 } = {}) {        // lokale Zeit rechnen, ohne Zeitzonen-Umrechnung
  const [y, m, d] = iso.split("-").map(Number);
  const [h, min] = (hhmm || "00:00").split(":").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + tage, h + stunden, min));
  const p = (n) => String(n).padStart(2, "0");
  return { datum: `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`, uhrzeit: `${p(t.getUTCHours())}:${p(t.getUTCMinutes())}` };
}

// Zeilen nach RFC 5545 auf 75 Byte falten
function falten(zeile) {
  const bytes = new TextEncoder().encode(zeile);
  if (bytes.length <= 75) return zeile;
  const teile = [];
  let aktuell = "", laenge = 0, grenze = 75;
  for (const ch of zeile) {
    const n = new TextEncoder().encode(ch).length;
    if (laenge + n > grenze) { teile.push(aktuell); aktuell = ""; laenge = 0; grenze = 74; }
    aktuell += ch; laenge += n;
  }
  teile.push(aktuell);
  return teile.join("\r\n ");
}

export function ics(daten, jetzt = new Date()) {
  const stamp = jetzt.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const zeilen = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ulmer Malzkreis//Termine//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Ulmer Malzkreis", "X-WR-CALDESC:Stammtische und Termine des Ulmer Malzkreis", "X-WR-TIMEZONE:Europe/Berlin",
    "REFRESH-INTERVAL;VALUE=DURATION:PT3H", "X-PUBLISHED-TTL:PT3H",
    ...TZ,
  ];

  for (const s of daten.stammtische || []) {
    const ende = plus(s.datum, s.uhrzeit, { stunden: 3 });
    const beschreibung = [
      s.verantwortlich ? `Verantwortlich: ${s.verantwortlich}` : null,
      s.tops && s.tops.length ? `Tagesordnung:\n${s.tops.map((t, i) => `${i + 1}. ${t}`).join("\n")}` : null,
      `${SEITE}/app/#t=protokolle`,
    ].filter(Boolean).join("\n\n");
    zeilen.push(
      "BEGIN:VEVENT", `UID:stammtisch-${s.id}@malzkreis.de`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Europe/Berlin:${tag(s.datum)}T${zeit(s.uhrzeit)}`,
      `DTEND;TZID=Europe/Berlin:${tag(ende.datum)}T${zeit(ende.uhrzeit)}`,
      `SUMMARY:${text("🍻 Malzkreis-Stammtisch")}`,
      s.ort ? `LOCATION:${text(s.ort)}` : null,
      `DESCRIPTION:${text(beschreibung)}`, `URL:${SEITE}/app/#t=protokolle`, "END:VEVENT",
    );
  }

  for (const t of daten.termine || []) {
    const beschreibung = [t.beschreibung, t.von ? `Eingetragen von ${t.von}` : null, `${SEITE}/app/#t=termine`].filter(Boolean).join("\n\n");
    let start, ende;
    if (!t.uhrzeit) {
      start = `DTSTART;VALUE=DATE:${tag(t.datum)}`;
      ende = `DTEND;VALUE=DATE:${tag(plus(t.bis || t.datum, "00:00", { tage: 1 }).datum)}`;
    } else {
      const e = t.bis ? { datum: t.bis, uhrzeit: t.uhrzeit } : plus(t.datum, t.uhrzeit, { stunden: 3 });
      start = `DTSTART;TZID=Europe/Berlin:${tag(t.datum)}T${zeit(t.uhrzeit)}`;
      ende = `DTEND;TZID=Europe/Berlin:${tag(e.datum)}T${zeit(e.uhrzeit)}`;
    }
    zeilen.push(
      "BEGIN:VEVENT", `UID:termin-${t.id}@malzkreis.de`, `DTSTAMP:${stamp}`, start, ende,
      `SUMMARY:${text(t.titel)}`, t.ort ? `LOCATION:${text(t.ort)}` : null,
      `DESCRIPTION:${text(beschreibung)}`, `URL:${SEITE}/app/#t=termine`, "END:VEVENT",
    );
  }

  zeilen.push("END:VCALENDAR");
  return zeilen.filter(Boolean).map(falten).join("\r\n") + "\r\n";
}

/* ---------- Web-App-Manifest ---------- */
// Der Mitglieder-Code steckt in der Start-Adresse: auf dem iPhone hat die Home-Bildschirm-App
// einen eigenen Speicher, so ist man beim ersten Öffnen trotzdem gleich drin.
export function manifest(code) {
  const start = code && CODE_MUSTER.test(code) ? `/app/#code=${code}` : "/app/";
  return {
    id: "/app/",
    name: "Ulmer Malzkreis",
    short_name: "Malzkreis",
    description: "Protokolle, Termine, Restaurants und Shop des Ulmer Malzkreis – nur für Mitglieder",
    lang: "de",
    start_url: start,
    scope: "/",
    display: "standalone",
    background_color: "#fcf7ed",
    theme_color: "#fcf7ed",
    icons: [
      { src: "/assets/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/app-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/assets/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Protokolle", url: "/app/#t=protokolle" },
      { name: "Termine", url: "/app/#t=termine" },
      { name: "Shop", url: "/app/#t=shop" },
    ],
  };
}
