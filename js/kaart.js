// MY LAST BIKE: kaart met bikefitters in de sectie Geometrie.
// De bikefitters komen uit de Google Sheet, via /api/bikefitters (functions/api/bikefitters.js).
// Zoeken gebeurt in de browser zelf: de postcode van de bezoeker wordt nergens heen gestuurd.
(function () {
  "use strict";
  var vak = document.getElementById("bikefitters");
  if (!vak || !window.fetch || !window.Promise) return;

  // Kader van img/nederland.svg in eenheden van 100 meter (Rijksdriehoek), linksboven en maten
  var KADER = { x: 100, y: 6230, b: 2710, h: 3200 };
  var TEKENS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
  var AANTAL = 3;          // zoveel bikefitters tonen we na het zoeken
  var PIN = 22;            // breedte van een pin in px, zo ver gaan pinnen minstens uit elkaar
  var SCHUIF = 16;         // verder dan dit schuift een pin nooit van zijn plek
  var script = document.currentScript && document.currentScript.src;

  function $(id) { return document.getElementById("kaart_" + id); }
  var land = $("land"), pinnen = $("pinnen"), kaartje = $("kaartje"), lijst = $("lijst"), kop = $("kop");
  var veld = $("postcode"), fout = $("fout");
  var tabel = "", fitters = [], jij = null, open = null, opener = null;

  function maak(soort, klas, tekst) {
    var el = document.createElement(soort);
    if (klas) el.className = klas;
    if (tekst) el.textContent = tekst;      // gegevens uit de sheet komen altijd zo in de pagina, nooit als html
    return el;
  }

  // ───── 1. Gegevens ─────
  function json(adres) {
    return fetch(adres).then(function (r) {
      if (!r.ok) throw new Error(adres + ": " + r.status);
      return r.json();
    });
  }

  function begin() {
    var voorbeeld = window.MLB_VOORBEELD_BIKEFITTERS;      // bestaat alleen in de voorvertoning
    var bron = Array.isArray(voorbeeld)
      ? Promise.resolve({ status: "ok", bikefitters: voorbeeld })
      : json("/api/bikefitters");
    bron.then(function (d) {
      if (!d || d.status === "storing" || !Array.isArray(d.bikefitters)) throw new Error("bikefitters niet beschikbaar");
      if (!d.bikefitters.length) return;                   // de tekst voor "nog geen bikefitters" staat al in index.html
      return json(new URL("kaart-pc4.json" + new URL(script).search, script).href).then(function (t) {
        tabel = t.pc4;
        d.bikefitters.forEach(function (b) {
          var plek = plekVan(String(b.postcode).slice(0, 4));
          if (plek) fitters.push({ b: b, plek: plek });
          else console.warn("Bikefitter zonder plek op de kaart, controleer de postcode:", b.postcode);
        });
        if (!fitters.length) return;
        fitters.forEach(maakPin);
        $("voorbeeld").hidden = !Array.isArray(voorbeeld);
        $("leeg").hidden = true;
        $("vol").hidden = false;
        schik();
      });
    }).catch(function (e) {
      console.warn(e);
      $("leeg_tekst").textContent = "De lijst met bikefitters is nu niet te laden. Laat je gegevens achter, dan zoeken we samen iemand bij jou in de buurt.";
    });
  }

  // kaart-pc4.json heeft per postcode van 1000 tot 9999 vier tekens: twee voor x en twee voor y, in eenheden van 100 m
  function plekVan(pc4) {
    var s = /^[1-9]\d{3}$/.test(pc4) ? tabel.substr((pc4 - 1000) * 4, 4) : "";
    if (!s.trim()) return null;
    var n = s.split("").map(function (c) { return TEKENS.indexOf(c); });
    return { x: n[0] * 64 + n[1], y: 3000 + n[2] * 64 + n[3] };
  }

  function km(a, b) { return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2)) / 10; }
  function afstand(f) {
    var d = km(f.plek, jij.plek);
    return d === 0 ? "in jouw postcodegebied" : d < 1 ? "minder dan 1 km" : "ongeveer " + Math.round(d) + " km";
  }

  // ───── 2. Pinnen ─────
  function maakPin(f) {
    var k = f.pin = maak("button", "kaart_pin");
    k.type = "button";
    k.setAttribute("aria-expanded", "false");
    k.setAttribute("aria-controls", "kaart_kaartje");
    k.appendChild(maak("span", "kaart_punt")).appendChild(maak("b"));
    naamPin(f);
    pinnen.appendChild(k);
  }
  function naamPin(f) {
    f.pin.setAttribute("aria-label", f.b.bedrijfsnaam + (f.b.plaats ? ", " + f.b.plaats : "") + (f.rang ? ", " + afstand(f) : ""));
    f.pin.querySelector("b").textContent = f.rang || "";
    f.pin.classList.toggle("is_dichtbij", !!f.rang);
  }

  // Zet de pinnen op hun plek. Pinnen die elkaar bedekken schuiven een klein stukje uit elkaar.
  function schik() {
    var b = pinnen.clientWidth, h = pinnen.clientHeight;
    if (!b) return;
    function px(p) { return { x: (p.x - KADER.x) / KADER.b * b, y: (KADER.y - p.y) / KADER.h * h }; }
    fitters.forEach(function (f, i) {
      var p = px(f.plek);
      // een minieme eigen richting, zodat ook pinnen op precies dezelfde plek uit elkaar kunnen
      f.echt = p; f.x = p.x + Math.cos(i * 2.4) / 50; f.y = p.y + Math.sin(i * 2.4) / 50;
    });
    for (var ronde = 0; ronde < 40; ronde++) {
      var raak = false;
      for (var i = 0; i < fitters.length; i++) for (var j = i + 1; j < fitters.length; j++) {
        var p = fitters[i], q = fitters[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || .01;
        if (d >= PIN) continue;
        var s = (PIN - d) / 2 / d;
        p.x -= dx * s; p.y -= dy * s; q.x += dx * s; q.y += dy * s;
        raak = true;
      }
      fitters.forEach(function (f) {
        var dx = f.x - f.echt.x, dy = f.y - f.echt.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > SCHUIF) { f.x = f.echt.x + dx / d * SCHUIF; f.y = f.echt.y + dy / d * SCHUIF; }
      });
      if (!raak) break;
    }
    fitters.forEach(function (f) {
      f.pin.style.left = f.x.toFixed(1) + "px";
      f.pin.style.top = f.y.toFixed(1) + "px";
      f.pin.style.zIndex = Math.round(f.y) + (f.rang ? 2000 : 0) + (f === open ? 4000 : 0);
    });
    if (jij) {
      var m = px(jij.plek);
      jij.el.style.left = m.x.toFixed(1) + "px";
      jij.el.style.top = m.y.toFixed(1) + "px";
    }
    plaatsKaartje();
  }

  // Raakvlakken van 44 px overlappen elkaar waar het druk is. Daarom telt de pin die het dichtst bij de vinger zit.
  pinnen.addEventListener("click", function (e) {
    var knop = e.target.closest(".kaart_pin");
    if (!knop) return;
    var f = fitters.filter(function (x) { return x.pin === knop; })[0];
    if (e.detail) {
      var r = pinnen.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = Infinity;
      fitters.forEach(function (g) {
        var d = Math.pow(g.x - x, 2) + Math.pow(g.y - 17 - y, 2);      // het hart van de pin zit 17 px boven de punt
        if (d < best) { best = d; f = g; }
      });
    }
    toon(f, f.pin);
  });

  // ───── 3. Kaartje met de gegevens ─────
  function toon(f, van) {
    sluit();
    open = f; opener = van;
    var b = f.b;
    kaartje.textContent = "";
    var h = maak("h4", "", b.bedrijfsnaam);
    h.id = "kaart_kaartje_kop";
    kaartje.appendChild(h);
    if (b.naam) kaartje.appendChild(maak("p", "", b.naam));
    if (f.rang) kaartje.appendChild(maak("p", "kaart_ver", hoofd(afstand(f)) + (/km$/.test(afstand(f)) ? " van " + jij.pc4 : "")));

    var contact = maak("ul");
    function regel(tekst, href) {
      if (!tekst) return;
      var el = maak(href ? "a" : "span", "", tekst);
      if (href) el.href = href;
      contact.appendChild(maak("li")).appendChild(el);
    }
    regel(b.telefoon, telLink(b.telefoon));
    regel(b.email, mailLink(b.email));
    regel([b.straat, [b.postcode, b.plaats].filter(Boolean).join(" ")].filter(Boolean).join("\n"));
    kaartje.appendChild(contact);

    var dicht = maak("button", "kaart_sluit");
    dicht.type = "button";
    dicht.setAttribute("aria-label", "Sluiten");
    dicht.addEventListener("click", function () { sluit(true); });
    kaartje.appendChild(dicht);

    kaartje.hidden = false;
    f.pin.setAttribute("aria-expanded", "true");
    schik();
    kaartje.focus({ preventScroll: true });
    kaartje.scrollIntoView({ block: "nearest" });
  }

  function sluit(focusTerug) {
    if (!open) return;
    open.pin.setAttribute("aria-expanded", "false");
    open = null;
    kaartje.hidden = true;
    schik();
    if (focusTerug && opener) opener.focus();
  }

  // Op een breed scherm zweeft het kaartje naast de pin, op een telefoon staat het onder de kaart
  function plaatsKaartje() {
    if (!open) return;
    var ouder = kaartje.parentElement, breed = ouder.clientWidth >= 540;
    kaartje.classList.toggle("is_zwevend", breed);
    kaartje.style.left = kaartje.style.top = "";
    if (!breed) return;
    var x = land.offsetLeft + open.x, y = land.offsetTop + open.y - 17, w = kaartje.offsetWidth, h = kaartje.offsetHeight;
    var maxX = ouder.clientWidth - w, maxY = land.offsetTop + land.offsetHeight - h;

    // Kies rondom de pin de plek die het minst bedekt. De gevonden bikefitters en de eigen plek wegen het zwaarst.
    var punten = fitters.map(function (f) { return { x: f.x, y: f.y - 17, zwaar: f === open ? 99 : f.rang ? 5 : 1 }; });
    if (jij) punten.push({ x: parseFloat(jij.el.style.left), y: parseFloat(jij.el.style.top), zwaar: 5 });
    var best = null;
    [[24, -h / 2], [-24 - w, -h / 2], [24, 24 - h], [-24 - w, 24 - h], [24, -24], [-24 - w, -24], [-w / 2, 30], [-w / 2, -24 - h]].forEach(function (k) {
      var l = Math.max(0, Math.min(maxX, x + k[0])), t = Math.max(0, Math.min(maxY, y + k[1])), last = 0;
      punten.forEach(function (p) {
        var px = land.offsetLeft + p.x, py = land.offsetTop + p.y;
        if (px > l - 12 && px < l + w + 12 && py > t - 12 && py < t + h + 12) last += p.zwaar;
      });
      if (!best || last < best.last) best = { l: l, t: t, last: last };
    });
    kaartje.style.left = best.l + "px";
    kaartje.style.top = best.t + "px";
  }

  function hoofd(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function telLink(t) {
    if (!/^\+?[\d\s().\/-]+$/.test(t || "")) return "";
    var n = t.replace(/\(0\)/, "").replace(/[^\d+]/g, "");
    return /^\+?\d{8,15}$/.test(n) ? "tel:" + n : "";
  }
  function mailLink(m) {
    return /^[\w.+-]+@[a-z\d-]+(\.[a-z\d-]+)+$/i.test(m || "") ? "mailto:" + m : "";
  }

  vak.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) sluit(true); });

  // ───── 4. Zoeken ─────
  function meld(tekst) {
    fout.textContent = tekst;
    if (tekst) veld.setAttribute("aria-invalid", "true");
    else veld.removeAttribute("aria-invalid");
  }

  function wis() {
    sluit();
    if (jij) jij.el.remove();
    jij = null;
    kop.textContent = lijst.textContent = "";
    fitters.forEach(function (f) { f.rang = 0; naamPin(f); });
  }

  function zoek(e) {
    e.preventDefault();
    wis();
    var m = /^([1-9]\d{3})([A-Z]{2})?$/.exec(veld.value.toUpperCase().replace(/\s+/g, ""));
    var plek = m && plekVan(m[1]);
    meld(!m ? "Vul een Nederlandse postcode in, bijvoorbeeld 3511 AB." : !plek ? "Deze postcode kennen we niet. Controleer de cijfers." : "");
    if (!plek) { schik(); veld.focus(); return; }

    jij = { plek: plek, pc4: m[1], el: maak("span", "kaart_jij", "Jij") };
    jij.el.setAttribute("aria-hidden", "true");
    pinnen.appendChild(jij.el);

    var top = fitters.slice().sort(function (a, b) { return km(a.plek, plek) - km(b.plek, plek); }).slice(0, AANTAL);
    kop.textContent = (top.length > 1 ? "De " + top.length + " bikefitters" : "De bikefitter") + " het dichtst bij " + m[1];
    top.forEach(function (f, i) {
      f.rang = i + 1;
      naamPin(f);
      var knop = maak("button", "kaart_rij");
      knop.type = "button";
      knop.setAttribute("aria-controls", "kaart_kaartje");
      var tekst = maak("span");
      tekst.appendChild(maak("strong", "", f.b.bedrijfsnaam));
      tekst.appendChild(maak("span", "", [f.b.plaats, afstand(f)].filter(Boolean).join(", ")));
      knop.appendChild(maak("b", "", String(f.rang))).setAttribute("aria-hidden", "true");
      knop.appendChild(tekst);
      knop.addEventListener("click", function () { toon(f, knop); });
      lijst.appendChild(maak("li")).appendChild(knop);
    });
    schik();
  }

  $("form").addEventListener("submit", zoek);
  veld.addEventListener("input", function () { meld(""); });
  if (window.ResizeObserver) new ResizeObserver(schik).observe(land);
  else window.addEventListener("resize", schik);

  // ───── 5. Pas laden als de bezoeker in de buurt van de kaart komt ─────
  if (!window.IntersectionObserver) return begin();
  var kijk = new IntersectionObserver(function (r) {
    if (!r.some(function (x) { return x.isIntersecting; })) return;
    kijk.disconnect();
    begin();
  }, { rootMargin: "1200px 0px" });
  kijk.observe(vak);
})();
