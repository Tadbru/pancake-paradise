/* =========================================================
   Pancake Paradise – efekty ve stylu "Katalog 70. let"
   Knihovny z CDN (když se nenačtou, web funguje dál bez nich):
   - anime.js 4  (nástup písmen, počítadla)
   - Motion 12   (paralaxa při rolování, pružina v grafu)
   - Lenis 1.3   (plynulé rolování)
   Inspirace: React Bits (Dither, Split-Flap, Decrypted Text, Glare,
   Magnet, Sticker Peel), Kokonut UI (účtenka), Watermelon UI
   (telemetrie), Bklit (kruhový graf), vgpu (shader).
   ========================================================= */
(function () {
  'use strict';

  var html = document.documentElement;
  html.classList.add('fx-ready');

  var A = window.anime || null;
  var M = window.Motion || null;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var fxOn = html.classList.contains('fx');
  var CHARS = 'ABCDEFGHIJKLMNOPRSTUVZ0123456789ČŘŠŽÁÍÉ';

  function safe(name, fn) {
    try { fn(); } catch (e) { if (window.console) console.warn('[fx] ' + name, e); }
  }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function randChar() { return CHARS[(Math.random() * CHARS.length) | 0]; }
  function pad(n, len) { n = String(n); while (n.length < len) n = '0' + n; return n; }
  function belowFold(el) { return el.getBoundingClientRect().top > window.innerHeight * 0.92; }

  // spustí cb, až bude prvek vidět (jednou)
  function onView(el, cb, opts) {
    opts = opts || {};
    if (!('IntersectionObserver' in window)) { cb(el); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.disconnect();
        setTimeout(function () { cb(el); }, opts.delay || 0);
      });
    }, { threshold: opts.amount == null ? 0.2 : opts.amount, rootMargin: opts.margin || '0px 0px -6% 0px' });
    io.observe(el);
  }

  // počká na písma a na to, až se zvedne závěs po přechodu ze stránky
  function whenStage(cb) {
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var arriving = html.classList.contains('pp-arriving') || html.classList.contains('pp-vt');
    Promise.race([ready, new Promise(function (r) { setTimeout(r, 900); })]).then(function go() {
      // čeká na závěs náhradního přechodu nebo na půlku pixelové vlny (pp-vt)
      if (html.classList.contains('pp-arriving') || html.classList.contains('pp-vt')) { setTimeout(go, 50); return; }
      setTimeout(cb, arriving ? 260 : 60);
    });
  }

  /* ---------- rozdělení textu na písmena (zachová <br> a sr-only) ---------- */
  function splitChars(el) {
    var original = el.innerHTML;
    var chars = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var word = document.createElement('span');
            word.style.display = 'inline-block';
            word.style.whiteSpace = 'nowrap';
            Array.from(part).forEach(function (ch) {
              var s = document.createElement('span');
              s.className = 'ch-split';
              s.textContent = ch;
              word.appendChild(s);
              chars.push(s);
            });
            frag.appendChild(word);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR' && !n.classList.contains('sr-only')) {
          walk(n);
        }
      });
    })(el);
    return { chars: chars, restore: function () { el.innerHTML = original; } };
  }

  // písmena vyjedou zdola jedno po druhém, pak se text vrátí do původní podoby
  function lettersIn(el, startDelay) {
    if (!A) { el.classList.add('in'); return; }
    var sp = splitChars(el);
    A.utils.set(sp.chars, { opacity: 0, y: '0.5em' });
    el.classList.remove('rv');
    A.animate(sp.chars, {
      opacity: [0, 1],
      y: ['0.5em', '0em'],
      duration: 1000,
      delay: A.stagger(26, { start: startDelay || 0 }),
      ease: 'outExpo',
      onComplete: sp.restore
    });
  }

  /* =========================================================
     1) Plynulé rolování (Lenis)
     ========================================================= */
  safe('lenis', function () {
    if (reduce || !window.Lenis) return;
    window.ppLenis = new window.Lenis({ autoRaf: true, lerp: 0.1, smoothWheel: true });
  });

  /* =========================================================
     2) Rastrové vlny v úvodu (WebGL shader, jako React Bits Dither)
     ========================================================= */
  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision mediump float;',
    'uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uMouseOn;',
    'uniform float uCell;uniform vec3 uColor;uniform float uAlpha;uniform float uGrow;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}',
    'void main(){',
    ' vec2 px=gl_FragCoord.xy;',
    ' vec2 c=(floor(px/uCell)+.5)*uCell;',
    ' vec2 uv=c/uRes.y;',
    ' float t=uTime*.07;',
    ' float w=.5+.5*sin(uv.x*2.6+t*2.+sin(uv.y*1.7-t*1.3)*1.6);',
    ' w=mix(w,noise(uv*2.2+vec2(t*.8,-t*.5)),.45);',
    ' float yf=c.y/uRes.y;',
    ' float v=w*smoothstep(1.02,.05,yf);',          // víc rastru dole, nahoře je nadpis
    ' float md=distance(c,uMouse);float r0=uRes.y*.16;',
    ' v+=uMouseOn*.85*exp(-(md*md)/(r0*r0));',      // pod myší se tečky zvětší
    ' v=clamp(v*uGrow,0.,1.);',
    ' float rad=v*uCell*.52;',
    ' float a=(1.-smoothstep(rad-.8,rad+.8,distance(px,c)))*step(.04,v);',
    ' gl_FragColor=vec4(uColor*uAlpha*a,uAlpha*a);',
    '}'
  ].join('\n');

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h.replace(/./g, function (c) { return c + c; });
    var n = parseInt(h, 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  function initDots(hero) {
    var canvas = document.createElement('canvas');
    canvas.className = 'fx-dots';
    canvas.setAttribute('aria-hidden', 'true');
    var gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return;

    function shader(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var U = {};
    ['uRes', 'uTime', 'uMouse', 'uMouseOn', 'uCell', 'uColor', 'uAlpha', 'uGrow'].forEach(function (n) {
      U[n] = gl.getUniformLocation(prog, n);
    });
    gl.uniform3fv(U.uColor, hexToRgb(hero.getAttribute('data-dots')));
    gl.uniform1f(U.uAlpha, parseFloat(hero.getAttribute('data-dots-alpha') || '.3'));

    hero.insertBefore(canvas, hero.firstChild);

    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = 1, H = 1;
    function resize() {
      W = Math.max(1, Math.round(canvas.clientWidth * dpr));
      H = Math.max(1, Math.round(canvas.clientHeight * dpr));
      canvas.width = W; canvas.height = H;
      gl.viewport(0, 0, W, H);
      gl.uniform2f(U.uRes, W, H);
      gl.uniform1f(U.uCell, (window.innerWidth < 600 ? 9 : 12) * dpr);
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);

    var mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, on: 0, ton: 0 };
    if (fine && !reduce) {
      window.addEventListener('pointermove', function (e) {
        var r = canvas.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        mouse.tx = (e.clientX - r.left) * dpr;
        mouse.ty = (r.bottom - e.clientY) * dpr;
        if (mouse.x < -999) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
        mouse.ton = inside ? 1 : 0;
      }, { passive: true });
      document.addEventListener('mouseleave', function () { mouse.ton = 0; });
    }

    var t0 = performance.now();
    function draw(now, grow) {
      gl.uniform1f(U.uTime, (now - t0) / 1000);
      gl.uniform2f(U.uMouse, mouse.x, mouse.y);
      gl.uniform1f(U.uMouseOn, mouse.on);
      gl.uniform1f(U.uGrow, grow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    if (reduce) {
      t0 = performance.now() - 9000;
      draw(performance.now(), 1);
      canvas.classList.add('on');
      return;
    }

    // vykresluj jen když je úvod opravdu vidět (pak ho překryjí další sekce)
    function visible() {
      if (document.hidden) return false;
      var r = hero.getBoundingClientRect();
      if (r.bottom <= 0) return false;
      return window.scrollY < hero.offsetHeight * 1.15 || getComputedStyle(hero).position !== 'sticky';
    }
    var start = null;
    function frame(now) {
      if (start === null) start = now;
      if (visible()) {
        mouse.x += (mouse.tx - mouse.x) * 0.08;
        mouse.y += (mouse.ty - mouse.y) * 0.08;
        mouse.on += (mouse.ton - mouse.on) * 0.05;
        var g = Math.min(1, (now - start) / 1800);
        draw(now, 1 - Math.pow(1 - g, 3));   // tečky "natisknou" během 1,8 s
      }
      requestAnimationFrame(frame);
    }
    whenStage(function () {
      canvas.classList.add('on');
      requestAnimationFrame(frame);
    });
  }

  safe('dots', function () {
    all('.hero[data-dots]').forEach(function (hero) { safe('dots-hero', function () { initDots(hero); }); });
  });

  /* =========================================================
     3) Kresby se tisknou rastrem (CSS maska z teček)
     ========================================================= */
  var canAnimMask = !!(window.CSS && CSS.registerProperty);
  function printIn(img) {
    if (!fxOn || !canAnimMask) { img.classList.add('print-done'); return; }
    img.classList.add('printing');
    var done = function () { img.classList.add('print-done'); img.classList.remove('printing'); };
    img.addEventListener('animationend', done, { once: true });
    setTimeout(done, 1600);
  }
  safe('print', function () {
    all('.print').forEach(function (img) {
      if (img.closest('.hero')) return;           // ty v úvodu řeší nástup
      onView(img, printIn, { amount: 0.25 });
    });
  });

  /* =========================================================
     4) Nástup úvodu a odhalování při rolování
     ========================================================= */
  safe('intro', function () {
    var els = all('.hero .intro');
    els.forEach(function (el, i) { el.style.setProperty('--delay', (0.05 + i * 0.12) + 's'); });
    whenStage(function () {
      els.forEach(function (el) { el.classList.add('in'); });
      var h1 = document.querySelector('.hero [data-split]');
      if (h1 && fxOn && !reduce) lettersIn(h1, 80);
      all('.hero .print').forEach(function (img, i) { setTimeout(function () { printIn(img); }, 420 + i * 170); });
      all('.hero [data-count]').forEach(function (el) { setTimeout(function () { countUp(el); }, 650); });
      setTimeout(function () {
        els.forEach(function (el) { el.classList.remove('intro', 'in'); el.style.removeProperty('--delay'); });
      }, 2600);
    });
  });

  // nadpisy: písmena vyjedou, když se nadpis objeví
  safe('headings', function () {
    if (!fxOn) return;
    all('section:not(.hero) h2.disp, .member-name, .word, .till-name, .next-title').forEach(function (el) {
      if (!belowFold(el)) return;
      el.classList.add('rv');
      onView(el, function () { lettersIn(el, 0); }, { amount: 0.3 });
    });
  });

  // bloky textu a karty: vyjedou zdola, sourozenci postupně. Jako na synchronized.studio
  // se to přehraje pokaždé, když blok znovu vjede na obrazovku (i při rolování zpátky nahoru).
  safe('reveal', function () {
    if (!fxOn) return;
    var sel = [
      '.after-words > p', '.after-words .btns', '.stats', '.lead', '.board', '.kde-side .card',
      '.people', '.team-intro .btns', '.var-copy', '.vcards', '.about-copy', '.price-row',
      '.till-copy', '.till-row', '.till-side', '.till-note', '.member-main p', '.next-body .btns',
      '.final-text .btns', '.final-art'
    ].join(',');
    var els = all(sel).filter(function (el) { return !el.closest('.hero'); });
    if (!els.length) return;
    var timers = new Map();
    function show(el) {
      if (!el.classList.contains('rv') || el.classList.contains('in')) return;
      el.classList.add('in');
      var d = parseFloat(el.style.getPropertyValue('--delay')) || 0;
      // po dojetí třídy zmizí, aby fungovalo vlastní najetí myší (např. karta Instagramu)
      timers.set(el, setTimeout(function () { el.classList.remove('rv', 'in'); }, 1300 + d * 1000));
    }
    function hide(el) {
      clearTimeout(timers.get(el));
      el.classList.remove('in');
      el.classList.add('rv');
    }
    els.forEach(function (el) {
      var sibs = all(':scope > *', el.parentElement).filter(function (s) { return els.indexOf(s) > -1; });
      el.style.setProperty('--delay', (Math.max(0, sibs.indexOf(el)) * 0.09) + 's');
      if (belowFold(el)) el.classList.add('rv');
    });
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.remove('rv'); }); return; }
    // vjede: kousek nad spodní hranou obrazovky
    var enter = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) show(en.target); });
    }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
    // připraví se znovu, až je úplně mimo obrazovku (tam skok není vidět)
    var leave = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (!en.isIntersecting) hide(en.target); });
    }, { threshold: 0, rootMargin: '0px' });
    els.forEach(function (el) { enter.observe(el); leave.observe(el); });
  });

  /* =========================================================
     5) Počítadla (Count Up) – jen skutečná čísla z webu
     ========================================================= */
  function countUp(el) {
    if (!A || reduce || el._counted) return;
    el._counted = true;
    var to = parseFloat(el.getAttribute('data-count'));
    var len = parseInt(el.getAttribute('data-pad') || '0', 10);
    var suffix = el.getAttribute('data-suffix') || '';
    var o = { v: 0 };
    A.animate(o, {
      v: to,
      duration: 1400,
      ease: 'outExpo',
      onUpdate: function () { el.textContent = pad(Math.round(o.v), len) + suffix; },
      onComplete: function () { el.textContent = pad(to, len) + suffix; }
    });
  }
  safe('counters', function () {
    all('[data-count]').forEach(function (el) {
      if (el.closest('.hero')) return;
      onView(el, countUp, { amount: 0.6 });
    });
  });

  /* =========================================================
     6) Odjezdová tabule (Split-Flap)
     ========================================================= */
  safe('flaps', function () {
    all('.flap').forEach(function (dd) {
      var text = dd.textContent.trim();
      dd.textContent = '';
      var sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = text;
      var vis = document.createElement('span');
      vis.setAttribute('aria-hidden', 'true');
      var cells = [];
      text.split(' ').forEach(function (word, wi) {
        if (wi > 0) {
          var gap = document.createElement('span');
          gap.className = 'ch sp';
          gap.textContent = ' ';
          vis.appendChild(gap);
        }
        var w = document.createElement('span');
        w.style.display = 'inline-block';
        w.style.whiteSpace = 'nowrap';
        Array.from(word).forEach(function (ch) {
          var c = document.createElement('span');
          c.className = 'ch';
          c.textContent = (fxOn && !reduce) ? ' ' : ch;
          w.appendChild(c);
          cells.push({ el: c, ch: ch });
        });
        vis.appendChild(w);
      });
      dd.appendChild(sr);
      dd.appendChild(vis);
      if (!fxOn || reduce) return;

      onView(dd, function () {
        cells.forEach(function (o, i) {
          var flips = 5 + (i % 4);
          var k = 0;
          setTimeout(function tick() {
            o.el.classList.remove('tick');
            void o.el.offsetWidth;
            o.el.classList.add('tick');
            if (k++ < flips) { o.el.textContent = randChar(); setTimeout(tick, 60); }
            else o.el.textContent = o.ch;
          }, i * 45);
        });
      }, { amount: 0.5 });
    });
  });

  /* =========================================================
     7) Rozsypaný text při najetí (Decrypted Text)
     ========================================================= */
  function scramble(el) {
    if (el._busy) return;
    var final = el.getAttribute('data-text') || el.textContent;
    el.setAttribute('data-text', final);
    el._busy = true;
    var steps = 12, f = 0;
    (function step() {
      var out = '';
      for (var i = 0; i < final.length; i++) {
        var ch = final[i];
        out += (ch === ' ' || i < (f / steps) * final.length) ? ch : randChar();
      }
      el.textContent = out;
      if (f++ < steps) setTimeout(step, 30);
      else { el.textContent = final; el._busy = false; }
    })();
  }
  safe('scramble', function () {
    if (reduce) return;
    all('.nav-links a').forEach(function (a) {
      a.setAttribute('aria-label', a.textContent);
      a.addEventListener('pointerenter', function () { scramble(a); });
    });
    all('[data-scramble]').forEach(function (el) {
      el.addEventListener('pointerenter', function () { scramble(el); });
      onView(el, scramble, { amount: 0.8, delay: 150 });
    });
  });

  /* =========================================================
     8) Zvýrazňovač
     ========================================================= */
  safe('highlight', function () {
    all('.hl').forEach(function (el) { onView(el, function () { el.classList.add('on'); }, { amount: 0.6, delay: 250 }); });
  });

  /* =========================================================
     9) Paralaxa při rolování (Motion scroll)
     ========================================================= */
  function scrollProgress(el, cb) {
    if (M && M.scroll) {
      M.scroll(function (p) { cb(p); }, { target: el, offset: ['start end', 'end start'] });
      return;
    }
    var tick = function () {
      var r = el.getBoundingClientRect();
      var p = (window.innerHeight - r.top) / (window.innerHeight + r.height);
      cb(Math.max(0, Math.min(1, p)));
    };
    window.addEventListener('scroll', tick, { passive: true });
    tick();
  }
  safe('parallax', function () {
    if (reduce) return;
    all('.words').forEach(function (words) {
      all('.wrow', words).forEach(function (row, i) {
        var dir = i % 2 ? -1 : 1;
        scrollProgress(row, function (p) { row.style.translate = (dir * (p - 0.5) * 3).toFixed(2) + 'cqw 0'; });
      });
    });
    all('.word-art').forEach(function (img, i) {
      scrollProgress(img, function (p) { img.style.translate = '0 ' + ((0.5 - p) * 24).toFixed(1) + 'px'; });
    });
    all('.next-art, .final-art').forEach(function (img) {
      scrollProgress(img, function (p) { img.style.translate = '0 ' + ((0.5 - p) * 50).toFixed(1) + 'px'; });
    });
  });

  // kresba v úvodu produktu se lehce posune proti myši
  safe('hero-parallax', function () {
    if (reduce || !fine) return;
    all('.hero').forEach(function (hero) {
      var art = hero.querySelector('.p-art');
      if (!art) return;
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        var dx = (e.clientX - r.left) / r.width - 0.5;
        var dy = (e.clientY - r.top) / r.height - 0.5;
        art.style.translate = (-dx * 18).toFixed(1) + 'px ' + (-dy * 12).toFixed(1) + 'px';
      });
      hero.addEventListener('pointerleave', function () { art.style.translate = ''; });
    });
  });

  /* =========================================================
     10) Kurzor jako zaměřovač plotteru
     ========================================================= */
  safe('cursor', function () {
    if (!fine || reduce) return;
    var ui = document.createElement('div');
    ui.className = 'cursor-ui';
    ui.setAttribute('aria-hidden', 'true');
    ui.innerHTML = '<div class="cur-ring"></div><div class="cur-dot"></div><div class="cur-label"></div>';
    document.body.appendChild(ui);
    html.classList.add('has-cursor');
    var ring = ui.children[0], dot = ui.children[1], label = ui.children[2];
    var x = -100, y = -100, rx = -100, ry = -100, shown = false;
    ui.style.opacity = '0';

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') { ui.style.opacity = '0'; return; }
      x = e.clientX; y = e.clientY;
      if (!shown) { rx = x; ry = y; shown = true; }
      ui.style.opacity = '1';
      dot.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      label.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      var t = e.target;
      var hot = t.closest && t.closest('a, button, .tile, .vcard, .receipt.can-tear, .sticker, [data-cursor]');
      ui.classList.toggle('is-link', !!hot);
      var hint = hot && (hot.getAttribute('data-cursor') || '');
      label.textContent = hint || ('X ' + pad(Math.round(x), 4) + ' · Y ' + pad(Math.round(y), 4));
      var col = t.nodeType === 1 ? getComputedStyle(t).color : '';
      if (col) ui.style.setProperty('--cur', col);
    }, { passive: true });
    document.addEventListener('mouseleave', function () { ui.style.opacity = '0'; shown = false; });

    (function loop() {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      ring.style.transform = 'translate(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px)';
      requestAnimationFrame(loop);
    })();

    all('.tile').forEach(function (t) { t.setAttribute('data-cursor', 'Otevřít'); });
  });

  /* =========================================================
     11) Magnetická tlačítka (React Bits Magnet)
     ========================================================= */
  safe('magnet', function () {
    if (!fine || reduce) return;
    all('.btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var dx = Math.max(-8, Math.min(8, (e.clientX - (r.left + r.width / 2)) * 0.18));
        var dy = Math.max(-6, Math.min(6, (e.clientY - (r.top + r.height / 2)) * 0.3));
        b.style.translate = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
  });

  /* =========================================================
     12) Odlesk na dlaždicích a kartách (React Bits Glare Hover)
     ========================================================= */
  safe('glare', function () {
    if (!fine || reduce) return;
    all('.tile, .vcard').forEach(function (card) {
      var g = document.createElement('span');
      g.className = 'glare';
      g.setAttribute('aria-hidden', 'true');
      card.appendChild(g);
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--gx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    });
  });

  /* =========================================================
     13) Nálepka, kterou jde odlepit a pustit (Sticker Peel)
     ========================================================= */
  safe('sticker', function () {
    if (reduce) return;
    all('.sticker').forEach(function (st) {
      st.setAttribute('data-cursor', 'Odlep mě');
      var sx = 0, sy = 0, on = false;
      st.addEventListener('pointerdown', function (e) {
        on = true; sx = e.clientX; sy = e.clientY;
        st.setPointerCapture(e.pointerId);
        st.classList.add('lifted');
        st.style.transform = 'translate(0,-6px) rotate(-6deg) scale(1.12)';
      });
      st.addEventListener('pointermove', function (e) {
        if (!on) return;
        var dx = Math.max(-160, Math.min(160, e.clientX - sx));
        var dy = Math.max(-160, Math.min(160, e.clientY - sy));
        st.style.transform = 'translate(' + dx + 'px,' + (dy - 6) + 'px) rotate(' + (-6 + dx * 0.06).toFixed(1) + 'deg) scale(1.12)';
      });
      var drop = function () {
        if (!on) return;
        on = false;
        st.classList.remove('lifted');
        st.style.transform = '';
      };
      st.addEventListener('pointerup', drop);
      st.addEventListener('pointercancel', drop);
    });
  });

  /* =========================================================
     14) Pokladna: steppery, kruhový graf a účtenka
     ========================================================= */
  safe('till', function () {
    var sec = document.getElementById('pokladna');
    if (!sec) return;
    var side = sec.querySelector('.till-side');
    side.hidden = false;
    all('.stepper', sec).forEach(function (s) { s.hidden = false; });

    var items = all('.till-row', sec).map(function (row) {
      return {
        key: row.getAttribute('data-key'),
        group: row.getAttribute('data-group') || row.getAttribute('data-key'),
        name: row.getAttribute('data-name'),
        price: parseInt(row.getAttribute('data-price'), 10),
        n: 0,
        row: row,
        out: row.querySelector('.step-n'),
        minus: row.querySelector('[data-step="-1"]'),
        plus: row.querySelector('[data-step="1"]')
      };
    });
    var MAX = 9;
    var C = 2 * Math.PI * 48;
    // graf a legenda sčítají podle produktu (tři druhy lívanců = jeden díl grafu)
    var segs = {}, groups = [];
    all('.ring-seg', sec).forEach(function (c) { var g = c.getAttribute('data-key'); segs[g] = c; groups.push(g); });
    var shown = {};
    groups.forEach(function (g) { shown[g] = { len: 0, start: 0 }; });
    function groupSum(g) { return items.reduce(function (s, it) { return s + (it.group === g ? it.n * it.price : 0); }, 0); }
    var totalEl = sec.querySelector('.ring-total');
    var legend = {};
    all('.ring-legend li', sec).forEach(function (li) { legend[li.getAttribute('data-key')] = li.querySelector('b'); });
    var clip = sec.querySelector('.receipt-clip');
    var receipt = sec.querySelector('.receipt');
    var printer = sec.querySelector('.printer');
    var tearBtn = sec.querySelector('.tear-btn');
    var shownTotal = 0;
    var torn = false;

    function total() { return items.reduce(function (s, it) { return s + it.n * it.price; }, 0); }

    function setSeg(key, len, start) {
      var c = segs[key];
      c.setAttribute('stroke-dasharray', Math.max(0, len).toFixed(2) + ' ' + C.toFixed(2));
      c.setAttribute('stroke-dashoffset', (-start).toFixed(2));
    }

    function drawRing() {
      var sum = total();
      var start = 0;
      var target = {};
      groups.forEach(function (g) {
        var amt = groupSum(g);
        var len = sum ? C * amt / sum : 0;
        target[g] = { len: len > 0 ? Math.max(0, len - 2) : 0, start: start };
        start += len;
      });
      var from = JSON.parse(JSON.stringify(shown));
      var apply = function (p) {
        groups.forEach(function (g) {
          var a = from[g], b = target[g];
          var len = a.len + (b.len - a.len) * p;
          var st = a.start + (b.start - a.start) * p;
          shown[g] = { len: len, start: st };
          setSeg(g, len, st);
        });
      };
      if (M && M.animate && !reduce) {
        M.animate(0, 1, { type: 'spring', stiffness: 160, damping: 16, onUpdate: apply });
      } else apply(1);
    }

    function drawTotal() {
      var to = total();
      var from = shownTotal;
      shownTotal = to;
      if (A && !reduce) {
        var o = { v: from };
        A.animate(o, {
          v: to, duration: 700, ease: 'outExpo',
          onUpdate: function () { totalEl.textContent = Math.round(o.v) + ' Kč'; },
          onComplete: function () { totalEl.textContent = to + ' Kč'; }
        });
      } else totalEl.textContent = to + ' Kč';
    }

    function receiptHTML(changed) {
      var sum = total();
      var h = '<p class="r-c"><b>Pancake Paradise</b></p><p class="r-c">Stánek na jarmarku</p>' +
              '<p class="r-c">Středa 16. 12. · 1. patro</p><div class="r-hr"></div>';
      var lines = items.filter(function (it) { return it.n > 0; });
      if (!lines.length) {
        h += torn
          ? '<p class="r-c new">Utrženo!</p><p class="r-c new">Teď už jen dojít ke stánku.</p>'
          : '<p class="r-c">Zatím prázdno</p><p class="r-c">Přidej si něco z menu</p>';
        return h;
      }
      lines.forEach(function (it) {
        h += '<div class="r-line' + (it.key === changed ? ' new' : '') + '"><span>' + it.n + '× ' + it.name +
             '</span><span>' + (it.n * it.price) + ' Kč</span></div>';
      });
      h += '<div class="r-hr"></div><div class="r-line r-total new"><span>Celkem</span><span>' + sum + ' Kč</span></div>' +
           '<div class="r-hr"></div><p class="r-c">Děkujeme, ať chutná!</p>' +
           '<div class="r-bar" aria-hidden="true"></div><p class="r-cut" aria-hidden="true">- - - ✂ utrhni - - -</p>';
      return h;
    }

    // Pevná výška platí jen během animace tisku, pak je zase automatická.
    // Jinak by se účtenka ořízla, když se písmo načte později nebo se změní šířka (otočení mobilu).
    clip.addEventListener('transitionend', function (e) {
      if (e.target === clip && e.propertyName === 'height') clip.style.height = '';
    });
    function printReceipt(changed) {
      var h0 = clip.offsetHeight;
      receipt.innerHTML = receiptHTML(changed);
      var h1 = receipt.offsetHeight;
      if (!h0 || reduce || h0 === h1) { clip.style.height = ''; return; }
      clip.style.height = h0 + 'px';
      void clip.offsetHeight;
      clip.style.height = h1 + 'px';
      printer.classList.remove('busy');
      void printer.offsetWidth;
      printer.classList.add('busy');
    }

    function render(changed) {
      items.forEach(function (it) {
        it.out.textContent = it.n;
        it.minus.disabled = it.n === 0;
        it.plus.disabled = it.n >= MAX;
        it.row.classList.toggle('has', it.n > 0);
      });
      groups.forEach(function (g) { if (legend[g]) legend[g].textContent = groupSum(g) + ' Kč'; });
      var sum = total();
      tearBtn.disabled = sum === 0;
      receipt.classList.toggle('can-tear', sum > 0);
      receipt.setAttribute('data-cursor', sum > 0 ? 'Táhni dolů' : '');
      if (!receipt.getAttribute('data-cursor')) receipt.removeAttribute('data-cursor');
      drawRing();
      drawTotal();
      printReceipt(changed);
    }

    items.forEach(function (it) {
      [it.minus, it.plus].forEach(function (btn) {
        btn.addEventListener('click', function () {
          var d = parseInt(btn.getAttribute('data-step'), 10);
          it.n = Math.max(0, Math.min(MAX, it.n + d));
          torn = false;
          render(it.key);
        });
      });
    });

    // utržení účtenky: tažením dolů nebo tlačítkem
    function tear() {
      if (total() === 0) return;
      clip.style.overflow = 'visible';
      receipt.classList.remove('back', 'dragging');
      receipt.style.transform = '';
      if (reduce) { finishTear(); return; }
      receipt.classList.add('tearing');
      setTimeout(finishTear, 760);
    }
    function finishTear() {
      items.forEach(function (it) { it.n = 0; });
      torn = true;
      receipt.classList.remove('tearing');
      receipt.style.transition = 'none';
      receipt.style.transform = '';
      void receipt.offsetWidth;
      receipt.style.transition = '';
      clip.style.overflow = '';
      render(null);
    }
    tearBtn.addEventListener('click', tear);

    var drag = null;
    receipt.addEventListener('pointerdown', function (e) {
      if (total() === 0) return;
      if (e.pointerType !== 'mouse' && !e.target.closest('.r-cut')) return;
      drag = { y: e.clientY, dy: 0 };
      receipt.setPointerCapture(e.pointerId);
      clip.style.overflow = 'visible';
      receipt.classList.remove('back');
      receipt.classList.add('dragging');
    });
    receipt.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.dy = Math.max(0, e.clientY - drag.y);
      receipt.style.transform = 'translateY(' + (drag.dy * 0.9).toFixed(1) + 'px) rotate(' + (drag.dy * 0.015).toFixed(2) + 'deg)';
    });
    var release = function () {
      if (!drag) return;
      var far = drag.dy > 90;
      drag = null;
      receipt.classList.remove('dragging');
      if (far) { tear(); return; }
      receipt.classList.add('back');
      receipt.style.transform = '';
      setTimeout(function () { clip.style.overflow = ''; receipt.classList.remove('back'); }, 520);
    };
    receipt.addEventListener('pointerup', release);
    receipt.addEventListener('pointercancel', release);

    render(null);
  });
  /* =========================================================
     15) Scroll jako na synchronized.studio
     - plocha za kartami (naše tečky) jede pomaleji než obsah, takže
       karty jakoby plují nad ní
     - pružný doraz: když na začátku nebo na konci stránky točíš
       kolečkem dál, obsah se až o 100 px přetáhne a pak se vrátí
       (jako jejich smooth-scrollbar s pluginem overscroll)
     Setrvačné rolování samo je Lenis (část 1, lerp 0.1 = jejich damping 0.1).
     ========================================================= */
  safe('sync', function () {
    var stage = document.createElement('div');
    stage.className = 'pp-stage';
    stage.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(stage, document.body.firstChild);
    if (reduce) return;

    var TILE = 24, SPEED = 0.25;           // velikost rastru a rychlost plochy vůči obsahu
    var MAX = 100, BACK = 0.12;            // jak daleko se obsah přetáhne a jak rychle se vrací
    var cards = all('main > *, body > footer');
    var os = 0, lastPush = 0, stageDirty = true;

    window.addEventListener('scroll', function () { stageDirty = true; }, { passive: true });
    window.addEventListener('resize', function () { stageDirty = true; });

    if (fine) {
      window.addEventListener('wheel', function (e) {
        if (e.ctrlKey || html.classList.contains('pp-vt')) return;
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var y = window.scrollY;
        var d = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
        if ((y <= 0.5 && d < 0) || (y >= max - 0.5 && d > 0)) {
          os -= d * 0.3 * (1 - Math.abs(os) / MAX);   // čím dál, tím víc to brzdí
          os = Math.max(-MAX, Math.min(MAX, os));
          lastPush = performance.now();
        }
      }, { passive: true });
    }

    function place(v) {
      var t = v ? '0 ' + v.toFixed(2) + 'px' : '';
      cards.forEach(function (el) { el.style.translate = t; });
    }

    (function loop() {
      if (stageDirty) {
        stageDirty = false;
        stage.style.backgroundPosition = '0 ' + (-(window.scrollY * SPEED) % TILE).toFixed(2) + 'px';
      }
      if (os !== 0) {
        if (performance.now() - lastPush > 70) os += (0 - os) * BACK;
        if (Math.abs(os) < 0.3) os = 0;
        place(os);
      }
      requestAnimationFrame(loop);
    })();
  });
})();
