// Voorvertoning van mylastbike.com: aanklikken, opmerkingen plaatsen en teksten aanpassen.
// Dit bestand hoort niet bij de site zelf, start.py zet het erbij.
// Op je eigen computer komen de wijzigingen in voorvertoning/wijzigingen.json.
// Als artifact in Claude komen ze in de database van dat artifact, collectie "wijzigingen".
{
  const VERSIE = document.documentElement.dataset.versie || "";
  const LOKAAL = document.documentElement.dataset.opslag === "lokaal";
  const host = document.createElement("div");
  host.id = "vv-balk";
  const wortel = host.attachShadow({ mode: "open" });
  wortel.innerHTML = `
<style>
  :host{all:initial;position:fixed;inset:0;z-index:2147483000;pointer-events:none;font:400 16px/1.45 "Archivo",system-ui,sans-serif;color:#17181a;color-scheme:light}
  *{box-sizing:border-box;font-family:inherit}
  [hidden]{display:none!important}
  button{font:600 15px/1.2 "Archivo",system-ui,sans-serif;cursor:pointer;border:0;min-height:44px}
  button:focus-visible,textarea:focus-visible{outline:3px solid #3346c9;outline-offset:2px}
  .kader{position:fixed;border:2px solid #3346c9;border-radius:4px;background:rgb(51 70 201/.08)}
  .kader span{position:absolute;left:-2px;bottom:100%;padding:3px 8px;background:#3346c9;color:#fff;font-size:13px;font-weight:600;white-space:nowrap;border-radius:4px 4px 0 0}
  .kader.laag span{bottom:auto;top:0;border-radius:0 0 4px 0}
  .speld{position:fixed;display:grid;place-items:center;width:30px;min-height:30px;height:30px;padding:0;border-radius:50% 50% 50% 4px;background:#3346c9;color:#fff;font-size:13px;box-shadow:0 0 0 2px #fff;pointer-events:auto}
  .speld.tekst{background:#17181a}
  .onder{position:fixed;left:0;right:0;bottom:calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:center;gap:8px;padding-inline:8px}
  .hint{max-width:min(92vw,520px);padding:8px 14px;border-radius:12px;background:#17181a;color:#fff;font-size:14px;text-align:center;box-shadow:0 0 0 1px #55595e}
  .balk{display:flex;gap:2px;padding:4px;border-radius:999px;background:#17181a;box-shadow:0 0 0 1px #55595e,0 8px 28px rgb(0 0 0/.35);pointer-events:auto}
  .balk button{padding:0 16px;border-radius:999px;background:none;color:#d3d6d9}
  .balk button:hover{color:#fff}
  .balk button[aria-pressed=true]{background:#fff;color:#17181a}
  .balk .lijstknop{margin-left:4px;color:#fff;background:#3346c9}
  .vak{position:fixed;width:min(360px,calc(100vw - 24px));max-height:calc(100vh - 100px);overflow:auto;padding:16px;border-radius:16px;background:#fff;box-shadow:0 0 0 1px #dcddda,0 16px 48px rgb(0 0 0/.35);pointer-events:auto}
  .vak h2,.lijst h2{margin:0;font-size:17px;font-weight:600;line-height:1.3}
  .vak p{margin:4px 0 0;font-size:14px;color:#55595e;overflow-wrap:anywhere}
  textarea{display:block;width:100%;min-height:96px;margin-top:12px;padding:10px 12px;border:1px solid #8b8a85;border-radius:10px;background:#fff;color:#17181a;font:400 16px/1.4 "Archivo",system-ui,sans-serif;resize:vertical}
  .knoppen{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .vol{padding:0 20px;border-radius:999px;background:#3346c9;color:#fff}
  .licht{padding:0 14px;border-radius:999px;background:#f4f4f2;color:#17181a}
  .lijst{position:fixed;right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));width:min(420px,calc(100vw - 24px));max-height:min(70vh,640px);display:flex;flex-direction:column;border-radius:16px;background:#fff;box-shadow:0 0 0 1px #dcddda,0 16px 48px rgb(0 0 0/.35);pointer-events:auto;overflow:hidden}
  .kop{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 10px 10px 18px;border-bottom:1px solid #dcddda}
  .rijen{margin:0;padding:0;list-style:none;overflow:auto;overscroll-behavior:contain}
  .rijen li{padding:14px 18px;border-bottom:1px solid #dcddda}
  .rijen p{margin:0;overflow-wrap:anywhere;white-space:pre-line}
  .waar{font-size:13px;color:#55595e}
  .oud{color:#55595e;text-decoration:line-through}
  .acties{display:flex;gap:18px}
  .acties button{padding:0;background:none;color:#3346c9;min-height:36px}
  .leeg{padding:18px;margin:0;color:#55595e}
  .voet{padding:12px 18px;font-size:14px;color:#55595e}
  .voet b{color:#17181a}
  .voet button{margin-top:8px}
  @media(max-width:480px){.balk button{padding:0 11px;font-size:14px}.lijst{right:12px;left:12px;width:auto}}
</style>
<div class="kader" hidden><span></span></div>
<div class="spelden"></div>
<section class="vak" role="dialog" aria-labelledby="vt" hidden>
  <h2 id="vt"></h2><p class="uitleg"></p>
  <textarea id="vv_tekst" aria-labelledby="vt"></textarea>
  <div class="knoppen"><button class="vol" data-d="bewaar">Bewaren</button><button class="licht" data-d="annuleer">Annuleren</button><button class="licht" data-d="weg" hidden>Verwijderen</button></div>
</section>
<section class="lijst" aria-label="Jouw wijzigingen" hidden>
  <div class="kop"><h2>Jouw wijzigingen</h2><button class="licht" data-d="dicht">Sluiten</button></div>
  <ul class="rijen"></ul>
  <div class="voet"><span class="stand"></span><br><button class="licht" data-d="kopieer" hidden>Kopieer de lijst</button></div>
</section>
<div class="onder">
  <div class="hint" role="status" hidden></div>
  <div class="balk" role="group" aria-label="Voorvertoning">
    <button data-stand="bekijk" aria-pressed="true">Bekijken</button>
    <button data-stand="opmerking" aria-pressed="false">Opmerking</button>
    <button data-stand="tekst" aria-pressed="false">Tekst</button>
    <button class="lijstknop" data-d="lijst" aria-expanded="false">Lijst (0)</button>
  </div>
</div>`;
  document.body.appendChild(host);
  const $ = s => wortel.querySelector(s);
  const kader = $(".kader"), spelden = $(".spelden"), vak = $(".vak"), veld = $("textarea"), lijst = $(".lijst"), hint = $(".hint");

  let stand = "bekijk";       // bekijk, opmerking, tekst
  let doelNa = null;          // onderdeel waar de lijst naartoe sprong
  let onder = null;           // element onder de muis
  let actief = null;          // tekst die nu op de pagina zelf bewerkt wordt
  let open = null;            // wat er in het vak staat
  let db = null, dbStand = "laden";
  const items = new Map(), wacht = new Map();

  // ─── Elementen herkennen ───
  const BLOK = "h1,h2,h3,h4,p,li,dt,dd,legend,figcaption,a,button,label,th,td,strong,.c-naam,.c-omschrijving,label span,a span";
  const NIETTEKST = "input,textarea,img,svg,button,h1,h2,h3,h4,p,ul,dl,div,dt,dd,.c-naam";
  const REKENT = "[data-c],.c-verschil,#k_onderdelen,#form_status,.k-fout";   // de site vult deze zelf in
  function tekstBlok(el) {
    const b = el.closest(BLOK);
    return b && b.innerText && b.innerText.trim() && !b.querySelector(NIETTEKST) && !b.closest("svg") ? b : null;
  }
  const rekent = el => el.matches(REKENT) || !!el.closest(REKENT) || !!el.querySelector(REKENT);

  function zichtbaar(el) {
    let d = 1;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.visibility === "hidden" || s.display === "none") return false;
      d *= +s.opacity;
    }
    return d > .25;
  }
  function raak(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === host || el === document.documentElement || el === document.body) continue;
      if (!zichtbaar(el)) continue;
      if (el.closest(".st-live") && (el.matches(".st-steps,.st-labels,.st-lines,.st-lines *") )) continue;
      const s = el.closest("svg");
      const t = tekstBlok(el);
      if (t) return t;
      if (s) return s.closest(".st-bike,.c-fiets,.geo_fig") || s;
      if (el.matches("input")) return el.closest("label,.k-veld") || el;
      return el.closest(".c-optie") || el;
    }
    return null;
  }

  function pad(el) {
    const d = [];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (e.id) { d.unshift("#" + CSS.escape(e.id)); return d.join(" > "); }
      const zus = [...e.parentElement.children].filter(z => z.localName === e.localName);
      d.unshift(e.localName + (zus.length > 1 ? ":nth-of-type(" + (zus.indexOf(e) + 1) + ")" : ""));
    }
    return "body > " + d.join(" > ");
  }
  const vind = p => { try { return document.querySelector(p); } catch { return null; } };

  function naam(el) {
    if (el.matches("img")) return "Foto";
    if (el.matches(".st-bike,.c-fiets,.geo_fig")) return "Tekening";
    if (el.matches("h1,h2,h3,h4,legend")) return "Kop";
    if (el.matches(".btn,.c-knop,button,.nav_cta,.nav_cta *,.c-knop *")) return "Knop";
    if (el.matches("a,a span")) return "Link";
    if (el.matches(".c-optie")) return "Keuze";
    if (el.matches("input,textarea,.k-veld")) return "Invoerveld";
    if (tekstBlok(el) === el) return "Tekst";
    return "Vlak";
  }
  function sectie(el) {
    if (el.closest("header.nav")) return "Menu";
    if (el.closest("footer")) return "Voettekst";
    if (el.closest("#c_balk")) return "Prijsbalk onderin";
    const s = el.closest("section");
    if (!s) return "Pagina";
    if (s.id === "top") return "Opening en animatie";
    const k = s.querySelector("h2");
    return k ? k.textContent.trim().replace(/\s+/g, " ") : "Pagina";
  }
  const scene = el => {
    const s = el.closest(".st-live");
    if (!s) return null;
    return Math.round(Math.max(0, Math.min(1, -s.getBoundingClientRect().top / (s.offsetHeight - innerHeight))) * 1000) / 1000;
  };
  const kort = (t, n = 90) => { t = (t || "").trim().replace(/\s+/g, " "); return t.length > n ? t.slice(0, n - 1) + "…" : t; };

  // ─── Tekst lezen en terugzetten, zonder opmaak of links kwijt te raken ───
  function knopen(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), r = [];
    while (w.nextNode()) r.push(w.currentNode);
    return r;
  }
  const lees = el => knopen(el).map(n => n.data);
  function zet(el, delen, heel) {
    const k = knopen(el);
    if (k.length === delen.length) { k.forEach((n, i) => { if (n.data !== delen[i]) n.data = delen[i]; }); return; }
    el.textContent = "";
    heel.split("\n").forEach((r, i) => { if (i) el.append(document.createElement("br")); el.append(r); });
  }
  const variant = el => el.hasAttribute("data-mode-field") ? document.getElementById("stage").dataset.mode : "";
  function pasToe() {
    for (const d of items.values()) {
      if (d.type !== "tekst" || d.status !== "open") continue;
      const el = vind(d.pad);
      if (el && el !== actief?.el && open?.el !== el && variant(el) === (d.variant || "")) zet(el, d.delen, d.nieuw);
    }
  }
  function herstel(d) {
    const el = vind(d.pad);
    if (el && variant(el) === (d.variant || "")) zet(el, d.delenOud, d.oud);
  }

  // ─── Bewaren ───
  const KOPIE = "Je wijzigingen worden nu niet bewaard. Kopieer de lijst en plak hem in de chat.";
  async function schrijf(id) {
    const d = items.get(id);
    wacht.set(id, d || null);
    if (!db) { toon(); return; }
    try {
      const ref = db.doc("wijzigingen/" + id);
      if (d) await ref.set(d); else await ref.delete();
      if (wacht.get(id) === (d || null)) wacht.delete(id);
      dbStand = "ok";
    } catch { dbStand = "fout"; }
    toon();
  }
  function bewaar(d, id) {
    id = id || "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    items.set(id, d); pasToe(); schrijf(id);
  }
  function verwijder(id) {
    const d = items.get(id);
    if (!d) return;
    items.delete(id);
    if (d.type === "tekst") herstel(d);
    schrijf(id);
  }
  const basis = (el, type) => ({
    type, status: "open", pad: pad(el), sectie: sectie(el), element: naam(el), scene: scene(el),
    scherm: innerWidth + "x" + innerHeight, versie: VERSIE, gemaakt: new Date().toISOString()
  });
  const zoek = (el, type) => [...items].find(([, d]) => d.type === type && d.status === "open" && d.pad === pad(el) && (type !== "tekst" || (d.variant || "") === variant(el)));

  function bewaarTekst(el, delenOud, oud) {
    const nieuw = el.innerText.trim(), best = zoek(el, "tekst");
    const eerst = best ? best[1].oud : oud, eerstDelen = best ? best[1].delenOud : delenOud;
    if (nieuw === eerst) { if (best) verwijder(best[0]); else zet(el, delenOud, oud); return; }
    if (!nieuw) { zet(el, delenOud, oud); zeg("Een tekst kan niet leeg zijn. Wil je hem weg? Plaats dan een opmerking."); return; }
    bewaar({ ...basis(el, "tekst"), variant: variant(el), oud: eerst, nieuw, delenOud: eerstDelen, delen: lees(el) }, best && best[0]);
  }

  // ─── Direct op de pagina typen ───
  function begin(el) {
    actief = { el, delen: lees(el), oud: el.innerText.trim() };
    try { el.contentEditable = "plaintext-only"; } catch { el.contentEditable = "true"; }
    el.classList.add("vv-actief");
    el.focus({ preventScroll: true });
    zeg(matchMedia("(pointer:coarse)").matches ? "Typ je nieuwe tekst en tik ernaast om te bewaren." : "Typ je nieuwe tekst. Enter bewaart, Esc annuleert.");
  }
  function klaar(houd) {
    if (!actief) return;
    const a = actief; actief = null;
    a.el.removeAttribute("contenteditable");
    a.el.classList.remove("vv-actief");
    a.el.blur();
    uitleg();
    if (houd) bewaarTekst(a.el, a.delen, a.oud); else zet(a.el, a.delen, a.oud);
  }

  // ─── Het vak ───
  function toonVak(el, type, extra) {
    const best = zoek(el, type);
    open = { el, type, delen: lees(el), oud: (el.innerText || "").trim(), id: best && best[0] };
    $("#vt").textContent = type === "tekst" ? "Tekst op deze knop" : "Opmerking bij: " + naam(el).toLowerCase();
    $(".uitleg").textContent = extra || (type === "tekst" ? "" : kort(tekstBlok(el) === el ? el.innerText : el.alt || sectie(el)));
    veld.value = type === "tekst" ? open.oud : best ? best[1].opmerking : "";
    veld.placeholder = type === "tekst" ? "" : "Wat moet hier anders?";
    $('[data-d="weg"]').hidden = !best;
    vak.hidden = false; kader.hidden = true; zetLijst(false); zeg("");
    const r = el.getBoundingClientRect(), b = vak.offsetWidth, h = vak.offsetHeight, max = innerHeight - 84;
    const top = r.bottom + 10 + h < max ? r.bottom + 10 : r.top - h - 10 > 12 ? r.top - h - 10 : max - h;
    vak.style.top = Math.max(12, top) + "px";
    vak.style.left = Math.max(12, Math.min(innerWidth - b - 12, r.left)) + "px";
    veld.focus({ preventScroll: true });
  }
  function sluitVak(houd) {
    if (!open) return;
    const o = open; open = null; vak.hidden = true; uitleg();
    const t = veld.value.trim();
    if (o.type === "tekst") {
      if (houd && t) { zet(o.el, [t], t); bewaarTekst(o.el, o.delen, o.oud); } else zet(o.el, o.delen, o.oud);
    } else if (houd && t) {
      bewaar({ ...basis(o.el, "opmerking"), tekst: kort(o.el.innerText || o.el.alt || "", 300), opmerking: t }, o.id);
      zeg("Opmerking geplaatst. Klik iets anders aan, of ga terug naar Bekijken.");
    } else if (houd && o.id) verwijder(o.id);
  }
  veld.addEventListener("input", () => { if (open?.type === "tekst") zet(open.el, [veld.value], veld.value); });
  veld.addEventListener("keydown", e => {
    if (e.key === "Escape") sluitVak(false);
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey || open?.type === "tekst")) { e.preventDefault(); sluitVak(true); }
  });

  // ─── Klikken op de pagina opvangen ───
  const eigen = e => e.composedPath().includes(host);
  const vrij = e => stand === "bekijk" || eigen(e) || !!(e.target.closest && e.target.closest("#nav_toggle"));
  for (const s of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick", "submit", "auxclick"]) {
    addEventListener(s, e => {
      if (vrij(e)) return;
      const inActief = actief && actief.el.contains(e.target);
      e.stopImmediatePropagation();
      if (!inActief || s === "click" || s === "submit") if (s !== "pointerdown" && s !== "pointerup") e.preventDefault();
      if (s !== "click" || inActief) return;
      if (!e.detail && !e.clientX && !e.clientY) return;      // toets op een knop, geen klik
      doelNa = onder = null; plan();
      klaar(true); sluitVak(true);
      const el = raak(e.clientX, e.clientY);
      if (!el) return;
      if (stand === "opmerking") { toonVak(el, "opmerking"); return; }
      const t = tekstBlok(el);
      if (!t) toonVak(el, "opmerking", "Hier staat geen losse tekst. Schrijf op wat er anders moet.");
      else if (rekent(t)) toonVak(t, "opmerking", "Deze tekst berekent de site zelf. Schrijf op wat er anders moet.");
      else if (t.closest("button")) toonVak(t, "tekst");
      else begin(t);
    }, true);
  }
  addEventListener("keydown", e => {
    if (actief && e.composedPath().includes(actief.el)) {
      e.stopImmediatePropagation();
      if (e.key === "Escape") { e.preventDefault(); klaar(false); }
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); klaar(true); }
    }
  }, true);
  addEventListener("focusout", e => { if (actief && e.target === actief.el) setTimeout(() => { if (actief && document.activeElement !== actief.el) klaar(true); }, 0); }, true);
  addEventListener("pointermove", e => {
    if (e.pointerType === "touch" || (doelNa && eigen(e))) return;
    doelNa = null;
    onder = stand === "bekijk" || eigen(e) || actief || open ? null : raak(e.clientX, e.clientY);
    plan();
  }, { passive: true });
  for (const s of ["click", "focusin"]) host.addEventListener(s, e => e.stopPropagation());   // het menu van de site blijft open
  document.getElementById("stage")?.addEventListener("click", () => setTimeout(pasToe, 0));

  // ─── Kader en spelden tekenen ───
  let gepland = false;
  function plan() { if (!gepland) { gepland = true; requestAnimationFrame(teken); } }
  function teken() {
    gepland = false;
    const doel = onder && onder.isConnected ? onder : null;
    kader.hidden = !doel;
    if (doel) {
      const r = doel.getBoundingClientRect();
      const x = Math.max(2, r.left - 4), y = Math.max(2, r.top - 4);
      kader.style.cssText = `left:${x}px;top:${y}px;width:${Math.min(innerWidth - 2, r.right + 4) - x}px;height:${Math.min(innerHeight - 2, r.bottom + 4) - y}px`;
      kader.classList.toggle("laag", y < 30);
      kader.firstElementChild.textContent = naam(doel);
    }
    for (const s of spelden.children) {
      const el = vind(s.dataset.pad), r = el && el.getBoundingClientRect();
      const weg = !r || stand === "bekijk" || r.bottom < 0 || r.top > innerHeight || (!r.width && !r.height) || !zichtbaar(el);
      s.hidden = weg;
      if (!weg) { s.style.left = Math.max(4, Math.min(innerWidth - 36, r.right - 12)) + "px"; s.style.top = Math.max(4, r.top - 18) + "px"; }
    }
  }
  addEventListener("scroll", () => { onder = doelNa; plan(); }, { passive: true });
  addEventListener("resize", plan);

  // ─── Lijst ───
  const maak = (tag, klas, tekst) => { const e = document.createElement(tag); if (klas) e.className = klas; if (tekst != null) e.textContent = tekst; return e; };
  const openItems = () => [...items].filter(([, d]) => d.status === "open").sort((a, b) => String(a[1].gemaakt).localeCompare(String(b[1].gemaakt)));
  function toon() {
    const lst = openItems();
    $('[data-d="lijst"]').textContent = "Lijst (" + lst.length + ")";
    const ul = $(".rijen"); ul.textContent = ""; spelden.textContent = "";
    if (!lst.length) ul.append(maak("li", "leeg", "Nog niets. Kies Opmerking of Tekst en klik iets aan op de pagina."));
    lst.forEach(([id, d], i) => {
      const li = maak("li");
      li.append(maak("p", "waar", (i + 1) + ". " + d.sectie + ", " + String(d.element).toLowerCase() + (d.variant ? " (" + d.variant + ")" : "")));
      if (d.type === "tekst") li.append(maak("p", "oud", d.oud), maak("p", "", d.nieuw));
      else li.append(maak("p", "", d.opmerking));
      const a = maak("div", "acties"), b1 = maak("button", "", "Toon op de pagina"), b2 = maak("button", "", d.type === "tekst" ? "Terugzetten" : "Verwijderen");
      b1.onclick = () => gaNaar(d); b2.onclick = () => verwijder(id);
      a.append(b1, b2); li.append(a); ul.append(li);
      const s = maak("button", "speld" + (d.type === "tekst" ? " tekst" : ""), i + 1);
      s.dataset.pad = d.pad; s.setAttribute("aria-label", "Wijziging " + (i + 1)); s.onclick = () => zetLijst(true);
      spelden.append(s);
    });
    const st = $(".stand"); st.textContent = "";
    const kwijt = dbStand === "fout" || dbStand === "geen";
    if (kwijt) st.append(KOPIE);
    else if (wacht.size) st.append("Bezig met bewaren…");
    else st.append("Alles is bewaard. Klaar? Zeg ", maak("b", "", "verwerk"), LOKAAL ? " tegen Claude." : " in de chat.");
    $('[data-d="kopieer"]').hidden = !(kwijt && lst.length);
    if (kwijt && lst.length) zeg(KOPIE);
    plan();
  }
  function gaNaar(d) {
    const el = vind(d.pad);
    if (!el) { zeg("Dit onderdeel staat niet meer op de pagina."); return; }
    if (matchMedia("(max-width:700px)").matches) zetLijst(false);
    const s = el.closest(".st-live");
    if (stand === "bekijk") zetStand("opmerking");
    if (s && d.scene != null) scrollTo({ top: s.getBoundingClientRect().top + scrollY + d.scene * (s.offsetHeight - innerHeight) });
    else el.scrollIntoView({ block: "center" });
    onder = doelNa = el; plan();
  }
  function zetLijst(aan) { lijst.hidden = !aan; if (aan) zeg("");  $('[data-d="lijst"]').setAttribute("aria-expanded", String(aan)); }

  // ─── Balk ───
  function zeg(t) { hint.textContent = t; hint.hidden = !t; }
  function uitleg() {
    zeg({ bekijk: "", opmerking: "Klik iets aan en schrijf op wat er anders moet.", tekst: "Klik een tekst aan en pas hem direct aan." }[stand]);
  }
  function zetStand(s) {
    klaar(true); sluitVak(true);
    stand = s; onder = doelNa = null;
    wortel.querySelectorAll("[data-stand]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.stand === s)));
    document.documentElement.classList.toggle("vv-kies", s !== "bekijk");
    uitleg(); plan();
  }
  wortel.addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.stand) zetStand(b.dataset.stand);
    const d = b.dataset.d;
    if (d === "bewaar") sluitVak(true);
    if (d === "annuleer") sluitVak(false);
    if (d === "weg" && open) { const id = open.id; sluitVak(false); verwijder(id); }
    if (d === "lijst") zetLijst(lijst.hidden);
    if (d === "dicht") zetLijst(false);
    if (d === "kopieer") {
      const t = openItems().map(([, x], i) => `${i + 1}. [${x.sectie}, ${x.element}] ${x.type === "tekst" ? `"${x.oud}" wordt "${x.nieuw}"` : `bij "${x.tekst}": ${x.opmerking}`} (${x.pad})`).join("\n");
      try { await navigator.clipboard.writeText(t); zeg("Gekopieerd. Plak de lijst in de chat."); } catch { zeg("Kopiëren lukte niet."); }
    }
  });

  // ─── Opslag op je eigen computer, via start.py ───
  // Werkt hetzelfde als de database van een artifact. Past iemand een bestand van de site aan, dan laadt de pagina opnieuw.
  function lokaleOpslag() {
    const api = "/voorvertoning/api";
    const vraag = async (pad, opties) => {
      const r = await fetch(api + pad, { cache: "no-store", ...opties, headers: { "X-Voorvertoning": "1", "Content-Type": "application/json" } });
      if (!r.ok) throw new Error(r.status);
      return r.json();
    };
    return {
      doc: p => {
        const id = encodeURIComponent(p.split("/")[1]);
        return { set: d => vraag("/" + id, { method: "PUT", body: JSON.stringify(d) }), delete: () => vraag("/" + id, { method: "DELETE" }) };
      },
      collection: () => ({
        onSnapshot(volgende, fout) {
          let stempel = null, vorige = "", mis = 0;
          (async function kijk() {
            try {
              const a = await vraag("");
              if (stempel && a.stempel !== stempel && !actief && !open && !wacht.size) {
                try { sessionStorage.setItem("vv_stand", stand); } catch { /* dan niet */ }
                location.reload(); return;
              }
              if (!stempel) stempel = a.stempel;
              const nu = JSON.stringify(a.docs);
              if (mis > 2) for (const id of [...wacht.keys()]) schrijf(id);      // start.py draait weer
              if (nu !== vorige || mis > 2) { vorige = nu; dbStand = "ok"; volgende({ docs: Object.entries(a.docs).map(([id, d]) => ({ id, data: () => d })) }); }
              mis = 0;
            } catch { if (++mis === 3) fout(); }
            setTimeout(kijk, 1500);
          })();
        }
      })
    };
  }

  // ─── Verbinden met de opslag ───
  async function verbind() {
    const klok = setTimeout(() => { if (!db) { dbStand = "geen"; toon(); } }, 15000);
    try { db = LOKAAL ? lokaleOpslag() : window.claude?.use ? await window.claude.use("db") : null; } catch { db = null; }
    clearTimeout(klok);
    if (!db) { dbStand = "geen"; toon(); return; }
    dbStand = "ok";
    db.collection("wijzigingen").onSnapshot(snap => {
      const nu = new Map(snap.docs.map(x => [x.id, x.data()]));
      for (const [id, d] of [...items]) if (!nu.has(id) && !wacht.has(id)) { items.delete(id); if (d.type === "tekst" && d.status === "open") herstel(d); }
      for (const [id, d] of nu) if (!wacht.has(id)) items.set(id, d);
      pasToe(); toon();
    }, () => { dbStand = "fout"; toon(); });
    for (const id of [...wacht.keys()]) schrijf(id);
  }
  if (LOKAAL) try { const s = sessionStorage.getItem("vv_stand"); sessionStorage.removeItem("vv_stand"); if (s) zetStand(s); } catch { /* dan niet */ }
  toon();
  verbind();
}
