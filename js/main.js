/* Fairwilly: Startseite und Unterseiten, Entwurf 7
   Ein IIFE, keine Bibliothek. Bewegung nur über transform, opacity und Canvas.
   Effekte laufen nur, solange ihr Abschnitt im Bild ist. Messwerte werden gecacht. */
(function () {
  'use strict';

  var doc = document, win = window, root = doc.documentElement;
  root.classList.add('js');

  var reduce = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function $(id) { return doc.getElementById(id); }
  function all(sel, el) { return [].slice.call((el || doc).querySelectorAll(sel)); }
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function store(key, val) {
    try { if (val === undefined) return win.localStorage.getItem(key); win.localStorage.setItem(key, val); } catch (e) { /* ohne Speicher gilt der Standard */ }
    return null;
  }

  /* Bewegung: steht, wenn das System es wünscht oder der Besucher den Knopf drückt */
  var paused = reduce || store('fw-still') === '1';
  if (paused) root.classList.add('is-still');

  /* ------------------------------------------------------------------------
     Linienbündel: jedes Band besteht aus n feinen Linien zwischen zwei Kanten.
     Kreuzen sich die Kanten, dreht sich das Band wie ein Tuch.
     d (0 bis 1) bringt die Linien durcheinander und färbt sie grau.
     ------------------------------------------------------------------------ */
  var GREY = [150, 151, 142];
  /* Verlauf der Linien je Grün-Fassung: hell für weiße, dunkel für schwarze Abschnitte */
  var PAL = { light: [[176, 205, 40], [52, 158, 100]], dark: [[203, 228, 76], [99, 209, 152]] };
  function mix(c, g, t, sh) { return Math.round(clamp((c[0] + (g[0] - c[0]) * t) * sh, 0, 255)) + ',' + Math.round(clamp((c[1] + (g[1] - c[1]) * t) * sh, 0, 255)) + ',' + Math.round(clamp((c[2] + (g[2] - c[2]) * t) * sh, 0, 255)); }

  function edge(e, xn, t) {
    return e.b + e.a1 * Math.sin(TAU * e.k1 * xn + e.w1 * t + e.p1) + e.a2 * Math.sin(TAU * e.k2 * xn + e.w2 * t + e.p2);
  }

  function Wave(cv, cfg) {
    var s = this;
    s.cv = cv; s.ctx = cv.getContext('2d'); s.cfg = cfg;
    s.t = cfg.t0 || 0; s.d = cfg.d || 0; s.shift = 0;
    s.vis = false; s.raf = 0; s.last = 0;
    s.w = 0; s.h = 0; s.dpr = 1; s.k = 1; s.S = 34; s.set = null; s.noise = [];
    s.tick = function (now) {
      s.raf = 0;
      /* Bildschirme mit 120 oder 144 Hz: nicht öfter als rund 70-mal pro Sekunde zeichnen */
      if (s.last && now - s.last < 12) { s.run(); return; }
      var dt = s.last ? Math.min(.05, (now - s.last) / 1000) : .016;
      s.last = now;
      s.t += dt * (cfg.speed || 1);
      s.draw();
      s.run();
    };
    s.size();
  }

  Wave.prototype.size = function () {
    var s = this, cw = s.cv.clientWidth, ch = s.cv.clientHeight;
    if (!cw || !ch) return;
    /* Zeichenfläche gedeckelt (rund 2,4 Mio. Bildpunkte), damit große Bildschirme flüssig bleiben */
    s.dpr = Math.min(win.devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (cw * ch)));
    s.w = Math.round(cw * s.dpr); s.h = Math.round(ch * s.dpr);
    s.cv.width = s.w; s.cv.height = s.h;
    /* Stützpunkte je Linie. Wenige Punkte halten das Zeichnen billig, die Kurven bleiben rund. */
    s.S = cw < 700 ? 20 : 34;
    s.k = clamp(parseFloat(win.getComputedStyle(root).fontSize) / 16, 1, 1.7);
    var set = (s.cfg.narrow && cw < 768) ? s.cfg.narrow : s.cfg.ribbons;
    if (set !== s.set) {
      s.set = set;
      var r = rng(s.cfg.seed || 7);
      s.noise = set.map(function (rb) {
        var a = [], i;
        for (i = 0; i < rb.n; i++) a.push({ amp: .03 + r() * .1, k: .7 + r() * 2.2, ph: r() * TAU, w: .15 + r() * .5, off: (r() - .5) * .62 });
        return a;
      });
    }
    s.ya = new Float32Array(s.S + 1); s.yb = new Float32Array(s.S + 1); s.xs = new Float32Array(s.S + 1); s.xn = new Float32Array(s.S + 1); s.yy = new Float32Array(s.S + 1);
    s.draw();
  };

  Wave.prototype.draw = function () {
    var s = this, ctx = s.ctx, W = s.w, H = s.h, S = s.S, cfg = s.cfg, xs = s.xs, yy = s.yy;
    if (!W) return;
    var t = s.t + s.shift, d = s.d, r, i, j, x, y, u, nz, g, R, al;
    var GR = cfg.grey || GREY, dim = cfg.dim == null ? .3 : cfg.dim, pal = PAL[cfg.dark ? 'dark' : 'light'], grad, sh;
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = (cfg.lw || 1) * s.dpr * s.k;
    for (r = 0; r < s.set.length; r++) {
      R = s.set[r];
      for (j = 0; j <= S; j++) {
        s.xn[j] = j / S * 1.1 - .05;
        s.xs[j] = s.xn[j] * W;
        s.ya[j] = H * edge(R.a, s.xn[j], t);
        s.yb[j] = H * edge(R.b, s.xn[j], t);
      }
      g = Math.min(1, d * .9); sh = g > .5 ? 1 : (R.sh || 1);
      al = (R.al * (1 - d * dim)).toFixed(3);
      grad = ctx.createLinearGradient(W * .15, 0, W * .95, 0);
      grad.addColorStop(0, 'rgba(' + mix(pal[0], GR, g, sh) + ',' + al + ')');
      grad.addColorStop(1, 'rgba(' + mix(pal[1], GR, g, sh) + ',' + al + ')');
      ctx.strokeStyle = grad;
      for (i = 0; i < R.n; i++) {
        u = R.n > 1 ? i / (R.n - 1) : 0; nz = s.noise[r][i];
        ctx.beginPath();
        for (j = 0; j <= S; j++) {
          x = xs[j];
          y = s.ya[j] + (s.yb[j] - s.ya[j]) * u;
          if (d > .001) y += d * H * (nz.amp * Math.sin(TAU * nz.k * s.xn[j] + nz.ph + t * nz.w) + nz.off);
          yy[j] = y;
        }
        ctx.moveTo(xs[0], yy[0]);
        for (j = 1; j < S; j++) ctx.quadraticCurveTo(xs[j], yy[j], (xs[j] + xs[j + 1]) * .5, (yy[j] + yy[j + 1]) * .5);
        ctx.lineTo(xs[S], yy[S]);
        ctx.stroke();
      }
    }
    if (cfg.fadeLeft) {
      g = ctx.createLinearGradient(0, 0, W * cfg.fadeLeft, 0);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g; ctx.fillRect(0, 0, W * cfg.fadeLeft, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  Wave.prototype.run = function () {
    var s = this;
    if (s.raf || !s.vis || doc.hidden || paused) return;
    s.raf = win.requestAnimationFrame(s.tick);
  };
  Wave.prototype.stop = function () { var s = this; if (s.raf) { win.cancelAnimationFrame(s.raf); s.raf = 0; } };
  Wave.prototype.show = function (v) { var s = this; s.vis = v; if (v) { s.last = 0; s.run(); } else s.stop(); };

  function E(b, a1, k1, w1, p1, a2, k2, w2, p2) { return { b: b, a1: a1, k1: k1, w1: w1, p1: p1, a2: a2, k2: k2, w2: w2, p2: p2 }; }

  var waves = [];
  function makeWave(id, cfg) {
    var cv = $(id); if (!cv || !cv.getContext) return null;
    var w = new Wave(cv, cfg);
    waves.push(w);
    if ('IntersectionObserver' in win) {
      new IntersectionObserver(function (en) { w.show(en[0].isIntersecting); }, { rootMargin: '120px 0px' }).observe(cv);
    } else { w.show(true); }
    if ('ResizeObserver' in win) new ResizeObserver(function () { w.size(); }).observe(cv);
    else win.addEventListener('resize', function () { w.size(); });
    return w;
  }

  var heroEl = $('top'), heroIn = $('hero-in');
  /* Die Linien entstehen erst nach dem ersten Bild der Seite. So steht der Text sofort,
     und das Zeichnen hält den Aufbau nicht auf. */
  var waveHero = null;
  function startWaves() {
    waveHero = makeWave('wave-hero', {
      seed: 11, speed: .85, lw: .9,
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
    });


    /* Seitenkopf der Unterseiten: dieselben Linien, langsamer und blasser */
    makeWave('wave-kopf', {
      seed: 17, speed: .55, lw: .9, fadeLeft: .58,
      ribbons: [
        { n: 24, sh: 1, al: .5, a: E(.34, .16, .5, .13, 1.8, .04, 1.6, .2, .6), b: E(.62, .15, .58, .16, 3.1, .04, 1.3, .18, 2.2) },
        { n: 18, sh: 1.08, al: .34, a: E(.56, .14, .6, .15, 4.2, .04, 1.4, .22, 1.4), b: E(.8, .12, .66, .13, 5.3, .04, 1.1, .19, .3) }
      ],
      narrow: [
        { n: 14, sh: 1, al: .45, a: E(.3, .09, .72, .15, 1.8, .03, 1.7, .22, .6), b: E(.56, .08, .84, .18, 3.1, .03, 1.4, .2, 2.2) },
        { n: 10, sh: 1.08, al: .3, a: E(.52, .08, .86, .17, 4.2, .03, 1.5, .24, 1.4), b: E(.74, .07, .72, .15, 5.3, .03, 1.2, .2, .3) }
      ]
    });

    makeWave('wave-contact', {
      seed: 5, speed: .8, lw: .9, dark: true, fadeLeft: .66, t0: 40,
      ribbons: [
        { n: 28, sh: 1, al: .42, a: E(.3, .2, .5, .16, 1.1, .05, 1.6, .25, .9), b: E(.62, .2, .6, .2, 2.2, .05, 1.3, .22, 2.4) },
        { n: 22, sh: 1.08, al: .3, a: E(.5, .18, .62, .19, 4.0, .05, 1.4, .3, 1.5), b: E(.78, .14, .7, .15, 5.1, .05, 1.1, .24, .1) }
      ]
    });
    curQ = -1; update();
  }

  doc.addEventListener('visibilitychange', function () { waves.forEach(function (w) { w.last = 0; w.run(); }); });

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
    waves.forEach(function (w) { if (still) { w.stop(); w.draw(); } else { w.last = 0; w.run(); } });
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

  var headEl = $('head'), darkEls = all('.scan, .moment, .contact'), darkR = [], headMid = 42, headH = 84, isDark = false;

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
    if (!momImg || !M.momH) return;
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

  var ticking = false;
  function update() {
    ticking = false;
    var y = win.pageYOffset;
    if (!paused && y < M.heroH) {
      if (waveHero) waveHero.shift = y * .0016;
      if (heroIn) {
        var f = clamp(y / (M.heroH * .85), 0, 1);
        heroIn.style.transform = 'translate3d(0,' + (-f * 28).toFixed(1) + 'px,0)';
        heroIn.style.opacity = (1 - f * .75).toFixed(3);
      }
    }
    scanApply(y);
    momApply(y);
    navApply(y);
    tabApply(y);
  }
  win.addEventListener('scroll', function () { if (!ticking) { ticking = true; win.requestAnimationFrame(update); } }, { passive: true });
  function relayout() { measure(); curQ = -1; curTab = -2; update(); }
  win.addEventListener('resize', relayout);
  win.addEventListener('load', relayout);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(relayout);
  if (pinMQ.addEventListener) pinMQ.addEventListener('change', relayout);
  relayout();
  win.requestAnimationFrame(function () { win.requestAnimationFrame(startWaves); });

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

  /* Lichtstreifen der Icons: läuft langsam weiter, aber nur im sichtbaren Abschnitt.
     Der Versatz zählt je Block neu, sonst wartet das 25. Icon über 20 Sekunden. */
  var ikBloecke = all('[data-rv]').filter(function (el) { return el.querySelector('.ik__w'); });
  ikBloecke.forEach(function (el) {
    all('.ik__w', el).forEach(function (w, i) { w.style.setProperty('--i', i); });
  });
  if (!('IntersectionObserver' in win)) {
    ikBloecke.forEach(function (el) { el.classList.add('is-near'); });
  } else {
    var ikIo = new IntersectionObserver(function (en) {
      en.forEach(function (e) { e.target.classList.toggle('is-near', e.isIntersecting); });
    }, { rootMargin: '10% 0px' });
    ikBloecke.forEach(function (el) { ikIo.observe(el); });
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
  var WORDS = ['fair', 'individuell', 'sorgfältig', 'sicher', 'DSGVO-konform'];
  var KWORDS = ['Ihre Website', 'Ihren ersten Eindruck', 'Ihr Auftreten im Netz', 'Ihre Sichtbarkeit'];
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
      new IntersectionObserver(function (en) { r.vis = en[0].isIntersecting; if (r.vis) r.wake(); else r.rest(); }, { threshold: schwelle || 0 }).observe(host);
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
    hl: 'Astro und Strapi für Websites mit hohem Anspruch an Ladezeit, Gestaltung und Sicherheit. Mehr dazu auf der Seite Headless CMS.'
  }, CMS_KEYS = ['wp', 'wl', 'hl'];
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
