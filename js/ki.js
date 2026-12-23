/* KI-Seite: drei kleine Vorführungen. Alle laufen nur im sichtbaren Bereich,
   ruhen bei „Bewegung anhalten“ und stehen ohne JavaScript fertig da. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, win = window;
  function $(id) { return doc.getElementById(id); }
  function all(s, el) { return [].slice.call((el || doc).querySelectorAll(s)); }
  function still() { return root.classList.contains('is-still'); }
  function beiSicht(el, schwelle, fn) {
    if (!('IntersectionObserver' in win)) { fn(true); return; }
    new IntersectionObserver(function (en) { fn(en[en.length - 1].isIntersecting); }, { threshold: schwelle }).observe(el);
  }

  /* Bewegte Hintergründe. Eine kleine Zeichenfläche, die nur läuft, solange sie im Bild ist. */
  function flaeche(id, male) {
    var cv = $(id); if (!cv) return null;
    var c = cv.getContext('2d'), s = { w: 0, h: 0, t: 0, sicht: false, raf: 0, alt: 0 };
    function groesse() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(win.devicePixelRatio || 1, 1.75);
      if (!w || !h) { s.w = 0; return; }
      d = Math.min(d, Math.sqrt(1.8e6 / (w * h))); /* große Fenster: weniger Bildpunkte, bleibt flüssig */
      s.w = w; s.h = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); c.setTransform(d, 0, 0, d, 0, 0);
    }
    function bild(jetzt) {
      s.raf = 0;
      var dt = s.alt ? Math.min(.05, (jetzt - s.alt) / 1000) : 0; s.alt = jetzt; s.t += dt;
      if (s.w) { c.clearRect(0, 0, s.w, s.h); male(c, s, dt); }
      los();
    }
    function los() { if (!s.raf && s.sicht && s.w && !still() && !doc.hidden) s.raf = win.requestAnimationFrame(bild); }
    function ruhig() { if (s.raf) win.cancelAnimationFrame(s.raf); s.raf = 0; s.alt = 0; if (s.w) { c.clearRect(0, 0, s.w, s.h); male(c, s, 0); } }
    groesse(); ruhig();
    beiSicht(cv, 0, function (v) { s.sicht = v; s.alt = 0; los(); });
    doc.addEventListener('visibilitychange', function () { s.alt = 0; los(); });
    new MutationObserver(function () { if (still()) ruhig(); else los(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
    if ('ResizeObserver' in win) new ResizeObserver(function () { groesse(); ruhig(); los(); }).observe(cv);
    return s;
  }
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
  flaeche('ki-wege', function (c, s, dt) {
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
  });

  /* Regeln: unruhige Linien laufen nach rechts und werden gerade und gleichmäßig. */
  flaeche('ki-ordnung', function (c, s) {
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
  });

  /* 1. Wort für Wort: Die Überschrift entsteht einmal, daneben stehen die Wörter zur Auswahl.
        Die Balken sind eine Veranschaulichung, keine gemessenen Werte. */
  var kopf = $('ki-kopf'), nw = $('nw');
  if (kopf && nw) {
    var WAHL = [
      ['KI,', 'Software,', 'Technik,', .86, .34, .22],
      ['die', 'mit', 'für', .9, .28, .2],
      ['Ihrem', 'jedem', 'unserem', .82, .4, .16],
      ['Team', 'Büro', 'Alltag', .78, .46, .3],
      ['Arbeit', 'Zeit', 'Wege', .84, .42, .24],
      ['abnimmt.', 'erleichtert.', 'erspart.', .8, .5, .36]
    ];
    var worte = all('.nw__w', kopf), zeilen = all('.nw__l li', nw), uhr = 0, stelle = 0, sichtbar = true, fertig = false;
    var zeige = function (i) {
      WAHL[i].slice(0, 3).forEach(function (w, k) {
        zeilen[k].firstChild.textContent = w;
        zeilen[k].lastChild.style.transform = 'scaleX(' + WAHL[i][k + 3] + ')';
      });
      worte.forEach(function (w, k) { w.classList.toggle('is-jetzt', k === i); });
      weg(i);
    };
    var ende = function () { fertig = true; kopf.classList.remove('is-lauf'); };
    var schritt = function () {
      if (still()) { ende(); return; }
      if (!sichtbar || doc.hidden) { uhr = win.setTimeout(schritt, 600); return; }
      if (fertig) { stelle = (stelle + 1) % worte.length; zeige(stelle); uhr = win.setTimeout(schritt, 2600); return; }
      zeige(stelle);
      worte[stelle].classList.add('is-da');
      if (stelle === worte.length - 1) { ende(); uhr = win.setTimeout(schritt, 3600); return; }
      stelle++;
      uhr = win.setTimeout(schritt, 620);
    };
    worte.forEach(function (w, i) {
      var f = function () { if (!fertig) return; win.clearTimeout(uhr); stelle = i; zeige(i); if (!still()) uhr = win.setTimeout(schritt, 5000); };
      w.addEventListener('pointerenter', f); w.addEventListener('click', f);
    });
    beiSicht(kopf, 0, function (s) { sichtbar = s; });
    zeige(0);
    if (still()) ende(); else { kopf.classList.add('is-lauf'); uhr = win.setTimeout(schritt, 500); }
    new MutationObserver(function () {
      win.clearTimeout(uhr);
      if (still()) ende(); else uhr = win.setTimeout(schritt, 800);
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  /* 2. Ordnen: Jede Nachricht startet auf dem Platz einer anderen und wandert dann in ihre Gruppe. */
  var ord = $('ord'), knopf = $('ord-knopf');
  if (ord && knopf) {
    var teile = all('.ord__i', ord), wirr = false, gesehen = false, warte = 0;
    var streuen = function () {
      var da = teile.filter(function (t) { return t.offsetParent !== null; }), n = da.length, br = ord.clientWidth;
      var basis = ord.getBoundingClientRect(), alt = ord.classList.contains('is-wirr');
      ord.classList.add('is-sofort'); ord.classList.remove('is-wirr');
      var p = da.map(function (t) { var b = t.getBoundingClientRect(); return { x: b.left - basis.left, y: b.top - basis.top, w: b.width }; });
      if (alt) ord.classList.add('is-wirr');
      da.forEach(function (t, i) {
        var z = p[(i * 7 + 5) % n], j = ((i * 37) % 11 - 5) / 5, q = ((i * 53) % 13 - 6) / 6, x = z.x + j * br * .07;
        x = Math.max(6, Math.min(br - p[i].w - 6, x));
        t.style.setProperty('--t', 'translate(' + (x - p[i].x).toFixed(1) + 'px,' + (z.y - p[i].y - 24 + q * 30).toFixed(1) + 'px) rotate(' + (q * 6).toFixed(1) + 'deg)');
        t.style.setProperty('--n', (i * 7) % n);
      });
      void ord.offsetWidth;
      ord.classList.remove('is-sofort');
    };
    var setze = function (w) { wirr = w; ord.classList.toggle('is-wirr', w); ord.classList.toggle('is-fertig', !w && gesehen); knopf.textContent = w ? 'Jetzt ordnen' : 'Noch einmal mischen'; };
    knopf.hidden = false;
    streuen();
    if (!still()) {
      ord.classList.add('is-sofort'); setze(true); void ord.offsetWidth; ord.classList.remove('is-sofort');
      beiSicht(ord, .45, function (s) {
        win.clearTimeout(warte);
        if (s && !gesehen) warte = win.setTimeout(function () { gesehen = true; setze(false); }, 1100);
      });
    }
    knopf.addEventListener('click', function () { win.clearTimeout(warte); gesehen = true; setze(!wirr); });
    var breite = win.innerWidth, r = 0;
    win.addEventListener('resize', function () {
      if (win.innerWidth === breite) return; breite = win.innerWidth;
      win.clearTimeout(r); r = win.setTimeout(streuen, 200);
    });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(streuen);
  }

  /* 3. Nachschlagen: Die passende Stelle leuchtet auf, dann kommt die Antwort Wort für Wort. */
  var wis = $('wis'), antwort = $('wis-a');
  if (wis && antwort) {
    var fragen = all('.wis__q', wis), saetze = all('.wis__s', wis), blatt = $('wis-d');
    fragen.forEach(function (b) {
      b.addEventListener('click', function () {
        fragen.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        saetze.forEach(function (s) { s.classList.toggle('is-on', s.getAttribute('data-n') === b.getAttribute('data-s')); });
        /* Kurz nachschlagen: ein weicher Schein geht über den Text, dann kommt die Antwort */
        [blatt, antwort].forEach(function (x) { x.classList.remove('is-sucht'); void x.offsetWidth; x.classList.add('is-sucht'); });
        antwort.textContent = '';
        b.getAttribute('data-a').split(' ').forEach(function (w, i) {
          var s = doc.createElement('span'); s.textContent = w; s.style.setProperty('--n', i);
          if (i) antwort.appendChild(doc.createTextNode(' '));
          antwort.appendChild(s);
        });
      });
    });
  }
})();
