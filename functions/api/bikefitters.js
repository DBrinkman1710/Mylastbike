// Geeft de bikefitters uit de Google Sheet aan de kaart (Cloudflare Pages Function, adres: /api/bikefitters).
//
// In de sheet staat een klein script (sheet/bikefitters.gs) dat alleen het tabblad "Website" doorgeeft, met de
// kolommen uit VELDEN. Het adres van dat script (https://script.google.com/macros/s/.../exec) staat in CSV_ADRES,
// of in Cloudflare Pages als BIKEFITTERS_CSV. Een als CSV gepubliceerd tabblad werkt ook, maar loopt minuten achter.
// Zonder adres is de lijst leeg en toont de site dat we het netwerk nog opbouwen.
//
// De knop "Synchroniseer nu" in de sheet roept /api/bikefitters?ververs=1 aan: dan lezen we de sheet meteen opnieuw.
//
// Antwoord: { "status": "ok" | "leeg" | "storing", "bikefitters": [ { bedrijfsnaam, naam, ... } ] }
const CSV_ADRES = "https://script.google.com/macros/s/AKfycby9w5iujIgHnGiPIiFhNiY_rjKKASMlMhoF8WEE4QaeJK3da9niL5sg2G03btxO30sP/exec";

const VELDEN = ["bedrijfsnaam", "naam", "straat", "postcode", "plaats", "telefoon", "email"];
const MAX_TEKENS = 1000000;
const BEWAAR = { ok: 60, leeg: 60, storing: 15 };     // seconden in de cache
const RUST = 3000;                                    // ververst iemand vaker, dan lezen we de sheet niet steeds opnieuw

export async function onRequestGet({ request, env, waitUntil }) {
  const cache = typeof caches === "undefined" ? null : caches.default;
  const url = new URL(request.url);
  const ververs = url.searchParams.get("ververs") === "1";
  const sleutel = new URL("/api/bikefitters", url).href;           // zonder ?..., anders is de cache te omzeilen
  const bewaard = cache && await cache.match(sleutel);
  const vers = bewaard && Date.now() - Number(bewaard.headers.get("X-Gelezen")) < RUST;
  if (bewaard && (!ververs || vers)) return bewaard;

  const uit = await haalOp(((env && env.BIKEFITTERS_CSV) || CSV_ADRES).trim());
  const antwoord = new Response(JSON.stringify(uit), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=" + BEWAAR[uit.status],
      "X-Content-Type-Options": "nosniff",
      "X-Gelezen": String(Date.now())
    }
  });
  // Mislukt het verversen, dan blijft de vorige lijst nog even staan
  if (cache && !(ververs && uit.status === "storing")) waitUntil(cache.put(sleutel, antwoord.clone()));
  return antwoord;
}

async function haalOp(adres) {
  if (!adres) return { status: "leeg", bikefitters: [] };
  try {
    const lijst = naarBikefitters(await haalCsv(adres));
    return { status: lijst.length ? "ok" : "leeg", bikefitters: lijst };
  } catch (e) {
    console.error("Bikefitters niet opgehaald:", e.message);
    return { status: "storing", bikefitters: [] };
  }
}

const BRONNEN = ["https://script.google.com", "https://docs.google.com"];

// Alleen Google. Google stuurt zelf door naar googleusercontent.com, elk ander adres weigeren we.
async function haalCsv(adres) {
  let url = new URL(adres);
  if (!BRONNEN.includes(url.origin)) throw new Error("adres is niet van Google Apps Script of Google Docs");
  const stop = AbortSignal.timeout(9000);
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url.href, { redirect: "manual", signal: stop });
    const door = r.status >= 300 && r.status < 400 && r.headers.get("Location");
    if (!door) {
      if (!r.ok) throw new Error("Google antwoordt met " + r.status);
      const csv = await r.text();
      if (csv.length > MAX_TEKENS) throw new Error("bestand is te groot");
      return csv;
    }
    url = new URL(door, url);
    const goed = BRONNEN.includes(url.origin) ||
      (url.protocol === "https:" && !url.port && url.hostname.endsWith(".googleusercontent.com"));
    if (!goed) throw new Error("onverwachte doorverwijzing");
  }
  throw new Error("te veel doorverwijzingen");
}

// CSV naar rijen. Velden tussen aanhalingstekens mogen komma's, regeleinden en "" bevatten.
export function leesCsv(csv) {
  const rijen = [];
  let rij = [], veld = "", binnen = false;
  const s = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (binnen) {
      if (c !== '"') veld += c;
      else if (s[i + 1] === '"') { veld += '"'; i++; }
      else binnen = false;
    }
    else if (c === '"') binnen = true;
    else if (c === ",") { rij.push(veld); veld = ""; }
    else if (c === "\n") { rij.push(veld); rijen.push(rij); rij = []; veld = ""; }
    else veld += c;
  }
  if (veld || rij.length) { rij.push(veld); rijen.push(rij); }
  return rijen.filter(r => r.some(v => v.trim()));
}

// Regeleinden en stuurtekens worden een spatie. Een foutmelding van Google Sheets (#N/A, #REF!) telt als leeg.
function schoon(v) {
  const t = (v || "").replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, " ").trim().slice(0, 200);
  return /^#[A-Z0-9/]+[!?]?$/.test(t) ? "" : t;
}

export function naarBikefitters(csv) {
  const rijen = leesCsv(csv);
  if (!rijen.length) return [];
  const koppen = rijen[0].map(k => schoon(k).toLowerCase());
  if (!koppen.includes("bedrijfsnaam") || !koppen.includes("postcode")) throw new Error("kolommen bedrijfsnaam en postcode ontbreken");

  const lijst = [];
  for (const rij of rijen.slice(1)) {
    const b = {};
    for (const v of VELDEN) b[v] = schoon(rij[koppen.indexOf(v)]);
    const pc = /^([1-9]\d{3}) ?([A-Z]{2})?$/.exec(b.postcode.toUpperCase());
    if (!b.bedrijfsnaam || !pc) continue;
    b.postcode = pc[1] + (pc[2] ? " " + pc[2] : "");
    lijst.push(b);
  }
  const weg = rijen.length - 1 - lijst.length;
  if (weg) console.warn("Bikefitters: " + weg + " rij(en) zonder bedrijfsnaam of geldige postcode overgeslagen");
  return lijst;
}
