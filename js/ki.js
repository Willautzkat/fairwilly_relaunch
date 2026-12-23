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

  /* Die bewegten Hintergründe zeichnet js/linien.js. Mit jedem Wort leuchtet dort ein anderer Weg auf. */
  function weg(i) { if (win.fwWeg) win.fwWeg(i); }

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
    beiSicht(ord, 0, function (s) { ord.classList.toggle('is-fern', !s); });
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
