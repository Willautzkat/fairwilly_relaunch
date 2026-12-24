/* KI-Seite: Überschrift und Pixel-Szenen. Alles läuft nur im sichtbaren Bereich
   und ruht bei „Bewegung anhalten“. Ohne JavaScript stehen alle Texte fertig da. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, win = window;
  function all(s, el) { return [].slice.call((el || doc).querySelectorAll(s)); }
  function still() { return root.classList.contains('is-still'); }

  /* 1. Die Überschrift erscheint einmal Wort für Wort. Danach leuchtet im Hintergrund ab und zu ein anderer Weg auf. */
  var kopf = doc.getElementById('ki-kopf');
  if (kopf) {
    var worte = all('.nw__w', kopf);
    if (!still()) {
      kopf.classList.add('is-lauf');
      worte.forEach(function (w, i) { win.setTimeout(function () { w.classList.add('is-da'); if (i === worte.length - 1) win.setTimeout(function () { kopf.classList.remove('is-lauf'); }, 600); }, 250 + i * 170); });
    }
    var wegNr = 0;
    win.setInterval(function () { if (!doc.hidden && !still() && win.fwWeg) win.fwWeg(++wegNr); }, 3200);
  }

  /* ------------------------------------------------------------------------
     2. Pixel-Szenen: ein Raster aus Kästchen, das acht Mal pro Sekunde neu gesetzt wird.
     Jede Szene ist eine Funktion (Raster, Bildnummer).
     ruhe = das Bild, das bei angehaltener Bewegung steht: immer das fertige Ergebnis.
     ------------------------------------------------------------------------ */
  var FARBE = { h: '#2F3A2B', m: '#50634A', k: '#EAF6B4', a: '#CBE44C', b: '#97DA72', c: '#63D198' };
  function mix(t) { t = Math.round(t * 9) / 9; return 'rgb(' + Math.round(203 - 104 * t) + ',' + Math.round(228 - 19 * t) + ',' + Math.round(76 + 76 * t) + ')'; }
  function Raster(sp, ze) { this.sp = sp; this.ze = ze; this.z = []; }
  Raster.prototype = {
    leer: function () { this.z = []; },
    p: function (x, y, f) { if (x >= 0 && y >= 0 && x < this.sp && y < this.ze) this.z[y * this.sp + x] = f; },
    f: function (x, y, b, h, f) { for (var i = 0; i < b; i++) for (var j = 0; j < h; j++) this.p(x + i, y + j, f); },
    r: function (x, y, b, h, f) { this.f(x, y, b, 1, f); this.f(x, y + h - 1, b, 1, f); this.f(x, y, 1, h, f); this.f(x + b - 1, y, 1, h, f); },
    /* Bild aus Zeichen: Punkt = leer */
    b: function (x, y, bild) { for (var j = 0; j < bild.length; j++) for (var i = 0; i < bild[j].length; i++) if (bild[j][i] !== '.') this.p(x + i, y + j, bild[j][i]); }
  };
  function anteil(n, von, bis) { var u = Math.max(0, Math.min(1, (n - von) / (bis - von))); return u * u * (3 - 2 * u); }
  function zwischen(a, b, u) { return Math.round(a + (b - a) * u); }
  function zufall(n) { var v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }
  var HAKEN = ['......d', '.....dd', 'd...dd.', 'dd.dd..', '.ddd...', '..d....'];

  var SZENEN = {
    /* Kopf: Durcheinander kommt links an, geordnet geht es rechts weiter */
    kopf: { bilder: 0, ruhe: 90, male: function (g, n) {
      var i, x, y, k;
      for (i = Math.floor((n - 30) / 5); i <= n / 5 + 1; i++) {
        x = n - i * 5 - 4; if (x > 15) continue;
        y = 2 + Math.floor(zufall(i) * 14); k = 2 + Math.floor(zufall(i + 50) * 3);
        g.f(x, y + (x > 9 ? Math.round((9 - y) * (x - 9) / 9) : 0), k, 2, i % 3 ? 'h' : 'm');
      }
      for (i = Math.floor((n - 30) / 6); i <= n / 6; i++) {
        x = 27 + n - i * 6; if (x < 27) continue;
        for (k = 0; k < 12; k++) if (x + k % 4 > 29) g.f(x + k % 4, 5 + (k >> 2) * 5, 1, 3, 'd');
      }
      /* Der Assistent in groß */
      g.f(14, 0, 15, 20, '');
      g.f(15, 5, 13, 13, 'h'); g.f(14, 9, 1, 4, 'd'); g.f(28, 9, 1, 4, 'd');
      g.f(21, 3, 1, 2, 'h'); g.f(20, 1, 3, 2, n % 12 < 6 ? 'd' : 'm');
      var zu = n % 40 === 0, dx = n % 40 > 24 ? 1 : n % 40 < 14 ? -1 : 0;
      g.f(18 + dx, zu ? 9 : 8, 2, zu ? 1 : 3, 'd'); g.f(23 + dx, zu ? 9 : 8, 2, zu ? 1 : 3, 'd');
      k = n % 8; g.f(18, 14, 7, 1, 'm'); g.f(18 + (k < 5 ? k : 8 - k), 14, 3, 1, 'd');
    } },
    /* Anfragen: ein Gespräch füllt nach und nach eine Karte */
    anfragen: { bilder: 88, ruhe: 74, male: function (g, n) {
      [[1, 6, 9, 'h'], [10, 0, 7, 'd'], [22, 4, 11, 'h'], [32, 0, 9, 'd'], [44, 7, 8, 'h']].forEach(function (b, i) {
        var w = Math.min(b[2], Math.max(0, n - b[0]) * 2);
        if (w) g.f(b[3] === 'h' ? b[1] + b[2] - w : b[1], 2 + i * 3, w, 2, b[3] === 'h' ? 'm' : 'd');
      });
      g.r(18, 1, 14, 18, 'h'); g.f(18, 1, 14, 2, 'h');
      [6, 28, 50].forEach(function (s, i) {
        g.f(20, 5 + i * 2, 2, 1, 'm'); g.f(23, 5 + i * 2, 7, 1, 'h');
        g.f(23, 5 + i * 2, zwischen(0, [7, 5, 6][i], anteil(n, s, s + 6)), 1, 'd');
      });
      if (n > 60) g.b(22, 12, HAKEN);
    } },
    /* Wissen: Frage, die passende Zeile wird gefunden, Antwort */
    wissen: { bilder: 84, ruhe: 70, male: function (g, n) {
      var L = [11, 9, 12, 8, 11, 10, 7], i, z = Math.floor((n - 14) / 4);
      g.r(16, 0, 16, 20, 'h');
      for (i = 0; i < 7; i++) g.f(18, 3 + i * 2, L[i], 1, 'h');
      if (n > 13 && z < 4) g.f(18, 3 + z * 2, L[z], 1, 'm');
      if (n >= 30) g.f(17, 10, 14, 3, 'h'), g.f(18, 11, L[4], 1, 'd');
      g.f(0, 3, Math.min(10, Math.max(0, n - 2) * 2), 2, 'm');
      if (n > 8) g.f(0, 5, 1, 1, 'm');
      if (n >= 34 && n < 44) { i = n % 6; for (z = 0; z < 3; z++) if (i > z * 1.5) g.f(3 + z * 2, 12, 1, 1, 'k'); }
      if (n >= 44) { i = Math.min(12, (n - 43) * 2); g.f(1, 10, i, 5, 'd'); g.f(1, 15, 2, 1, 'd'); if (n > 50) { g.f(3, 11, 7, 1, 'z'); g.f(3, 13, 5, 1, 'z'); } }
    } },
    /* Ablauf: ein Paket wandert von Programm zu Programm */
    ablauf: { bilder: 64, ruhe: 50, male: function (g, n) {
      var an = [n >= 2, n >= 20, n >= 38], x = [0, 12, 24], B = [
        ['dddd', 'd..d', 'dddd', '....'], ['.dd.', 'dddd', 'dddd', '.dd.'], ['d...', 'd.d.', 'dddd', 'dddd']];
      x.forEach(function (x0, i) {
        g.f(x0, 6, 8, 8, 'h'); if (an[i]) g.r(x0, 6, 8, 8, 'd');
        B[i].forEach(function (z, j) { for (var q = 0; q < 4; q++) if (z[q] === 'd') g.p(x0 + 2 + q, 8 + j, an[i] ? 'd' : 'm'); });
      });
      [8, 20].forEach(function (v, i) {
        for (var q = 0; q < 4; q++) g.f(v + q, 10, 1, 1, an[i + 1] ? 'd' : 'h');
        var s = 9 + i * 18, u = anteil(n, s, s + 11);
        if (n >= s && n < s + 11) g.f(zwischen(v - 2, v + 4, u), 9, 2, 2, 'k');
      });
      if (n >= 42) g.b(25, 0, ['.....d', '....dd', 'd..dd.', 'dddd..', '.dd...']);
    } },
    /* Dokument: Angaben fliegen in die Vorlage */
    dokument: { bilder: 84, ruhe: 72, male: function (g, n) {
      g.r(15, 0, 17, 20, 'h'); g.f(17, 2, 8, 1, 'm');
      [[8, 5], [24, 8], [40, 11]].forEach(function (d, i) {
        var u = anteil(n, d[0], d[0] + 9), y = 4 + i * 5;
        g.f(17, d[1], 4, 2, 'h'); g.f(23, d[1] + 1, 7, 1, 'h');
        g.r(0, y, 9, 2, 'h');
        g.f(zwischen(1, 23, u), zwischen(y, d[1], u), 7, 2, 'd');
      });
      if (n > 56) g.b(23, 14, ['.....d.', '.d..dd.', '.dddd..', '..dd...']);
    } },
    /* Ordnen: verstreute Nachrichten sammeln sich in drei Stapeln */
    ordnen: { bilder: 92, ruhe: 80, male: function (g, n) {
      var S = [[1, 2], [8, 0], [4, 6], [11, 5], [0, 10], [7, 10], [12, 11], [3, 14], [9, 16]], z = [1, 0, 2, 0, 1, 2, 1, 0, 2], hoehe = [0, 0, 0];
      [15, 21, 27].forEach(function (x, i) { g.f(x, 18, 5, 1, ['a', 'b', 'c'][i]); });
      S.forEach(function (p, i) {
        var s = 10 + i * 5, u = anteil(n, s, s + 10), q = z[i], y = 15 - hoehe[q]++ * 3;
        var w = u ? 0 : Math.round(Math.sin(n * .35 + i * 2) * .6);
        g.f(zwischen(p[0], [15, 21, 27][q], u), zwischen(p[1] + w, y, u), 5, 2, u > .55 ? ['a', 'b', 'c'][q] : i % 2 ? 'm' : 'h');
      });
    } }
  };

  function Buehne(cv) {
    var c = cv.getContext('2d'), s = this;
    s.cv = cv; s.n = 0; s.sicht = false; s.zelle = 0;
    s.setze = function (name) { s.szene = SZENEN[name]; s.n = 0; var k = name === 'kopf'; s.g = new Raster(k ? 44 : 32, 20); s.zeige(); };
    s.masse = function () {
      /* Jedes Kästchen ist eine ganze Zahl Bildpunkte groß, der Rest verteilt sich auf den Rand. So bleibt alles scharf. */
      var d = Math.min(win.devicePixelRatio || 1, 3), b = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d);
      if (!b || !h || (b === cv.width && h === cv.height && s.zelle)) return;
      s.zelle = Math.max(1, Math.floor(Math.min(b / s.g.sp, h / s.g.ze + .01))); cv.width = b; cv.height = h; s.zeige();
    };
    s.zeige = function () {
      if (!s.zelle) return;
      var g = s.g, z = s.zelle, l = Math.max(1, Math.round(z * .18)), x, y, f, ox = Math.floor((cv.width - z * g.sp) / 2), oy = Math.floor((cv.height - z * g.ze) / 2);
      g.leer(); s.szene.male(g, still() ? s.szene.ruhe : s.n);
      c.clearRect(0, 0, cv.width, cv.height);
      for (y = 0; y < g.ze; y++) for (x = 0; x < g.sp; x++) {
        f = g.z[y * g.sp + x]; if (!f) continue;
        c.fillStyle = f === 'd' ? mix((x / g.sp + y / g.ze) / 2) : f === 'z' ? '#1E3A2A' : FARBE[f];
        c.fillRect(ox + x * z, oy + y * z, z - l, z - l);
      }
    };
    s.setze(cv.getAttribute('data-szene'));
    s.masse();
    if ('ResizeObserver' in win) new ResizeObserver(s.masse).observe(cv); else win.addEventListener('resize', s.masse);
    if ('IntersectionObserver' in win) new IntersectionObserver(function (en) { s.sicht = en[en.length - 1].isIntersecting; los(); }).observe(cv); else s.sicht = true;
  }
  var buehnen = [], uhr = 0;
  function schlag() {
    uhr = 0;
    if (still() || doc.hidden) return;
    buehnen.forEach(function (b) { if (b.sicht) { b.n++; if (b.szene.bilder && b.n >= b.szene.bilder) b.n = 0; b.zeige(); } });
    los();
  }
  function los() { if (!uhr && !still() && !doc.hidden && buehnen.some(function (b) { return b.sicht; })) uhr = win.setTimeout(schlag, 125); }
  all('canvas[data-szene]').forEach(function (cv) { buehnen.push(new Buehne(cv)); });
  los();
  doc.addEventListener('visibilitychange', los);
  new MutationObserver(function () { buehnen.forEach(function (b) { b.zeige(); }); los(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* 3. Aufgaben: Zur offenen Aufgabe läuft rechts die passende Szene. Auf schmalen Fenstern steht sie in der Aufgabe selbst. */
  var faelle = doc.getElementById('faelle');
  if (faelle) {
    var liste = all('.fall', faelle), kasten = faelle.querySelector('.faelle__b'), buehne = buehnen.filter(function (b) { return kasten.contains(b.cv); })[0];
    var schmal = win.matchMedia('(max-width:63.99rem)'), offen = liste[0];
    var platz = function () {
      var ziel = schmal.matches ? offen.querySelector('.fall__i') : faelle;
      if (kasten.parentNode !== ziel) ziel.appendChild(kasten);
    };
    liste.forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (!d.open) return;
        /* Ältere Browser kennen die Gruppe über „name“ noch nicht */
        liste.forEach(function (x) { if (x !== d) x.open = false; });
        if (offen !== d) { offen = d; platz(); buehne.setze(d.getAttribute('data-szene')); }
      });
    });
    platz();
    if (schmal.addEventListener) schmal.addEventListener('change', platz);
  }
})();
