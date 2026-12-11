/* =========================================================
   Pancake Paradise – drobné chování stránek
   1) naklánění dlaždic na úvodu
   2) odkazy na kotvy, které počítají s přilepenými sekcemi
   3) pojistka, aby se obří nadpisy vešly do šířky
   ========================================================= */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- 1) Naklánění dlaždic a karet variant ----------
     kx, ky: o kolik stupňů se karta nakloní, když je myš úplně na kraji (px, py = ±0,5) */
  function addTilt(selector, kx, ky) {
    document.querySelectorAll(selector).forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        if (reduceMotion.matches || !canHover.matches || e.pointerType !== 'mouse') return;
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = 'perspective(900px) rotateX(' + (-py * kx).toFixed(2) + 'deg) rotateY(' +
          (px * ky).toFixed(2) + 'deg) scale(1.03)';
      });
      card.addEventListener('pointerleave', function () {
        card.style.transform = '';
      });
    });
  }

  addTilt('.tile', 10, 10);  // dlaždice na úvodu: do ±5°
  addTilt('.vcard', 9, 11);  // karty variant (plavání obstarává CSS na obalu .float)

  /* ---------- 2) Kotvy a přilepené sekce ----------
     Přilepená sekce (position: sticky) je na obrazovce pořád na stejném místě,
     takže prohlížeč by k ní rolování spočítal špatně. Proto rolujeme na místo,
     kde sekce leží v toku stránky. */
  function isSticky(el) {
    return window.getComputedStyle(el).position === 'sticky';
  }

  function stickyHost(el) {
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      if (isSticky(n)) return n;
    }
    return null;
  }

  // Na chvilku sekci "odlepíme", změříme a vrátíme zpět (stihne se před vykreslením).
  function flowTop(el) {
    var before = el.style.position;
    el.style.position = 'relative';
    var y = el.getBoundingClientRect().top + window.scrollY;
    el.style.position = before;
    return y;
  }

  function targetY(el) {
    var host = stickyHost(el);
    if (host) return flowTop(host);
    // cíl uvnitř úvodu (např. #produkty): ukaž celý úvod i s nadpisem
    var hero = el.closest('.hero');
    if (hero && hero !== el) el = hero;
    var margin = parseFloat(window.getComputedStyle(el).scrollMarginTop) || 0;
    return el.getBoundingClientRect().top + window.scrollY - margin;
  }

  function scrollToY(y, smooth) {
    var animate = smooth && !reduceMotion.matches;
    // s plynulým rolováním (Lenis z js/fx.js) rolujeme přes něj, jinak by se přetahovaly
    if (window.ppLenis) {
      window.ppLenis.scrollTo(Math.max(0, y), { immediate: !animate, force: true, lock: animate });
      return;
    }
    var behavior = animate ? 'smooth' : 'instant';
    try {
      window.scrollTo({ top: Math.max(0, y), behavior: behavior });
    } catch (err) {
      window.scrollTo(0, Math.max(0, y));
    }
  }

  // "/" a "/index.html" je stejná stránka
  function normPath(pathname) {
    return pathname.slice(-1) === '/' ? pathname + 'index.html' : pathname;
  }

  function samePage(a, b) {
    return a.origin === b.origin && normPath(a.pathname) === normPath(b.pathname) && a.search === b.search;
  }

  function targetFromHash(hash) {
    if (!hash || hash.length < 2) return null;
    try {
      return document.getElementById(decodeURIComponent(hash.slice(1)));
    } catch (err) {
      return null;
    }
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest('a[href*="#"]');
    if (!link) return;
    var url = new URL(link.href, window.location.href);
    if (!samePage(url, window.location)) return;
    var target = targetFromHash(url.hash);
    if (!target) return;

    e.preventDefault();
    scrollToY(targetY(target), true);
    if (window.location.hash !== url.hash) history.pushState(null, '', url.hash);

    // fokus pro klávesnici a čtečky, bez dalšího rolování
    if (!target.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
  });

  // Po načtení stránky s kotvou (např. index.html#kde) dorovnej polohu,
  // až se načtou písma, pokud mezitím uživatel sám nezačal rolovat.
  var userMoved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (type) {
    window.addEventListener(type, function () { userMoved = true; }, { once: true, passive: true });
  });

  function fixInitialHash() {
    if (userMoved) return;
    var target = targetFromHash(window.location.hash);
    if (target) scrollToY(targetY(target), false);
  }

  /* ---------- 3) Nadpisy, které se musí vejít ----------
     Velikosti jsou nastavené v CSS. Kdyby se nadpis přesto nevešel
     (úzké okno, náhradní písmo), zmenší se tak, aby se vešel. */
  var fitEls = document.querySelectorAll('[data-fit]');

  function fitHeadings() {
    fitEls.forEach(function (el) {
      el.style.fontSize = '';
      var avail = el.clientWidth;
      var need = el.scrollWidth;
      if (avail > 0 && need > avail + 1) {
        var size = parseFloat(window.getComputedStyle(el).fontSize);
        el.style.fontSize = Math.floor(size * (avail / need) * 100) / 100 + 'px';
      }
    });
  }

  var queued = false;
  window.addEventListener('resize', function () {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () {
      queued = false;
      fitHeadings();
    });
  });

  fitHeadings();

  function afterFonts() {
    fitHeadings();
    fixInitialHash();
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(afterFonts);
  }
  window.addEventListener('load', afterFonts);
  // Prohlížeč skočí na kotvu sám až při prvním vykreslení, někdy až po nás
  // (např. #produkty by skončilo uprostřed úvodu). Ještě 2 s po načtení proto
  // každý skok, který neudělal uživatel, dorovnáme na správné místo.
  if (window.location.hash) {
    var hashGuardUntil = Date.now() + 2000;
    var hashGuard = function () {
      if (userMoved || Date.now() > hashGuardUntil) { window.removeEventListener('scroll', hashGuard); return; }
      fixInitialHash();
    };
    window.addEventListener('scroll', hashGuard, { passive: true });
  }
})();

/* =========================================================
   4) Přechody mezi stránkami: šikmá vlna pixelů z levého horního rohu
   a) Chrome, Edge, Safari (View Transitions): prohlížeč podrží snímek
      staré stránky, nová se vykreslí pod ním. CSS (css/style.css,
      @view-transition) odkrývá starou stránku šikmou hranou, tady se
      na hraně kreslí pás pixelů a jede po ní štítek s názvem cíle.
      Uprostřed vlna zpomalí a pak se rozjede (stejná křivka jako v CSS).
   b) Ostatní prohlížeče a soubor otevřený dvojklikem: vlna pixelů v barvě
      cíle stránku šikmo zakryje, přejde se a na nové stránce pokračuje
      stejným směrem a odkryje ji.
   Při "omezit pohyb" se přechod nepoužívá.
   ========================================================= */
(function () {
  var h = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var THEME = {
    'index.html':    { bg: '#efe7d6', fg: '#1d1b17', label: 'Pancake Paradise', meta: 'Katalog · Úvod' },
    'livance.html':  { bg: '#a53860', fg: '#f7f1e3', label: 'Lívance',          meta: 'Produkt 01 / 03' },
    'smoothie.html': { bg: '#1d1b17', fg: '#f7f1e3', label: 'Smoothie',         meta: 'Produkt 02 / 03' },
    'matcha.html':   { bg: '#e7eb90', fg: '#1d1b17', label: 'Matcha',           meta: 'Produkt 03 / 03' },
    'tym.html':      { bg: '#a53860', fg: '#f7f1e3', label: 'Tým',              meta: 'Pět spolužáků, jeden stánek' }
  };
  // musí sedět s css/style.css (animation: pp-sweep 1.5s cubic-bezier(.2,.66,.8,.34), -16 % až 116 %)
  var SWEEP_MS = 1500, E_FROM = -0.16, E_TO = 1.16;
  var LEAVE_MS = 760, ARRIVE_MS = 900;      // náhradní vlna
  var SHOW_TAG = false;                     // štítek "→ cíl · strana" na hraně vlny (true = zapnout)
  var canVT = ('CSSViewTransitionRule' in window) && location.protocol !== 'file:' && !reduce;

  function fileOf(pathname) { return pathname.split('/').pop() || 'index.html'; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function hexRgb(hex) {
    var x = (hex || '#000').replace('#', '');
    if (x.length === 3) x = x.replace(/./g, function (c) { return c + c; });
    var n = parseInt(x, 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  // stejná křivka jako cubic-bezier() v CSS: rychle, uprostřed pomalu, zase rychle
  function cubicBezier(x1, y1, x2, y2) {
    function a(p1, p2) { return 1 - 3 * p2 + 3 * p1; }
    function b(p1, p2) { return 3 * p2 - 6 * p1; }
    function at(t, p1, p2) { return ((a(p1, p2) * t + b(p1, p2)) * t + 3 * p1) * t; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) {
        var v = at(t, x1, x2);
        if (Math.abs(v - x) < 1e-5) break;
        if (v < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return at(t, y1, y2);
    };
  }
  var sweepEase = cubicBezier(0.2, 0.66, 0.8, 0.34);
  function tween(ms, onFrame, done) {
    var t0 = performance.now();
    (function frame(now) {
      var t = clamp((now - t0) / ms, 0, 1);
      onFrame(easeInOut(t));
      if (t < 1) requestAnimationFrame(frame);
      else if (done) done();
    })(t0);
  }

  /* ---------- pomocník pro WebGL plochu přes celou obrazovku ---------- */
  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  function glPlane(canvas, frag) {
    var gl = null;
    try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); } catch (e) {}
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    var u = function (n) { return gl.getUniformLocation(prog, n); };
    gl.uniform2f(u('uRes'), canvas.width, canvas.height);
    return {
      gl: gl, u: u, dpr: dpr,
      draw: function () { gl.drawArrays(gl.TRIANGLES, 0, 3); },
      lose: function () { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }

  /* =========================================================
     a) View Transitions: pás pixelů na šikmé hraně + štítek
     ========================================================= */
  // f = (x + y) / (šířka + výška) je poloha na úhlopříčce, stejně jako linear-gradient(135deg) v CSS
  var FRAG_BAND = [
    'precision mediump float;',
    'uniform vec2 uRes;uniform float uE;uniform float uBand;uniform float uCell;uniform vec3 uNew;uniform vec3 uOld;',
    'float bayer2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}',
    'float bayer4(vec2 a){return bayer2(.5*a)*.25+bayer2(a);}',
    'void main(){',
    ' vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
    ' vec2 cell=floor(px/uCell);',
    ' vec2 c=(cell+.5)*uCell;',
    ' float f=(c.x+c.y)/(uRes.x+uRes.y);',
    ' float r=(f-uE)/uBand;',                    // > 0 před hranou (stará stránka), < 0 za ní (nová)
    ' float t=bayer4(cell);',                    // uspořádaný dither jako na starých obrazovkách
    ' vec2 q=abs(px-c);',
    ' float sq=step(max(q.x,q.y),uCell*.42);',   // čtverečky s mezerou
    ' vec4 col=vec4(0.);',
    ' if(r>0.&&r<1.){float k=1.-r;if(k*k>t)col=vec4(uNew,1.);}',             // pixely nové stránky ukusují starou
    ' else if(r<=0.&&r>-1.){float k=1.+r;if(k*k*.85>t)col=vec4(uOld,1.);}',  // drobky staré stránky se rozpadají
    ' gl_FragColor=col*sq;',
    '}'
  ].join('\n');

  function runVeil(vt) {
    var veil = document.getElementById('pp-veil');
    if (!veil) return;
    var canvas = veil.querySelector('canvas');
    var tag = veil.querySelector('.pp-tag');
    var to = THEME[fileOf(location.pathname)] || THEME['index.html'];
    var fromFile = null;
    try { fromFile = sessionStorage.getItem('ppFrom'); sessionStorage.removeItem('ppFrom'); } catch (e) {}
    var from = THEME[fromFile] || { bg: '#1d1b17' };

    if (!SHOW_TAG) tag.style.display = 'none';
    tag.textContent = '→ ' + to.label + ' · ' + to.meta;
    tag.style.background = to.bg;
    tag.style.color = to.fg;

    var plane = glPlane(canvas, FRAG_BAND);
    var W = window.innerWidth, H = window.innerHeight;
    if (plane) {
      var gl = plane.gl;
      gl.uniform1f(plane.u('uCell'), (W < 600 ? 12 : 16) * plane.dpr);
      gl.uniform1f(plane.u('uBand'), Math.min(0.15, (W < 600 ? 130 : 210) * Math.SQRT2 / (W + H)));
      gl.uniform3fv(plane.u('uNew'), hexRgb(to.bg));
      gl.uniform3fv(plane.u('uOld'), hexRgb(from.bg));
      var uE = plane.u('uE');
    }
    var tagW = tag.offsetWidth, tagH = tag.offsetHeight;
    var anim = null, t0 = performance.now();
    var released = false;

    function sweepAnim() {
      if (anim) return anim;
      var list = document.getAnimations ? document.getAnimations() : [];
      for (var i = 0; i < list.length; i++) if (list[i].animationName === 'pp-sweep') { anim = list[i]; break; }
      return anim;
    }
    (function frame() {
      if (!veil.isConnected) { if (plane) plane.lose(); return; }
      var a = sweepAnim();
      var lin = a && typeof a.currentTime === 'number' ? a.currentTime / SWEEP_MS : (performance.now() - t0) / SWEEP_MS;
      lin = clamp(lin, 0, 1);
      var e = E_FROM + (E_TO - E_FROM) * sweepEase(lin);
      if (plane) { plane.gl.uniform1f(uE, e); plane.draw(); }

      // štítek jede po středu viditelné části hrany
      var cc = SHOW_TAG ? e * (W + H) : -1;
      var x0 = Math.max(0, cc - H), x1 = Math.min(W, cc);
      if (x1 > x0) {
        var xm = (x0 + x1) / 2, ym = cc - xm;
        var x = clamp(xm - tagW / 2, 10, W - tagW - 10), y = clamp(ym - tagH / 2, 10, H - tagH - 10);
        tag.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      }
      tag.style.opacity = String(clamp(Math.min((e - 0.02) / 0.1, (0.98 - e) / 0.1), 0, 1));

      // obsah nové stránky začne nastupovat, když je vlna v půlce
      if (!released && lin > 0.4) { released = true; h.classList.remove('pp-vt'); }
      requestAnimationFrame(frame);
    })();
  }
  // přechod mohl začít dřív, než se načetl tento soubor (defer), nebo až po něm
  var veilStarted = false;
  function startVeil() {
    if (veilStarted || !window.ppVT) return;
    veilStarted = true;
    runVeil(window.ppVT);
  }
  startVeil();
  window.addEventListener('pagereveal', function () { setTimeout(startVeil, 0); });

  // starou stránku si zapamatuj (barva drobků) a schovej kurzor, ať nezamrzne ve snímku
  window.addEventListener('pageswap', function (e) {
    if (!e.viewTransition) return;
    var quiet = function () {};
    e.viewTransition.ready.catch(quiet);             // přeskočený přechod není chyba
    e.viewTransition.finished.catch(quiet);
    try { sessionStorage.setItem('ppFrom', fileOf(location.pathname)); } catch (x) {}
    var c = document.querySelector('.cursor-ui');
    if (c) c.style.visibility = 'hidden';
  });

  /* =========================================================
     b) Náhradní vlna (bez View Transitions)
     ========================================================= */
  var FRAG_WAVE = [
    'precision mediump float;',
    'uniform vec2 uRes;uniform float uP;uniform float uCell;uniform vec3 uBg;uniform vec3 uFg;uniform float uMode;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*15731.743);}',
    'void main(){',
    ' vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
    ' vec2 cell=floor(px/uCell);',
    ' vec2 c=(cell+.5)*uCell;',
    ' float d=(c.x+c.y)/(uRes.x+uRes.y)*.86+hash(cell)*.14;',   // šikmo z levého horního rohu
    ' float band=.32;',
    ' float v=clamp((uP*(1.+band)-d)/band,0.,1.);',
    ' if(uMode>.5) v=1.-v;',                                     // příchod: odkrývá stejným směrem
    ' vec2 q=abs(px-c);',
    ' float a=step(max(q.x,q.y),v*uCell*.5+.01)*step(.002,v);',  // čtvereček roste až do plné plochy
    ' vec3 col=mix(uFg,uBg,smoothstep(.25,.75,v));',
    ' gl_FragColor=vec4(col*a,a);',
    '}'
  ].join('\n');

  function buildLabel(th, split) {
    var label = document.createElement('div');
    label.className = 'pp-label';
    label.style.color = th.fg;
    var meta = document.createElement('span');
    meta.className = 'pp-meta';
    meta.textContent = th.meta || '';
    var name = document.createElement('span');
    name.className = 'pp-name';
    if (!split) {
      name.textContent = th.label;
    } else {
      var i = 0;
      th.label.split(' ').forEach(function (word, wi) {
        if (wi > 0) name.appendChild(document.createTextNode(' '));
        var w = document.createElement('span');
        w.className = 'pp-w';
        Array.from(word).forEach(function (ch) {
          var s = document.createElement('span');
          s.className = 'pp-ch';
          s.style.setProperty('--i', i++);
          s.textContent = ch;
          w.appendChild(s);
        });
        name.appendChild(w);
      });
    }
    label.appendChild(meta);
    label.appendChild(name);
    return label;
  }

  function makeWave(th, mode, splitLabel) {
    var el = document.createElement('div');
    el.className = 'pp-curtain pp-wave';
    el.setAttribute('aria-hidden', 'true');
    var canvas = document.createElement('canvas');
    el.appendChild(canvas);
    var plane = glPlane(canvas, FRAG_WAVE);
    if (!plane) return null;
    var gl = plane.gl;
    gl.uniform1f(plane.u('uCell'), (window.innerWidth < 600 ? 14 : 20) * plane.dpr);
    gl.uniform3fv(plane.u('uBg'), hexRgb(th.bg));
    gl.uniform3fv(plane.u('uFg'), hexRgb(th.fg));
    gl.uniform1f(plane.u('uMode'), mode);
    var uP = plane.u('uP');
    el.appendChild(buildLabel(th, splitLabel));
    document.body.appendChild(el);
    return {
      el: el,
      draw: function (p) { gl.uniform1f(uP, p); plane.draw(); },
      destroy: function () { plane.lose(); el.remove(); }
    };
  }

  // nejjednodušší záloha bez WebGL: závěs zespodu
  function makeCurtain(th, y) {
    var el = document.createElement('div');
    el.className = 'pp-curtain';
    el.setAttribute('aria-hidden', 'true');
    el.style.background = th.bg;
    el.style.transform = 'translateY(' + y + ')';
    el.style.borderRadius = '40px 40px 0 0';
    el.appendChild(buildLabel(th, false));
    document.body.appendChild(el);
    return el;
  }

  function centerOrigins() {
    document.querySelectorAll('main > *, body > footer').forEach(function (b) {
      var r = b.getBoundingClientRect();
      b.style.transformOrigin = '50% ' + Math.round(window.innerHeight / 2 - r.top) + 'px';
    });
  }

  /* příchod po náhradní vlně */
  if (h.classList.contains('pp-arriving')) {
    var cs = getComputedStyle(h);
    var stored = {};
    try { stored = JSON.parse(sessionStorage.getItem('ppCurtain') || '{}') || {}; } catch (e) {}
    var d = {
      bg: cs.getPropertyValue('--cur-bg').trim(),
      fg: cs.getPropertyValue('--cur-fg').trim(),
      label: h.getAttribute('data-label') || '',
      meta: stored.meta || ''
    };
    var arrive = function () {
      try { sessionStorage.removeItem('ppCurtain'); } catch (e) {}
      var wave = makeWave(d, 1, false);
      if (!wave) {
        var el = makeCurtain(d, '0');
        el.style.borderRadius = '0';
        h.classList.remove('pp-arriving');
        h.removeAttribute('data-label');
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          el.style.borderRadius = '40px 40px 0 0';
          el.style.transition = 'transform .7s cubic-bezier(.7,0,.2,1)';
          el.style.transform = 'translateY(-100%)';
          setTimeout(function () { el.remove(); }, 800);
        }); });
        return;
      }
      wave.el.classList.add('arriving');
      wave.draw(0);                      // plná plocha, stejná jako pseudo-prvky v <head>
      centerOrigins();
      h.classList.add('pp-entering');
      h.classList.remove('pp-arriving');
      h.removeAttribute('data-label');
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        h.classList.remove('pp-entering');
        wave.el.classList.add('go');
        setTimeout(function () { tween(ARRIVE_MS, wave.draw, wave.destroy); }, 120);
      }); });
    };
    var fontsReady = (document.fonts && document.fonts.ready)
      ? Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 600); })])
      : Promise.resolve();
    fontsReady.then(arrive);
  }

  /* odchod */
  var leaving = false;
  document.addEventListener('click', function (e) {
    if (reduce || leaving || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
    var file = fileOf(u.pathname);
    if (!THEME[file]) return;                          // externí odkaz nebo neznámá stránka
    if (file === fileOf(location.pathname)) return;    // kotva na téže stránce: normální rolování
    if (canVT) return;                                 // přechod udělá prohlížeč (View Transitions)

    e.preventDefault();
    leaving = true;
    var th = THEME[file];
    var go = function () {
      try {
        sessionStorage.setItem('ppCurtain', JSON.stringify({ bg: th.bg, fg: th.fg, label: th.label, meta: th.meta }));
      } catch (x) {}
      location.href = a.href;
    };
    var wave = makeWave(th, 0, true);
    if (!wave) {
      var el = makeCurtain(th, '100%');
      void el.offsetHeight;
      el.style.transition = 'transform .55s cubic-bezier(.7,0,.2,1)';
      el.style.transform = 'translateY(0)';
      setTimeout(go, 600);
      return;
    }
    wave.el.classList.add('leaving');
    wave.draw(0);
    centerOrigins();
    h.classList.add('pp-leaving');
    var shown = false;
    tween(LEAVE_MS, function (p) {
      wave.draw(p);
      if (!shown && p >= 0.47) { shown = true; wave.el.classList.add('show-label'); }   // vlna je ve středu
    }, function () { setTimeout(go, 60); });
  });

  /* přednačtení cílové stránky při najetí na odkaz */
  var prefetched = {};
  document.addEventListener('pointerover', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || location.protocol === 'file:') return;
    var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
    var file = fileOf(u.pathname);
    if (!THEME[file] || file === fileOf(location.pathname) || prefetched[file]) return;
    prefetched[file] = true;
    var l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = u.pathname;
    document.head.appendChild(l);
  }, { passive: true });

  /* tlačítko Zpět (bfcache): uklidit po přechodu */
  window.addEventListener('pageshow', function (ev) {
    if (!ev.persisted) return;
    document.querySelectorAll('.pp-curtain').forEach(function (n) { n.remove(); });
    h.classList.remove('pp-arriving', 'pp-leaving', 'pp-entering');
    var c = document.querySelector('.cursor-ui');
    if (c) c.style.visibility = '';
    leaving = false;
  });
})();
