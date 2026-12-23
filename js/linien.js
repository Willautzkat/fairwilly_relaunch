/* Fairwilly: alle bewegten Linien (Hero, Seitenköpfe, Kontakt, KI-Seite).
   Diese Datei läuft als Worker neben der Seite. Scrollen, Tippen und Klicken warten dadurch
   nie auf das Zeichnen. Kann ein Browser das nicht, lädt main.js dieselbe Datei ganz normal
   in die Seite, das Ergebnis sieht gleich aus. Gesprochen wird nur über Nachrichten. */
(function (self) {
  'use strict';

  var TAU = Math.PI * 2, BAND = {}, MALER = {}, F = {}, raf = 0, still = false, zu = false, rollt = -1e4, takt = 28;
  var imWorker = typeof document === 'undefined';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ------------------------------------------------------------------------
     Linienbündel: jedes Band besteht aus n feinen Linien zwischen zwei Kanten.
     Kreuzen sich die Kanten, dreht sich das Band wie ein Tuch.
     ------------------------------------------------------------------------ */
  /* Verlauf der Linien je Grün-Fassung: hell für weiße, dunkel für schwarze Abschnitte */
  var PAL = { light: [[176, 205, 40], [52, 158, 100]], dark: [[203, 228, 76], [99, 209, 152]] };
  function ton(c, sh) { return c.map(function (v) { return Math.round(clamp(v * sh, 0, 255)); }).join(','); }
  function edge(e, xn, t) { return e.b + e.a1 * Math.sin(TAU * e.k1 * xn + e.w1 * t + e.p1) + e.a2 * Math.sin(TAU * e.k2 * xn + e.w2 * t + e.p2); }
  function E(b, a1, k1, w1, p1, a2, k2, w2, p2) { return { b: b, a1: a1, k1: k1, w1: w1, p1: p1, a2: a2, k2: k2, w2: w2, p2: p2 }; }

  /* ab: Links davon liegt auf breiten Fenstern eine deckende Fläche über den Linien.
     Dort zu zeichnen wäre Arbeit, die niemand sieht. */
  BAND['wave-hero'] = {
    ab: .28, speed: .85, lw: .9,
    ribbons: [
      { n: 40, sh: 1, al: .62, a: E(.52, .22, .46, .17, 2.5, .05, 1.7, .26, .7), b: E(.84, .17, .55, .21, 3.5, .05, 1.4, .22, 2.1) },
      { n: 30, sh: .82, al: .46, a: E(.68, .18, .58, .2, .5, .05, 1.5, .3, 1.2), b: E(.92, .13, .64, .16, 1.6, .06, 1.2, .25, .2) },
      { n: 26, sh: 1.1, al: .6, a: E(.22, .14, .5, .14, 4.4, .04, 1.9, .28, .4), b: E(.44, .19, .42, .19, 5.2, .04, 1.3, .21, 3.0) }
    ],
    narrow: [
      { n: 22, sh: 1, al: .62, a: E(.105, .045, .7, .2, 2.5, .012, 1.9, .3, .7), b: E(.19, .04, .85, .23, 3.5, .012, 1.5, .25, 2.1) },
      { n: 16, sh: .82, al: .46, a: E(.14, .035, .9, .22, .5, .012, 1.6, .3, 1.2), b: E(.21, .03, 1.0, .18, 1.6, .012, 1.3, .26, .2) },
      { n: 14, sh: 1.1, al: .6, a: E(.06, .03, .8, .16, 4.4, .01, 2.0, .28, .4), b: E(.115, .035, .65, .2, 5.2, .01, 1.4, .22, 3.0) }
    ]
  };

  /* Seitenkopf der Unterseiten: dieselben Linien, langsamer und blasser */
  BAND['wave-kopf'] = {
    speed: .55, lw: .9, fadeLeft: .58,
    ribbons: [
      { n: 24, sh: 1, al: .5, a: E(.34, .16, .5, .13, 1.8, .04, 1.6, .2, .6), b: E(.62, .15, .58, .16, 3.1, .04, 1.3, .18, 2.2) },
      { n: 18, sh: 1.08, al: .34, a: E(.56, .14, .6, .15, 4.2, .04, 1.4, .22, 1.4), b: E(.8, .12, .66, .13, 5.3, .04, 1.1, .19, .3) }
    ],
    narrow: [
      { n: 14, sh: 1, al: .45, a: E(.3, .09, .72, .15, 1.8, .03, 1.7, .22, .6), b: E(.56, .08, .84, .18, 3.1, .03, 1.4, .2, 2.2) },
      { n: 10, sh: 1.08, al: .3, a: E(.52, .08, .86, .17, 4.2, .03, 1.5, .24, 1.4), b: E(.74, .07, .72, .15, 5.3, .03, 1.2, .2, .3) }
    ]
  };

  BAND['wave-contact'] = {
    speed: .8, lw: .9, dark: true, fadeLeft: .66, t0: 40,
    ribbons: [
      { n: 28, sh: 1, al: .42, a: E(.3, .2, .5, .16, 1.1, .05, 1.6, .25, .9), b: E(.62, .2, .6, .2, 2.2, .05, 1.3, .22, 2.4) },
      { n: 22, sh: 1.08, al: .3, a: E(.5, .18, .62, .19, 4.0, .05, 1.4, .3, 1.5), b: E(.78, .14, .7, .15, 5.1, .05, 1.1, .24, .1) }
    ]
  };

  /* Alles, was sich nur mit der Größe ändert, wird hier einmal vorbereitet */
  function bandGroesse(s) {
    var cfg = s.cfg, W = s.pw, H = s.ph, j, g, S;
    s.set = (cfg.narrow && s.w < 768) ? cfg.narrow : cfg.ribbons;
    /* Stützpunkte je Linie. Wenige Punkte halten das Zeichnen billig, die Kurven bleiben rund. */
    S = s.S = s.w < 700 ? 20 : 34;
    s.xs = new Float32Array(S + 1); s.xn = new Float32Array(S + 1); s.ya = new Float32Array(S + 1); s.yb = new Float32Array(S + 1);
    s.j0 = 0;
    for (j = 0; j <= S; j++) {
      s.xn[j] = j / S * 1.1 - .05; s.xs[j] = s.xn[j] * W;
      if (cfg.ab && s.w >= 1024 && s.xn[j] <= cfg.ab) s.j0 = j;
    }
    s.farbe = s.set.map(function (R) {
      var p = PAL[cfg.dark ? 'dark' : 'light'], al = R.al.toFixed(3), v = s.c.createLinearGradient(W * .15, 0, W * .95, 0);
      v.addColorStop(0, 'rgba(' + ton(p[0], R.sh || 1) + ',' + al + ')');
      v.addColorStop(1, 'rgba(' + ton(p[1], R.sh || 1) + ',' + al + ')');
      return v;
    });
    s.blende = null;
    if (cfg.fadeLeft) {
      g = s.c.createLinearGradient(0, 0, W * cfg.fadeLeft, 0);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      s.blende = g;
    }
  }
  function bandMale(s) {
    var c = s.c, W = s.pw, H = s.ph, S = s.S, xs = s.xs, ya = s.ya, yb = s.yb, t = s.t + s.shift, r, i, j, u, y, z, R;
    c.clearRect(0, 0, W, H);
    c.lineWidth = (s.cfg.lw || 1) * s.d * s.k;
    for (r = 0; r < s.set.length; r++) {
      R = s.set[r];
      for (j = s.j0; j <= S; j++) { ya[j] = H * edge(R.a, s.xn[j], t); yb[j] = H * edge(R.b, s.xn[j], t); }
      c.strokeStyle = s.farbe[r];
      for (i = 0; i < R.n; i++) {
        u = R.n > 1 ? i / (R.n - 1) : 0; j = s.j0;
        y = ya[j] + (yb[j] - ya[j]) * u;
        c.beginPath();
        c.moveTo(xs[j], y);
        for (j++, y = ya[j] + (yb[j] - ya[j]) * u; j < S; j++, y = z) {
          z = ya[j + 1] + (yb[j + 1] - ya[j + 1]) * u;
          c.quadraticCurveTo(xs[j], y, (xs[j] + xs[j + 1]) * .5, (y + z) * .5);
        }
        c.lineTo(xs[S], y);
        c.stroke();
      }
    }
    if (s.blende) {
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = s.blende; c.fillRect(0, 0, W * s.cfg.fadeLeft, H);
      c.globalCompositeOperation = 'source-over';
    }
  }

  /* ------------------------------------------------------------------------
     KI-Seite
     ------------------------------------------------------------------------ */
  function kurve(c, pt, n) {
    var p = pt(0), q; c.moveTo(p[0], p[1]);
    for (var k = 1; k <= n; k++) { q = pt(k / n); c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); p = q; }
    c.lineTo(p[0], p[1]);
  }

  /* Kopf: viele mögliche Wege aus einem Punkt. Mit jedem gewählten Wort leuchtet ein anderer auf. */
  var WEGE = 38, hell = [], ziel = 22, lauf = 0;
  for (var a = 0; a < WEGE; a++) hell.push(0);
  hell[ziel] = 1;
  function weg(i) { ziel = [22, 8, 18, 12, 25, 15][i % 6]; lauf = 0; }
  MALER['ki-wege'] = function (c, s, dt) {
    var schmal = s.w < 768, x0 = s.w * (schmal ? -.05 : .1), y0 = s.h * (schmal ? .5 : .74), L = s.w * 1.04 - x0, t = s.t;
    function pt(i) {
      var v = i / (WEGE - 1), ende = s.h * (-.12 + v * 1.2);
      return function (u) {
        var e = u * u * (3 - 2 * u);
        return [x0 + L * u, y0 + (ende - y0) * e + Math.sin(u * 4.2 + t * .38 + v * 5) * s.h * .045 * u + Math.sin(u * 8 - t * .27 + v * 9) * s.h * .014 * u];
      };
    }
    var g = c.createLinearGradient(x0, 0, s.w, 0);
    g.addColorStop(0, 'rgba(203,228,76,0)'); g.addColorStop(.35, 'rgba(203,228,76,.5)'); g.addColorStop(1, 'rgba(99,209,152,1)');
    c.lineWidth = 1; c.strokeStyle = g; c.globalAlpha = schmal ? .16 : .3; c.beginPath();
    for (var i = 0; i < WEGE; i++) kurve(c, pt(i), 14);
    c.stroke();
    lauf = Math.min(1, lauf + dt / 1.9);
    for (i = 0; i < WEGE; i++) {
      hell[i] += ((i === ziel ? 1 : 0) - hell[i]) * Math.min(1, dt * 2.6);
      if (hell[i] < .02) continue;
      c.globalAlpha = hell[i] * (schmal ? .5 : .9); c.lineWidth = 1.6; c.beginPath(); kurve(c, pt(i), 22); c.stroke();
    }
    if (dt && lauf < 1) {
      var p = pt(ziel)(1 - Math.pow(1 - lauf, 2));
      c.globalAlpha = Math.sin(lauf * Math.PI); c.fillStyle = '#CBE44C'; c.beginPath(); c.arc(p[0], p[1], 3.2, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;
  };

  /* Regeln: unruhige Linien laufen nach rechts und werden gerade und gleichmäßig. */
  MALER['ki-ordnung'] = function (c, s) {
    var n = 18, t = s.t, g = c.createLinearGradient(0, 0, s.w, 0);
    g.addColorStop(0, 'rgba(203,228,76,0)'); g.addColorStop(.18, 'rgba(203,228,76,.55)'); g.addColorStop(.72, 'rgba(99,209,152,.8)'); g.addColorStop(1, 'rgba(99,209,152,0)');
    c.strokeStyle = g; c.lineWidth = 1; c.globalAlpha = .5; c.beginPath();
    for (var i = 0; i < n; i++) (function (v, i) {
      kurve(c, function (u) {
        var r = Math.pow(Math.max(0, 1 - u * 1.5), 1.6), y = s.h * (.12 + v * .76);
        return [s.w * u, y + r * s.h * (.24 * Math.sin(u * 6 + i * 2.4 + t * .5) + .13 * Math.sin(u * 11 - t * .36 + i * 1.3))];
      }, 24);
    })(i / (n - 1), i);
    c.stroke(); c.globalAlpha = 1;
  };

  /* ------------------------------------------------------------------------
     Zeichenflächen: Größe, Takt, Ruhe
     ------------------------------------------------------------------------ */
  function groesse(s) {
    /* Zeichenfläche gedeckelt, damit große Bildschirme flüssig bleiben */
    s.d = Math.min(s.dpr, s.cfg ? 1.5 : 1.75, Math.sqrt((s.cfg ? 2.4e6 : 1.8e6) / (s.w * s.h))) * s.q;
    s.pw = Math.round(s.w * s.d); s.ph = Math.round(s.h * s.d);
    s.cv.width = s.pw; s.cv.height = s.ph;
    if (s.cfg) bandGroesse(s); else s.c.setTransform(s.d, 0, 0, s.d, 0, 0);
  }
  function male(s, dt) {
    if (s.cfg) { bandMale(s); return; }
    s.c.clearRect(0, 0, s.w, s.h); s.maler(s.c, s, dt);
  }

  /* Schwache Geräte: Dauert ein Bild über längere Zeit zu lange, wird die Zeichenfläche in zwei
     kleinen Schritten gröber. Hilft das nicht (zum Beispiel im Stromsparmodus des iPhones,
     der alles auf 30 Bilder begrenzt), geht es zurück zur vollen Schärfe. */
  function wache(s, ms) {
    if (s.fest) return;
    if (ms > 200) { s.n = 0; s.sum = 0; return; }
    s.sum += ms; s.n++;
    if (s.n < 90) return;
    var m = s.sum / s.n; s.n = 0; s.sum = 0;
    if (!s.warm) { s.warm = true; return; }
    if (s.vor && m > s.vor * .9) { s.q = s.qv; s.fest = true; groesse(s); return; }
    s.vor = 0;
    if (m > 24 && s.q > .7) { s.vor = m; s.qv = s.q; s.q = s.q > .9 ? .82 : .67; groesse(s); }
  }

  function bild(jetzt) {
    var id, s, dt, lebt = false;
    raf = 0;
    for (id in F) {
      s = F[id];
      if (!s.vis || !s.w) continue;
      lebt = true;
      /* Bildschirme mit 120 oder 144 Hz: jedes zweite Bild reicht, das spart Akku */
      if (s.alt && jetzt - s.alt < (jetzt - rollt < 160 ? takt : 10)) continue;
      dt = s.alt ? (jetzt - s.alt) / 1000 : 0;
      if (dt && jetzt - rollt > 400) wache(s, dt * 1000);
      dt = Math.min(.05, dt); s.alt = jetzt; s.t += dt * (s.cfg ? s.cfg.speed || 1 : 1);
      male(s, dt);
    }
    if (lebt) los();
  }
  function los() { if (!raf && !still && !zu) raf = self.requestAnimationFrame(bild); }
  function halt() { if (raf) { self.cancelAnimationFrame(raf); raf = 0; } }

  function nachricht(m) {
    var s = F[m.id], id;
    if (m.art === 'neu') {
      s = F[m.id] = { cv: m.cv, c: m.cv.getContext('2d'), cfg: BAND[m.id], maler: MALER[m.id], w: 0, h: 0, q: 1, n: 0, sum: 0, t: 0, shift: 0, alt: 0, vis: false };
      if (s.cfg) s.t = s.cfg.t0 || 0;
    }
    if (m.art === 'neu' || m.art === 'mass') {
      if (!s) return;
      s.w = m.w; s.h = m.h; s.dpr = m.dpr; s.k = m.k;
      if (s.w && s.h) { groesse(s); male(s, 0); } else s.w = 0;
    } else if (m.art === 'sicht') { if (s) { s.vis = m.an; s.alt = 0; s.n = 0; s.sum = 0; if (m.an) los(); }
    } else if (m.art === 'rollt') { rollt = self.performance.now(); /* Scrollen hat Vorrang: solange genügt jede zweite Zeichnung */
    } else if (m.art === 'leicht') { takt = 60;
    } else if (m.art === 'shift') { if (s) s.shift = m.wert;
    } else if (m.art === 'weg') { weg(m.wert);
    } else if (m.art === 'takt') {
      still = m.still; zu = m.zu;
      for (id in F) { F[id].alt = 0; F[id].n = 0; F[id].sum = 0; if (still && F[id].w) male(F[id], 0); }
      if (still || zu) halt(); else los();
    }
  }

  if (imWorker) {
    self.onmessage = function (e) { nachricht(e.data); };
    var ok = false;
    try { ok = !!self.requestAnimationFrame && !!new OffscreenCanvas(1, 1).getContext('2d'); } catch (e) { /* dann zeichnet die Seite selbst */ }
    self.postMessage(ok);
  } else {
    self.fwLinien(nachricht);
  }
})(self);
