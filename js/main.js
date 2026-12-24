/* Fairwilly: Startseite und Unterseiten, Entwurf 7
   Ein IIFE, keine Bibliothek. Bewegung nur über transform, opacity und Canvas.
   Effekte laufen nur, solange ihr Abschnitt im Bild ist. Messwerte werden gecacht. */
(function () {
  'use strict';

  var doc = document, win = window, root = doc.documentElement;
  root.classList.add('js');

  var reduce = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Neue Browser bewegen Hero und Foto beim Scrollen selbst (siehe style.css), ganz ohne Skript */
  var selbstScroll = !!(win.CSS && win.CSS.supports && win.CSS.supports('animation-timeline', 'scroll()') && win.CSS.supports('view-timeline-name', '--foto'));

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function $(id) { return doc.getElementById(id); }
  function all(sel, el) { return [].slice.call((el || doc).querySelectorAll(sel)); }
  function store(key, val) {
    try { if (val === undefined) return win.localStorage.getItem(key); win.localStorage.setItem(key, val); } catch (e) { /* ohne Speicher gilt der Standard */ }
    return null;
  }

  /* Bewegung: steht, wenn das System es wünscht oder der Besucher den Knopf drückt */
  var paused = reduce || store('fw-still') === '1';
  if (paused) root.classList.add('is-still');

  var heroEl = $('top'), heroIn = $('hero-in');
  /* ------------------------------------------------------------------------
     Bewegte Linien: Gezeichnet wird in js/linien.js, in einem eigenen Rechenstrang neben der
     Seite. Hier wird nur gemeldet, wie groß die Flächen sind und ob man sie sieht.
     Sie entstehen erst nach dem ersten Bild der Seite, der Text steht also sofort.
     ------------------------------------------------------------------------ */
  var linien = null, linienWarten = [];
  function anLinien(m, mit) { if (linien) linien(m, mit); else if (m.art === 'weg') linienWarten.push(m); }
  win.fwWeg = function (i) { anLinien({ art: 'weg', wert: i }); };
  function linienTakt() { anLinien({ art: 'takt', still: paused, zu: doc.hidden }); }
  function linienStart(senden, geteilt) {
    linien = senden;
    linienTakt();
    all('canvas[id]').forEach(function (cv) {
      var br = 0, ho = 0, k = clamp(parseFloat(win.getComputedStyle(root).fontSize) / 16, 1, 1.7);
      function mass(art) {
        var w = cv.clientWidth, h = cv.clientHeight, m;
        if (!art && w === br && h === ho) return;
        br = w; ho = h;
        m = { art: art || 'mass', id: cv.id, w: w, h: h, dpr: win.devicePixelRatio || 1, k: k };
        if (art) { m.cv = geteilt ? cv.transferControlToOffscreen() : cv; linien(m, geteilt ? [m.cv] : []); } else linien(m);
      }
      mass('neu');
      if ('ResizeObserver' in win) new ResizeObserver(function () { mass(); }).observe(cv);
      else win.addEventListener('resize', function () { mass(); });
      if ('IntersectionObserver' in win) new IntersectionObserver(function (en) { linien({ art: 'sicht', id: cv.id, an: en[en.length - 1].isIntersecting }); }).observe(cv);
      else linien({ art: 'sicht', id: cv.id, an: true });
    });
    if (leicht) linien({ art: 'leicht' });
    linienWarten.forEach(function (m) { linien(m); });
    linienWarten = [];
    if (heroEl) update();
  }
  var ua = win.navigator.userAgent, safari = /AppleWebKit/.test(ua) && !/Chrom(e|ium)\//.test(ua);
  function linienLaden() {
    var ich = doc.querySelector('script[src*="js/main."]'), adresse, w, s;
    if (!ich || !doc.querySelector('canvas[id]')) return;
    adresse = ich.src.replace(/main(\.min)?\.js/, 'linien$1.js');
    /* Ersatzweg ohne Worker: dieselbe Datei in der Seite */
    function selbst() {
      if (s || linien) return;
      win.fwLinien = function (n) { linienStart(n, false); };
      s = doc.createElement('script'); s.src = adresse; doc.body.appendChild(s);
    }
    /* Safari und alle Browser auf dem iPhone: Im Test stürzte die Safari-Technik beim Seitenwechsel ab,
       wenn ein Worker zeichnet. Dort zeichnet deshalb die Seite selbst, das Scrollen läuft ohnehin getrennt. */
    if (safari || !win.Worker || !win.HTMLCanvasElement.prototype.transferControlToOffscreen) { selbst(); return; }
    try {
      w = new win.Worker(adresse);
      w.onerror = function () { if (!linien) { w.terminate(); selbst(); } };
      w.onmessage = function (e) {
        w.onmessage = null;
        if (!e.data) { w.terminate(); selbst(); return; }
        linienStart(function (m, mit) { w.postMessage(m, mit || []); }, true);
      };
    } catch (e) { selbst(); }
  }

  doc.addEventListener('visibilitychange', linienTakt);

  /* Knopf „Bewegung anhalten“ im Hero und im Fuß */
  var motionBtns = [$('motion'), $('motion-foot')].filter(Boolean);
  function motionUi() {
    motionBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', paused ? 'true' : 'false');
      var txt = paused ? 'Bewegung starten' : 'Bewegung anhalten';
      var sp = b.querySelector('[data-mt]');
      if (b.id === 'motion') b.setAttribute('aria-label', txt);
      else if (sp) sp.textContent = txt;
      else b.textContent = txt;
    });
  }
  function motionSet(still) {
    paused = still;
    root.classList.toggle('is-still', still);
    store('fw-still', still ? '1' : '0');
    linienTakt();
    if (still && heroIn) { heroIn.style.transform = ''; heroIn.style.opacity = ''; }
    if (still) rotRest(); else rotWake();
    motionUi();
    update();
  }
  motionBtns.forEach(function (b) { b.addEventListener('click', function () { motionSet(!paused); }); });
  motionUi();

  /* ------------------------------------------------------------------------
     Scrollen: Hero weicht leise zurück, Menü zeigt den Abschnitt,
     die DSGVO-Szene läuft genau mit, ohne Nachlauf.
     ------------------------------------------------------------------------ */
  var track = $('scan-track'), panel = $('mock'), beam = $('scan-beam'), ergEl = $('scan-erg'), countEl = $('scan-n');
  var markLis = all('#mock .mark'), checkLis = all('#checks li');
  var pinMQ = win.matchMedia('(min-width: 64rem) and (min-height: 36rem)');
  var M = { top: 0, h: 0, mid: 0, vh: 0, pin: false, pw: 0, ph: 0, heroH: 0 }, curN = -1, curQ = -1;

  var headEl = $('head'), darkEls = all('.scan, .moment, .contact, .nacht'), darkR = [], headMid = 42, headH = 84, isDark = false;

  /* Abschnitts-Reiter: der Reiter des Abschnitts, in dem man gerade ist, bleibt oben im
     Menuebalken stehen. Er liegt im Kopf selbst, damit Menue und Reiter eine Flaeche
     mit einer Kante sind. Die Reiter im Text werden dafuer ausgeblendet (nur mit JS). */
  var tabEls = [], tabSecs = [], tabTops = [], curTab = -2;
  (function () {
    var rows = all('.tabrow'), strip, innen;
    if (!headEl || !rows.length) return;
    strip = doc.createElement('div');
    strip.className = 'strip';
    strip.setAttribute('aria-hidden', 'true');
    innen = doc.createElement('div');
    innen.className = 'strip__in';
    strip.appendChild(innen);
    headEl.appendChild(strip);
    rows.forEach(function (row) {
      var vor = row.querySelector('.tab'), sec = row.closest ? row.closest('section') : null, t, cs;
      if (!vor) return;
      sec = sec || row.parentNode;
      t = vor.cloneNode(true);
      cs = win.getComputedStyle(sec);
      t.style.setProperty('--tab-bg', cs.getPropertyValue('--tab-bg').trim());
      t.style.setProperty('--tab-fg', cs.getPropertyValue('--tab-fg').trim());
      innen.appendChild(t);
      tabEls.push(t); tabSecs.push(sec);
    });
  }());

  function tabApply(y) {
    var i, cur = -1, grenze = y + headH + 1;
    if (!tabEls.length) return;
    for (i = 0; i < tabTops.length; i++) if (tabTops[i] <= grenze) cur = i;
    if (cur === curTab) return;
    curTab = cur;
    headEl.classList.toggle('has-tab', cur >= 0);
    for (i = 0; i < tabEls.length; i++) tabEls[i].classList.toggle('is-on', i === cur);
  }

  /* Grosses Foto: wandert langsamer als die Seite. Das Bild ist oben und unten 14 % hoeher
     als sein Rahmen und bewegt sich um hoechstens 12 %, es entsteht also nie ein Rand. */
  var momEl = doc.querySelector('.moment'), momImg = momEl && momEl.querySelector('img'), momOn = false;
  function momApply(y) {
    if (selbstScroll || !momImg || !M.momH) return;
    if (paused) { if (momOn) { momImg.style.transform = ''; momOn = false; } return; }
    if (y + M.vh < M.momT || y > M.momT + M.momH) return;
    var f = clamp((M.momT + M.momH / 2 - y - M.vh / 2) / ((M.vh + M.momH) / 2), -1, 1);
    momImg.style.transform = 'translate3d(0,' + (-f * .12 * M.momH).toFixed(1) + 'px,0)';
    momOn = true;
  }

  function measure() {
    var y = win.pageYOffset, r, p;
    M.vh = win.innerHeight; M.pin = pinMQ.matches;
    if (track) { r = track.getBoundingClientRect(); M.top = r.top + y; M.h = r.height; }
    if (panel) { p = panel.getBoundingClientRect(); M.pw = p.width; M.ph = p.height; if (!M.pin) M.mid = p.top + y + p.height / 2; }
    if (heroEl) M.heroH = heroEl.offsetHeight;
    if (momEl) { r = momEl.getBoundingClientRect(); M.momT = r.top + y; M.momH = r.height; }
    darkR = darkEls.map(function (s) { var b = s.getBoundingClientRect(); return [b.top + y, b.bottom + y]; });
    if (headEl) { headH = headEl.offsetHeight; headMid = headH / 2; }
    tabTops = tabSecs.map(function (s) { return s.getBoundingClientRect().top + y; });
  }

  function scanApply(y) {
    if (!track || !M.h) return;
    /* Zwei Fälle. Hängt der Abschnitt fest (grosse Fenster), läuft alles über die feste
       Strecke: kurze Ruhe, dann die sieben Stellen, dann steht das Ergebnis noch eine
       Weile da. Hängt er nicht fest (Handy, Tablet, schmale Fenster), läuft es über den
       Weg, den die Grafik durchs Bild wandert — und ist fertig, solange sie gut zu sehen ist. */
    var p, q, oben, weg;
    if (M.pin) {
      p = (y - M.top) / Math.max(1, M.h - M.vh);
      q = clamp((clamp(p, 0, 1) - .06) / .62, 0, 1);
    } else {
      oben = M.mid - M.ph / 2 - y;
      weg = M.vh * .85;
      q = clamp((M.vh * .95 - oben) / Math.max(1, weg), 0, 1);
      p = q;
    }
    if (q !== curQ) {
      curQ = q;
      if (beam) {
        beam.style.transform = 'translate3d(0,' + (-120 + q * 740).toFixed(1) + '%,0)';
        beam.style.opacity = q > .995 ? 0 : 1;
      }
      if (ergEl) ergEl.classList.toggle('is-on', q > .995);
    }
    var n = Math.min(7, Math.floor(q * 7.35)), i;
    if (n === curN) return;
    curN = n;
    for (i = 0; i < checkLis.length; i++) checkLis[i].classList.toggle('is-on', i < n);
    for (i = 0; i < markLis.length; i++) markLis[i].classList.toggle('is-on', i < n);
    if (countEl) countEl.textContent = n;
  }

  function navApply(y) {
    var i, hy = y + headMid, dark = false;
    for (i = 0; i < darkR.length; i++) if (hy >= darkR[i][0] && hy < darkR[i][1]) dark = true;
    if (dark !== isDark) { isDark = dark; headEl.classList.toggle('is-dark', dark); }
  }

  /* Schwache Rechner: Bleibt das Scrollen über 60 Bilder hinweg zäh, fällt der Weichzeichner im
     Menübalken weg (er wird dafür deckender) und die Linien zeichnen beim Scrollen seltener.
     Alle anderen Geräte behalten die volle Fassung. Gemerkt wird es bis zum Schließen des Fensters. */
  var leicht = false, zuletzt = 0, zahl = 0, dauer = 0;
  function leichter() {
    leicht = true;
    root.classList.add('is-leicht');
    anLinien({ art: 'leicht' });
    try { win.sessionStorage.setItem('fw-leicht', '1'); } catch (e) { /* dann misst die nächste Seite neu */ }
  }
  function messen(jetzt) {
    var d = jetzt - zuletzt;
    zuletzt = jetzt;
    if (leicht || safari || d > 250) return;
    dauer += d; zahl++;
    if (zahl < 60) return;
    if (dauer / zahl > 22) leichter();
    zahl = 0; dauer = 0;
  }
  try { if (win.sessionStorage.getItem('fw-leicht') === '1') leichter(); } catch (e) { /* ohne Speicher wird neu gemessen */ }

  var ticking = false, gemeldet = 0;
  function update() {
    ticking = false;
    var y = win.pageYOffset;
    if (!paused && y < M.heroH) {
      anLinien({ art: 'shift', id: 'wave-hero', wert: y * .0016 });
      if (heroIn && !selbstScroll) {
        var f = clamp(y / (M.heroH * .85), 0, 1);
        heroIn.style.transform = 'translate3d(0,' + (-f * 28).toFixed(1) + 'px,0)';
        heroIn.style.opacity = (1 - f * .75).toFixed(3);
      }
    }
    if (win.performance.now() - gemeldet > 80) { gemeldet = win.performance.now(); anLinien({ art: 'rollt' }); }
    scanApply(y);
    momApply(y);
    navApply(y);
    tabApply(y);
  }
  win.addEventListener('scroll', function () { if (!ticking) { ticking = true; win.requestAnimationFrame(function (t) { messen(t); update(); }); } }, { passive: true });
  function relayout() { letzteHoehe = root.scrollHeight; measure(); curQ = -1; curTab = -2; update(); }
  win.addEventListener('resize', relayout);
  /* Nach dem Laden und nach der Schrift nur neu messen, wenn sich die Seite wirklich verschoben hat */
  var letzteHoehe = 0;
  function nachmessen() { var h = root.scrollHeight; if (h !== letzteHoehe) relayout(); }
  win.addEventListener('load', nachmessen);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(nachmessen);
  if (pinMQ.addEventListener) pinMQ.addEventListener('change', relayout);
  relayout();
  win.requestAnimationFrame(function () {
    win.requestAnimationFrame(function () { if (win.requestIdleCallback) win.requestIdleCallback(linienLaden, { timeout: 500 }); else linienLaden(); });
  });

  /* ------------------------------------------------------------------------
     Einblenden beim Scrollen, Reiter der Abschnitte
     ------------------------------------------------------------------------ */
  var rv = all('[data-rv], .tabrow');
  if (!('IntersectionObserver' in win)) {
    rv.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (en) {
      var k = 0;
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (!e.target.classList.contains('tabrow')) e.target.style.transitionDelay = Math.min(k++, 5) * 70 + 'ms';
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: .08 });
    rv.forEach(function (el) { io.observe(el); });
  }

  /* Nach dem Auftritt des Logos die Klasse wegnehmen, sonst liefe er nach „Bewegung starten“ noch einmal */
  if (root.classList.contains('is-auftritt')) win.setTimeout(function () { root.classList.remove('is-auftritt'); }, 2600);

  /* Icons: Die Zeichnung läuft langsam weiter, aber nur bei Icons, die gerade im Bild sind.
     Der Versatz zählt je Block neu, sonst wartet das 25. Icon über 20 Sekunden. */
  var ikZ = [];
  all('[data-rv]').forEach(function (el) {
    all('.ik__z', el).forEach(function (w, i) { w.style.setProperty('--i', i); ikZ.push(w); });
  });
  ikZ = ikZ.concat(all('.pix img'));
  if (!('IntersectionObserver' in win)) {
    ikZ.forEach(function (w) { w.classList.add('is-near'); });
  } else {
    var ikIo = new IntersectionObserver(function (en) {
      en.forEach(function (e) { e.target.classList.toggle('is-near', e.isIntersecting); });
    });
    ikZ.forEach(function (w) { ikIo.observe(w); });
  }

  /* Der Punkt im Headless-Schaubild läuft nur, solange es im Bild ist */
  var flow = $('flow');
  if (flow && 'IntersectionObserver' in win) {
    flow.classList.add('is-off');
    new IntersectionObserver(function (en) { flow.classList.toggle('is-off', !en[0].isIntersecting); }).observe(flow);
  }

  /* Das Wort in der Überschrift tippt sich alle paar Sekunden neu.
     Screenreader lesen immer „fair“, bei angehaltener Bewegung steht das Wort still. */
  /* Jedes Wort muss im Satz „Websites, … gebaut.“ aufgehen. Deshalb kein „schnell“:
     Das liest sich als schnell hingebaut, nicht als schnell geladen. */
  /* Wechselnde Woerter. Laeuft an mehreren Stellen: im Hero und in der Kontakt-Ueberschrift.
     Jede Stelle ruht, solange ihr Abschnitt nicht im Bild ist. */
  var WORDS = ['fair', 'individuell', 'sorgfältig', 'sicher', 'durchdacht'];
  var KWORDS = ['Ihre Website', 'Ihre KI-Idee', 'Ihr Auftreten im Netz', 'Ihre Sichtbarkeit'];
  var rots = [];
  function makeRot(id, words, host, schwelle) {
    var el = $(id); if (!el) return;
    var r = { el: el, box: el.parentNode, words: words, i: 0, mode: 0, timer: 0, vis: true };
    r.next = function (ms) { win.clearTimeout(r.timer); r.timer = win.setTimeout(r.step, ms); };
    r.step = function () {
      if (paused || !r.vis || doc.hidden) return;
      var cur = r.el.textContent, word;
      if (r.mode === 0) { r.mode = 1; r.box.classList.add('is-typing'); }
      if (r.mode === 1) {
        if (cur.length) { r.el.textContent = cur.slice(0, -1); return r.next(34); }
        r.i = (r.i + 1) % r.words.length; r.mode = 2; return r.next(260);
      }
      word = r.words[r.i];
      if (cur.length < word.length) { r.el.textContent = word.slice(0, cur.length + 1); return r.next(62 + (cur.length % 3) * 22); }
      r.mode = 0; r.box.classList.remove('is-typing'); r.next(2600);
    };
    r.rest = function () { win.clearTimeout(r.timer); r.el.textContent = r.words[r.i]; r.mode = 0; r.box.classList.remove('is-typing'); };
    r.wake = function () { if (!paused && r.vis) r.next(2200); };
    rots.push(r);
    if (host && 'IntersectionObserver' in win) {
      new IntersectionObserver(function (en) { r.vis = en[en.length - 1].isIntersecting; r.box.classList.toggle('is-fern', !r.vis); if (r.vis) r.wake(); else r.rest(); }, { threshold: schwelle || 0 }).observe(host);
    } else r.wake();
  }
  function rotRest() { rots.forEach(function (r) { r.rest(); }); }
  function rotWake() { rots.forEach(function (r) { r.wake(); }); }
  makeRot('rot', WORDS, heroEl, .2);
  makeRot('rot-kontakt', KWORDS, $('kontakt'), 0);
  doc.addEventListener('visibilitychange', function () { if (doc.hidden) rotRest(); else rotWake(); });

  /* ------------------------------------------------------------------------
     Menü am Handy
     ------------------------------------------------------------------------ */
  var burger = $('burger'), nav = $('nav');
  function menu(open) {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
  }
  if (burger && nav) {
    burger.addEventListener('click', function () { menu(!nav.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('is-open')) { menu(false); burger.focus(); } });
  }

  /* ------------------------------------------------------------------------
     WordPress, Weblication oder Headless
     ------------------------------------------------------------------------ */
  var CMS = {
    wp: 'Das verbreitete System mit großer Auswahl an Erweiterungen. Texte und Bilder pflegen Sie selbst, die Updates übernehmen wir.',
    wl: 'Das deutsche Content-Management-System. Texte und Bilder pflegen Sie selbst, und über Weblication SEND tauschen wir Daten verschlüsselt aus.',
    hl: 'Astro und Strapi für Websites mit hohem Anspruch an Ladezeit, Gestaltung und Sicherheit. Unsere Empfehlung für neue Websites.'
  }, CMS_KEYS = ['hl', 'wp', 'wl'];
  var seg = $('cms'), cmsLead = $('cms-lead'), cmsPanel = $('cms-panel');
  function cmsSet(key, focus) {
    if (!seg || !CMS[key]) return;
    seg.setAttribute('data-on', key);
    all('.seg__b', seg).forEach(function (b) {
      var on = b.getAttribute('data-cms') === key;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on) { cmsPanel.setAttribute('aria-labelledby', b.id); if (focus) b.focus(); }
    });
    cmsLead.textContent = CMS[key];
  }
  if (seg) {
    seg.addEventListener('click', function (e) { var b = e.target.closest('.seg__b'); if (b) cmsSet(b.getAttribute('data-cms')); });
    seg.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var i = CMS_KEYS.indexOf(seg.getAttribute('data-on')) + (e.key === 'ArrowRight' ? 1 : 2);
      cmsSet(CMS_KEYS[i % 3], true);
    });
  }

  /* ------------------------------------------------------------------------
     Rückruf-Formular: prüft die Pflichtfelder, in der Vorschau noch nicht angeschlossen
     ------------------------------------------------------------------------ */
  var form = $('callback'), msg = $('cb-msg');
  if (form) {
    var fields = [$('cb-name'), $('cb-tel'), $('cb-ok')];
    var filled = function (f) { return f.type === 'checkbox' ? f.checked : f.value.trim() !== ''; };
    fields.forEach(function (f) { f.addEventListener('input', function () { if (filled(f)) f.removeAttribute('aria-invalid'); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var first = null;
      fields.forEach(function (f) {
        if (filled(f)) f.removeAttribute('aria-invalid'); else { f.setAttribute('aria-invalid', 'true'); if (!first) first = f; }
      });
      if (first) {
        msg.textContent = 'Bitte füllen Sie Name und Telefonnummer aus und bestätigen Sie die Datenschutzerklärung.';
        first.focus();
      } else {
        msg.textContent = 'Vorschau: Das Formular ist noch nicht angeschlossen. Es wurde nichts gesendet.';
      }
    });
  }
})();
