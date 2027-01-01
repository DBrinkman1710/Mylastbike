// Geeft de bikefitters uit de Google Sheet aan de kaart (Cloudflare Pages Function, adres: /api/bikefitters).
//
// De sheet heeft een tabblad "Website" met de kolommen uit VELDEN. Alleen dat tabblad wordt gepubliceerd:
// Bestand > Delen > Publiceren op internet > tabblad "Website" > CSV. Zet de link die je krijgt in Cloudflare Pages:
//   Settings > Variables and Secrets > BIKEFITTERS_CSV
// of hieronder in CSV_ADRES. Zonder adres is de lijst leeg en toont de site dat we het netwerk nog opbouwen.
//
// Antwoord: { "status": "ok" | "leeg" | "storing", "bikefitters": [ { bedrijfsnaam, naam, ... } ] }
const CSV_ADRES = "";

const VELDEN = ["bedrijfsnaam", "naam", "straat", "postcode", "plaats", "telefoon", "email"];
const MAX_TEKENS = 1000000;
const BEWAAR = { ok: 300, leeg: 300, storing: 30 };   // seconden in de cache

export async function onRequestGet({ request, env, waitUntil }) {
  const cache = typeof caches === "undefined" ? null : caches.default;
  const sleutel = new URL("/api/bikefitters", request.url).href;   // zonder ?..., anders is de cache te omzeilen
  const bewaard = cache && await cache.match(sleutel);
  if (bewaard) return bewaard;

  const uit = await haalOp(((env && env.BIKEFITTERS_CSV) || CSV_ADRES).trim());
  const antwoord = new Response(JSON.stringify(uit), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=" + BEWAAR[uit.status],
      "X-Content-Type-Options": "nosniff"
    }
  });
  if (cache) waitUntil(cache.put(sleutel, antwoord.clone()));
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

// Alleen Google Docs. Google stuurt zelf door naar googleusercontent.com, elk ander adres weigeren we.
async function haalCsv(adres) {
  let url = new URL(adres);
  if (url.origin !== "https://docs.google.com") throw new Error("adres is niet van https://docs.google.com/");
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
    const goed = url.origin === "https://docs.google.com" ||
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
