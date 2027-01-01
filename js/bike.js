/* MY LAST BIKE: getekend fietsmodel (SVG) en de scrollscene in #top (hero tot en met gravel).
   Maten zijn opgemeten uit de zijaanzichtfoto, 1 eenheid is ongeveer 1,16 mm.

   const b = MLBBike.mount(el, {mode:'road'|'gravel', assembled:true|false, label:'...', ground:'dark'|'light'})
   b.setProgress(0..1)  0 = alleen het frame, 1 = complete fiets
   b.setMode('road'|'gravel')   b.setOption('groepenset'|'wielset', id)   b.spin(omwentelingen)
   ground is optioneel: zonder die optie kijkt het model zelf naar de achtergrondkleur. */
(function () {
  'use strict';

  /* ---------- 1. Maatvoering ---------- */
  const REAR = [366, 648], FRONT = [1234, 648], BB = [725, 713];
  const GROUND = 940;
  const R_ROAD = GROUND - REAR[1];          // straal wiel met wegband
  const R_GRAVEL = 303;                     // straal wiel met gravelband
  const LIFT = R_GRAVEL - R_ROAD;           // zoveel komt de fiets omhoog op gravelbanden
  const HT_TOP = [1056, 212], HT_BOT = [1098, 346];   // balhoofd, op de stuuras
  const ST_TOP = [606, 287];                // bovenkant zitbuis
  const RING_R = 84, COG_R = 36;            // voorblad en krans waar de ketting op ligt
  const PULLEY_G = [414, 705], PULLEY_T = [441, 783], PULLEY_R = 10;

  let teller = 0;                           // voor unieke id's per fiets

  /* ---------- 2. Rekenhulpjes ---------- */
  const n1 = v => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const deel = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
  const zacht = t => t * t * (3 - 2 * t);
  const uit = t => 1 - Math.pow(1 - t, 3);
  const mix = (a, b, t) => a + (b - a) * t;
  const pol = (c, r, graden) => {
    const a = graden * Math.PI / 180;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  };
  const eenheid = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l, l];
  };

  // Vloeiende lijn door punten. Een punt met 1 als derde waarde is een scherpe hoek.
  function vloei(pts, dicht) {
    const n = pts.length, at = i => dicht ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
    let d = 'M' + n1(pts[0][0]) + ' ' + n1(pts[0][1]);
    for (let i = 0; i < (dicht ? n : n - 1); i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2);
      const c1 = b[2] ? [b[0] + (c[0] - b[0]) / 3, b[1] + (c[1] - b[1]) / 3] : [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
      const c2 = c[2] ? [c[0] - (c[0] - b[0]) / 3, c[1] - (c[1] - b[1]) / 3] : [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
      d += 'C' + [c1[0], c1[1], c2[0], c2[1], c[0], c[1]].map(n1).join(' ');
    }
    return d + (dicht ? 'Z' : '');
  }

  // Veelhoek met afgeronde hoeken: punten [x, y, straal]
  function hoekig(pts) {
    return pts.map((p, i) => {
      const n = pts.length, v = eenheid(p, pts[(i + n - 1) % n]), w = eenheid(p, pts[(i + 1) % n]), a = Math.min(p[2] || 0, v[2] / 2), b = Math.min(p[2] || 0, w[2] / 2);
      return (i ? 'L' : 'M') + n1(p[0] + v[0] * a) + ' ' + n1(p[1] + v[1] * a) + (p[2] ? 'Q' + n1(p[0]) + ' ' + n1(p[1]) + ' ' + n1(p[0] + w[0] * b) + ' ' + n1(p[1] + w[1] * b) : '');
    }).join('') + 'Z';
  }

  // Omtrek van een buis met wisselende dikte: punten [x, y, dikte]
  function lint(pts) {
    const L = [], R = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], u = eenheid(a, b), h = p[2] / 2;
      const hoek = i === 0 || i === pts.length - 1 ? 1 : 0;
      L.push([p[0] + u[1] * h, p[1] - u[0] * h, hoek]);
      R.unshift([p[0] - u[1] * h, p[1] + u[0] * h, hoek]);
    });
    return vloei(L.concat(R), true);
  }

  // Venster in een schijf: ringdeel met afgeronde hoeken
  function venster(c, r0, r1, a0, a1, rc) {
    const g0 = rc / r0 * 57.3, g1 = rc / r1 * 57.3, P = (r, a) => pol(c, r, a).map(n1).join(' ');
    return 'M' + P(r1, a0 + g1) + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + P(r1, a1 - g1) + 'Q' + P(r1, a1) + ' ' + P(r1 - rc, a1) +
      'L' + P(r0 + rc, a1) + 'Q' + P(r0, a1) + ' ' + P(r0, a1 - g0) + 'A' + r0 + ' ' + r0 + ' 0 0 0 ' + P(r0, a0 + g0) +
      'Q' + P(r0, a0) + ' ' + P(r0 + rc, a0) + 'L' + P(r1 - rc, a0) + 'Q' + P(r1, a0) + ' ' + P(r1, a0 + g1) + 'Z';
  }

  // Kettinglijn: raaklijnen langs een reeks tandwielen {c, r, s}, s = 1 met de klok mee, -1 ertegenin
  function kettinglijn(w) {
    const n = w.length, seg = [];
    for (let i = 0; i < n; i++) {
      const a = w[i], b = w[(i + 1) % n], u = eenheid(a.c, b.c);
      const cos = (a.s * a.r - b.s * b.r) / u[2], sin = Math.sqrt(1 - cos * cos);
      // normaal waarop beide raakpunten liggen
      const nx = u[0] * cos + u[1] * sin, ny = u[1] * cos - u[0] * sin;
      seg.push([[a.c[0] + nx * a.r * a.s, a.c[1] + ny * a.r * a.s], [b.c[0] + nx * b.r * b.s, b.c[1] + ny * b.r * b.s]]);
    }
    let d = 'M' + seg[0][0].map(n1).join(' ');
    for (let i = 0; i < n; i++) {
      const b = w[(i + 1) % n], van = seg[i][1], naar = seg[(i + 1) % n][0];
      let h = Math.atan2(naar[1] - b.c[1], naar[0] - b.c[0]) - Math.atan2(van[1] - b.c[1], van[0] - b.c[0]);
      if (b.s > 0 && h < 0) h += 2 * Math.PI;
      if (b.s < 0 && h > 0) h -= 2 * Math.PI;
      d += 'L' + van.map(n1).join(' ') + 'A' + b.r + ' ' + b.r + ' 0 ' + (Math.abs(h) > Math.PI ? 1 : 0) + ' ' + (b.s > 0 ? 1 : 0) + ' ' + naar.map(n1).join(' ');
    }
    return d + 'Z';
  }

  /* ---------- 3. De tekening ---------- */
  function teken(id, label) {
    const defs = [];
    const url = k => 'url(#' + id + k + ')';
    const stops = s => s.map(x => '<stop offset="' + x[0] + '" style="stop-color:' + x[1] + (x[2] == null ? '' : ';stop-opacity:' + x[2]) + '"/>').join('');
    const lin = (k, a, b, s) => {
      defs.push('<linearGradient id="' + id + k + '" gradientUnits="userSpaceOnUse" x1="' + n1(a[0]) + '" y1="' + n1(a[1]) + '" x2="' + n1(b[0]) + '" y2="' + n1(b[1]) + '">' + stops(s) + '</linearGradient>');
      return url(k);
    };
    const rad = (k, c, r, s) => {
      defs.push('<radialGradient id="' + id + k + '" gradientUnits="userSpaceOnUse" cx="' + c[0] + '" cy="' + c[1] + '" r="' + r + '">' + stops(s) + '</radialGradient>');
      return url(k);
    };
    const P = (d, vul, meer) => '<path d="' + d + '" fill="' + (vul || 'none') + '" ' + (meer || '') + '/>';
    const S = (d, kleur, w, meer) => '<path d="' + d + '" fill="none" stroke="' + kleur + '" stroke-width="' + w + '" ' + (meer || '') + '/>';
    const C = (c, r, vul, meer) => '<circle cx="' + n1(c[0]) + '" cy="' + n1(c[1]) + '" r="' + r + '" fill="' + (vul || 'none') + '" ' + (meer || '') + '/>';
    const K = (c, r, kleur, w, meer) => C(c, r, 'none', 'stroke="' + kleur + '" stroke-width="' + w + '" ' + (meer || ''));
    const G = (cls, inhoud, meer) => '<g class="' + cls + '" ' + (meer || '') + '>' + inhoud + '</g>';

    /* Titanium: licht komt van linksboven. Donkere rand, heldere baan, warme midtoon, donkere onderkant, weerschijn. */
    const TI = [[0, '#6f6d67'], [.07, '#aeaba3'], [.18, '#f6f4ef'], [.34, '#e9e6df'], [.47, '#bdb9af'], [.58, '#8f8a7e'], [.76, '#6a665c'], [.92, '#3f3d39'], [1, '#77746c']];
    const TI_DONKER = [[0, '#3c3b39'], [.3, '#77756f'], [.6, '#4a4946'], [1, '#2a2a29']];

    // Borstelstreepjes, per buis meegedraaid
    defs.push('<pattern id="' + id + 'brs" patternUnits="userSpaceOnUse" width="173" height="12.5">' +
      '<path d="M0 1h95M120 3.4h53M20 5.9h110M0 8.3h40M70 8.3h85M35 10.8h90" stroke="#2b2a27" stroke-width=".5" opacity=".15"/>' +
      '<path d="M40 2.2h120M0 4.6h70M100 7.1h73M10 9.5h85M0 12h30M130 12h43" stroke="#fff" stroke-width=".5" opacity=".22"/></pattern>');
    const borstel = (k, a, b) => {
      const h = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.2958;
      defs.push('<pattern id="' + id + k + '" href="#' + id + 'brs" patternTransform="translate(' + n1(a[0]) + ' ' + n1(a[1]) + ') rotate(' + n1(h) + ')"/>');
      return url(k);
    };

    // Rechte titanium buis van a naar b. Lichtkant is links van de looprichting.
    function buis(k, a, b, wa, wb, s) {
      const u = eenheid(a, b), w = Math.max(wa, wb) / 2, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const d = 'M' + [[a[0] + u[1] * wa / 2, a[1] - u[0] * wa / 2], [b[0] + u[1] * wb / 2, b[1] - u[0] * wb / 2], [b[0] - u[1] * wb / 2, b[1] + u[0] * wb / 2], [a[0] - u[1] * wa / 2, a[1] + u[0] * wa / 2]].map(p => p.map(n1).join(' ')).join('L') + 'Z';
      const kleur = lin(k, [m[0] + u[1] * w, m[1] - u[0] * w], [m[0] - u[1] * w, m[1] + u[0] * w], s || TI);
      const eind = lin(k + 'e', a, b, [[0, '#2a2723', .42], [.1, '#2a2723', .08], [.3, '#fff', .1], [.55, '#fff', .16], [.88, '#2a2723', .06], [1, '#2a2723', .3]]);
      return P(d, kleur) + P(d, borstel(k + 'b', a, b)) + P(d, eind);
    }

    /* --- Wiel (statisch licht, alleen spaken, schijf, ventiel en noppen draaien) --- */
    function wiel(k, c, voor) {
      const x = c[0], y = c[1];
      const boven = [x, y - R_GRAVEL], onder = [x, y + R_GRAVEL];
      const schuin1 = [x - 200, y - 215], schuin2 = [x + 200, y + 215];
      // spaken: 24 stuks, tangentieel, in paren
      let spaak = '', spaak2 = '';
      for (let i = 0; i < 24; i++) {
        const basis = i * 15, kant = i % 2 ? 1 : -1;
        const a = pol(c, 15, basis + kant * 68), b = pol(c, 256, basis + kant * 4.2);
        const s = 'M' + a.map(n1).join(' ') + 'L' + b.map(n1).join(' ');
        if (i % 4 < 2) spaak += s; else spaak2 += s;
      }
      // schijfrotor
      let arm = '';
      for (let i = 0; i < 6; i++) arm += 'M' + pol(c, 15, i * 60).map(n1).join(' ') + 'L' + pol(c, 55, i * 60 + 24).map(n1).join(' ');
      const rotorKleur = lin(k + 'ro', [x - 50, y - 50], [x + 50, y + 50], !voor ? [[0, '#8b8e92'], [.4, '#4b4e52'], [.65, '#6b6e72'], [1, '#36393c']] : [[0, '#d9d8d3'], [.35, '#85868a'], [.6, '#b9b9b6'], [1, '#5c5e62']]);
      const rotor = K(c, 63, rotorKleur, 12) + K(c, 65.5, '#26282a', 2.4, 'stroke-dasharray="4 7.4"') + K(c, 58.5, '#26282a', 2.6, 'stroke-dasharray="3 6.2"') +
        S(arm, rotorKleur, 5) + C(c, 19, '#1b1d1f', 'stroke="#6f7378" stroke-width="1.4"');
      const ventiel = pol(c, 214, 78), v2 = pol(c, 252, 78);

      const bandLicht = lin(k + 'bl', boven, onder, [[0, '#fff', .3], [.12, '#fff', .12], [.36, '#fff', 0], [.85, '#fff', 0], [1, '#fff', .12]]);
      const glans = lin(k + 'gl', schuin1, schuin2, [[0, '#cfd6dd', .42], [.2, '#cfd6dd', .12], [.38, '#cfd6dd', 0], [.62, '#cfd6dd', 0], [.84, '#cfd6dd', .1], [1, '#cfd6dd', .28]]);

      const carbonKleur = rad(k + 'ca', c, 271, [[0, '#0e0f10'], [.852, '#0e0f10'], [.862, '#3a3d41'], [.9, '#2a2c2f'], [.95, '#1b1c1e'], [.985, '#26282b'], [1, '#0c0d0e']]);
      const aluKleur = rad(k + 'al', c, 271, [[0, '#6d7175'], [.925, '#6d7175'], [.935, '#c9cccf'], [.955, '#a3a7ab'], [.975, '#8a8e92'], [.99, '#d3d5d7'], [1, '#5e6266']]);

      const carbon = K(c, 250.5, carbonKleur, 40) + K(c, 250.5, glans, 38) + K(c, 231, '#7c8187', 1.3) + K(c, 269.5, '#4a4e53', 1.2);
      const alu = K(c, 260.5, aluKleur, 20) + K(c, 260.5, glans, 18) + K(c, 251, '#e3e5e6', 1) + K(c, 263, '#4c4f53', .9);

      const wegband = K(c, 281, '#191a1c', 22) + K(c, 274, '#2a2c2f', 5) + K(c, 287, '#232427', 7) + K(c, 279.5, '#0b0c0d', 1.2) + K(c, 281, bandLicht, 21) + K(c, 291.4, '#6a6f75', 1.3);
      const gravelband = K(c, 285, '#1d1c1b', 33) +
        K(c, 278.5, rad(k + 'tn', c, 289, [[0, '#4c3a2b'], [.93, '#4c3a2b'], [.95, '#8d6a49'], [.975, '#ab835b'], [1, '#6d5039']]), 21) +
        K(c, 285, bandLicht, 32) + K(c, 289, '#33302d', 1.6);
      const nop = '<g class="b-rot">' + K(c, 300, '#2f2e2d', 7, 'stroke-dasharray="9 5.7"') + K(c, 292.4, '#454340', 5, 'stroke-dasharray="5.4 8.93" stroke-dashoffset="4"') + '</g>' +
        K(c, 301.5, bandLicht, 3) + K(c, 302.6, '#7b7f85', .9, 'opacity=".55"');

      return G('b-rot', rotor) +
        G('b-rot', S(spaak2, '#5d6268', 1.7) + S(spaak, '#8d9298', 1.9) + S('M' + v2.map(n1).join(' ') + 'L' + ventiel.map(n1).join(' '), '#b8bbbd', 4, 'stroke-linecap="round"')) +
        G('b-carbon', carbon) + G('b-alu', alu) +
        G('b-road', wegband) + G('b-gravel', gravelband + nop) +
        C(c, 15.5, rad(k + 'na', [x - 5, y - 6], 22, [[0, '#7c8186'], [.5, '#2d3033'], [1, '#101112']]), 'stroke="#6b7076" stroke-width="1"') +
        C(c, 6, voor ? '#0c0d0e' : '#1a1b1d', 'stroke="#7e8388" stroke-width="1"');
    }

    /* --- Frame, achterste laag (linker achterbrug) --- */
    const frameAchter =
      P(lint([[385, 640, 12], [470, 647, 12], [560, 652, 13], [690, 696, 16]]), lin('lc', [520, 640], [516, 662], TI_DONKER)) +
      buis('ls', [392, 628], [626, 362], 12, 13, TI_DONKER) +
      buis('br', [541, 446], [553, 458], 9, 9, TI_DONKER);

    /* --- Frame, voorste laag --- */
    // buizen, van onder naar boven getekend
    const zitbuis = buis('st', [BB[0], BB[1]], ST_TOP, 30, 26.5);
    const bovenbuis = buis('tt', [618, 310.5], [1052, 236], 23.5, 26);
    const onderbuis = buis('dt', [BB[0], BB[1]], [1058, 320], 46, 47);
    // balhoofd: gevormd stuk waar bovenbuis, onderbuis en balhoofdbuis in elkaar overlopen
    const kopD = 'M1003 232.5C1020 229.6 1028 224 1037 218L1075 206.3L1122.5 338.8L1077 353.4C1062 355 1056 360 1049 368L1030.4 389.9L994.5 359.4L1032 315C1047 297 1055 286 1050.5 270C1046.5 255.5 1037 251 1022 253.6L1003 257Z';
    const kopBasis = P(kopD, lin('k1', [1010, 236], [1062, 372], [[0, '#d9d6cd'], [.2, '#c5c1b7'], [.45, '#b4b0a5'], [.7, '#9b978b'], [1, '#5f5c55']]));
    const kopLoop = P('M994.5 359.4L1032 315C1047 297 1055 286 1050.5 270L1085 262L1108 344L1077 353.4C1062 355 1056 360 1049 368L1030.4 389.9Z',
      lin('k2', [1010, 336], [1052, 371], [[0, '#8d8a82', .9], [.12, '#efece5', .95], [.4, '#dcd9d0', .75], [.7, '#99958a', .5], [1, '#5b5851', .9]]));
    const kopVat = P('M1030 224C1034 220 1036 218.4 1037 218L1075 206.3L1122.5 338.8L1062 358L1040 296Z',
      lin('k3', [1046, 292], [1101, 274.7], [[0, '#f5f3ed', 0], [.22, '#f0eee7', .75], [.4, '#f7f5f0', 1], [.58, '#d3cfc6', 1], [.76, '#a09c91', 1], [.9, '#6a675f', 1], [.97, '#4b4944', 1], [1, '#918e86', 1]]));
    const kopStreep = P(kopD, borstel('kb', HT_TOP, HT_BOT));
    const kopSchaduw = S('M1003 257L1022 253.6C1037 251 1046.5 255.5 1050.5 270C1055 286 1047 297 1032 315L994.5 359.4', '#5d5a53', 4, 'opacity=".7"') +
      S('M1030.4 389.9L1049 368C1056 360 1062 355 1077 353.4L1122.5 338.8', '#403e3a', 4, 'opacity=".7"') +
      S('M1037 218L1075 206.3', '#fbf9f4', 3, 'opacity=".9"');

    // rechter liggende achterbrug met de knik uit de foto
    const cs = [[386, 649, 17], [430, 653, 18], [475, 658, 19], [520, 660, 19], [560, 661, 20], [620, 674, 21], [712, 704, 24]];
    const csLijn = dy => vloei(cs.map(p => [p[0], p[1] + dy]));
    const liggend = P(lint(cs), '#5b584f') + [[7.2, 3.4, '#47443e'], [5, 4, '#625f56'], [2.8, 4, '#7f7b71'], [.8, 4, '#a19d92'], [-1, 4, '#c6c2b8'], [-3, 4.4, '#e6e3db'], [-4.4, 2.6, '#f8f6f1'], [-6.6, 2.4, '#d0cdc4'], [-8.4, 1.6, '#8b887f']]
      .map(l => S(csLijn(l[0]), l[2], l[1])).join('');
    // rechter staande achterbrug: loopt buiten de zitbuis langs en eindigt rond onder de bovenbuis
    const staand = buis('ss', [382, 622], [639, 327.5], 14.5, 15.5) +
      P('M633.2 322.4C638 317 643.4 315.6 647.4 319C651.2 322.4 650 327.6 644.8 332.6Z', lin('se', [634, 318], [650, 331], [[0, '#f1eee7'], [.5, '#c3bfb5'], [1, '#6d695f']])) +
      S('M633.2 322.4C638 317 643.4 315.6 647.4 319C651.2 322.4 650 327.6 644.8 332.6', '#6b675e', 1.1);

    // uitvaleinde rechts met derailleurpat
    const pad = P('M380 612L394 625C391 633 393 639 400 641.5L400 657C390 658 384 662 380 668C376 677 372 686 363 687C354 687 351 680 353 672C355 664 350 660 349 650C348 638 355 631 364 630C371 629 375 620 380 612Z',
      lin('dr', [352, 622], [396, 682], [[0, '#f0ede6'], [.4, '#bdb9af'], [.75, '#827e74'], [1, '#5a5750']])) +
      S('M380 612L394 625C391 633 393 639 400 641.5', '#5e5b54', 1.2) + C(REAR, 10.5, '#8c897f', 'stroke="#f2efe8" stroke-width="1.3"') + C(REAR, 7.4, '#141516') + C([361, 679], 3.2, '#17181a', 'stroke="#d8d5cc" stroke-width=".9"');

    // trapashuis
    const huis = C(BB, 28, lin('bb', [707, 690], [743, 736], [[0, '#f1eee7'], [.4, '#c2beb4'], [.8, '#77746b'], [1, '#4e4b46']]), 'stroke="#55524b" stroke-width="1.2"') +
      C(BB, 20.5, '#121314', 'stroke="#d9d6cd" stroke-width="1.6"') + K(BB, 15, '#2f3235', 2.2);

    // zitklem
    const klem = P('M588.6 279.6L616.8 271.8L620.4 283.6L592 291.6Z', lin('kl', [603, 274], [607, 291], [[0, '#e6e7e8'], [.45, '#9b9ea1'], [1, '#54575a']])) + S('M588.6 279.6L616.8 271.8', '#fafafa', 1) + C([595.4, 285], 2.7, '#1b1c1e', 'stroke="#c8cacc" stroke-width=".8"');

    defs.push('<clipPath id="' + id + 'kc"><path d="' + kopD + '"/></clipPath>');

    // geen lasnaden: het balhoofd en de uitvaleinden lopen met een zacht verloop over in de buizen
    const overgang = (k, a, b) => lin(k, a, b, [[0, '#000'], [1, '#fff']]);
    const masker = (k, inhoud) => '<mask id="' + id + k + '" maskUnits="userSpaceOnUse" x="300" y="180" width="860" height="560">' + inhoud + '</mask>';
    defs.push(masker('m1', '<path d="M960 180H1160V292H960Z" fill="' + overgang('o1', [1004, 246], [1048, 238]) + '"/><path d="M960 274H1160V420H960Z" fill="#fff"/>') +
      masker('m2', '<path d="M960 180H1160V420H960Z" fill="' + overgang('o2', [1013, 374], [1050, 331]) + '"/>') +
      masker('m3', '<path d="M320 590H420V700H320Z" fill="' + overgang('o3', [400, 640], [382, 640]) + '"/>'));
    const kop = '<g mask="' + url('m2') + '"><g mask="' + url('m1') + '"><g clip-path="' + url('kc') + '">' + kopBasis + kopLoop + kopVat + kopStreep + kopSchaduw + '</g></g></g>';

    const frame = bovenbuis + zitbuis + liggend + onderbuis + huis + kop + '<g mask="' + url('m3') + '">' + pad + '</g>' + staand + klem;

    /* --- Voorvork --- */
    const vorkD = vloei([[1073.5, 352, 1], [1096, 392], [1121, 440], [1150, 506], [1181, 577], [1212, 642], [1219, 657], [1232, 664], [1244, 657], [1246, 641], [1228, 592], [1199, 520], [1171, 452], [1143, 382], [1127, 349], [1122, 337, 1]], true);
    const vorkAchter = P('M1184 575Q1172 572 1171 584L1180 616Q1186 628 1198 624L1212 618L1206 590Z', '#24262a', 'stroke="#6b7076" stroke-width="1.2"') + C([1184, 588], 4, '#0e0f10', 'stroke="#8b9096" stroke-width="1"') + C([1194, 612], 4, '#0e0f10', 'stroke="#8b9096" stroke-width="1"');
    const stuurbuis = P('M1061 266L1086 258L1114 346L1088 354Z', lin('sb', [1074, 306], [1100, 298], [[0, '#6c7177'], [.1, '#2b2d31'], [.35, '#50555a'], [.7, '#1a1b1e'], [1, '#565b61']])) + S('M1061 266L1086 258', '#a5abb2', 1.4);
    const vork = stuurbuis + P(vorkD, lin('vk', [1124, 462], [1172, 441], [[0, '#64696f'], [.05, '#2b2d31'], [.2, '#33363a'], [.42, '#565b61'], [.58, '#3a3d42'], [.8, '#1a1b1e'], [.95, '#121315'], [1, '#565b61']])) +
      P(vorkD, lin('vl', [1098, 346], [1234, 656], [[0, '#000', .55], [.12, '#000', .05], [.3, '#fff', .07], [.6, '#000', .05], [1, '#000', .35]])) +
      S('M1122.6 338C1128 349 1135 362 1143 382L1171 452L1199 520L1228 592L1245.6 640', '#8d939a', 1.5, 'opacity=".85"') +
      S('M1074 353C1085 372 1108 414 1121 440L1150 506L1181 577L1212 642', '#7a8087', 1.2, 'opacity=".7"') +
      C([1232, 648], 6.6, '#0f1011', 'stroke="#8b9096" stroke-width="1.2"') + C([1232, 648], 2.8, '#3a3d41');

    /* --- Zadelpen en zadel --- */
    const penKleur = lin('pn', [563, 183], [588, 176], [[0, '#7c8187'], [.07, '#303337'], [.28, '#4d5157'], [.42, '#3a3d41'], [.7, '#1a1b1d'], [.94, '#121314'], [1, '#575c62']]);
    const pen = P('M541 98C541 88 549 84 557 86C563 87.6 564 93 566 101L641.6 371.6L616.6 378.6L543 108Z', penKleur) +
      C([552.5, 98], 6, '#17181a', 'stroke="#7d8288" stroke-width="1.1"') +
      P('M527 80L578 78Q582 84 576 88L532 90Q525 86 527 80Z', '#2b2e31', 'stroke="#7b8086" stroke-width="1"');
    const rail = S('M455 66C464 82 480 85 498 85L560 83C584 82 590 74 614 71', '#0f1011', 5.6, 'stroke-linecap="round"') + S('M457 67C466 81 482 83.6 498 83.6L560 81.6C582 80.6 588 73 612 70', '#6c7177', 1.5, 'stroke-linecap="round"') +
      S('M510 84.4L560 82.6', '#c9cbcd', 3.6) + S('M510 83.6L560 81.8', '#f7f7f6', 1);
    const zadelD = vloei([[422, 37], [430, 35.4], [447, 40], [474, 47.6], [515, 53], [572, 54.4], [622, 56], [638, 59.6], [643, 65.4], [636, 70.6], [612, 71.4], [575, 68.6], [545, 68], [519, 71.6], [497, 74.6], [474, 71.4], [452, 60], [433, 47]], true);
    const zadel = rail + P(zadelD, lin('zd', [520, 40], [526, 75], [[0, '#6d7278'], [.3, '#43474c'], [.55, '#26282b'], [1, '#101112']])) +
      S(vloei([[428, 41], [452, 55], [476, 65.4], [499, 68.6], [522, 65.6], [548, 62.6], [580, 63], [614, 66], [638, 66.4]]), '#0a0b0c', 1.6) +
      S(vloei([[423, 36.4], [430, 34.8], [447, 39.4], [474, 47], [515, 52.4], [572, 53.8], [622, 55.4], [638, 59]]), '#a5abb2', 1.4, 'opacity=".85"') +
      S(vloei([[452, 60], [474, 71.4], [497, 74.6], [519, 71.6], [545, 68], [575, 68.6], [612, 71.4], [636, 70.6]]), '#5a5f65', 1);

    /* --- Bidonhouders: zwarte kunststof kooi, zonder bidon. Ze zitten achter de buisrand, de boutjes steken er net achter vandaan. --- */
    // rand = zijkant met de rug langs de buis, gat = opening, lip = bovenkant van de klem, rug = lichtrand, wang = binnenkant van de poot
    function houder(k, h) {
      const plaat = hoekig(h.rand) + hoekig(h.gat), l = h.licht;
      return h.bouten.map(b => C(b, 3.3, '#8b9096', 'stroke="#17181a" stroke-width=".9"') + C([b[0] - .7, b[1] - .8], 1.2, '#e6e7e8')).join('') +
        h.haken.map(d => S(d, '#08090a', 5, 'stroke-linecap="round" stroke-linejoin="round"') + S(d, '#3d4146', 3.6, 'stroke-linecap="round" stroke-linejoin="round"') + S(d, '#9ba1a8', 1, 'stroke-linecap="round" stroke-linejoin="round" opacity=".8" transform="translate(-.9 -.7)"')).join('') +
        P(hoekig(h.diep), '#121314') +
        P(hoekig(h.lip), lin(k + 'l', h.lipLicht[0], h.lipLicht[1], [[0, '#8b9198'], [.25, '#5a5f65'], [1, '#33363a']])) +
        P(plaat, lin(k + 'p', l[0], l[1], [[0, '#5d6268'], [.22, '#464a4f'], [.5, '#303337'], [.78, '#1f2124'], [1, '#2b2d31']]), 'fill-rule="evenodd" stroke="#0a0b0c" stroke-width=".8"') +
        P(hoekig(h.wang), lin(k + 'w', h.wangLicht[0], h.wangLicht[1], [[0, '#a5abb2'], [.2, '#6c7177'], [.42, '#1f2124'], [1, '#141516']])) +
        S(h.rug, '#7a8087', 1, 'stroke-linecap="round" opacity=".8"') + S(h.vouw, '#b3b9c0', 1.1, 'stroke-linecap="round" stroke-linejoin="round" opacity=".85"') +
        S(h.top, '#8d939a', 1, 'stroke-linecap="round" stroke-linejoin="round" opacity=".9"');
    }
    const zitHouder = houder('hz', {
      rand: [[690, 498, 1.5], [701, 483.5, 4], [705.5, 481.3, 3], [711.5, 484, 4], [741.5, 505.5, 5], [747, 511, 3], [750, 521, 4], [748.5, 530, 4], [743.5, 540, 4], [717, 578, 3], [712, 587, 3], [707.5, 583, 3], [698.5, 552, 9], [691, 520, 8], [689.8, 507, 4]],
      gat: [[699.5, 493.5, 3], [705.5, 493.8, 4], [737.5, 517.3, 3], [739.7, 521.5, 2], [738.5, 525.5, 2], [712.5, 565, 2], [709, 567.5, 1.5], [704.5, 546, 6], [697.3, 519, 6], [695, 508.5, 3]],
      diep: [[695.5, 500], [699.5, 492], [706.5, 493], [703, 502, 2], [698.5, 508.5, 1], [694.5, 510]],
      lip: [[690, 498], [702.8, 475.6, 4], [707.5, 472.8, 3], [712.5, 474.6, 4], [742.5, 499.4, 5], [747.3, 507, 4], [750, 521], [747, 511, 3], [741.5, 505.5, 5], [711.5, 484, 4], [705.5, 481.3, 3], [701, 483.5, 4]],
      lipLicht: [[714.5, 476], [708.5, 485]], licht: [[702.5, 484], [730.5, 578]],
      wang: [[739, 525.5], [743.9, 528.5, 1], [743.1, 534, 2], [714, 575.5, 1], [709.9, 568, 1], [712.5, 565]], wangLicht: [[743.5, 528], [711.5, 574]],
      rug: 'M693.5 517L702 549L710.1 578', vouw: 'M691.5 496.6L701.3 483.9Q703.5 481.4 706.5 481.7Q709.1 482 711.5 484L741.5 505.5Q745.5 508.6 747 512', top: 'M690.7 496.8L703.1 475.8Q705.3 472.7 708.5 473.2Q710.8 473.5 712.9 475L742.1 499.2Q746.1 502.4 747.4 507.4L749.7 520.5L748.3 530L743.5 540L717.3 577.6',
      haken: ['M689 474.8L683.1 481.5L689.5 498.5', 'M711.5 585L716.5 584L730.1 578.6'], bouten: [[688.1, 514.5], [702.9, 566.5]]
    });
    const buisHouder = houder('hb', {
      rand: [[806.6, 486.3, 4], [818, 473.4, 5], [825, 472.2, 4], [866, 470.2, 5], [871.6, 473.3, 4], [875.6, 489.3, 3], [869.6, 499.8, 2], [869, 504.8, 3], [845.5, 530.8], [821, 558.8, 3], [817, 560.4, 2], [815.4, 540.8, 8]],
      gat: [[816.6, 491.3, 3], [822, 485.4, 4], [858.5, 482.3, 3], [861.6, 485.8, 2], [863.4, 498.8, 2], [860, 504.8, 3], [828, 539.3, 2], [824.8, 539.6, 2]],
      diep: [[861, 483.8], [863, 483.8], [864, 499.8], [863, 500.8]],
      lip: [[806.4, 486.4], [815.8, 470.4, 4], [821, 467.2, 4], [859, 460.8, 4], [865, 462.4, 4], [868.6, 469.3, 4], [871.6, 473.3], [866, 470.2, 5], [825, 472.2, 4], [818, 473.4, 5]],
      lipLicht: [[841, 462.8], [842, 471.8]], licht: [[821, 471.8], [871, 521.8]],
      wang: [[816.6, 491.3], [812.6, 496.3, 1.5], [816.8, 534.8, 6], [819.6, 549.8, 1], [824.8, 541.8, 1], [824.6, 539.3]], wangLicht: [[814, 492.8], [822, 547.8]],
      rug: 'M866 503.2L843 527.8L821.6 552.4', vouw: 'M807.4 485.6L817.4 474.2Q818.8 472.7 821 472.5L865 470.3Q870 470.1 871.5 473.6L875.2 488.4', top: 'M807.2 484.8L815.3 471.3Q817.4 467.8 821.4 467.2L858.6 460.9Q863.6 460.2 865.6 463.8L868.4 469M806.8 487.8L815.4 540.8L817 558.2',
      haken: ['M883.2 472.8L884.6 480.6L874.6 491.4', 'M802.6 544.8L814 556.4L819 555.4'], bouten: [[869, 508.6], [834.6, 547.4]]
    });

    /* --- Cockpit --- */
    const ringD = 'M1035.6 218.4L1027 192L1066 181L1076.2 206Z';
    const spacer = P(ringD, lin('sp', [1031, 205], [1072, 193], [[0, '#7a7f85'], [.08, '#26282b'], [.35, '#4a4e53'], [.7, '#1b1d1f'], [1, '#555a60']])) + S('M1031.4 205.6L1071 193.8', '#0a0b0c', 1.6) + S('M1035.6 218L1076.2 205.8', '#0b0c0d', 1.6);
    const stemD = 'M1021.4 160C1020 154 1023 151.4 1029 150.4C1060 146.6 1096 144 1146 135L1152 163C1120 166 1096 168 1084 173C1076 176.6 1071 182 1066 185L1031 195.4Q1028.6 196 1027.6 192.6Z';
    const stem = P(stemD, lin('sm', [1078, 142], [1086, 184], [[0, '#8b9198'], [.08, '#5a5f65'], [.3, '#42464b'], [.6, '#222427'], [1, '#0f1011']])) +
      S('M1023 153.4C1026 151 1060 147 1096 143.4L1138 137', '#b3b9c0', 1.3, 'opacity=".85"') + S('M1031 195.4L1066 185C1071 182 1076 176.6 1084 173C1096 168 1120 166 1140 164.4', '#5c6167', 1) +
      C([1032, 168], 2.9, '#c9cccf', 'stroke="#111" stroke-width=".8"') + C([1036.6, 183.4], 2.9, '#c9cccf', 'stroke="#111" stroke-width=".8"');

    const bocht = [[1142, 151], [1176, 146.4], [1207, 150.6], [1230, 170], [1240, 200], [1231, 231], [1204, 253], [1160, 265.4], [1112, 268]];
    const bochtD = vloei(bocht);
    // wikkels van het stuurlint: schuine streepjes dwars op de bocht
    function wikkels() {
      let d = '';
      for (let i = 0; i < bocht.length - 1; i++) for (let j = 0; j < 3; j++) {
        const a = bocht[Math.max(0, i - 1)], b = bocht[i], c = bocht[i + 1], e = bocht[Math.min(bocht.length - 1, i + 2)], t = (j + .5) / 3, t2 = t * t, t3 = t2 * t;
        const h = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t3);
        const g = q => .5 * ((c[q] - a[q]) + 2 * (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t + 3 * (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t2);
        const p = [h(0), h(1)], u = eenheid([0, 0], [g(0), g(1)]);
        d += 'M' + n1(p[0] + u[1] * 13 + u[0] * 4) + ' ' + n1(p[1] - u[0] * 13 + u[1] * 4) + 'Q' + n1(p[0] + u[0] * 2.4) + ' ' + n1(p[1] + u[1] * 2.4) + ' ' + n1(p[0] - u[1] * 13 - u[0] * 4) + ' ' + n1(p[1] + u[0] * 13 - u[1] * 4);
      }
      return d;
    }
    const wikkelD = wikkels();
    const binnen = dy => vloei(bocht.map((p, i) => { const a = bocht[Math.max(0, i - 1)], b = bocht[Math.min(bocht.length - 1, i + 1)], u = eenheid(a, b); return [p[0] + u[1] * dy, p[1] - u[0] * dy]; }));
    const lintLaag = (cls, basis, donker, licht, naad, glansOp) => G(cls,
      S(bochtD, donker, 27) + S(binnen(1.5), basis, 21) + S(binnen(5), licht, 12, 'opacity="' + glansOp * .4 + '"') + S(binnen(6.5), licht, 7, 'opacity="' + glansOp * .5 + '"') + S(binnen(7.4), licht, 2.6, 'opacity="' + glansOp * .6 + '"') + S(wikkelD, naad, 1.1, 'opacity=".75"') + S(binnen(12.9), licht, 1.2, 'opacity=".8"') + S(binnen(-12.9), licht, .9, 'opacity=".4"'));
    const dop = '<ellipse cx="1111.5" cy="268" rx="3.4" ry="13" fill="#0d0e0f" stroke="#6d7278" stroke-width="1.1"/>';

    const greepD = vloei([[1213, 139, 1], [1243, 141], [1278, 140], [1295, 129], [1309, 109], [1324, 100.4], [1343, 101.6], [1355, 113], [1356.4, 130], [1348, 143], [1324, 159], [1296, 177.4], [1272, 184.6], [1251, 188, 1], [1244, 168], [1231, 151]], true);
    const greep = P(greepD, lin('gr', [1290, 108], [1312, 172], [[0, '#7b8087'], [.18, '#4c5055'], [.5, '#2e3134'], [1, '#111213']])) +
      S(vloei([[1215, 139.2], [1243, 141], [1278, 140], [1295, 129], [1309, 109], [1324, 100.4], [1343, 101.6], [1355, 113], [1356.4, 130]]), '#aab0b7', 1.4, 'opacity=".9"') +
      S('M1213 139C1230 149 1244 166 1251 188', '#08090a', 2.2) + S(vloei([[1254, 180], [1280, 174], [1303, 160], [1322, 143], [1352, 128]]), '#0a0b0c', 1.3) + S('M1252 188L1272 184.6L1296 177.4L1324 159L1348 143', '#54595f', 1) +
      C([1312, 151], 3, '#cfd1d3', 'stroke="#17181a" stroke-width=".8"');
    const hendelD = vloei([[1318, 162, 1], [1313, 182], [1299, 208], [1287, 219], [1286, 233], [1294, 254], [1299, 270], [1303.5, 274.6], [1307.4, 270], [1305.6, 250], [1307, 218], [1320, 191], [1335, 166], [1343, 146, 1]], true);
    const hendel = P(hendelD, lin('hd', [1294, 200], [1322, 214], [[0, '#7e848b'], [.2, '#3d4146'], [.55, '#1b1d1f'], [1, '#131415']])) +
      S(vloei([[1322, 168], [1315, 187], [1302, 212], [1295, 226], [1297, 246], [1302, 268]]), '#9ba1a8', 1.4, 'opacity=".75"') + S(vloei([[1343, 146], [1335, 166], [1320, 191], [1307, 218], [1305.6, 250], [1307.4, 270]]), '#777c82', 1);
    const cockpit = spacer + stem + hendel + lintLaag('b-road', '#26282b', '#111213', '#7a8087', '#08090a', .4) +
      lintLaag('b-gravel', 'var(--tape,#b5622c)', '#6d3614', '#e5a272', '#6a3413', .34) + dop + greep;

    /* --- Cassette --- */
    let cas = C(REAR, 52, '#2e3033');
    [54, 49, 44.2, 39.8, 35.8, 32, 28.4, 25, 21.8].forEach((r, i) => {
      cas += K(REAR, r - 1.2, i % 2 ? '#9b9b97' : '#c6c5bf', 3, 'stroke-dasharray="' + n1(2.6 - i * .05) + ' 1.9"') + K(REAR, r - 3, i % 2 ? '#6b6c6b' : '#8a8a86', 1);
    });
    const wig = (a, b, o) => P('M' + REAR.join(' ') + 'L' + pol(REAR, 53, a).map(n1).join(' ') + 'A53 53 0 0 1 ' + pol(REAR, 53, b).map(n1).join(' ') + 'Z', '#fff', 'opacity="' + o + '"');
    const grootblad = G('b-grx', K(REAR, 57.4, '#a9a9a4', 4, 'stroke-dasharray="3.4 2.6"') + K(REAR, 55, '#6b6c6b', 1.4));
    const cassette = grootblad + cas + wig(-150, -118, .17) + wig(-134, -128, .2) + wig(30, 62, .13) + wig(-60, -40, .08) + C(REAR, 19, '#3b3e41', 'stroke="#b4b4b0" stroke-width="1.4"') + K(REAR, 14.5, '#17181a', 3, 'stroke-dasharray="3 2.2"') + C(REAR, 10, '#141516');

    /* --- Ketting: een lijn, in twee lagen geknipt (achter de achterbrug langs, voor de zitbuis langs) --- */
    const kD = kettinglijn([{ c: REAR, r: COG_R, s: 1 }, { c: BB, r: RING_R, s: 1 }, { c: PULLEY_T, r: PULLEY_R, s: 1 }, { c: PULLEY_G, r: PULLEY_R, s: -1 }]);
    defs.push('<clipPath id="' + id + 'kA"><rect x="0" y="400" width="560" height="600"/></clipPath><clipPath id="' + id + 'kV"><rect x="560" y="400" width="600" height="600"/></clipPath>');
    defs.push('<mask id="' + id + 'kM" maskUnits="userSpaceOnUse" x="280" y="560" width="580" height="300"><path class="b-kettingmasker" d="' + kD + '" pathLength="100" fill="none" stroke="#fff" stroke-width="16" stroke-dasharray="100 100"/></mask>');
    // binnenschakels, buitenschakels om en om, glans, pennen. Een schakel is 10,9 lang.
    const ketting = S(kD, '#2c2e30', 7.6) + S(kD, '#989894', 4.8) + S(kD, '#bfbeb8', 6.2, 'stroke-dasharray="13 8.8"') +
      S(kD, '#f4f3ef', 1.2, 'stroke-dasharray="7 14.8" stroke-dashoffset="-3"') + S(kD, '#3a3c3f', 2.6, 'stroke-dasharray="0 10.9" stroke-dashoffset="-1.1" stroke-linecap="round"');

    /* --- Crankstel --- */
    const gaten = venster(BB, 34, 69, 56, 124, 10) + venster(BB, 34, 69, 140, 220, 10) + venster(BB, 34, 69, 236, 304, 10) + venster(BB, 34, 69, -40, 40, 10);
    const schijfD = 'M' + (BB[0] - 79) + ' ' + BB[1] + 'a79 79 0 1 0 158 0a79 79 0 1 0 -158 0Z' + gaten;
    const eindCrank = [BB[0] + 147, BB[1] + 6];
    const armD = vloei([[BB[0] - 25, BB[1] - 2], [BB[0] - 17, BB[1] - 20], [BB[0] + 4, BB[1] - 25], [BB[0] + 34, BB[1] - 17.5], [BB[0] + 88, BB[1] - 9.5], [BB[0] + 146, BB[1] - 7], [BB[0] + 160, BB[1] + 3], [BB[0] + 157, BB[1] + 16], [BB[0] + 144, BB[1] + 19.5], [BB[0] + 88, BB[1] + 17.5], [BB[0] + 34, BB[1] + 21], [BB[0] + 4, BB[1] + 25], [BB[0] - 17, BB[1] + 20]], true);
    const crank =
      K(BB, 56, '#3c3f42', 8) + K(BB, 60.6, '#75797d', 3, 'stroke-dasharray="4 6.4"') +
      K(BB, 81.5, '#55595d', 5, 'stroke-dasharray="5.6 4.95"') +
      P(schijfD, lin('sc', [668, 648], [786, 782], [[0, 'var(--b-blad1)'], [.3, 'var(--b-blad2)'], [.62, 'var(--b-blad3)'], [1, 'var(--b-blad2)']]), 'fill-rule="evenodd" stroke="#6a6f75" stroke-width="1"') +
      K(BB, 73.5, '#000', 1.2, 'opacity=".5"') + K(BB, 78, lin('sg', [668, 640], [780, 786], [[0, '#fff', .6], [.35, '#fff', .1], [.7, '#fff', 0], [1, '#fff', .3]]), 1.8);
    // de arm ligt voor de ketting, het blad erachter
    const crankArm =
      P(armD, lin('ar', [BB[0] + 60, BB[1] - 21], [BB[0] + 63, BB[1] + 24], [[0, 'var(--b-arm1)'], [.16, 'var(--b-arm2)'], [.46, 'var(--b-arm3)'], [.75, 'var(--b-arm4)'], [1, 'var(--b-arm5)']]), 'stroke="#0a0b0c" stroke-width="1"') +
      S(vloei([[BB[0] - 14, BB[1] - 20.6], [BB[0] + 4, BB[1] - 24], [BB[0] + 34, BB[1] - 16.7], [BB[0] + 88, BB[1] - 8.7], [BB[0] + 146, BB[1] - 6]]), '#fff', 1.4, 'opacity=".55"') +
      S(vloei([[BB[0] + 26, BB[1] + 9], [BB[0] + 88, BB[1] + 9.5], [BB[0] + 138, BB[1] + 11]]), '#000', 1.2, 'opacity=".35"') +
      C(BB, 11.5, '#1a1b1d', 'stroke="#898e94" stroke-width="1.3"') + K(BB, 6.6, '#4b4f54', 2.4, 'stroke-dasharray="2.6 1.55"') +
      C(eindCrank, 6.8, '#0c0d0e', 'stroke="#a2a7ac" stroke-width="1.3"');
    const verreCrank = C([BB[0] - 148, BB[1] - 4], 10, 'var(--b-arm3)', 'stroke="#6a6f75" stroke-width="1.2"') + P(lint([[BB[0], BB[1], 26], [BB[0] - 70, BB[1] - 1, 20], [BB[0] - 148, BB[1] - 4, 20]]), 'var(--b-arm3)', 'stroke="#6a6f75" stroke-width="1.2" stroke-linejoin="round"');

    /* --- Derailleurs --- */
    const voorDer = P('M672 584Q671 577 678 577L696 575L702 602L692 612L676 610Z', '#26282b', 'stroke="#6f747a" stroke-width="1.1"') + S('M678 584L694 581', '#8b9096', 1.6) + C([699, 590], 3.4, '#a9adb0') +
      S('M638 664C650 645 672 627 704 613', '#4d5155', 9, 'stroke-linecap="round"') + S('M637 661C649 642 671 624 702 610', '#c2c5c7', 1.8, 'stroke-linecap="round"');
    const wieltje = c => C(c, 12, '#121314', 'stroke="#6b7076" stroke-width="1"') + K(c, 9.4, '#54585d', 3, 'stroke-dasharray="3 2.4"') + C(c, 3.6, '#b9bdc0');
    const kooiD = vloei([[402, 697], [410, 689], [424, 692], [430, 706], [434, 734], [446, 764], [457, 780], [456, 797], [441, 803], [428, 796], [425, 776], [419, 742], [405, 716]], true);
    const kooiGat = vloei([[418, 726], [425, 730], [430, 748], [436, 763], [429, 766], [424, 750]], true);
    const achterDer = wieltje(PULLEY_G) + wieltje(PULLEY_T) +
      P(kooiD + kooiGat, lin('ko', [412, 742], [444, 734], [[0, '#7b8086'], [.2, '#33363a'], [.7, '#1a1b1d'], [1, '#5f6469']]), 'fill-rule="evenodd" stroke="#6d7278" stroke-width=".9"') +
      C(PULLEY_T, 4.4, '#b4b8bb', 'stroke="#17181a" stroke-width="1"') +
      P(vloei([[326, 676], [334, 666], [348, 668], [358, 678], [382, 682], [410, 688], [428, 696], [433, 709], [424, 721], [404, 722], [378, 714], [352, 706], [342, 694], [330, 688]], true),
        lin('dl', [372, 672], [386, 722], [[0, 'var(--b-der1)'], [.3, 'var(--b-der2)'], [.65, '#1d1f21'], [1, '#0f1011']]), 'stroke="#5e6368" stroke-width="1"') +
      S(vloei([[356, 679], [382, 683.4], [410, 689.4], [427, 697]]), '#d4d8dc', 1.4, 'opacity=".7"') + S(vloei([[356, 700], [380, 704], [402, 711]]), '#000', 1.6, 'opacity=".6"') +
      C([340, 680], 6.2, '#2b2e31', 'stroke="#aeb3b7" stroke-width="1.5"') + C([340, 680], 2.4, '#0d0e0f') + C([361, 678], 5, '#c3c6c8', 'stroke="#3a3d40" stroke-width="1"') + C([361, 678], 2, '#232527') +
      G('b-grx', P(vloei([[396, 700], [402, 690], [418, 689], [430, 698], [432, 712], [420, 722], [402, 720]], true), '#43474c', 'stroke="#a2a7ac" stroke-width="1.2"') + S('M408 712L421 701', '#c8ccd0', 3, 'stroke-linecap="round"')) +
      G('b-accu', P('M366 693L398 700L394 717L362 709Z', '#3b3f44', 'stroke="#aeb3b8" stroke-width="1.2" stroke-linejoin="round"') + S('M371 699L390 703.4', '#8f959b', 1.6)) +
      G('b-kabel', S('M446 651C410 622 372 609 344 615C310 622 296 645 305 668L326 678', '#0e0f10', 4.6, 'stroke-linecap="round"') + S('M446 650C410 621 372 608 344 614C309 621 295 645 304 667', '#8f959b', 1.3) + S('M305 667L316 673.6', '#c9ccce', 5));
    const achterRem = P('M428 610Q440 600 452 608L470 628Q474 638 464 643L440 641Q428 634 428 610Z', '#1f2123', 'stroke="#62676d" stroke-width="1.2"') + C([442, 618], 4, '#0e0f10', 'stroke="#8b9096" stroke-width="1"');

    /* --- Vloer en contactschaduw --- */
    const vlek = (k, c, rx, ry, s) => {
      defs.push('<radialGradient id="' + id + k + '">' + stops(s) + '</radialGradient>');
      return '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + rx + '" ry="' + ry + '" fill="' + url(k) + '"/>';
    };
    const schaduw = [[0, '#000', .85], [.45, '#000', .4], [1, '#000', 0]];
    const vloer = G('b-gloed', vlek('f1', [800, 946], 760, 34, [[0, '#aeb6be', .34], [.5, '#8d949b', .14], [1, '#8d949b', 0]]), 'data-deel="gloed"') +
      G('b-schaduw', vlek('f2', [800, 946], 640, 17, [[0, '#000', .3], [.7, '#000', .14], [1, '#000', 0]]), 'data-deel="schaduw"') +
      '<g data-deel="achterschaduw">' + vlek('f3', [REAR[0], 943], 120, 8, schaduw) + '</g><g data-deel="voorschaduw">' + vlek('f4', [FRONT[0], 943], 120, 8, schaduw) + '</g>';

    const D = (naam, inhoud) => '<g data-deel="' + naam + '">' + inhoud + '</g>';
    const kettingLaag = k => '<g class="b-ketting" mask="' + url('kM') + '"><g clip-path="' + url(k) + '">' + ketting + '</g></g>';
    const lijf =
      '<g class="b-cam">' + vloer + '<g class="b-rit">' +
      D('verrearm', verreCrank) + D('frame', frameAchter) + D('rem', achterRem) + D('vork', vorkAchter) +
      D('achterwiel', wiel('w1', REAR)) + D('voorwiel', wiel('w2', FRONT, true)) +
      D('cassette', cassette) + D('ketting', kettingLaag('kA')) +
      D('pen', pen + zadel) + D('vork', vork) + D('zithouder', zitHouder) + D('buishouder', buisHouder) + D('frame', frame) +
      D('cockpit', cockpit) + D('derailleur', achterDer) + D('voorder', voorDer) + D('crank', crank) + D('ketting', kettingLaag('kV')) + D('arm', crankArm) +
      '</g></g>';

    return '<svg class="b-svg" viewBox="40 12 1520 962" role="img" aria-label="' + label.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '" focusable="false"><defs>' + defs.join('') + '</defs>' + lijf + '</svg>';
  }

  /* ---------- 4. Beweging per onderdeel ---------- */
  // van/tot: stuk van de voortgang. x, y, s: waar het onderdeel vandaan komt.
  const BAAN = {
    vork:       { van: .00, tot: .28, x: 82, y: 262, s: 1.1 },
    cockpit:    { van: .07, tot: .34, x: -66, y: -210, s: 1.1 },
    pen:        { van: .13, tot: .40, x: -72, y: -258, s: 1.1 },
    voorwiel:   { van: .34, tot: .64, x: 1080, y: 0, s: 1 },
    achterwiel: { van: .40, tot: .68, x: -1080, y: 0, s: 1 },
    zithouder:  { van: .54, tot: .70, x: 34, y: -10, s: 1.1 },
    buishouder: { van: .58, tot: .74, x: -8, y: -78, s: 1.1 },
    crank:      { van: .66, tot: .84, x: 46, y: 60, s: 1.5 },
    cassette:   { van: .70, tot: .86, x: -26, y: 34, s: 1.5 },
    derailleur: { van: .76, tot: .90, x: -46, y: 110, s: 1.25 },
    ketting:    { van: .83, tot: .99, x: 0, y: 0, s: 1 }
  };
  // onderdelen die uit meer stukken bestaan bewegen hier als een geheel
  BAAN.arm = BAAN.verrearm = BAAN.crank;
  BAAN.voorder = BAAN.rem = BAAN.derailleur;
  // punt waaromheen een onderdeel groter of kleiner wordt
  const DRAAIPUNT = {
    vork: [1166, 500], cockpit: [1190, 190], pen: [560, 180], achterwiel: REAR, voorwiel: FRONT, crank: BB, arm: BB, verrearm: BB,
    cassette: REAR, derailleur: [400, 720], voorder: [672, 620], rem: [450, 626], ketting: [570, 700],
    zithouder: [700, 540], buishouder: [845, 530]
  };
  const ONDERDELEN = Object.keys(DRAAIPUNT);
  const GROEPEN = ['s105', 'centaur', 'grx', 'ultegra', 'super_record'];

  // Staat het model op een donkere of lichte ondergrond?
  function isDonker(el) {
    for (let e = el; e; e = e.parentElement) {
      const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > .5)) return (+m[0] * .3 + +m[1] * .59 + +m[2] * .11) < 110;
    }
    return false;
  }

  function mount(element, opties) {
    if (!element) return null;
    const o = Object.assign({ mode: 'road', assembled: true, label: '' }, opties);
    const id = 'mlb' + (++teller) + '-';
    const doos = document.createElement('div');
    doos.className = 'b-bike';
    const naam = m => o.label || 'Getekende titanium fiets in ' + m + ' opzet, zijaanzicht';
    doos.innerHTML = teken(id, naam(o.mode === 'gravel' ? 'gravel' : 'road'));
    element.appendChild(doos);

    const svg = doos.firstChild, cam = svg.querySelector('.b-cam');
    const delen = {};
    svg.querySelectorAll('[data-deel]').forEach(g => (delen[g.dataset.deel] = delen[g.dataset.deel] || []).push(g));
    const kettingen = svg.querySelectorAll('.b-ketting'), masker = svg.querySelector('.b-kettingmasker');
    const rot = { achterwiel: delen.achterwiel[0].querySelectorAll('.b-rot'), voorwiel: delen.voorwiel[0].querySelectorAll('.b-rot') };

    const st = { p: o.assembled === false ? 0 : 1, draai: 0, mode: 'road' };
    doos.dataset.grond = o.ground || (isDonker(element) ? 'dark' : 'light');
    doos.dataset.groepenset = 's105';
    doos.dataset.wielset = 'carbon';

    // Schrijf alleen als de waarde echt veranderd is
    const vorige = new WeakMap();
    function zet(g, transform, dek) {
      dek = +dek.toFixed(3);
      const w = transform + '|' + dek;
      if (vorige.get(g) === w) return;
      vorige.set(g, w);
      g.setAttribute('transform', transform);
      g.style.opacity = dek;
      g.style.visibility = dek < .004 ? 'hidden' : '';
    }

    // Een onderdeel verschoven neerzetten. Wielen rollen zonder slippen: hoek = afstand / straal.
    // r is optioneel: graden om het eigen draaipunt, alleen de scrollscene gebruikt dat voor de crank.
    function plaats(k, x, y, s, dek, r) {
      const d = DRAAIPUNT[k];
      let tr = !x && !y && s === 1 ? '' : 'translate(' + n1(x + d[0] * (1 - s)) + ' ' + n1(y + d[1] * (1 - s)) + ')' + (s === 1 ? '' : ' scale(' + s.toFixed(4) + ')');
      if (r) tr += ' rotate(' + r.toFixed(2) + ' ' + d[0] + ' ' + d[1] + ')';
      delen[k].forEach(g => zet(g, tr, dek));
      if (rot[k]) {
        const hoek = x / (st.mode === 'gravel' ? R_GRAVEL : R_ROAD) * 57.2958 + st.draai * 360;
        const r = 'rotate(' + (hoek % 360).toFixed(2) + ' ' + d[0] + ' ' + d[1] + ')';
        if (vorige.get(rot[k]) !== r) { vorige.set(rot[k], r); rot[k].forEach(g => g.setAttribute('transform', r)); }
      }
    }
    // Ketting loopt langs de tandwielen dicht. Is hij rond, dan is het masker niet nodig.
    function kettingDicht(t) {
      if (vorige.get(masker) === t) return;
      vorige.set(masker, t);
      masker.setAttribute('stroke-dashoffset', (100 - t * 100).toFixed(2));
      kettingen.forEach(g => t >= 1 ? g.removeAttribute('mask') : g.setAttribute('mask', 'url(#' + id + 'kM)'));
    }
    function vloer(achterX, achterDek, voorX, voorDek, dek) {
      zet(delen.achterschaduw[0], 'translate(' + n1(achterX) + ' 0)', achterDek);
      zet(delen.voorschaduw[0], 'translate(' + n1(voorX) + ' 0)', voorDek);
      zet(delen.schaduw[0], '', dek);
      zet(delen.gloed[0], '', dek);
    }

    function werkBij() {
      const w = {};
      ONDERDELEN.forEach(k => {
        const b = BAAN[k], t = deel(st.p, b.van, b.tot), r = 1 - uit(zacht(t) * .55 + t * .45);
        const dek = k === 'ketting' ? +(t > 0) : rot[k] ? 1 - zacht(deel(r, .6, 1)) : zacht(deel(t, 0, .45));
        w[k] = [b.x * r, dek];
        plaats(k, b.x * r, b.y * r, 1 + (b.s - 1) * r, dek);
      });
      kettingDicht(zacht(deel(st.p, BAAN.ketting.van, BAAN.ketting.tot)));
      vloer(w.achterwiel[0], w.achterwiel[1], w.voorwiel[0], w.voorwiel[1], zacht(deel(st.p, .4, .68)));
    }

    const api = {
      el: doos, svg: svg,
      setProgress(p) { st.p = clamp(+p || 0, 0, 1); werkBij(); return api; },
      setMode(m) {
        st.mode = m === 'gravel' ? 'gravel' : 'road';
        doos.dataset.mode = st.mode;
        svg.setAttribute('aria-label', naam(st.mode));
        werkBij(); return api;
      },
      setOption(cat, opt) {
        if (cat === 'groepenset' && GROEPEN.includes(opt)) doos.dataset.groepenset = opt;
        if (cat === 'wielset' && (opt === 'alu' || opt === 'carbon')) doos.dataset.wielset = opt;
        return api;
      },
      spin(turns) { st.draai = +turns || 0; werkBij(); return api; },
      // Alleen voor de scrollscene: elk onderdeel los neerzetten en de camera in schermpixels
      scene: { plaats, frame(dek) { delen.frame.forEach(g => zet(g, '', dek)); }, kettingDicht, vloer, draai(t) { st.draai = t; }, cam(c) { cam.setAttribute('transform', c ? 'translate(' + (c.x - c.vx * c.z).toFixed(2) + ' ' + (c.y - c.vy * c.z).toFixed(2) + ') scale(' + c.z.toFixed(5) + ')' : ''); }, lift() {}, klaar() {} }
    };
    api.setMode(o.mode);
    // pas na de eerste tekening overgangen aanzetten, anders flitst de beginstand
    requestAnimationFrame(() => requestAnimationFrame(() => doos.classList.add('b-klaar')));
    return api;
  }

  window.MLBBike = { mount: mount };

  /* ---------- 5. Bitmaplagen voor telefoons ---------- */
  /* Een telefoon kan de hele SVG niet elk beeldje opnieuw tekenen, vooral Safari niet.
     Daarom wordt elk onderdeel een keer op een canvas gezet. Daarna schuift de browser alleen
     kant-en-klare plaatjes: transform en opacity, geen hertekenen, geen maskers.
     maakLagen geeft dezelfde functies als api.scene. */
  // Omtrek per onderdeel in tekeneenheden. Dubbele onderdelen staan er in tekenvolgorde: eerst achter, dan voor.
  const OMTREK = {
    gloed: [[36, 908, 1564, 984]], achterschaduw: [[244, 932, 488, 954]], voorschaduw: [[1112, 932, 1356, 954]],
    verrearm: [[560, 690, 748, 732]], frame: [[366, 346, 724, 716], [334, 184, 1138, 756]], rem: [[418, 594, 482, 652]],
    vork: [[1160, 564, 1224, 636], [1052, 250, 1258, 674]], achterwiel: [[60, 342, 672, 954]], voorwiel: [[928, 342, 1540, 954]],
    cassette: [[306, 588, 426, 708]], ketting: [[316, 600, 560, 806], [560, 616, 822, 806]], pen: [[412, 26, 654, 388]],
    cockpit: [[1010, 90, 1366, 288]], derailleur: [[288, 600, 468, 814]], voorder: [[624, 566, 716, 678]],
    crank: [[634, 622, 816, 804]], arm: [[694, 682, 894, 742]],
    zithouder: [[674, 466, 754, 594]], buishouder: [[792, 456, 890, 570]]
  };

  function maakLagen(fiets, doek, zoom) {
    const svg = fiets.svg, dpr = Math.min(window.devicePixelRatio || 1, 3), stijl = getComputedStyle(fiets.el);
    const defs = {};
    [].forEach.call(svg.querySelector('defs').children, function voeg(d) { if (d.id) defs[d.id] = d; else [].forEach.call(d.children, voeg); });
    const doos = document.createElement('div');
    doos.className = 'b-lagen';
    const lagen = [], teller = {};

    // Alleen de defs die een onderdeel echt gebruikt. Patronen met een verwijzing worden uitgeschreven.
    function nodig(tekst, al) {
      let uitvoer = '';
      (tekst.match(/#[\w-]+(?=\))/g) || []).forEach(m => {
        const k = m.slice(1);
        if (al[k] || !defs[k]) return;
        al[k] = 1;
        let d = defs[k];
        const bron = d.getAttribute('href');
        if (bron) {
          const b = defs[bron.slice(1)].cloneNode(true);
          b.id = k; b.setAttribute('patternTransform', d.getAttribute('patternTransform'));
          d = b;
        }
        const h = d.outerHTML;
        uitvoer += nodig(h, al) + h;
      });
      return uitvoer;
    }
    function bron(inhoud, vak, b, h) {
      let s = nodig(inhoud, {});
      s = '<defs>' + s + '</defs>' + inhoud;
      s = s.replace(/var\((--[\w-]+)(?:,([^)]*))?\)/g, (m, naam, anders) => stijl.getPropertyValue(naam).trim() || anders || '#000');
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + b + '" height="' + h + '" viewBox="' + [vak[0], vak[1], vak[2] - vak[0], vak[3] - vak[1]].join(' ') + '">' + s + '</svg>');
    }

    // Een onderdeel (of een deel ervan) als laag klaarzetten
    function laag(k, g, vak, o) {
      const kopie = g.cloneNode(true);
      ['transform', 'style', 'mask'].forEach(a => kopie.removeAttribute(a));
      [].forEach.call(kopie.querySelectorAll('.b-alu,.b-grx,.b-accu' + (o.mode ? ',' + (o.mode === 'road' ? '.b-gravel' : '.b-road') : '')), e => e.remove());
      [].forEach.call(kopie.querySelectorAll('.b-ketting'), e => e.removeAttribute('mask'));
      [].forEach.call(kopie.querySelectorAll('.b-rot'), e => e.removeAttribute('transform'));
      if (o.kies) o.kies(kopie);
      const z = (k === 'frame' ? zoom.frame : zoom.rest) * (/schaduw|gloed/.test(k) ? .5 : 1);
      const b = Math.max(1, Math.ceil((vak[2] - vak[0]) * z * dpr)), h = Math.max(1, Math.ceil((vak[3] - vak[1]) * z * dpr));
      const cv = document.createElement('canvas');
      cv.width = b; cv.height = h; cv.className = 'b-laag';
      cv.style.width = b / dpr + 'px'; cv.style.height = h / dpr + 'px'; cv.style.visibility = 'hidden';
      doos.appendChild(cv);
      lagen.push({ k: k, cv: cv, vak: vak, mode: o.mode, draait: !!o.draait, basis: (vak[2] - vak[0]) * dpr / b, b: b / dpr, h: h / dpr, src: () => bron(kopie.outerHTML, vak, b, h) });
    }
    [].forEach.call(svg.querySelectorAll('[data-deel]'), g => {
      const k = g.dataset.deel;
      if (k === 'schaduw') return;                         // alleen op lichte ondergrond
      const i = teller[k] = (teller[k] || 0) + 1, vak = OMTREK[k][i - 1];
      if (k === 'achterwiel' || k === 'voorwiel') {
        const zonder = (el, f) => [].slice.call(el.children).forEach(c => f(c) && c.remove());
        const isRot = c => c.classList.contains('b-rot');
        laag(k, g, vak, { draait: true, mode: null, kies: el => zonder(el, c => !isRot(c)) });
        ['road', 'gravel'].forEach(m => laag(k, g, vak, { mode: m, kies: el => { zonder(el, isRot); [].forEach.call(el.querySelectorAll('.b-rot'), c => c.remove()); } }));
        laag(k, g, vak, { draait: true, mode: 'gravel', kies: el => { const n = el.querySelector('.b-gravel .b-rot'); el.textContent = ''; el.appendChild(n); } });
      } else if (k === 'cockpit') ['road', 'gravel'].forEach(m => laag(k, g, vak, { mode: m }));
      else laag(k, g, vak, {});
    });

    // Een voor een tekenen, met lucht ertussen zodat scrollen soepel blijft
    let gestopt = false;
    const klaar = new Promise((goed, fout) => {
      let i = 0;
      (function volgende() {
        if (gestopt) return;
        if (i === lagen.length) return goed(api);
        const l = lagen[i++], im = new Image();
        im.onload = () => {
          try {
            l.cv.getContext('2d').drawImage(im, 0, 0, l.cv.width, l.cv.height);
            l.src = null;
            setTimeout(volgende, 0);
          } catch (e) { fout(e); }
        };
        im.onerror = () => fout(new Error('laag ' + l.k));
        im.src = l.src();
      })();
    });

    const stand = {}, api = {
      klaar: klaar, doos: doos,
      stop() { gestopt = true; doos.remove(); },
      plaats(k, x, y, s, dek, r) { stand[k] = [x, y, s, dek, r]; },
      frame(dek) { stand.frame = [0, 0, 1, dek]; },
      vloer(ax, ad, vx, vd, dek) { stand.achterschaduw = [ax, 0, 1, ad]; stand.voorschaduw = [vx, 0, 1, vd]; stand.gloed = [0, 0, 1, dek]; },
      kettingDicht(t) { api.ketting = t; },
      draai(t) { api.spin = t; },
      lift(y) { api.hoog = y; },
      cam(c) { api.c = c; },
      ketting: 1, spin: 0, hoog: 0, c: null, mode: 'road',
      // alles in een keer wegschrijven
      teken() {
        const c = api.c;
        lagen.forEach(l => {
          const p = stand[l.k];
          if (!p) return;
          let dek = l.mode && l.mode !== api.mode ? 0 : p[3];
          if (l.k === 'ketting') dek *= api.ketting;       // op telefoons vloeit de ketting in, zonder masker
          dek = Math.round(dek * 100) / 100;
          const st = l.cv.style;
          if (dek !== l.dek) { l.dek = dek; st.opacity = dek; st.visibility = dek < .01 ? 'hidden' : 'visible'; }
          if (dek < .01) return;
          const d = DRAAIPUNT[l.k] || [0, 0], grond = /schaduw|gloed/.test(l.k) ? 0 : api.hoog, s = p[2], k = c.z * s * l.basis;
          const op = (q, i) => (i ? c.y : c.x) + ((q - d[i]) * s + d[i] + p[i] + (i ? grond : 0) - (i ? c.vy : c.vx)) * c.z;
          let tr;
          if (l.draait) {
            const hoek = p[0] / (api.mode === 'gravel' ? R_GRAVEL : R_ROAD) * 57.2958 + api.spin * 360;
            tr = 'translate3d(' + (op(d[0], 0) - l.b / 2).toFixed(2) + 'px,' + (op(d[1], 1) - l.h / 2).toFixed(2) + 'px,0) rotate(' + (hoek % 360).toFixed(2) + 'deg) scale(' + k.toFixed(4) + ')';
          } else if (p[4]) {
            tr = 'translate3d(' + op(d[0], 0).toFixed(2) + 'px,' + op(d[1], 1).toFixed(2) + 'px,0) rotate(' + p[4].toFixed(2) + 'deg) scale(' + k.toFixed(4) + ') translate(' + ((l.vak[0] - d[0]) / l.basis).toFixed(2) + 'px,' + ((l.vak[1] - d[1]) / l.basis).toFixed(2) + 'px)';
          } else tr = 'translate3d(' + op(l.vak[0], 0).toFixed(2) + 'px,' + op(l.vak[1], 1).toFixed(2) + 'px,0) scale(' + k.toFixed(4) + ')';
          if (tr !== l.tr) { l.tr = tr; st.transform = tr; }
        });
      }
    };
    lagen.forEach(l => { if (l.draait) l.cv.style.transformOrigin = '50% 50%'; });
    doek.appendChild(doos);
    return api;
  }

  /* ---------- 6. De scrollscene ---------- */
  /* Een fiets, een doorlopend beeld:
     hero met foto > de foto gaat over in de tekening en rijdt naar het midden > uit elkaar > alleen het frame > gravelonderdelen erop > klaar.
     Tijden zijn delen van de scrollafstand (0 tot 1). */
  const TIJD = { reis: [.01, .215], uiteen: [.255, .395], weg: [.525, .63], frame: [.57, .65], wissel: .66, terug: [.68, .88] };
  /* De foto in de hero ligt precies over de tekening en gaat tijdens de rit naar het midden daarin over.
     op = tekening komt op onder de foto, opWiel = de wielen iets later, anders staan er dubbele spaken,
     af = foto verdwijnt, wiel = wielen draaien, arm = crank draait naar horizontaal
     hoek = stand van de crank op de foto in graden, vak = stuk van de tekening dat de foto beslaat
     wacht = zo lang (ms) krijgt de foto om te laden, daarna komt de tekening */
  const FOTO = { op: [.045, .09], opWiel: [.065, .105], af: [.08, .145], wiel: [.07, .215], arm: [.14, .235], hoek: -44.3, vak: [40, 12, 1560, 974], wacht: 2500 };
  // Wanneer elk bijschrift staat, in de volgorde van de lijst in story.html
  const TEKST = [[.165, .275], [.29, .53], [.59, .7], [.715, 2]];
  const LABELS = [.385, .415, .505, .53];

  /* Per onderdeel, in tekeneenheden:
     uit   = plek in het uiteengenomen beeld, langs de eigen as
     staand = afwijkende plek op een smal, hoog scherm
     weg   = verplaatsing daarna om het beeld te verlaten (rem, voorder en houders vervagen al onderweg)
     vanaf = waar het stuk bij het opbouwen vandaan komt, zonder deze regel: van opzij en dan langs de eigen as
     s     = iets dichterbij of verder weg
     t     = eigen stukje van [uit elkaar, weg, terug] */
  const DEEL = {
    voorwiel:   { uit: [390, 0], staand: [-64, 790], weg: [1500, 0], s: 1, t: [[0, .62], [0, .62], [.30, .66]] },
    achterwiel: { uit: [-470, 0], staand: [164, 790], weg: [-1500, 0], s: 1, t: [[.05, .67], [.05, .67], [.36, .72]] },
    ketting:    { uit: [40, 165], weg: [-1500, 60], s: 1, t: [[.1, .7], [.12, .76], [.8, 1]] },
    cassette:   { uit: [-95, 0], weg: [-1400, 0], vanaf: [-70, 0], s: 1.03, t: [[.16, .72], [.1, .72], [.6, .8]] },
    derailleur: { uit: [-108, 130], staand: [-90, 130], weg: [-1400, 60], vanaf: [-60, 120], s: 1.05, t: [[.2, .76], [.16, .78], [.66, .86]] },
    rem:        { uit: [25, -35], weg: [-1300, 0], vanaf: [30, -40], s: 1, t: [[.2, .76], [0, .5], [.7, .86]] },
    voorder:    { uit: [-70, -60], weg: [-1300, -20], vanaf: [-60, -50], s: 1.05, t: [[.24, .8], [.02, .54], [.7, .88]] },
    arm:        { uit: [355, 130], weg: [1400, 60], vanaf: [110, 120], s: 1.08, t: [[.22, .8], [.12, .76], [.58, .8]] },
    crank:      { uit: [300, 130], weg: [1400, 60], vanaf: [80, 120], s: 1.04, t: [[.26, .82], [.16, .8], [.54, .76]] },
    verrearm:   { uit: [300, 130], weg: [1400, 60], vanaf: [80, 120], s: 1, t: [[.26, .82], [.18, .82], [.54, .76]] },
    zithouder:  { uit: [22, -6], staand: [24, 27], weg: [-42, -150], vanaf: [34, -10], s: 1, t: [[.3, .84], [.02, .54], [.42, .62]] },
    buishouder: { uit: [-6, -50], staand: [112, 96], weg: [128, -150], vanaf: [-8, -78], s: 1, t: [[.34, .88], [0, .5], [.47, .67]] },
    cockpit:    { uit: [-42, -134], weg: [1400, -30], s: 1.02, t: [[.3, .9], [.2, .84], [.16, .46]] },
    pen:        { uit: [-38, -135], weg: [-1400, -30], s: 1.02, t: [[.34, .95], [.22, .86], [.2, .52]] },
    vork:       { uit: [45, 143], weg: [1400, 60], s: 1.02, t: [[.4, 1], [.26, .92], [.04, .36]] }
  };
  // Uitsneden in tekeneenheden: [links, boven, rechts, onder]
  const VAK = { fiets: [56, 22, 1544, 962], liggend: [-404, -118, 1924, 1064], staand: [206, -122, 1494, 1876], frame: [340, 180, 1140, 762], terug: [56, -180, 1544, 962] };
  /* Labels in het uiteengenomen beeld: p = tekstpunt, lijn = dunne aanwijslijn, mag een knik hebben
     kant = welke zijde van de tekst op p ligt: l(inks), r(echts), m(idden), o(nder) of b(oven)
     Staat een label niet in de lijst, dan is er op dat formaat geen plek voor. */
  const LABEL = {
    liggend: {
      cockpit: { p: [1404, -15], kant: 'l', lijn: [[1328, -15], [1392, -15]] },
      zadel: { p: [302, -92], kant: 'r', lijn: [[314, -92], [374, -92]] },
      frame: { p: [808, 212], kant: 'o', lijn: [[808, 222], [808, 259]] },
      serie: { p: [474, 262], kant: 'r', lijn: [[486, 262], [520, 262], [634, 440]] },
      groep: { p: [650, 976], kant: 'b' },
      wiel: { p: [1624, 294], kant: 'o', lijn: [[1624, 304], [1624, 346]] },
      houders: { p: [826, 386], kant: 'o' }
    },
    staand: {
      cockpit: { p: [1186, -92], kant: 'm' }, zadel: { p: [626, -78], kant: 'l' }, frame: { p: [796, 400], kant: 'm' },
      serie: { p: [510, 285], kant: 'r', lijn: [[522, 285], [545, 285], [636, 450]] },
      groep: { p: [850, 976], kant: 'b' }, wiel: { p: [850, 1740], kant: 'b' }
    }
  };

  /* Twee soorten:
     vol   = de hele scene, ook op telefoons en liggend
     vast  = gewone lijst: te laag scherm, of als er iets misgaat */
  function startScene() {
    const sectie = document.getElementById('top'), doek = sectie && sectie.querySelector('.st-bike');
    if (!doek || sectie.dataset.stBezig) return;
    sectie.dataset.stBezig = '1';
    const q = s => sectie.querySelector(s);
    const podium = q('.st-stage'), licht = q('.st-light'), lijst = q('.st-steps'), heroTekst = q('.hero_text'), labelVak = q('.st-labels'), lijnen = q('.st-lines path');
    const stappen = [].slice.call(lijst.children), labels = [].slice.call(labelVak.querySelectorAll('[data-label]'));
    const fiets = mount(doek, { mode: 'road', assembled: true, ground: 'dark', label: 'Getekend model van de titanium fiets' });

    // Foto: 'wacht' (laadt nog), 'klaar', of 'weg' (mislukt of te laat, dan alleen de tekening)
    const foto = q('.st-foto');
    let fotoStaat = foto ? 'wacht' : 'weg', fotoLaat = false, fotoZ = 1;
    function zetFoto(staat) {
      if (fotoStaat === staat) return;
      fotoStaat = staat;
      foto.style.display = staat === 'weg' ? 'none' : '';
      leesVoor();
      kiesVeilig();
      const el = staat === 'weg' ? doek : foto;
      if (el.animate && !rustig.matches) el.animate([{ opacity: 0 }, { opacity: getComputedStyle(el).opacity }], { duration: 350, easing: 'ease-out' });
    }
    // een schermlezer hoort de fiets een keer: de foto, of anders de tekening
    function leesVoor() { if (fotoStaat === 'weg') fiets.svg.removeAttribute('aria-hidden'); else fiets.svg.setAttribute('aria-hidden', 'true'); }
    function volgFoto() {
      if (!foto) return;
      const mis = () => { if (fotoStaat === 'wacht') zetFoto('weg'); };
      const goed = () => {
        const af = () => { if (fotoStaat === 'wacht') zetFoto('klaar'); else fotoLaat = true; };
        if (foto.decode) foto.decode().then(af, af); else af();
      };
      setTimeout(mis, FOTO.wacht);
      if (foto.complete) { if (foto.naturalWidth) goed(); else mis(); return; }
      foto.addEventListener('load', goed);
      foto.addEventListener('error', mis);
    }
    leesVoor();

    // Studiolicht als klein plaatje: een vlak van 260vw breed kost op een telefoon te veel geheugen
    (function () {
      const cv = document.createElement('canvas'), g = cv.getContext('2d');
      cv.width = 260; cv.height = 190;
      g.scale(1, 190 / 260);
      const v = g.createRadialGradient(130, 130, 0, 130, 130, 130);
      [[0, '#808386'], [.17, '#66696c'], [.34, '#45474a'], [.54, '#26282a'], [.74, '#101112'], [1, 'rgba(0,0,0,0)']].forEach(p => v.addColorStop(p[0], p[1]));
      g.fillStyle = v; g.fillRect(0, 0, 260, 260);
      licht.appendChild(cv);
    })();

    const rustig = matchMedia('(prefers-reduced-motion: reduce)');
    const bureau = matchMedia('(min-width: 821px) and (hover: hover) and (pointer: fine)');     // tekent rechtstreeks in SVG
    let soort = '', s = 0, doel = 0, vorigeTijd = 0, raf = 0, weg = 1, plakt = 0, mode = 'road', opbouw = 'liggend', begin = 0, eind = 0, houding = {}, slotFiets = null, stuk = false;
    let lagen = null, nieuw = null, lagenZoom = null, stand = -1;

    const kiesSoort = () => stuk || innerHeight < 220 ? 'vast' : 'vol';

    // Camera zo zetten dat een uitsnede precies in een stuk scherm past
    function pas(vak, x, y, b, h, max) {
      const z = Math.max(.01, Math.min(b / (vak[2] - vak[0]), h / (vak[3] - vak[1]), max || 9));
      return { x: x + b / 2, y: y + h / 2, z: z, vx: (vak[0] + vak[2]) / 2, vy: (vak[1] + vak[3]) / 2 };
    }

    function meet() {
      const B = podium.clientWidth, H = podium.clientHeight, rand = Math.max(10, B * .025), onder = Math.max(10, H * .03);
      weg = Math.max(1, sectie.offsetHeight - H);
      fiets.svg.setAttribute('viewBox', '0 0 ' + B + ' ' + H);
      const naast = lijst.offsetWidth < B * .7;          // laag, liggend scherm: bijschrift links, fiets rechts
      const smal = heroTekst.offsetWidth > B * .7;       // tekst boven de fiets in plaats van ernaast
      const T = naast ? H * .035 : lijst.offsetHeight + H * .012;
      const x0 = naast ? lijst.offsetWidth : rand, breed = B - rand - x0, hoog = H - T - (naast ? H * .035 : onder);
      houding.midden = pas(VAK.fiets, x0, T, breed, hoog);
      begin = smal ? .125 : TEKST[0][0];
      if (smal) {
        const ht = heroTekst.offsetHeight, rest = Math.max(H - ht - 6, 150);
        houding.hero = pas(VAK.fiets, B * .035, ht, B * .93, rest);
      } else houding.hero = pas(VAK.fiets, B * .012, H * .04, heroTekst.offsetLeft - B * .02, H * .93);
      // breedte van de foto past bij de hero, daarna alleen nog transform
      fotoZ = houding.hero.z;
      if (foto) foto.style.width = ((FOTO.vak[2] - FOTO.vak[0]) * fotoZ).toFixed(2) + 'px';
      eind = naast ? .795 : TEKST[3][0];      // liggend rolt het achterwiel eerst langs het bijschrift
      const los = naast ? VAK.liggend.slice(0, 3).concat(1120) : VAK.liggend;      // kleine tekening: het label onder de ketting vraagt meer ruimte
      const a = pas(los, x0, T, breed, hoog), b = pas(VAK.staand, x0, T, breed, hoog);
      opbouw = b.z > a.z ? 'staand' : 'liggend';
      houding.uiteen = opbouw === 'staand' ? b : a;
      houding.terug = pas(VAK.terug, x0, T, breed, hoog);      // ruimte boven de fiets, zodat zadel en stuur kunnen zakken
      houding.frame = naast ? pas(VAK.frame, x0, T, breed, hoog, houding.midden.z * 1.7) : pas(VAK.frame, B * .06, T, B * .88, hoog, houding.midden.z * 1.7);
      zetLabels();
    }

    function zetLabels() {
      const h = houding.uiteen, px = p => [h.x + (p[0] - h.vx) * h.z, h.y + (p[1] - h.vy) * h.z];
      let d = '';
      labelVak.dataset.opbouw = opbouw;
      labelVak.classList.toggle('is-klein', h.z < .27);
      labelVak.classList.toggle('is-mini', h.z < .17);
      labels.forEach(el => {
        const l = LABEL[opbouw][el.dataset.label];
        el.hidden = !l;
        if (!l) return;
        const p = px(l.p);
        el.style.transform = 'translate(' + n1(p[0]) + 'px,' + n1(p[1]) + 'px) translate(' + ({ l: '0', r: '-100%' }[l.kant] || '-50%') + ',' + ({ o: '-100%', b: '0' }[l.kant] || '-50%') + ')';
        el.style.textAlign = { l: 'left', r: 'right' }[l.kant] || 'center';
        if (l.lijn) d += 'M' + l.lijn.map(p => px(p).map(n1).join(' ')).join('L');
      });
      lijnen.setAttribute('d', d || 'M0 0');
    }

    /* Bitmaplagen maken of vernieuwen. Tot ze klaar zijn blijft de SVG (of de vorige set) in beeld.
       Lukt het niet, dan blijft de SVG gewoon werken. */
    function zorgVoorLagen() {
      if (bureau.matches || soort === 'vast' || !window.Promise) { ruimLagen(); return; }
      const z = { frame: houding.frame.z, rest: Math.max(houding.midden.z, houding.hero.z) * 1.03 }, oud = lagenZoom;
      if (oud && Math.abs(oud.frame / z.frame - 1) < .06 && Math.abs(oud.rest / z.rest - 1) < .06) return;
      lagenZoom = z;
      if (nieuw) nieuw.stop();
      const dit = nieuw = maakLagen(fiets, doek, z);
      dit.klaar.then(() => {
        if (nieuw !== dit) return;
        if (lagen) lagen.stop();
        lagen = dit; nieuw = null; stand = -1;
        toon(s);
        doek.classList.add('st-bitmap');
      }).catch(e => { laatsteFout = 'plaatjes: ' + (e && e.message || e); if (nieuw === dit) { dit.stop(); nieuw = null; } });
    }
    function ruimLagen() {
      if (nieuw) nieuw.stop();
      if (lagen) lagen.stop();
      lagen = nieuw = lagenZoom = null; stand = -1;
      doek.classList.remove('st-bitmap');
    }

    // Van de ene camerastand naar de andere: schermplek recht, vergroting gelijkmatig
    function tussen(a, b, t, tx) {
      const z = a.z * Math.pow(b.z / a.z, t);
      return { x: mix(a.x, b.x, tx == null ? t : tx), y: mix(a.y, b.y, t), z: z, vx: mix(a.vx, b.vx, t), vy: mix(a.vy, b.vy, t) };
    }

    function zetMode(m) {
      if (m !== mode) { mode = m; fiets.setMode(m); }
      if (lagen) lagen.mode = m;
    }
    function zetLicht(c, helder) {
      licht.style.transform = 'translate(' + n1(c.x) + 'px,' + n1(c.y) + 'px) scale(' + (c.z / houding.hero.z > 1 ? 1 + (c.z / houding.hero.z - 1) * .3 : 1).toFixed(3) + ')';
      licht.style.opacity = helder.toFixed(3);
    }

    // De foto volgt dezelfde camera als de tekening
    function plaatsFoto(c, dek) {
      foto.style.transform = 'translate3d(' + (c.x + (FOTO.vak[0] - c.vx) * c.z).toFixed(2) + 'px,' + (c.y + (FOTO.vak[1] - c.vy) * c.z).toFixed(2) + 'px,0) scale(' + (c.z / fotoZ).toFixed(5) + ')';
      foto.style.opacity = dek.toFixed(3);
    }

    // De volle scene
    function toonVol(v) {
      // te late foto: pas gebruiken als hij op dit punt toch niet te zien is
      if (fotoLaat && v >= FOTO.arm[1]) { fotoLaat = false; fotoStaat = 'klaar'; foto.style.display = ''; leesVoor(); }
      const sc = lagen || fiets.scene;
      const h = houding, bereik = (r, t) => deel(t, r[0], r[1]);
      const reis = bereik(TIJD.reis, v), u = bereik(TIJD.uiteen, v), w = bereik(TIJD.weg, v), t = bereik(TIJD.terug, v);
      zetMode(v >= TIJD.wissel ? 'gravel' : 'road');
      sc.lift(-LIFT * zacht(deel(v, TIJD.wissel - .02, TIJD.wissel + .02)));

      // camera
      let c = tussen(h.hero, h.midden, zacht(reis), zacht(deel(reis, .22, 1)));
      if (u > 0) c = tussen(h.midden, h.uiteen, zacht(deel(u, 0, .62)));
      if (w > 0) c = tussen(h.uiteen, h.frame, zacht(bereik(TIJD.frame, v)));
      if (t > 0) c = t < .5 ? tussen(h.frame, h.terug, zacht(deel(t, 0, .27))) : tussen(h.terug, h.midden, zacht(deel(t, .5, 1)));
      sc.cam(c);
      zetLicht(c, 1 - .38 * zacht(reis));

      // overgang van foto naar tekening
      const metFoto = fotoStaat !== 'weg', op = metFoto ? zacht(bereik(FOTO.op, v)) : 1, opWiel = metFoto ? zacht(bereik(FOTO.opWiel, v)) : 1;
      const hoek = metFoto ? FOTO.hoek * (1 - zacht(bereik(FOTO.arm, v))) : 0;
      if (foto) plaatsFoto(c, fotoStaat === 'klaar' ? 1 - zacht(bereik(FOTO.af, v)) : 0);

      // wielen draaien mee tijdens de rit omlaag, bovenop de afstand die ze zijwaarts afleggen
      sc.draai(zacht(metFoto ? bereik(FOTO.wiel, v) : reis) * 1.25);

      let wa = [0, 1], wv = [0, 1];
      ONDERDELEN.forEach(k => {
        const d = DEEL[k], E = opbouw === 'staand' && d.staand || d.uit, W = [E[0] + d.weg[0], E[1] + d.weg[1]];
        let x, y, sch, dek = 1;
        if (t > 0 || v >= TIJD.wissel) {
          // terug: wielen rollen over de grond, de rest schuift langs de eigen as op zijn plek
          const a = bereik(d.t[2], t), e = 1 - uit(zacht(a) * .4 + a * .6), f = 1 - e;
          if (k === 'voorwiel' || k === 'achterwiel') { x = (d.weg[0] > 0 ? 1700 : -1700) * e; y = 0; } else if (d.vanaf) { x = e * d.vanaf[0]; y = e * d.vanaf[1]; }
          else { x = e * e * W[0] + 2 * e * f * d.uit[0]; y = e * e * W[1] + 2 * e * f * d.uit[1]; }
          if (k === 'ketting') x = y = 0;
          sch = 1 + (d.vanaf ? .35 : (d.s - 1) * 3) * e;
          dek = k === 'ketting' ? +(a > 0) : zacht(deel(a, 0, .22));
        } else {
          const a = zacht(bereik(d.t[0], u)), b0 = bereik(d.t[1], w), b = b0 * b0 * (1.6 - .6 * b0);
          x = E[0] * a + d.weg[0] * b; y = E[1] * a + d.weg[1] * b;
          sch = 1 + (d.s - 1) * a;
          dek = 1 - (/rem|voorder|houder/.test(k) ? zacht(deel(b0, .1, .5)) : zacht(deel(b0, .72, 1)));
        }
        sc.plaats(k, x, y, sch, dek * (k === 'voorwiel' || k === 'achterwiel' ? opWiel : op), DRAAIPUNT[k] === BB ? hoek : 0);
        if (k === 'achterwiel') wa = [x, dek]; else if (k === 'voorwiel') wv = [x, dek];
      });
      sc.frame(op);
      const opGrond = t > 0 || v >= TIJD.wissel ? 1 : 1 - zacht(deel(u, 0, .4));
      sc.kettingDicht(t > 0 ? zacht(bereik(DEEL.ketting.t[2], t)) : 1);
      sc.vloer(wa[0], wa[1] * opGrond, wv[0], wv[1] * opGrond, t > 0 || v >= TIJD.wissel ? zacht(deel(t, .3, .7)) : opGrond);
      if (lagen) lagen.teken();

      // bijschriften en labels
      stappen.forEach((el, i) => {
        const a = i === 0 ? begin : i === 3 ? eind : TEKST[i][0], b = TEKST[i][1], inn = zacht(deel(v, a, a + .03)), uitt = zacht(deel(v, b - .03, b)), reisT = i ? 24 : 64;
        el.style.opacity = (inn * (1 - uitt)).toFixed(3);
        el.style.transform = 'translateY(' + n1((1 - inn) * reisT - uitt * 24) + 'px)';
      });
      labelVak.style.opacity = (zacht(deel(v, LABELS[0], LABELS[1])) * (1 - zacht(deel(v, LABELS[2], LABELS[3])))).toFixed(3);
    }

    const toon = toonVol;

    function leesScroll() {
      const boven = sectie.getBoundingClientRect().top - plakt;
      doel = clamp(-boven / weg, 0, 1);
      return boven > innerHeight || -boven > weg + innerHeight;      // buiten beeld
    }

    let laatsteFout = '';
    // Gaat er iets mis, dan nooit een dode pagina: terug naar de gewone versie
    function veilig(f) {
      return function (a) {
        try { f(a); } catch (e) {
          if (stuk) return;
          stuk = true; laatsteFout = String(e && e.message || e);
          if (window.console) console.error(e);
          try { kies(); } catch (e2) { sectie.classList.remove('st-live'); }
        }
      };
    }

    const tik = veilig(nu => {
      raf = 0;
      const dt = Math.min(64, Math.max(0, nu - (vorigeTijd || nu - 16))) / 1000;
      vorigeTijd = nu;
      if (leesScroll()) s = doel;    // buiten beeld: meteen de juiste stand
      s += (doel - s) * (1 - Math.exp(-dt * 10));        // klein beetje naijlen, voelt rustiger
      if (Math.abs(doel - s) < .0002) s = doel;
      toon(s);
      if (s !== doel) raf = requestAnimationFrame(tik); else vorigeTijd = 0;
    });
    const vraag = () => { if (!raf && soort !== 'vast') raf = requestAnimationFrame(tik); };

    let maat = '';
    const meetMaat = () => kiesSoort() + (sectie.classList.contains('st-live') ? podium.clientWidth + 'x' + podium.clientHeight : innerWidth);

    function kies() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      vorigeTijd = 0; stand = -1;
      soort = kiesSoort();
      sectie.classList.toggle('st-live', soort !== 'vast');
      doek.style.opacity = '';
      if (soort === 'vast') {
        // hero met complete fiets, de stappen als lijst, daaronder de complete gravelfiets
        ruimLagen();
        stappen.concat(labelVak, licht).forEach(el => { el.style.opacity = ''; el.style.transform = ''; });
        fiets.svg.setAttribute('viewBox', '40 12 1520 962');
        fiets.scene.cam(); fiets.scene.draai(0); mode = 'road';
        fiets.setMode('road').setProgress(1);
        // met foto blijft van de tekening alleen de vloer over
        fiets.scene.frame(fotoStaat === 'weg' ? 1 : 0);
        if (fotoStaat !== 'weg') ONDERDELEN.forEach(k => fiets.scene.plaats(k, 0, 0, 1, 0));
        if (foto) { foto.style.width = foto.style.transform = ''; foto.style.opacity = fotoStaat === 'klaar' ? 1 : 0; }
        if (!slotFiets) slotFiets = mount(q('.st-end'), { mode: 'gravel', ground: 'dark', label: 'Getekend model van de titanium fiets in gravel opzet' });
      } else {
        plakt = parseFloat(getComputedStyle(podium).top) || 0;
        meet(); leesScroll(); s = doel; toon(s);
        zorgVoorLagen();
      }
      maat = meetMaat();
    }
    const kiesVeilig = veilig(kies);
    // op telefoons geeft de adresbalk ook een resize: alleen opnieuw meten als er echt iets verandert
    const misschien = () => { if (meetMaat() !== maat) kiesVeilig(); };

    // Safari voor versie 14 kent alleen addListener
    [rustig, bureau].forEach(m => m.addEventListener ? m.addEventListener('change', kiesVeilig) : m.addListener(kiesVeilig));
    addEventListener('scroll', vraag, { passive: true });
    addEventListener('resize', misschien);
    addEventListener('orientationchange', () => setTimeout(misschien, 250));
    addEventListener('pageshow', vraag);
    let tekstHoogte = heroTekst.offsetHeight;
    const naLetters = () => { tekstHoogte = heroTekst.offsetHeight; kiesVeilig(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(naLetters);
    if (window.ResizeObserver) new ResizeObserver(() => { if (Math.abs(heroTekst.offsetHeight - tekstHoogte) > 1 && soort !== 'vast') naLetters(); }).observe(heroTekst);
    kiesVeilig();
    volgFoto();

    // mylastbike.com/?test toont onderin wat dit toestel met de scene doet, handig bij een melding
    if (/[?&]test\b/.test(location.search)) {
      const t = document.createElement('p');
      t.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;margin:0;padding:8px 12px;background:#fff;color:#000;font:13px/1.4 system-ui;overflow-wrap:anywhere';
      document.body.appendChild(t);
      setInterval(() => {
        t.textContent = 'versie 20270101a | scene: ' + soort + (sectie.classList.contains('st-live') ? '' : ' (uit)') + ' | stand ' + Math.round(s * 100) + '% | tekening: ' + (lagen ? 'plaatjes' : 'svg') +
          ' | foto: ' + fotoStaat + ' | minder beweging: ' + (rustig.matches ? 'aan' : 'uit') + ' | ' + innerWidth + 'x' + innerHeight + ' | fout: ' + (laatsteFout || 'geen') + ' | ' + navigator.userAgent;
      }, 300);
    }
  }

  function begin() {
    try { startScene(); } catch (e) { if (window.console) console.error(e); }      // site.js zet dan een foto neer
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin); else begin();
})();
