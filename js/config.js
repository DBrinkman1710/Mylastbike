// ─────────────────────────────────────────────
// MY LAST BIKE: configurator en contactformulier
// Alle onderdelen, prijzen en teksten van de opties staan in data.js.
// ─────────────────────────────────────────────
(function () {
  "use strict";
  const D = window.SITE_DATA || {};
  const C = D.configurator;
  const MAIL = D.mailadres || "info@mylastbike.com";
  const BEWAAR = "mlb_opbouw";            // sleutel in localStorage
  const $ = function (id) { return document.getElementById(id); };

  // Tekst uit data.js veilig in HTML zetten
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  // ─── 1. Getallen in het Nederlands ───
  function getal(n, min, max) {
    return n.toLocaleString("nl-NL", { minimumFractionDigits: min, maximumFractionDigits: max });
  }
  const toon = {
    prijs: function (n) { return "€" + getal(Math.round(n), 0, 0); },
    gewicht: function (g) { return getal(g / 1000, 2, 2) + " kg"; },
    co2: function (kg) { return getal(kg, 0, 1) + " kg"; }
  };
  function verschilGewicht(g) {
    const a = Math.abs(g);
    return (a >= 1000 ? getal(a / 1000, 1, 2) + " kg" : a + " g") + (g < 0 ? " lichter" : " zwaarder");
  }
  function verschilCo2(kg) {
    return getal(Math.abs(kg), 1, 1) + " kg " + (kg < 0 ? "minder" : "meer") + " CO2";
  }

  // ─── 2. De gekozen opbouw ───
  const cats = (C && C.categorieen) || [];
  const heeftConfig = !!(cats.length && $("c_categorieen"));
  const standaard = { mode: "road" };
  cats.forEach(function (cat) {
    standaard[cat.id] = (cat.opties.find(function (o) { return o.standaard; }) || cat.opties[0]).id;
  });
  let keuze = Object.assign({}, standaard);
  let fiets = null;                       // het getekende model, als bike.js er is

  function optie(cat) {
    return cat.opties.find(function (o) { return o.id === keuze[cat.id]; }) || cat.opties[0];
  }
  function isGewijzigd() {
    return Object.keys(standaard).some(function (k) { return keuze[k] !== standaard[k]; });
  }
  // Alleen bekende waarden overnemen, data.js kan intussen veranderd zijn
  function geldig(bron) {
    const uit = Object.assign({}, standaard);
    if (!bron || typeof bron !== "object") return uit;
    if (bron.mode === "road" || bron.mode === "gravel") uit.mode = bron.mode;
    cats.forEach(function (cat) {
      if (cat.opties.some(function (o) { return o.id === bron[cat.id]; })) uit[cat.id] = bron[cat.id];
    });
    return uit;
  }
  function totalen() {
    const t = { prijs: Number(D.basis_prijs) || 0, gewicht: C.basis_gewicht_g, co2: C.basis_co2_kg };
    cats.forEach(function (cat) {
      const o = optie(cat);
      t.prijs += o.prijs_delta;
      t.gewicht += o.gewicht_delta_g;
      t.co2 += o.co2_delta_kg;
    });
    t.co2 = Math.round(t.co2 * 10) / 10;
    return t;
  }

  // ─── 3. Totalen tonen, met een korte teller ───
  const stil = window.matchMedia("(prefers-reduced-motion: reduce)");
  let inBeeld = null;                     // de getallen die nu op het scherm staan
  let frame = 0;
  let liveTimer = 0;

  function schrijf(t) {
    inBeeld = t;
    Object.keys(toon).forEach(function (k) {
      const tekst = toon[k](t[k]);
      document.querySelectorAll('[data-c="' + k + '"]').forEach(function (el) { el.textContent = tekst; });
    });
  }
  function telNaar(doel, direct) {
    cancelAnimationFrame(frame);
    if (direct || stil.matches || !inBeeld) { schrijf(doel); return; }
    const van = inBeeld;
    const begin = performance.now();
    (function stap(nu) {
      const p = Math.min(1, Math.max(0, (nu - begin) / 420));
      const e = 1 - Math.pow(1 - p, 3);
      if (p === 1) { schrijf(doel); return; }
      schrijf({
        prijs: van.prijs + (doel.prijs - van.prijs) * e,
        gewicht: van.gewicht + (doel.gewicht - van.gewicht) * e,
        co2: van.co2 + (doel.co2 - van.co2) * e
      });
      frame = requestAnimationFrame(stap);
    })(begin);
  }

  function werkBij(opties) {
    const direct = opties && opties.direct;
    const t = totalen();
    telNaar(t, direct);

    document.querySelectorAll('[data-c="keuze"]').forEach(function (el) {
      el.textContent = cats.map(function (cat) {
        return cat.id === "wielset" ? optie(cat).naam.toLowerCase() + " wielset" : optie(cat).naam;
      }).join(", ");
    });
    const lijst = $("k_onderdelen");
    if (lijst) {
      lijst.innerHTML = cats.map(function (cat) {
        return "<div><dt>" + esc(cat.naam) + "</dt><dd>" + esc(optie(cat).naam) + "</dd></div>";
      }).join("");
    }
    $("c_opnieuw").hidden = !isGewijzigd();

    // Radio's gelijk zetten met de keuze
    const m = $("c_mode_" + keuze.mode);
    if (m) m.checked = true;
    cats.forEach(function (cat) {
      const r = $("c_" + cat.id + "_" + keuze[cat.id]);
      if (r) r.checked = true;
    });

    tekenFiets();

    // Schermlezer: pas als het even rustig is, dus niet bij elke pijltoets
    clearTimeout(liveTimer);
    if (!direct) {
      liveTimer = setTimeout(function () {
        $("c_live").textContent = "Totaal vanaf " + toon.prijs(t.prijs) + " indicatief, gewicht " +
          toon.gewicht(t.gewicht) + " indicatief, CO2 " + toon.co2(t.co2) + " indicatief.";
      }, 900);
    }
  }

  // ─── 4. De fiets op het podium ───
  function tekenFiets() {
    if (fiets) {
      try {
        fiets.setMode(keuze.mode);
        cats.forEach(function (cat) { fiets.setOption(cat.id, keuze[cat.id]); });
      } catch (e) { /* het model mag de configurator nooit stoppen */ }
      return;
    }
    // Zonder model: de foto van dezelfde opzet
    const img = document.querySelector("#c_fiets img");
    const src = "img/" + keuze.mode + ".webp";
    if (img && img.getAttribute("src") !== src) {
      img.src = src;
      img.alt = "De fiets in " + keuze.mode + " opzet, zijaanzicht";
    }
  }
  function zetFiets() {
    const plek = $("c_fiets");
    if (!plek || !window.MLBBike) return;
    const foto = plek.innerHTML;
    try {
      plek.innerHTML = "";
      fiets = window.MLBBike.mount(plek, {
        mode: keuze.mode, assembled: true, label: "Getekend model van jouw opbouw"
      });
      plek.parentElement.classList.remove("is-foto");
    } catch (e) {
      fiets = null;
      plek.innerHTML = foto;
    }
  }

  // ─── 5. Keuzes opbouwen en bewaren ───
  function kaart(cat, o) {
    const id = "c_" + cat.id + "_" + o.id;
    const v = ["<b>" + (o.prijs_delta ? (o.prijs_delta < 0 ? "−" : "+") + toon.prijs(Math.abs(o.prijs_delta)) : "Inbegrepen") + "</b>"];
    if (o.gewicht_delta_g) v.push("<span>" + verschilGewicht(o.gewicht_delta_g) + "</span>");
    if (o.co2_delta_kg) v.push("<span>" + verschilCo2(o.co2_delta_kg) + "</span>");
    return '<label class="c-optie" for="' + id + '">' +
      '<input type="radio" id="' + id + '" name="c_' + cat.id + '" value="' + esc(o.id) + '"' +
        ' aria-labelledby="' + id + '_n" aria-describedby="' + id + "_o " + id + '_v">' +
      '<span class="c-vlak">' +
        '<span class="c-naam" id="' + id + '_n">' + esc(o.naam) + "</span>" +
        '<span class="c-omschrijving" id="' + id + '_o">' + esc(o.omschrijving) + "</span>" +
        '<span class="c-verschil" id="' + id + '_v">' + v.join(" ") + "</span>" +
      "</span></label>";
  }
  function bewaar() {
    try {
      if (isGewijzigd()) localStorage.setItem(BEWAAR, JSON.stringify(keuze));
      else localStorage.removeItem(BEWAAR);
    } catch (e) { /* geen opslag: dan niet */ }
  }
  function kies(veld, waarde) {
    keuze[veld] = waarde;
    bewaar();
    werkBij();
    if (veld === "mode") vulOpzet(true);
    zetVink(true);
  }

  function startConfigurator() {
    try { keuze = geldig(JSON.parse(localStorage.getItem(BEWAAR))); } catch (e) { /* standaard blijft staan */ }

    $("c_categorieen").innerHTML = cats.map(function (cat, i) {
      return '<fieldset class="c-groep"><legend>' + esc(cat.naam) + "</legend>" +
        (i === 0 ? '<p class="c-uitleg">Verschillen zijn ten opzichte van de basisopbouw.</p>' : "") +
        '<div class="c-opties">' + cat.opties.map(function (o) { return kaart(cat, o); }).join("") + "</div></fieldset>";
    }).join("");

    if (Array.isArray(C.toelichting) && C.toelichting.length) {
      $("c_vast_rij").innerHTML = C.toelichting.map(function (t) {
        return "<div><h4>" + esc(t.naam) + "</h4><p>" + esc(t.tekst) + "</p></div>";
      }).join("");
      $("c_vast").hidden = false;
    }

    $("c_keuzes").addEventListener("change", function (e) {
      if (e.target.type === "radio") kies(e.target.name.slice(2), e.target.value);
    });
    $("c_opnieuw").addEventListener("click", function () {
      keuze = Object.assign({}, standaard);
      bewaar();
      werkBij();
      zetVink(false);
      if (!opzetZelf) document.querySelectorAll('input[name="opzet"]').forEach(function (r) { r.checked = false; });
      $("c_mode_" + keuze.mode).focus({ preventScroll: true });   // de knop zelf verdwijnt
    });
    document.querySelectorAll("[data-c-aanvraag]").forEach(function (a) {
      a.addEventListener("click", function () {
        vinkZelf = false;                 // deze knop is een duidelijke keuze
        zetVink(true);
        vulOpzet(false);
      });
    });

    zetFiets();
    werkBij({ direct: true });
    startBalk();
  }

  // Balk onderin: alleen tijdens het kiezen, als het totaal uit beeld is.
  // De stand volgt steeds uit de posities zelf, dus ook na een sprong klopt hij.
  function startBalk() {
    const balk = $("c_balk"), keuzes = $("c_keuzes"), totaal = $("c_totaal"), prijs = $("prijs");
    if (!balk || !keuzes || !totaal) return;
    document.body.appendChild(balk);      // los van de sectie, zodat fixed altijd klopt
    let wacht = false;
    function zet() {
      wacht = false;
      const h = window.innerHeight;
      const t = totaal.getBoundingClientRect();
      const kiest = keuzes.getBoundingClientRect().top < h / 2;
      const totaalInBeeld = t.bottom > 56 && t.top < h;
      const voorbij = (prijs || $("contact")).getBoundingClientRect().top < h;
      balk.classList.toggle("is-zichtbaar", kiest && !totaalInBeeld && !voorbij);
    }
    function plan() { if (!wacht) { wacht = true; requestAnimationFrame(zet); } }
    window.addEventListener("scroll", plan, { passive: true });
    window.addEventListener("resize", plan);
    zet();
  }

  // ─── 6. Koppeling met het formulier ───
  const form = $("enquiry_form");
  const status = $("form_status");
  let vinkZelf = false;                   // bezoeker zette het vinkje zelf
  let opzetZelf = false;                  // bezoeker koos road, gravel of beide zelf

  function zetVink(aan) {
    const v = $("f_opbouw");
    if (v && !vinkZelf) v.checked = aan;
  }
  // Voorkeur uit de configurator overnemen, nooit over een eigen keuze heen
  function vulOpzet(vervang) {
    const r = $("f_opzet_" + keuze.mode);
    if (!r || opzetZelf) return;
    if (!vervang && form.querySelector('input[name="opzet"]:checked')) return;
    r.checked = true;
    fout("opzet", "");
  }
  function opbouwTekst() {
    const t = totalen();
    return ["Geselecteerde opbouw:"].concat(cats.map(function (cat) {
      return cat.naam + ": " + optie(cat).naam;
    }), [
      "Totaal vanaf: " + toon.prijs(t.prijs) + " (indicatief)",
      "Gewicht: " + toon.gewicht(t.gewicht) + " (indicatief)",
      "CO2: " + toon.co2(t.co2) + " (indicatief)"
    ]).join("\n");
  }

  // ─── 7. Controle per veld ───
  const VELD = { naam: "f_naam", mail: "f_mail", opzet: "f_opzet" };
  function fout(naam, tekst) {
    const el = $(VELD[naam]);
    $(VELD[naam] + "_fout").textContent = tekst;
    if (tekst) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
    return !tekst;
  }
  function gekozenOpzet() {
    const r = form.querySelector('input[name="opzet"]:checked');
    return r ? r.value : "";
  }
  const controle = {
    naam: function () { return fout("naam", $("f_naam").value.trim() ? "" : "Vul je naam in."); },
    mail: function (leeg) {
      const el = $("f_mail");
      const w = el.value.trim();
      if (!w) return fout("mail", typeof leeg === "string" ? leeg : "Vul je mailadres in.");
      const goed = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(w) && !el.validity.typeMismatch;
      return fout("mail", goed ? "" : "Dit mailadres klopt niet helemaal. Een voorbeeld: naam@voorbeeld.nl.");
    },
    opzet: function () { return fout("opzet", gekozenOpzet() ? "" : "Kies waar je vooral gaat rijden."); }
  };

  // ─── 8. Versturen naar Yippie ───
  // Alleen vanaf de echte site. Een voorbeeld of lokale kopie verstuurt nooit iets.
  function magVersturen() {
    const h = location.hostname;
    return h === "mylastbike.com" || h === "www.mylastbike.com";
  }
  const slug = D.yippie_slug || "";
  const leadUrl = slug && slug.indexOf("JOUW_SLUG") === -1 && D.yippie_api
    ? D.yippie_api + encodeURIComponent(slug) : "";
  let bezig = false;

  function meld(tekst, metMail) {
    status.textContent = tekst;
    if (metMail) {
      const a = document.createElement("a");
      a.href = "mailto:" + MAIL;
      a.textContent = MAIL;
      status.append(" ", a);
    }
  }
  function zetBezig(aan) {
    bezig = aan;
    ["verstuur_btn", "updates_btn"].forEach(function (id) {
      if (aan) $(id).setAttribute("aria-disabled", "true");
      else $(id).removeAttribute("aria-disabled");
    });
  }

  function verstuur(payload, bijSucces) {
    if (bezig) return;
    if (!magVersturen()) { meld("Dit is een voorbeeldversie. Er is niets verstuurd."); return; }
    if (!leadUrl) { meld("Nog niet gekoppeld. Mail ons op", true); return; }

    zetBezig(true);
    meld("Versturen…");
    const stop = new AbortController();
    let teLaat = false;
    const klok = setTimeout(function () { teLaat = true; stop.abort(); }, 15000);

    // Eerst via onze eigen server (Yippie en mail), alleen als die weigert rechtstreeks naar Yippie.
    function post(adres, inhoud) {
      return fetch(adres, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(inhoud),
        signal: stop.signal
      });
    }
    const lok = $("f_website") ? $("f_website").value : "";
    post("/api/lead", Object.assign({ website: lok }, payload)).then(function (res) {
      return res.ok || res.status === 422 || lok ? res : post(leadUrl, payload);
    }).then(function (res) {
      if (res.ok) bijSucces();
      else if (res.status === 422) meld("Versturen mislukt. Controleer je gegevens en probeer het nog eens, of mail ons op", true);
      else meld("Versturen mislukt. Probeer het nog eens of mail ons op", true);
    }).catch(function () {
      if (teLaat) meld("Dit duurt te lang. We weten niet zeker of je bericht is aangekomen. Probeer het nog eens of mail ons op", true);
      else meld("Geen verbinding. Probeer het nog eens of mail ons op", true);
    }).finally(function () {
      clearTimeout(klok);
      zetBezig(false);
    });
  }

  function maakLeeg() {
    form.reset();
    vinkZelf = opzetZelf = false;
    Object.keys(VELD).forEach(function (n) { fout(n, ""); });
  }

  function startFormulier() {
    // Aanvraag: Kanban stage "Aanvragen"
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (bezig) return;
      meld("");
      const ok = [controle.naam(), controle.mail(), controle.opzet()];
      if (!ok[0]) { $("f_naam").focus(); return; }
      if (!ok[1]) { $("f_mail").focus(); return; }
      if (!ok[2]) { $("f_opzet_road").focus(); return; }

      const bericht = $("f_bericht").value.trim();
      const delen = ["Rijdt vooral: " + gekozenOpzet()];
      if (bericht) delen.push(bericht);
      if (heeftConfig && $("f_opbouw").checked) delen.push(opbouwTekst());
      verstuur({
        name: $("f_naam").value.trim(),
        email: $("f_mail").value.trim(),
        message: delen.join("\n\n"),
        stage: D.yippie_stage_aanvraag || "Aanvragen"
      }, function () {
        maakLeeg();
        meld("Ontvangen. We nemen binnen twee werkdagen contact op.");
      });
    });

    // Houd me op de hoogte: Kanban stage "Interesse", alleen een geldig mailadres nodig
    $("updates_btn").addEventListener("click", function () {
      if (bezig) return;
      meld("");
      fout("naam", "");
      fout("opzet", "");
      if (!controle.mail("Vul je mailadres in om op de hoogte te blijven.")) { $("f_mail").focus(); return; }
      const mail = $("f_mail").value.trim();
      verstuur({
        name: $("f_naam").value.trim() || mail,
        email: mail,
        message: "Ingeschreven via 'Houd me op de hoogte' op mylastbike.com",
        stage: D.yippie_stage_interesse || "Interesse"
      }, function () {
        // Een getypt bericht gaat hier niet mee, dus ook niet weggooien
        if ($("f_bericht").value.trim()) {
          meld("Gelukt. We houden je op de hoogte. Je bericht hierboven is nog niet verstuurd.");
        } else {
          maakLeeg();
          meld("Gelukt. We houden je op de hoogte.");
        }
      });
    });

    // Een foutmelding verdwijnt zodra het veld klopt
    form.addEventListener("input", function (e) {
      const naam = { f_naam: "naam", f_mail: "mail" }[e.target.id];
      if (naam && e.target.hasAttribute("aria-invalid")) controle[naam]();
    });
    form.addEventListener("change", function (e) {
      if (e.target.name === "opzet") { opzetZelf = true; fout("opzet", ""); }
      if (e.target.id === "f_opbouw") vinkZelf = true;
    });
  }

  // ─── 9. Voorbeeld op claude.ai: invoer bewaren als de pagina herlaadt ───
  function startHerladen() {
    const hot = window.claude && window.claude.hot;
    if (!hot || !hot.snapshot || !hot.ready) return;
    hot.snapshot(function () {
      return { mlb: {
        naam: $("f_naam").value, mail: $("f_mail").value, bericht: $("f_bericht").value,
        opzet: gekozenOpzet(), vink: $("f_opbouw").checked,
        vinkZelf: vinkZelf, opzetZelf: opzetZelf, keuze: keuze
      } };
    });
    hot.ready(function (data) {
      const s = data && data.mlb;
      if (!s) return;
      [["f_naam", s.naam], ["f_mail", s.mail], ["f_bericht", s.bericht]].forEach(function (v) {
        if (v[1] && !$(v[0]).value) $(v[0]).value = v[1];
      });
      const r = s.opzet && $("f_opzet_" + s.opzet);
      if (r) r.checked = true;
      $("f_opbouw").checked = !!s.vink;
      vinkZelf = !!s.vinkZelf;
      opzetZelf = !!s.opzetZelf;
      if (heeftConfig) {
        keuze = geldig(s.keuze);
        bewaar();
        werkBij({ direct: true });
      }
    });
  }

  // ─── Start ───
  if (heeftConfig) startConfigurator();
  if (form && status) {
    startFormulier();
    if (heeftConfig && isGewijzigd()) zetVink(true);   // eerder gekozen opbouw uit deze browser
    startHerladen();
  }
})();
