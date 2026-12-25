// Ontvangt een aanvraag of inschrijving van het formulier (Cloudflare Pages Function, adres: /api/lead).
// 1. Zet hem in GetYippie.  2. Mailt hem volledig door, als melding en reservekopie.
// Lukt een van de twee, dan is de aanvraag binnen en krijgt de bezoeker een bevestiging.
//
// Instellen in Cloudflare Pages: Settings > Variables and Secrets
//   RESEND_API_KEY  (secret)  sleutel van resend.com. Zonder sleutel wordt er niet gemaild.
//   LEAD_MAIL_VAN   bijvoorbeeld: My Last Bike <site@mylastbike.com> (domein bevestigd in Resend)
//   LEAD_MAIL_NAAR  standaard info@mylastbike.com
const YIPPIE = "https://app.getyippie.com/api/v1/public/lead/my-last-bike";
const KOLOMMEN = ["Aanvragen", "Interesse"];

const antwoord = (status, ok) =>
  new Response(JSON.stringify({ ok }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const tekst = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const regel = v => v.replace(/[\r\n]+/g, " ");

export async function onRequestPost({ request, env }) {
  // alleen vanaf de eigen site
  const van = request.headers.get("Origin") || "";
  if (van !== new URL(request.url).origin) return antwoord(403, false);

  let d;
  try {
    const ruw = await request.text();
    if (ruw.length > 20000) return antwoord(413, false);
    d = JSON.parse(ruw);
  } catch (e) { return antwoord(400, false); }
  if (!d || typeof d !== "object") return antwoord(400, false);

  // lokveld: mensen zien het niet, spamrobots vullen het in. Doe alsof het gelukt is.
  if (tekst(d.website, 200)) return antwoord(200, true);

  const lead = {
    name: regel(tekst(d.name, 200)),
    email: regel(tekst(d.email, 254)),
    message: tekst(d.message, 8000) || null,
    stage: KOLOMMEN.includes(d.stage) ? d.stage : KOLOMMEN[0]
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email)) return antwoord(422, false);
  if (!lead.name) lead.name = lead.email;

  const [yippie, mail] = await Promise.all([naarYippie(lead), naarMail(lead, env)]);
  if (!yippie) console.error("Lead niet in Yippie", lead.stage);
  if (mail === false) console.error("Leadmail niet verstuurd", lead.stage);
  return yippie || mail ? antwoord(200, true) : antwoord(502, false);
}

async function naarYippie(lead) {
  try {
    const r = await fetch(YIPPIE, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(9000)
    });
    return r.ok;
  } catch (e) { return false; }
}

// true = verstuurd, false = mislukt, null = nog niet ingesteld
async function naarMail(lead, env) {
  if (!env.RESEND_API_KEY || !env.LEAD_MAIL_VAN) return null;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({
        from: env.LEAD_MAIL_VAN,
        to: [env.LEAD_MAIL_NAAR || "info@mylastbike.com"],
        reply_to: lead.email,
        subject: (lead.stage === "Aanvragen" ? "Nieuwe aanvraag: " : "Nieuwe inschrijving: ") + lead.name,
        text: ["Naam: " + lead.name, "Mail: " + lead.email, "Soort: " + lead.stage, "", lead.message || "(geen bericht)"].join("\n")
      }),
      signal: AbortSignal.timeout(9000)
    });
    return r.ok;
  } catch (e) { return false; }
}
