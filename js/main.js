/* Fairwilly: Startseite und Unterseiten, Entwurf 6
   Ein IIFE, keine Bibliothek. Bewegung nur über transform, opacity und Canvas.
   Effekte laufen nur, solange ihr Abschnitt im Bild ist. Messwerte werden gecacht. */
(function () {
  'use strict';

  var doc = document, win = window, root = doc.documentElement;
  root.classList.add('js');

  var reduce = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = win.matchMedia('(hover: hover) and (pointer: fine)').matches;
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
    s.px = 0; s.py = 0; s.tx = 0; s.ty = 0; s.ps = 0; s.pt = 0;
    s.rip = []; s.vis = false; s.raf = 0; s.last = 0;
    s.w = 0; s.h = 0; s.dpr = 1; s.k = 1; s.S = 72; s.set = null; s.noise = [];
    s.tick = function (now) {
      s.raf = 0;
      /* Bildschirme mit 120 oder 144 Hz: nicht öfter als rund 70-mal pro Sekunde zeichnen */
      if (s.last && now - s.last < 12) { s.run(); return; }
      var dt = s.last ? Math.min(.05, (now - s.last) / 1000) : .016;
      s.last = now;
      s.t += dt * (cfg.speed || 1);
      s.px += (s.tx - s.px) * .16; s.py += (s.ty - s.py) * .16;
      s.ps += (s.pt - s.ps) * .07;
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
    /* Stützpunkte je Linie: S für weiche Kurven im Normalfall, SH nur solange eine Klick-Welle läuft.
       Wenige Punkte halten das Zeichnen billig, die Kurven bleiben rund. */
    s.SH = cw < 700 ? 44 : 76;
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
    s.ya = new Float32Array(s.SH + 1); s.yb = new Float32Array(s.SH + 1); s.xs = new Float32Array(s.SH + 1); s.xn = new Float32Array(s.SH + 1); s.yy = new Float32Array(s.SH + 1);
    s.draw();
  };

  Wave.prototype.draw = function () {
    var s = this, ctx = s.ctx, W = s.w, H = s.h, S, cfg = s.cfg, xs = s.xs, yy = s.yy;
    if (!W) return;
    var t = s.t + s.shift, d = s.d, r, i, j, x, y, u, nz, dx, dy, g, k, rp, age, front, R, al;
    var sig = Math.min(W * .12, 170 * s.dpr), inv = 1 / (2 * sig * sig), fall = H * .2, push = H * .055 * s.ps, soft = 10 * s.dpr;
    var GR = cfg.grey || GREY, dim = cfg.dim == null ? .3 : cfg.dim, now = s.t, pal = PAL[cfg.dark ? 'dark' : 'light'], grad, sh;
    for (k = s.rip.length - 1; k >= 0; k--) if (now - s.rip[k].t > 3.2) s.rip.splice(k, 1);
    S = s.rip.length ? s.SH : s.S;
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
          if (s.ps > .002) {
            dx = x - s.px; g = Math.exp(-dx * dx * inv);
            if (g > .004) { dy = y - s.py; y += push * g * Math.exp(-Math.abs(dy) / fall) * (dy / (Math.abs(dy) + soft)); }
          }
          for (k = 0; k < s.rip.length; k++) {
            rp = s.rip[k]; age = now - rp.t;
            front = Math.abs(x - rp.x) - age * 620 * s.dpr;
            y += 15 * s.dpr * Math.exp(-age * 1.35) * Math.exp(-(front * front) / (2 * 70 * 70 * s.dpr * s.dpr)) * Math.sin(front * .045 / s.dpr);
          }
          yy[j] = y;
        }
        ctx.moveTo(xs[0], yy[0]);
        if (S === s.S) {
          for (j = 1; j < S; j++) ctx.quadraticCurveTo(xs[j], yy[j], (xs[j] + xs[j + 1]) * .5, (yy[j] + yy[j + 1]) * .5);
          ctx.lineTo(xs[S], yy[S]);
        } else {
          for (j = 1; j <= S; j++) ctx.lineTo(xs[j], yy[j]);
        }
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
  Wave.prototype.point = function (e) {
    var s = this, b = s.cv.getBoundingClientRect();
    s.tx = (e.clientX - b.left) * s.dpr; s.ty = (e.clientY - b.top) * s.dpr;
    if (s.pt === 0 && s.ps < .02) { s.px = s.tx; s.py = s.ty; }
    s.pt = 1;
  };
  Wave.prototype.ripple = function (e) {
    var s = this, b = s.cv.getBoundingClientRect();
    if (s.rip.length < 3) s.rip.push({ x: (e.clientX - b.left) * s.dpr, t: s.t });
  };

  function E(b, a1, k1, w1, p1, a2, k2, w2, p2) { return { b: b, a1: a1, k1: k1, w1: w1, p1: p1, a2: a2, k2: k2, w2: w2, p2: p2 }; }

  var waves = [];
  function makeWave(id, cfg, host) {
    var cv = $(id); if (!cv || !cv.getContext) return null;
    var w = new Wave(cv, cfg);
    waves.push(w);
    if ('IntersectionObserver' in win) {
      new IntersectionObserver(function (en) { w.show(en[0].isIntersecting); }, { rootMargin: '120px 0px' }).observe(cv);
    } else { w.show(true); }
    if ('ResizeObserver' in win) new ResizeObserver(function () { w.size(); }).observe(cv);
    else win.addEventListener('resize', function () { w.size(); });
    if (host && finePointer) {
      host.addEventListener('pointermove', function (e) { if (!paused) w.point(e); }, { passive: true });
      host.addEventListener('pointerleave', function () { w.pt = 0; }, { passive: true });
      host.addEventListener('pointerdown', function (e) { if (!paused && !e.target.closest('a,button,input,label,summary')) w.ripple(e); }, { passive: true });
    }
    return w;
  }

  var heroEl = $('top'), heroIn = $('hero-in');
  var waveHero = makeWave('wave-hero', {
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
  }, heroEl);

  var waveScan = makeWave('wave-scan', {
    seed: 23, speed: 1.1, lw: .9, d: 1, dark: true, grey: [196, 200, 192], dim: .15,
    ribbons: [
      { n: 26, sh: 1, al: .6, a: E(.36, .07, .8, .3, 1.2, .02, 1.8, .4, .3), b: E(.56, .07, .9, .26, 2.6, .02, 1.5, .36, 1.9) },
      { n: 20, sh: 1.08, al: .42, a: E(.5, .06, 1.0, .28, 3.9, .02, 2.0, .42, 2.2), b: E(.66, .06, .85, .32, 5.0, .02, 1.6, .34, .9) }
    ]
  }, $('scan-panel'));

  makeWave('wave-contact', {
    seed: 5, speed: .8, lw: .9, dark: true, fadeLeft: .66, t0: 40,
    ribbons: [
      { n: 28, sh: 1, al: .42, a: E(.3, .2, .5, .16, 1.1, .05, 1.6, .25, .9), b: E(.62, .2, .6, .2, 2.2, .05, 1.3, .22, 2.4) },
      { n: 22, sh: 1.08, al: .3, a: E(.5, .18, .62, .19, 4.0, .05, 1.4, .3, 1.5), b: E(.78, .14, .7, .15, 5.1, .05, 1.1, .24, .1) }
    ]
  }, $('kontakt'));

  doc.addEventListener('visibilitychange', function () { waves.forEach(function (w) { w.last = 0; w.run(); }); });

  /* Knopf „Bewegung anhalten“ im Hero und im Fuß */
  var motionBtns = [$('motion'), $('motion-foot')].filter(Boolean);
  function motionUi() {
    motionBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', paused ? 'true' : 'false');
      var txt = paused ? 'Bewegung starten' : 'Bewegung anhalten';
      if (b.id === 'motion') b.setAttribute('aria-label', txt); else b.textContent = txt;
    });
  }
  function motionSet(still) {
    paused = still;
    root.classList.toggle('is-still', still);
    store('fw-still', still ? '1' : '0');
    waves.forEach(function (w) { w.pt = 0; w.ps = 0; w.rip.length = 0; if (still) { w.stop(); w.draw(); } else { w.last = 0; w.run(); } });
    if (still && heroIn) { heroIn.style.transform = ''; heroIn.style.opacity = ''; }
    if (still) rotRest(); else rotWake();
    motionUi();
  }
  motionBtns.forEach(function (b) { b.addEventListener('click', function () { motionSet(!paused); }); });
  motionUi();

  /* ------------------------------------------------------------------------
     Scrollen: Hero weicht leise zurück, Menü zeigt den Abschnitt,
     die DSGVO-Szene läuft genau mit, ohne Nachlauf.
     ------------------------------------------------------------------------ */
  var track = $('scan-track'), panel = $('scan-panel'), beam = $('scan-beam'), scoreBox = doc.querySelector('.score'), scoreEl = $('score'), countEl = $('scan-n');
  var scaleLis = all('#scale li'), checkLis = all('#checks li');
  var pinMQ = win.matchMedia('(min-width: 64rem) and (min-height: 38rem)');
  var LET = ['G', 'G', 'F', 'E', 'D', 'C', 'B', 'A'];
  var M = { top: 0, h: 0, mid: 0, vh: 0, pin: false, pw: 0, heroH: 0 }, curN = -1, curQ = -1;

  var navLinks = all('#nav a'), views = all('[data-view]'), curView = null;
  var headEl = $('head'), darkEls = all('.scan, .contact'), darkR = [], headMid = 42, isDark = false;

  function measure() {
    var y = win.pageYOffset, r, p;
    M.vh = win.innerHeight; M.pin = pinMQ.matches;
    if (track) { r = track.getBoundingClientRect(); M.top = r.top + y; M.h = r.height; }
    if (panel) { p = panel.getBoundingClientRect(); M.pw = p.width; if (!M.pin) M.mid = p.top + y + p.height / 2; }
    if (heroEl) M.heroH = heroEl.offsetHeight;
    darkR = darkEls.map(function (s) { var b = s.getBoundingClientRect(); return [b.top + y, b.bottom + y]; });
    if (headEl) headMid = headEl.offsetHeight / 2;
  }

  function scanApply(y) {
    if (!track || !M.h) return;
    var p = M.pin ? (y - M.top) / Math.max(1, M.h - M.vh) : (y + M.vh * .64 - M.mid) / (M.vh * .5);
    var q = clamp((clamp(p, 0, 1) - .05) / .83, 0, 1);
    if (q !== curQ) {
      curQ = q;
      if (waveScan) { waveScan.d = 1 - q * q * (3 - 2 * q); if (paused) waveScan.draw(); }
      if (beam) beam.style.transform = 'translate3d(' + (q * M.pw).toFixed(1) + 'px,0,0)';
      if (panel) panel.classList.toggle('is-scanning', q > .01 && q < .995);
    }
    var n = Math.floor(q * 7 + 1e-4), i;
    if (n === curN) return;
    curN = n;
    for (i = 0; i < checkLis.length; i++) checkLis[i].classList.toggle('is-on', i < n);
    scoreEl.textContent = LET[n];
    if (countEl) countEl.textContent = n;
    scoreBox.classList.toggle('is-a', n === 7);
    for (i = 0; i < scaleLis.length; i++) scaleLis[i].classList.toggle('is-on', scaleLis[i].textContent === LET[n]);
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
    navApply(y);
  }
  win.addEventListener('scroll', function () { if (!ticking) { ticking = true; win.requestAnimationFrame(update); } }, { passive: true });
  function relayout() { measure(); curQ = -1; update(); }
  win.addEventListener('resize', relayout);
  win.addEventListener('load', relayout);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(relayout);
  if (pinMQ.addEventListener) pinMQ.addEventListener('change', relayout);
  relayout();

  /* ------------------------------------------------------------------------
     Ansichten: In der Vorschau liegen Startseite und Unterseiten in einer Datei.
     Der Anker in der Adresse (#leistungen, #headless-cms …) wählt die Ansicht.
     Zeigt er auf ein Element in einer Ansicht, wird diese gezeigt und dorthin gescrollt.
     Für den Livegang wird jede Ansicht eine eigene Seite, dieser Teil entfällt dann.
     ------------------------------------------------------------------------ */
  function jump(el, smooth) {
    var top = el ? el.getBoundingClientRect().top + win.pageYOffset - (el.hasAttribute('data-view') ? 0 : headEl.offsetHeight) : 0;
    top = Math.max(0, top);
    try { win.scrollTo({ top: top, left: 0, behavior: smooth && !paused ? 'smooth' : 'instant' }); } catch (e) { win.scrollTo(0, top); }
    return top;
  }
  /* Nach einem Seitenwechsel die Position kurz festhalten: Lief beim Klick noch ein weiches Scrollen
     (zum Beispiel vom Mausrad), würde es die neue Seite sonst um seinen Rest verschieben.
     Jede Eingabe des Besuchers beendet das Festhalten sofort. */
  var holdId = 0;
  function hold(top) {
    var id = ++holdId, until = win.performance.now() + 450;
    function free() { if (id === holdId) holdId++; }
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) { win.addEventListener(t, free, { once: true, passive: true }); });
    (function tick() {
      if (id !== holdId || win.performance.now() > until) { if (id === holdId) holdId++; root.style.scrollBehavior = ''; return; }
      var want = Math.min(top, root.scrollHeight - win.innerHeight);
      if (Math.abs(win.pageYOffset - want) > 1) win.scrollTo(0, want);
      win.requestAnimationFrame(tick);
    })();
  }
  /* Blöcke, die nach einem Seitenwechsel schon im Bild stehen, blenden nicht einzeln ein:
     Die ganze Seite blendet über, das reicht und spart Rechenzeit. */
  function settle(v) {
    var vh = win.innerHeight;
    v.classList.add('is-fresh');
    all('[data-rv], .tabrow', v).forEach(function (el) {
      var b = el.getBoundingClientRect();
      if (b.top < vh && b.bottom > 0) el.classList.add('is-in');
    });
    win.requestAnimationFrame(function () { win.requestAnimationFrame(function () { v.classList.remove('is-fresh'); }); });
  }
  function showView(v) {
    if (v === curView) return false;
    views.forEach(function (x) { x.classList.toggle('is-on', x === v); });
    curView = v;
    navLinks.forEach(function (a) { if (a.getAttribute('href') === '#' + v.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    relayout();
    return true;
  }
  function route(first) {
    var name = '', el, v, next;
    try { name = decodeURIComponent(win.location.hash.slice(1)); } catch (e) { name = ''; }
    el = name ? $(name) : null;
    if (!el) el = views[0];
    if (!el) return;
    v = el.closest('[data-view]');
    next = v || curView || views[0];
    function go() {
      /* Beim Seitenwechsel springt die Position sofort. Ein noch laufendes weiches Scrollen würde sie sonst verziehen. */
      var swap = next !== curView;
      if (swap) root.style.scrollBehavior = 'auto';
      var changed = showView(next), top;
      if (v === el) {
        top = jump(null, false);
        var h = el.querySelector('.h1');
        if (h && first !== true) h.focus({ preventScroll: true });
      } else top = jump(el, !changed && first !== true);
      if (changed && first !== true) settle(next);
      update();
      if (swap) hold(top);
    }
    /* Wechsel zwischen zwei Seiten: der Browser blendet weich über, wo er das kann */
    if (first !== true && curView && next !== curView && !paused && doc.startViewTransition) doc.startViewTransition(go);
    else go();
  }
  if (views.length) {
    /* Die Position setzt immer route(), der Browser soll beim Zurückgehen nicht dazwischenscrollen */
    try { win.history.scrollRestoration = 'manual'; } catch (e) { /* ältere Browser */ }
    win.addEventListener('hashchange', route);
    doc.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (a.getAttribute('href') === win.location.hash) { e.preventDefault(); route(); }
    });
    route(true);
    /* Bilder der anderen Seiten in einer ruhigen Sekunde vorab laden, damit sie beim Wechsel sofort stehen */
    win.addEventListener('load', function () {
      var conn = win.navigator.connection;
      if (conn && conn.saveData) return;
      (win.requestIdleCallback || win.setTimeout)(function () {
        all('[data-view]:not(.is-on) img').forEach(function (im) {
          var pre = new Image();
          pre.src = im.getAttribute('src');
          if (pre.decode) pre.decode().catch(function () { /* Bild lädt dann beim Wechsel */ });
        });
      }, win.requestIdleCallback ? { timeout: 5000 } : 2500);
    });
  }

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

  /* Der Punkt im Headless-Schaubild läuft nur, solange es im Bild ist */
  var flow = $('flow');
  if (flow && 'IntersectionObserver' in win) {
    flow.classList.add('is-off');
    new IntersectionObserver(function (en) { flow.classList.toggle('is-off', !en[0].isIntersecting); }).observe(flow);
  }

  /* Das Wort in der Überschrift tippt sich alle paar Sekunden neu.
     Screenreader lesen immer „fair“, bei angehaltener Bewegung steht das Wort still. */
  var WORDS = ['fair', 'individuell', 'schnell', 'sicher', 'persönlich', 'DSGVO-konform'];
  var rot = $('rot'), rotBox = rot && rot.parentNode, rotI = 0, rotMode = 0, rotTimer = 0, heroVis = true;
  function rotNext(ms) { win.clearTimeout(rotTimer); rotTimer = win.setTimeout(rotStep, ms); }
  function rotStep() {
    if (!rot || paused || !heroVis || doc.hidden) return;
    var cur = rot.textContent, word;
    if (rotMode === 0) { rotMode = 1; rotBox.classList.add('is-typing'); }
    if (rotMode === 1) {
      if (cur.length) { rot.textContent = cur.slice(0, -1); return rotNext(34); }
      rotI = (rotI + 1) % WORDS.length; rotMode = 2; return rotNext(260);
    }
    word = WORDS[rotI];
    if (cur.length < word.length) { rot.textContent = word.slice(0, cur.length + 1); return rotNext(62 + (cur.length % 3) * 22); }
    rotMode = 0; rotBox.classList.remove('is-typing'); rotNext(2600);
  }
  function rotRest() { win.clearTimeout(rotTimer); if (!rot) return; rot.textContent = WORDS[rotI]; rotMode = 0; rotBox.classList.remove('is-typing'); }
  function rotWake() { if (rot && !paused && heroVis) rotNext(2200); }
  if (rot && heroEl && 'IntersectionObserver' in win) {
    new IntersectionObserver(function (en) { heroVis = en[0].isIntersecting; if (heroVis) rotWake(); else rotRest(); }, { threshold: .2 }).observe(heroEl);
  } else rotWake();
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
