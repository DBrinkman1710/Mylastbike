// MY LAST BIKE: gedrag van de pagina zelf.
// Het fietsmodel staat in bike.js, configurator en formulier in config.js.
(function () {
  "use strict";
  var D = window.SITE_DATA || {};
  var rustig = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ───── 1. Waarden uit data.js in de pagina zetten ─────
  document.querySelectorAll("[data-key]").forEach(function (el) {
    var v = D[el.getAttribute("data-key")];
    if (v) el.textContent = v;
  });
  document.querySelectorAll("[data-key-href]").forEach(function (el) {
    var v = D[el.getAttribute("data-key-href")];
    if (v) el.href = "mailto:" + v;
  });

  // Kon het fietsmodel niet getekend worden, dan staat er een foto in de hero
  window.addEventListener("load", function () {
    var plek = document.querySelector(".st-bike");
    if (!plek || plek.querySelector("svg")) return;
    var foto = new Image();
    foto.className = "st-photo";
    foto.src = "img/road.webp";
    foto.alt = "De titanium fiets in road opzet, zijaanzicht";
    plek.closest(".st-scene").classList.remove("st-live", "st-kalm");
    plek.appendChild(foto);
  });

  // ───── 2. Menu op kleine schermen ─────
  var knop = document.getElementById("nav_toggle");
  var menu = document.getElementById("nav_links");

  function zetMenu(open, focusTerug) {
    menu.classList.toggle("is_open", open);
    knop.setAttribute("aria-expanded", String(open));
    knop.setAttribute("aria-label", open ? "Menu sluiten" : "Menu");
    if (focusTerug) knop.focus();
  }
  function menuOpen() { return knop.getAttribute("aria-expanded") === "true"; }

  if (knop && menu) {
    knop.addEventListener("click", function () {
      var open = !menuOpen();
      zetMenu(open);
      if (open) menu.querySelector("a").focus({ preventScroll: true });
    });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) zetMenu(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menuOpen()) zetMenu(false, true);
    });
    // buiten het menu klikken of eruit tabben sluit het ook
    document.addEventListener("click", function (e) {
      if (menuOpen() && !e.target.closest("#nav")) zetMenu(false);
    });
    document.addEventListener("focusin", function (e) {
      if (menuOpen() && !e.target.closest("#nav")) zetMenu(false);
    });
  }

  // ───── 3. Road / gravel ─────
  var MODES = {
    road: {
      bandenruimte: D.bandenruimte_road,
      opzet: "Snel op asfalt, lange trainingen, wedstrijden",
      wissel: "Andere banden of een tweede wielset, en je staat op gravel"
    },
    gravel: {
      bandenruimte: D.bandenruimte_gravel,
      opzet: "Onverhard, lange dagen, bikepacking",
      wissel: "Andere banden of een tweede wielset, en je staat op asfalt"
    }
  };
  var stage = document.getElementById("stage");

  function zetMode(naam) {
    stage.setAttribute("data-mode", naam);
    stage.querySelectorAll("button[data-mode]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === naam));
    });
    stage.querySelectorAll("[data-photo]").forEach(function (img) {
      if (img.getAttribute("data-photo") === naam) img.removeAttribute("aria-hidden");
      else img.setAttribute("aria-hidden", "true");
    });
    document.querySelectorAll("[data-mode-field]").forEach(function (el) {
      var v = MODES[naam][el.getAttribute("data-mode-field")];
      if (v) el.textContent = v;
    });
  }
  if (stage) {
    stage.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mode]");
      if (b) zetMode(b.getAttribute("data-mode"));
    });
    zetMode("road");
  }

  // ───── 4. Geometrie ─────
  // Zolang alles op "volgt" staat, tonen we alleen de maten.
  // Vul je echte waarden in data.js in, dan verschijnt hier vanzelf de tabel.
  // Een kaal getal krijgt zelf de eenheid erbij (mm of graden).
  var KOLOMMEN = [
    { veld: "stack", kop: "Stack", eenheid: " mm" },
    { veld: "reach", kop: "Reach", eenheid: " mm" },
    { veld: "zithoek", kop: "Zitbuishoek", eenheid: "°" },
    { veld: "balhoofd", kop: "Balhoofdhoek", eenheid: "°" }
  ];
  var geoVak = document.getElementById("geo_sizes");
  var maten = document.getElementById("geo_maten");

  function bekend(v) { return v !== undefined && v !== null && !/^\s*(volgt.*)?$/i.test(String(v)); }
  function cel(soort, tekst, scope) {
    var el = document.createElement(soort);
    el.textContent = tekst;
    if (scope) el.scope = scope;
    return el;
  }

  if (geoVak && maten && Array.isArray(D.geometrie) && D.geometrie.length) {
    maten.textContent = "";
    D.geometrie.forEach(function (r) { maten.appendChild(cel("li", r.maat)); });

    var echt = D.geometrie.some(function (r) {
      return KOLOMMEN.some(function (k) { return bekend(r[k.veld]); });
    });
    if (echt) {
      var tabel = document.createElement("table");
      tabel.className = "geo_table";
      var kop = tabel.createTHead().insertRow();
      kop.appendChild(cel("th", "Maat", "col"));
      KOLOMMEN.forEach(function (k) { kop.appendChild(cel("th", k.kop, "col")); });
      var body = tabel.createTBody();
      D.geometrie.forEach(function (r) {
        var rij = body.insertRow();
        rij.appendChild(cel("th", r.maat, "row"));
        KOLOMMEN.forEach(function (k) {
          var v = r[k.veld];
          var tekst = !bekend(v) ? "volgt" : /^[\d.,]+$/.test(String(v)) ? v + k.eenheid : v;
          rij.appendChild(cel("td", tekst));
        });
      });
      var doos = document.createElement("div");
      doos.className = "geo_table_box";
      doos.tabIndex = 0;
      doos.setAttribute("role", "region");
      doos.setAttribute("aria-label", "Geometrietabel per framemaat");
      doos.appendChild(tabel);
      geoVak.replaceChildren(doos);
    }
  }

  // ───── 5. Scroll: actieve link en rustige beweging van de foto's ─────
  var links = Array.prototype.slice.call(document.querySelectorAll("#nav_links a"));
  var fotos = Array.prototype.slice.call(document.querySelectorAll("[data-settle]"));
  var wacht = false;

  function actieveLink() {
    var lijn = window.innerHeight * 0.4;
    links.forEach(function (a) {
      var doel = document.querySelector(a.getAttribute("href"));
      var r = doel && doel.getBoundingClientRect();
      if (r && r.top <= lijn && r.bottom > lijn) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  function beweeg() {
    var h = window.innerHeight;
    // eerst alles meten, dan pas schrijven
    var vakken = fotos.map(function (f) { return f.parentElement.getBoundingClientRect(); });

    // foto's beginnen iets groter en komen tot rust terwijl ze binnenschuiven
    fotos.forEach(function (f, i) {
      var r = vakken[i];
      if (r.bottom < 0 || r.top > h) return;
      var q = Math.min(1, Math.max(0, (h - r.top) / Math.min(r.height, h)));
      f.style.transform = "scale(" + (1.08 - 0.08 * q * (2 - q)).toFixed(4) + ")";
    });
  }

  function frame() {
    wacht = false;
    actieveLink();
    if (!rustig.matches) beweeg();
  }
  function vraagFrame() {
    if (!wacht) { wacht = true; requestAnimationFrame(frame); }
  }
  window.addEventListener("scroll", vraagFrame, { passive: true });
  window.addEventListener("resize", vraagFrame);
  function anders() {
    fotos.forEach(function (f) { f.style.transform = ""; });
    vraagFrame();
  }
  if (rustig.addEventListener) rustig.addEventListener("change", anders);
  else rustig.addListener(anders);   // Safari voor versie 14
  vraagFrame();
})();
