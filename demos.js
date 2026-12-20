/* live demos, loaded the first time someone opens one.
   each demo takes the stage element and returns a stop() function.
   eq: the tempotec player's band math (player/src/eq.c), same tables + fixed point.
   vrptw: ruin & recreate + 2-opt on a random instance with time windows.
   iching: hexagrams as 6-bit states, moving lines as an xor mask. */
(function () {
  var root = document.documentElement;
  function css(k) { return getComputedStyle(root).getPropertyValue(k).trim(); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function pill(txt, fn) { var b = el("button", "pill", txt); b.type = "button"; b.addEventListener("click", fn); return b; }

  /* canvas sized to its box, in css pixels */
  function surface(host, h) {
    var cv = el("canvas", "board"), g = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    host.appendChild(cv);
    var s = { cv: cv, g: g, w: 0, h: h };
    s.fit = function () {
      s.w = cv.clientWidth || 600;
      cv.width = Math.round(s.w * dpr);
      cv.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    cv.style.height = h + "px";
    return s;
  }
  function inkLine(g, w) { g.lineWidth = w; g.lineCap = g.lineJoin = "round"; }

  /* ================= EQ ================= */
  var FREQS = [20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
    2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
  var QS = [30, 50, 71, 100, 141, 200, 300, 400, 600];
  var LS = 1, PK = 0, HS = 2, RATE = 48000;
  var PRESETS = [ /* gains in half-dB, like eq_presets[] */
    ["flat", [[100, 0], [250, 0], [1000, 0], [4000, 0], [10000, 0]]],
    ["bass", [[100, 12], [250, 0], [1000, 0], [4000, 0], [10000, 0]]],
    ["treble", [[100, 0], [250, 0], [1000, 0], [4000, 0], [10000, 8]]],
    ["v-shape", [[100, 8], [250, 0], [1000, -4], [4000, 0], [10000, 8]]],
    ["vocal", [[100, -4], [250, -2], [1000, 0], [2500, 6], [10000, 0]]],
    ["warm", [[200, 4], [250, 0], [1000, 0], [4000, 0], [8000, -6]]]
  ];

  function rbj(type, cs, alpha, A, sa) {
    var b0, b1, b2, a0, a1, a2, k = 2 * sa * alpha;
    if (type === LS) {
      b0 = A * ((A + 1) - (A - 1) * cs + k); b1 = 2 * A * ((A - 1) - (A + 1) * cs); b2 = A * ((A + 1) - (A - 1) * cs - k);
      a0 = (A + 1) + (A - 1) * cs + k; a1 = -2 * ((A - 1) + (A + 1) * cs); a2 = (A + 1) + (A - 1) * cs - k;
    } else if (type === HS) {
      b0 = A * ((A + 1) + (A - 1) * cs + k); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - k);
      a0 = (A + 1) - (A - 1) * cs + k; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - k;
    } else {
      b0 = 1 + alpha * A; b1 = -2 * cs; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cs; a2 = 1 - alpha / A;
    }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  /* eq_design(): gain in half-dB, shelves capped at Q 2 */
  function design(b) {
    if (!b.hd) return null;
    var f = Math.min(b.f, 0.45 * RATE), q = b.type !== PK ? Math.min(b.q, 200) : b.q;
    var w = 2 * Math.PI * f / RATE;
    return rbj(b.type, Math.cos(w), Math.sin(w) / (2 * q / 100), Math.pow(10, b.hd / 80), Math.pow(10, b.hd / 160));
  }
  /* to_fixed(): round half away from zero, refuse anything that would not fit an int32 */
  function fixed(v, q) {
    var s = v * Math.pow(2, q);
    s = s < 0 ? s - 0.5 : s + 0.5;
    return Math.abs(s) >= 2147483647 ? null : Math.trunc(s);
  }
  function mag2(c, w) {
    var cs = Math.cos(w), sn = Math.sin(w), c2 = 2 * cs * cs - 1, s2 = 2 * sn * cs;
    var nr = c[0] + c[1] * cs + c[2] * c2, ni = c[1] * sn + c[2] * s2;
    var dr = 1 + c[3] * cs + c[4] * c2, di = c[3] * sn + c[4] * s2;
    return (nr * nr + ni * ni) / (dr * dr + di * di);
  }
  function hex32(v) { return v == null ? "overflow" : (v < 0 ? "-0x" : " 0x") + Math.abs(v).toString(16).toUpperCase().padStart(8, "0"); }
  function nearest(arr, v) { var bi = 0; arr.forEach(function (x, i) { if (Math.abs(Math.log(x / v)) < Math.abs(Math.log(arr[bi] / v))) bi = i; }); return bi; }

  function eq(stage, ctx) {
    var types = [LS, PK, PK, PK, HS], tname = ["peak", "low shelf", "high shelf"];
    var bands = types.map(function (t) { return { type: t, f: 1000, hd: 0, q: t === PK ? 100 : 71 }; });
    var sel = 0, drag = false, colors, activePreset = 3;
    var head = el("div", "demo-head"), row = el("div", "pills");
    head.appendChild(el("b", null, "5-band eq · tempotec player"));
    var presetBtns = PRESETS.map(function (p, idx) {
      var b = pill(p[0], function () { load(p, idx); ctx.blip(600, 0.05); });
      row.appendChild(b);
      return b;
    });
    var listen = pill("▶ listen", function () { audio.on ? audio.stop() : audio.start(); });
    row.appendChild(listen);
    head.appendChild(row);
    stage.appendChild(head);
    var s = surface(stage, 190);
    s.cv.tabIndex = 0;
    s.cv.setAttribute("aria-label", "eq curve. 1 to 5 pick a band, arrows move it, shift + up/down changes Q");
    var out = el("pre", "readout");
    stage.appendChild(out);

    function syncPresetBtns() {
      presetBtns.forEach(function (b, idx) { b.classList.toggle("on", idx === activePreset); });
    }
    function load(p, idx) {
      activePreset = typeof idx === "number" ? idx : -1;
      p[1].forEach(function (fg, i) { bands[i].f = fg[0]; bands[i].hd = fg[1]; bands[i].q = types[i] === PK ? 100 : 71; });
      syncPresetBtns();
      changed();
    }
    function preHd() { return -Math.max(0, Math.max.apply(null, bands.map(function (b) { return b.hd; }))); }

    var fx = function (f) { return 14 + (s.w - 28) * Math.log(f / 20) / Math.log(1000); };
    var fy = function (db) { return s.h / 2 - db * (s.h / 2 - 16) / 13; };
    var xf = function (x) { return 20 * Math.pow(1000, (x - 14) / (s.w - 28)); };

    function draw() {
      var g = s.g, w = s.w, h = s.h, ink = css("--ink") || "#141413", tx = css("--text") || ink;
      var accent = css("--accent") || "#1d4ed8";
      var warm = css("--warm") || "#b45309";
      var mint = css("--mint") || "#0f766e";
      var muted = css("--muted") || "#57534e";
      var rule = css("--rule") || "#d6d3cd";
      var card = css("--card-solid") || "#fbf9f5";
      colors = [accent, mint, warm, "#4f46e5", "#0369a1"];
      g.clearRect(0, 0, w, h);
      g.fillStyle = card; g.fillRect(0, 0, w, h);
      g.strokeStyle = rule; inkLine(g, 1); g.setLineDash([3, 4]);
      [100, 1000, 10000].forEach(function (f) { g.beginPath(); g.moveTo(fx(f), 8); g.lineTo(fx(f), h - 8); g.stroke(); });
      [-12, -6, 6, 12].forEach(function (d) { g.beginPath(); g.moveTo(8, fy(d)); g.lineTo(w - 8, fy(d)); g.stroke(); });
      g.setLineDash([]); g.strokeStyle = muted; g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo(8, fy(0)); g.lineTo(w - 8, fy(0)); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = muted; g.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
      [["100 Hz", 100], ["1 kHz", 1000], ["10 kHz", 10000]].forEach(function (l) { g.fillText(l[0], fx(l[1]) + 4, h - 8); });
      [["+12", 12], ["+6", 6], ["-6", -6], ["-12", -12]].forEach(function (d) { g.fillText(d[0], 10, fy(d[1]) - 3); });

      var cs = bands.map(design), pre2 = Math.pow(10, preHd() / 40);
      /* each band's own bump, then the total (with preamp) on top */
      cs.forEach(function (c, i) {
        if (!c) return;
        g.beginPath(); g.moveTo(8, fy(0));
        for (var x = 8; x <= w - 8; x += 3) g.lineTo(x, fy(10 * Math.log10(mag2(c, 2 * Math.PI * xf(x) / RATE))));
        g.lineTo(w - 8, fy(0)); g.closePath();
        g.fillStyle = colors[i]; g.globalAlpha = i === sel ? 0.24 : 0.1; g.fill(); g.globalAlpha = 1;
      });
      g.beginPath();
      for (var x = 8; x <= w - 8; x += 2) {
        var m = pre2, wv = 2 * Math.PI * xf(x) / RATE;
        cs.forEach(function (c) { if (c) m *= mag2(c, wv); });
        var y = fy(Math.max(-13, Math.min(13, 10 * Math.log10(m))));
        x === 8 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.strokeStyle = accent; inkLine(g, 2.6); g.stroke();

      bands.forEach(function (b, i) {
        var X = fx(b.f), Y = fy(b.hd / 2);
        var active = i === sel;
        g.beginPath(); g.arc(X, Y, active ? 11.5 : 9, 0, Math.PI * 2);
        g.fillStyle = active ? accent : card; g.fill();
        g.strokeStyle = active ? ink : colors[i]; inkLine(g, 2); g.stroke();
        g.fillStyle = active ? card : tx; g.font = "600 11px 'IBM Plex Mono', ui-monospace, monospace"; g.textAlign = "center";
        g.fillText(i + 1, X, Y + 4); g.textAlign = "left";
      });

      var b = bands[sel], c = cs[sel], gn = (b.hd >= 0 ? "+" : "") + (b.hd / 2).toFixed(1);
      var lines = ["band " + (sel + 1) + " · " + tname[b.type] + " · " + b.f + " Hz · Q " + (Math.min(b.q, b.type === PK ? 600 : 200) / 100).toFixed(2) + " · " + gn + " dB" +
        "   preamp " + (preHd() / 2).toFixed(1) + " dB"];
      if (!c) lines.push("0 dB: band skipped, no multiply");
      else {
        var q = [fixed(c[0], 28), fixed(c[1] / c[0], 30), fixed(c[2] / c[0], 30), fixed(-c[3], 30), fixed(-c[4], 30)];
        ["g     b0     Q28", "b1/b0        Q30", "b2/b0        Q30", "-a1          Q30", "-a2          Q30"].forEach(function (n, i) {
          lines.push(n + "  " + hex32(q[i]) + "  " + (q[i] == null ? "" : String(q[i]).padStart(11)));
        });
      }
      out.textContent = lines.join("\n");
    }
    function changed() { draw(); audio.update(); }

    function pick(e) {
      var r = s.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 26;
      bands.forEach(function (b, i) { var d = Math.hypot(fx(b.f) - x, fy(b.hd / 2) - y); if (d < bd) { bd = d; best = i; } });
      return { i: best, x: x, y: y };
    }
    function moveTo(p) {
      var b = bands[sel];
      b.f = FREQS[nearest(FREQS, Math.max(20, Math.min(20000, xf(p.x))))];
      b.hd = Math.max(-24, Math.min(24, Math.round(((s.h / 2 - p.y) * 13 / (s.h / 2 - 16)) * 2)));
      activePreset = -1;
      syncPresetBtns();
      changed();
    }
    s.cv.addEventListener("pointerdown", function (e) {
      var p = pick(e);
      if (p.i >= 0) sel = p.i;
      drag = true; s.cv.setPointerCapture(e.pointerId); moveTo(p); ctx.blip(500 + sel * 80, 0.04);
    });
    s.cv.addEventListener("pointermove", function (e) { if (drag) moveTo(pick(e)); });
    s.cv.addEventListener("pointerup", function () { drag = false; });
    s.cv.addEventListener("wheel", function (e) {
      e.preventDefault();
      var b = bands[sel], i = QS.indexOf(b.q);
      b.q = QS[Math.max(0, Math.min(QS.length - 1, (i < 0 ? 3 : i) + (e.deltaY < 0 ? 1 : -1)))];
      activePreset = -1;
      syncPresetBtns();
      changed();
    }, { passive: false });
    s.cv.addEventListener("keydown", function (e) {
      var b = bands[sel], k = e.key;
      if (k >= "1" && k <= "5") sel = +k - 1;
      else if (k === "ArrowLeft" || k === "ArrowRight") { b.f = FREQS[Math.max(0, Math.min(30, FREQS.indexOf(b.f) + (k === "ArrowLeft" ? -1 : 1)))]; activePreset = -1; syncPresetBtns(); }
      else if ((k === "ArrowUp" || k === "ArrowDown") && e.shiftKey) { b.q = QS[Math.max(0, Math.min(8, QS.indexOf(b.q) + (k === "ArrowUp" ? 1 : -1)))]; activePreset = -1; syncPresetBtns(); }
      else if (k === "ArrowUp" || k === "ArrowDown") { b.hd = Math.max(-24, Math.min(24, b.hd + (k === "ArrowUp" ? 1 : -1))); activePreset = -1; syncPresetBtns(); }
      else return;
      e.preventDefault(); e.stopPropagation(); changed();
    });

    /* listen: pink noise through the same coefficients, as IIR filters */
    var audio = {
      on: false, ac: null, src: null, chain: [],
      start: function () {
        var ac = this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: RATE });
        var n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
        var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (var i = 0; i < n; i++) { /* paul kellet's pink filter */
          var wn = Math.random() * 2 - 1;
          b0 = .99886 * b0 + wn * .0555179; b1 = .99332 * b1 + wn * .0750759; b2 = .969 * b2 + wn * .153852;
          b3 = .8665 * b3 + wn * .3104856; b4 = .55 * b4 + wn * .5329522; b5 = -.7616 * b5 - wn * .016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * .5362) * .06; b6 = wn * .115926;
        }
        this.src = ac.createBufferSource(); this.src.buffer = buf; this.src.loop = true;
        this.on = true; listen.textContent = "■ stop"; listen.classList.add("on"); this.update(); this.src.start();
      },
      update: function () {
        if (!this.on) return;
        var ac = this.ac, src = this.src;
        src.disconnect(); this.chain.forEach(function (n) { n.disconnect(); });
        var last = ac.createGain(); last.gain.value = Math.pow(10, preHd() / 40) * 0.5;
        src.connect(last); this.chain = [last];
        bands.map(design).forEach(function (c) {
          if (!c) return;
          var f = ac.createIIRFilter([c[0], c[1], c[2]], [1, c[3], c[4]]);
          last.connect(f); last = f; this.chain.push(f);
        }, this);
        last.connect(ac.destination);
      },
      stop: function () {
        if (!this.on) return;
        this.on = false; listen.textContent = "▶ listen"; listen.classList.remove("on");
        try { this.src.stop(); } catch (e) {}
        this.chain.forEach(function (n) { n.disconnect(); }); this.chain = [];
      }
    };

    var ro = new ResizeObserver(function () { s.fit(); draw(); });
    ro.observe(s.cv);
    load(PRESETS[3], 3);
    document.addEventListener("themechange", draw);
    return function () {
      audio.stop(); ro.disconnect(); document.removeEventListener("themechange", draw);
      if (audio.ac) audio.ac.close();
    };
  }

  /* ================= VRPTW ================= */
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  var CAP = 12;
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function evalRoute(r, N, D) {
    var load = 0, t = 0, len = 0, prev = D;
    for (var i = 0; i < r.length; i++) {
      var c = N[r[i]];
      load += c.dem; if (load > CAP) return null;
      var tr = dist(prev, c); len += tr;
      var arr = Math.max(c.ready, t + tr); if (arr > c.due) return null;
      t = arr + c.svc; prev = c;
    }
    var back = dist(prev, D);
    return t + back > D.due ? null : len + back;
  }
  function score(routes, N, D) {
    var s = 0, v = 0;
    for (var i = 0; i < routes.length; i++) { if (!routes[i].length) continue; var e = evalRoute(routes[i], N, D); if (e == null) return null; s += e; v++; }
    return { v: v, d: s };
  }
  function better(a, b) { return a && (!b || a.v < b.v || (a.v === b.v && a.d < b.d - 1e-6)); }

  /* one iteration: shaw-style ruin near a random seed, cheapest feasible reinsert
     (tightest windows first), 2-opt each route. keep it only if it is better. */
  function lns(routes, N, D, R) {
    var ids = [].concat.apply([], routes);
    var k = Math.max(2, Math.min(7, Math.floor(ids.length * 0.28)));
    var seed = N[ids[Math.floor(R() * ids.length)]];
    var near = ids.slice().sort(function (a, b) { return dist(N[a], seed) - dist(N[b], seed); });
    var gone = [];
    for (var i = 0; i < near.length && gone.length < k; i++) if (i === 0 || R() < 0.65) gone.push(near[i]);
    var part = routes.map(function (r) { return r.filter(function (id) { return gone.indexOf(id) < 0; }); }).filter(function (r) { return r.length; });
    gone.sort(function (a, b) { return (N[a].due - N[a].ready) - (N[b].due - N[b].ready); });
    gone.forEach(function (id) {
      var best = Infinity, at = null;
      part.forEach(function (r, ri) {
        var base = evalRoute(r, N, D);
        for (var p = 0; p <= r.length; p++) {
          var c = r.slice(); c.splice(p, 0, id);
          var e = evalRoute(c, N, D);
          if (e != null && e - base < best) { best = e - base; at = [ri, p]; }
        }
      });
      if (at) part[at[0]].splice(at[1], 0, id); else part.push([id]);
    });
    part = part.map(function (r) {
      var bd = evalRoute(r, N, D);
      for (var i = 0; i < r.length - 1; i++) for (var j = i + 1; j < r.length; j++) {
        var c = r.slice(0, i).concat(r.slice(i, j + 1).reverse(), r.slice(j + 1)), e = evalRoute(c, N, D);
        if (e != null && e < bd - 1e-6) { r = c; bd = e; }
      }
      return r;
    });
    return { routes: part, gone: gone };
  }

  function vrptw(stage, ctx) {
    var N, D, routes, best, iter, stale, gone = [], seed = 7, timer = null, R;
    var head = el("div", "demo-head"), row = el("div", "pills"), stat = el("pre", "readout");
    head.appendChild(el("b", null, "ruin &amp; recreate · 30 customers, time windows"));
    var pause = pill("pause", function () { timer ? stop() : go(); });
    row.appendChild(pause);
    row.appendChild(pill("new map", function () { seed += 1; reset(); go(); ctx.blip(520, 0.06); }));
    head.appendChild(row);
    stage.appendChild(head);
    var s = surface(stage, 230);
    stage.appendChild(stat);

    function reset() {
      R = rng(seed * 2654435761);
      D = { x: 50, y: 50, due: 1000 };
      N = [];
      for (var i = 0; i < 30; i++) {
        var a = R() * 6.283, r = 12 + R() * 36, ready = Math.floor(R() * 520);
        N.push({ x: 50 + Math.cos(a) * r * 0.95, y: 50 + Math.sin(a) * r * 0.9, dem: 1 + Math.floor(R() * 3), ready: ready, due: ready + 140 + Math.floor(R() * 220), svc: 8 });
      }
      routes = N.map(function (_, i) { return [i]; }); /* start silly: one truck each */
      best = score(routes, N, D); iter = 0; stale = 0; gone = [];
      draw();
    }
    function stepOnce() {
      var t = lns(routes, N, D, R), sc = score(t.routes, N, D);
      iter++; gone = t.gone;
      if (better(sc, best)) { routes = t.routes; best = sc; stale = 0; ctx.blip(700 + Math.random() * 200, 0.04); }
      else stale++;
      draw();
      if (stale > 120) { stop(); pause.textContent = "done ✓"; }
    }
    function go() { if (timer) return; pause.textContent = "pause"; timer = setInterval(stepOnce, ctx.still ? 400 : 140); }
    function stop() { clearInterval(timer); timer = null; pause.textContent = "play"; }

    function draw() {
      var g = s.g, w = s.w, h = s.h;
      var card = css("--card-solid") || "#fbf9f5";
      var ink = css("--ink") || "#141413";
      var accent = css("--accent") || "#1d4ed8";
      var mint = css("--mint") || "#0f766e";
      var warm = css("--warm") || "#b45309";
      var rule = css("--rule") || "#d6d3cd";
      var cols = [accent, mint, warm, "#4f46e5", "#0284c7", "#7c3aed"];
      var X = function (p) { return 18 + (p.x / 100) * (w - 36); }, Y = function (p) { return 18 + (p.y / 100) * (h - 36); };
      g.fillStyle = card; g.fillRect(0, 0, w, h);
      g.strokeStyle = rule; inkLine(g, 0.75); g.setLineDash([2, 4]);
      for (var gx = 1; gx <= 3; gx++) { g.beginPath(); g.moveTo((w * gx) / 4, 8); g.lineTo((w * gx) / 4, h - 8); g.stroke(); }
      for (var gy = 1; gy <= 2; gy++) { g.beginPath(); g.moveTo(8, (h * gy) / 3); g.lineTo(w - 8, (h * gy) / 3); g.stroke(); }
      g.setLineDash([]);

      routes.forEach(function (r, ri) {
        if (!r.length) return;
        g.beginPath(); g.moveTo(X(D), Y(D));
        r.forEach(function (id) { g.lineTo(X(N[id]), Y(N[id])); });
        g.lineTo(X(D), Y(D));
        g.strokeStyle = cols[ri % cols.length]; inkLine(g, 2.2); g.stroke();
      });
      N.forEach(function (c, i) {
        var hot = gone.indexOf(i) >= 0;
        g.beginPath(); g.arc(X(c), Y(c), hot ? 6 : 4, 0, Math.PI * 2);
        g.fillStyle = hot ? warm : card; g.fill();
        g.strokeStyle = hot ? ink : accent; inkLine(g, 1.6); g.stroke();
      });
      var dx = X(D), dy = Y(D);
      g.fillStyle = accent; g.strokeStyle = ink; inkLine(g, 1.8);
      g.fillRect(dx - 7, dy - 7, 14, 14);
      g.strokeRect(dx - 7, dy - 7, 14, 14);
      stat.textContent = "iter " + String(iter).padStart(4) + "   trucks " + String(best.v).padStart(2) + "   distance " + best.d.toFixed(1) +
        "   cap " + CAP + "   click canvas to drop customer · all windows met ✓";
    }

    var ro = new ResizeObserver(function () { s.fit(); draw(); });
    ro.observe(s.cv);
    s.cv.addEventListener("pointerdown", function (e) {
      var r = s.cv.getBoundingClientRect();
      var x = Math.max(6, Math.min(94, ((e.clientX - r.left - 14) / Math.max(1, s.w - 28)) * 100));
      var y = Math.max(6, Math.min(94, ((e.clientY - r.top - 14) / Math.max(1, s.h - 28)) * 100));
      var ready = Math.floor(R() * 420);
      var id = N.length;
      N.push({ x: x, y: y, dem: 1 + Math.floor(R() * 2), ready: ready, due: ready + 220 + Math.floor(R() * 220), svc: 8 });
      routes.push([id]);
      best = score(routes, N, D);
      stale = 0;
      draw();
      if (!timer && !ctx.still) go();
      ctx.blip(820, 0.04);
    });
    reset();
    if (!ctx.still) go(); else stop();
    document.addEventListener("themechange", draw);
    return function () { stop(); ro.disconnect(); document.removeEventListener("themechange", draw); };
  }

  /* ================= I CHING ================= */
  var KW = [2, 24, 7, 19, 15, 36, 46, 11, 16, 51, 40, 54, 62, 55, 32, 34, 8, 3, 29, 60, 39, 63, 48, 5, 45, 17, 47, 58, 31, 49, 28, 43,
    23, 27, 4, 41, 52, 22, 18, 26, 35, 21, 64, 38, 56, 30, 50, 14, 20, 42, 59, 61, 53, 37, 57, 9, 12, 25, 6, 10, 33, 13, 44, 1];
  var TRI = ["☷ khôn · earth", "☳ chấn · thunder", "☵ khảm · water", "☱ đoài · lake", "☶ cấn · mountain", "☲ ly · fire", "☴ tốn · wind", "☰ càn · heaven"];
  /* hỗ quái: lines 2-4 become the lower trigram, 3-5 the upper */
  function nuclear(s) { var b = function (i) { return (s >> i) & 1; }; return b(1) | b(2) << 1 | b(3) << 2 | b(2) << 3 | b(3) << 4 | b(4) << 5; }
  function pop(x) { var n = 0; while (x) { n += x & 1; x >>= 1; } return n; }

  function iching(stage, ctx) {
    var state = 0b101001, mask = 0b000100;
    var head = el("div", "demo-head"), row = el("div", "pills");
    head.appendChild(el("b", null, "hexagrams as Z₂⁶ · tap a line to flip, tap ○ to make it move"));
    row.appendChild(pill("cast 3 coins ×6", cast));
    row.appendChild(pill("clear", function () { mask = 0; paint(); }));
    head.appendChild(row);
    stage.appendChild(head);
    var wrap = el("div", "hexes"), out = el("pre", "readout");
    stage.appendChild(wrap); stage.appendChild(out);

    function cast() {
      /* 3 coins: 6 old yin, 7 young yang, 8 young yin, 9 old yang. old lines move. */
      state = 0; mask = 0;
      for (var i = 0; i < 6; i++) {
        var v = 6; for (var c = 0; c < 3; c++) v += Math.random() < 0.5 ? 1 : 0;
        if (v === 7 || v === 9) state |= 1 << i;
        if (v === 6 || v === 9) mask |= 1 << i;
      }
      paint(true); ctx.blip(880, 0.08);
    }
    function hexagram(bits, label, live) {
      var box = el("div", "hex"), n = KW[bits];
      box.appendChild(el("span", "kw", String.fromCodePoint(0x4dc0 + n - 1) + " <small>#" + n + "</small>"));
      var col = el("div", "lines");
      for (var i = 5; i >= 0; i--) {
        var yang = (bits >> i) & 1, mv = (mask >> i) & 1, ln = el(live ? "button" : "span", "ln" + (yang ? " yang" : " yin") + (live && mv ? " mv" : ""));
        ln.innerHTML = "<i></i><i></i>";
        if (live) {
          ln.type = "button";
          ln.setAttribute("aria-label", "line " + (i + 1) + (yang ? " yang" : " yin") + (mv ? ", moving" : ""));
          (function (i) { ln.addEventListener("click", function () { state ^= 1 << i; paint(); ctx.blip(400 + i * 60, 0.04); }); })(i);
          var m = el("button", "mvbtn" + (mv ? " on" : ""), mv ? "●" : "○");
          m.type = "button"; m.setAttribute("aria-label", "line " + (i + 1) + " moving");
          (function (i) { m.addEventListener("click", function () { mask ^= 1 << i; paint(); ctx.blip(300 + i * 60, 0.04); }); })(i);
          var r = el("div", "lr"); r.appendChild(ln); r.appendChild(m); col.appendChild(r);
        } else col.appendChild(ln);
      }
      box.appendChild(col);
      box.appendChild(el("span", "cap", label));
      return box;
    }
    function paint(anim) {
      var tr = (state ^ mask) & 63, nu = nuclear(state);
      wrap.innerHTML = "";
      wrap.appendChild(hexagram(state, "primary", true));
      wrap.appendChild(el("span", "op", "⊕ mask →"));
      wrap.appendChild(hexagram(tr, "changed"));
      wrap.appendChild(hexagram(nu, "nuclear"));
      if (anim) wrap.classList.remove("cast"), void wrap.offsetWidth, wrap.classList.add("cast");
      var bin = function (x) { return x.toString(2).padStart(6, "0"); };
      out.textContent = "state " + bin(state) + "  ⊕  mask " + bin(mask) + "  =  " + bin(tr) + "     hamming " + pop(mask) + "\n" +
        "upper " + TRI[state >> 3] + "   lower " + TRI[state & 7] + "\n" +
        "nuclear: bits 1-3 → lower, bits 2-4 → upper  =  " + bin(nu);
    }
    paint();
    return function () {};
  }

  /* ================= REASONING TRACE INTERVENTION ================= */
  var TRACES = [
    {
      name: "gsm8k #142",
      q: "A workshop prints 18 boards/hr for 5 hrs, rejects 12% for warp, and packs 6 per crate. How many full crates?",
      steps: [
        { id: "s1", clean: "total printed = 18 × 5 = 90 boards", edit: "total printed = 18 × 4 = 72 boards", sensBase: 0.82, sensLora: 0.96 },
        { id: "s2", clean: "good boards = floor(90 × 0.88) = 79 boards", edit: "good boards = floor(90 × 0.78) = 70 boards", sensBase: 0.64, sensLora: 0.91 },
        { id: "s3", clean: "full crates = floor(79 / 6) = 13 crates", edit: "full crates = ceil(79 / 6) = 14 crates", sensBase: 0.71, sensLora: 0.94 }
      ],
      cleanAns: "13 crates",
      eval: function (ed, lora) {
        var mult = ed[0] ? 4 : 5;
        var keep = ed[1] ? 0.78 : 0.88;
        var raw = Math.floor(18 * mult * keep);
        var ans = ed[2] ? Math.ceil(raw / 6) : Math.floor(raw / 6);
        /* base model occasionally ignores earlier step edits unless dose-trained */
        if (!lora && ed[0] && !ed[1] && !ed[2]) ans = 13;
        return { ans: ans + " crates", inter: "total=" + (18 * mult) + " → kept=" + raw + " → crates=" + ans, flipped: ans !== 13 };
      }
    },
    {
      name: "gsm-plus #089",
      q: "Two trains leave 240 km apart at 45 km/h and 55 km/h toward each other. A drone flies at 80 km/h between them until they meet. Distance?",
      steps: [
        { id: "s1", clean: "closing speed = 45 + 55 = 100 km/h", edit: "closing speed = 55 - 45 = 10 km/h", sensBase: 0.77, sensLora: 0.95 },
        { id: "s2", clean: "meeting time = 240 / 100 = 2.4 hours", edit: "meeting time = 240 / 100 = 2.0 hours", sensBase: 0.69, sensLora: 0.93 },
        { id: "s3", clean: "drone distance = 80 × 2.4 = 192 km", edit: "drone distance = 75 × 2.4 = 180 km", sensBase: 0.85, sensLora: 0.97 }
      ],
      cleanAns: "192 km",
      eval: function (ed, lora) {
        var spd = ed[0] ? 10 : 100;
        var tm = ed[1] ? 2.0 : 240 / spd;
        var dspd = ed[2] ? 75 : 80;
        var distKm = Math.round(dspd * tm);
        if (!lora && ed[0] && !ed[2]) distKm = 192;
        return { ans: distKm + " km", inter: "v_rel=" + spd + " → t=" + tm.toFixed(1) + "h → d=" + distKm + " km", flipped: distKm !== 192 };
      }
    },
    {
      name: "gsm8k #317",
      q: "Mia saves $42/wk for 6 weeks, spends 1/3 on a DAC, then splits the rest equally into 4 envelopes. Per envelope?",
      steps: [
        { id: "s1", clean: "saved = 42 × 6 = $252", edit: "saved = 42 × 5 = $210", sensBase: 0.74, sensLora: 0.94 },
        { id: "s2", clean: "after DAC = 252 × (2/3) = $168", edit: "after DAC = 252 × (1/3) = $84", sensBase: 0.88, sensLora: 0.98 },
        { id: "s3", clean: "per envelope = 168 / 4 = $42", edit: "per envelope = 168 / 3 = $56", sensBase: 0.79, sensLora: 0.95 }
      ],
      cleanAns: "$42",
      eval: function (ed, lora) {
        var saved = 42 * (ed[0] ? 5 : 6);
        var rem = Math.round(saved * (ed[1] ? 1 / 3 : 2 / 3));
        var env = Math.round(rem / (ed[2] ? 3 : 4));
        if (!lora && ed[0] && !ed[1] && !ed[2]) env = 42;
        return { ans: "$" + env, inter: "saved=$" + saved + " → rem=$" + rem + " → env=$" + env, flipped: env !== 42 };
      }
    }
  ];

  function reasoning(stage, ctx) {
    var ti = 0, lora = true, edited = [false, true, false];
    var head = el("div", "demo-head"), row = el("div", "pills");
    head.appendChild(el("b", null, "counterfactual trace edits · qwen3-8b"));
    var traceBtns = TRACES.map(function (tr, idx) {
      var b = pill(tr.name, function () { ti = idx; edited = [false, false, false]; render(); ctx.blip(620, 0.05); });
      row.appendChild(b);
      return b;
    });
    var modeBtn = pill("trace-dose lora", function () { lora = !lora; render(); ctx.blip(lora ? 860 : 440, 0.06); });
    row.appendChild(modeBtn);
    head.appendChild(row);
    stage.appendChild(head);

    var promptBox = el("div", "rprompt");
    var list = el("div", "rsteps");
    var out = el("pre", "readout");
    stage.appendChild(promptBox);
    stage.appendChild(list);
    stage.appendChild(out);

    function render() {
      var tr = TRACES[ti];
      traceBtns.forEach(function (b, idx) { b.classList.toggle("on", idx === ti); });
      modeBtn.classList.toggle("on", lora);
      modeBtn.textContent = lora ? "trace-dose lora" : "base qwen3-8b";
      promptBox.textContent = tr.q;
      list.innerHTML = "";
      tr.steps.forEach(function (st, idx) {
        var on = edited[idx];
        var sens = lora ? st.sensLora : st.sensBase;
        var btn = el("button", "rstep" + (on ? " edited" : ""));
        btn.type = "button";
        btn.innerHTML =
          '<span class="rid">' + st.id + (on ? " [cf]" : "") + "</span>" +
          '<span class="rtxt">' + (on ? st.edit : st.clean) + "</span>" +
          '<span class="rsens" title="causal sensitivity">' + Math.round(sens * 100) + "%</span>";
        btn.addEventListener("click", function () {
          edited[idx] = !edited[idx];
          render();
          ctx.blip(edited[idx] ? 360 + idx * 90 : 720, 0.05);
        });
        list.appendChild(btn);
      });
      var res = tr.eval(edited, lora);
      var any = edited.some(Boolean);
      var status = !any ? "baseline (no edit)" : (res.flipped ? "answer flipped ✓ (faithful propagation)" : "answer unchanged ✗ (trace bypassed)");
      out.textContent =
        "model: " + (lora ? "qwen3-8b + trace-dose LoRA" : "qwen3-8b base") + "   edit count: " + edited.filter(Boolean).length + "/3\n" +
        "rollout: " + res.inter + "\n" +
        "clean: " + tr.cleanAns + "  →  intervened: " + res.ans + "   [" + status + "]";
    }
    render();
    return function () {};
  }

  /* ================= AGENT-P TINY-LM DESCRIBE-TO-FLIP ================= */
  function agentp(stage, ctx) {
    var lm = window.TinyLM;
    if (!lm) {
      stage.innerHTML = '<p class="loading">tiny-lm module missing.</p>';
      return function () {};
    }
    var index = lm.buildTinyIndex(lm.AGENT_P_CORPUS);
    var activePage = 1;
    var anchorText = "";
    var returnPage = null;
    var activeTermExplain = "";
    var streamTmr = null;
    var lastLatencyMs = 0;
    var lastResult = null;

    var QUERIES = [
      "lipstick scattering",
      "fixed point overflow",
      "why plain sft hurts",
      "time window slack",
      "hexagram nuclear bits"
    ];

    var head = el("div", "demo-head"), row = el("div", "pills");
    head.appendChild(el("b", null, "agent-p · describe to flip (Int8 + tiny-LM lens)"));
    QUERIES.forEach(function (q) {
      row.appendChild(pill(q, function () {
        input.value = q;
        runFlip(q, true);
        ctx.blip(740, 0.04);
      }));
    });
    head.appendChild(row);
    stage.appendChild(head);

    var searchRow = el("form", "ap-search");
    var input = el("input", "ap-in");
    input.type = "search";
    input.placeholder = "describe a page, theorem, or bug (e.g. 'lipstick scattering', 'q28 overflow')…";
    input.setAttribute("aria-label", "Describe to flip query");
    var flipBtn = el("button", "pill on", "flip ↵");
    flipBtn.type = "submit";
    searchRow.appendChild(input);
    searchRow.appendChild(flipBtn);
    stage.appendChild(searchRow);

    var grid = el("div", "ap-grid");
    var pageCol = el("div", "ap-page");
    var lensCol = el("div", "ap-lens");
    grid.appendChild(pageCol);
    grid.appendChild(lensCol);
    stage.appendChild(grid);

    var out = el("pre", "readout");
    stage.appendChild(out);

    function esc(s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    function streamLens(text) {
      clearInterval(streamTmr);
      var bodyEl = lensCol.querySelector(".ap-lens-body");
      if (!bodyEl) return;
      if (ctx.still) {
        bodyEl.textContent = text;
        return;
      }
      var words = text.split(" "), wi = 0;
      bodyEl.textContent = "";
      streamTmr = setInterval(function () {
        wi = Math.min(words.length, wi + 2);
        bodyEl.textContent = words.slice(0, wi).join(" ");
        if (wi >= words.length) {
          clearInterval(streamTmr);
          streamTmr = null;
        }
      }, 28);
    }

    function renderPage(entry, noteOverride) {
      activePage = entry.page;
      pageCol.innerHTML = "";

      var top = el("div", "ap-page-top");
      top.appendChild(el("span", "ap-pnum", "p. " + entry.page + " / " + index.entries.length + " · " + esc(entry.kicker)));
      var nav = el("div", "ap-pnav");
      if (returnPage && returnPage !== entry.page) {
        var backBtn = el("button", "ap-back", "← back to p." + returnPage);
        backBtn.type = "button";
        backBtn.addEventListener("click", function () {
          var target = index.entries.find(function (e) { return e.page === returnPage; });
          returnPage = null;
          anchorText = "";
          activeTermExplain = "";
          if (target) renderPage(target);
          ctx.blip(600, 0.04);
        });
        nav.appendChild(backBtn);
      }
      var prevB = el("button", "ap-step", "‹");
      prevB.type = "button";
      prevB.setAttribute("aria-label", "previous page");
      prevB.disabled = entry.page <= 1;
      prevB.addEventListener("click", function () {
        var t = index.entries[entry.page - 2];
        if (t) { anchorText = ""; activeTermExplain = ""; renderPage(t); }
      });
      var nextB = el("button", "ap-step", "›");
      nextB.type = "button";
      nextB.setAttribute("aria-label", "next page");
      nextB.disabled = entry.page >= index.entries.length;
      nextB.addEventListener("click", function () {
        var t = index.entries[entry.page];
        if (t) { anchorText = ""; activeTermExplain = ""; renderPage(t); }
      });
      nav.appendChild(prevB);
      nav.appendChild(nextB);
      top.appendChild(nav);
      pageCol.appendChild(top);

      pageCol.appendChild(el("h3", "ap-ptitle", esc(entry.title)));

      var para = el("p", "ap-ptext");
      if (anchorText && entry.text.indexOf(anchorText) >= 0) {
        var parts = entry.text.split(anchorText);
        para.innerHTML = esc(parts[0]) + '<mark class="ap-mark">' + esc(anchorText) + "</mark>" + esc(parts.slice(1).join(anchorText));
      } else {
        para.textContent = entry.text;
      }
      pageCol.appendChild(para);

      if (entry.terms && entry.terms.length) {
        var tRow = el("div", "ap-terms");
        tRow.appendChild(el("span", "ap-tlabel", "highlight-to-ask:"));
        entry.terms.forEach(function (t) {
          var b = el("button", "ap-term", t.term + (t.defPage !== entry.page ? " ↗ p." + t.defPage : " ?"));
          b.type = "button";
          b.addEventListener("click", function () {
            if (t.defPage !== entry.page) {
              returnPage = entry.page;
              var dest = index.entries.find(function (e) { return e.page === t.defPage; });
              anchorText = dest && dest.sentenceVecs[0] ? dest.sentenceVecs[0].text : "";
              activeTermExplain = t.term + " (defined on p." + t.defPage + "): " + t.explain;
              if (dest) renderPage(dest, activeTermExplain);
            } else {
              activeTermExplain = t.term + " (local explain): " + t.explain;
              renderLens(entry, activeTermExplain);
            }
            ctx.blip(880, 0.04);
          });
          tRow.appendChild(b);
        });
        pageCol.appendChild(tRow);
      }

      renderLens(entry, noteOverride || entry.lensNote);
      renderReadout(entry);
    }

    function renderLens(entry, text) {
      lensCol.innerHTML = "";
      lensCol.appendChild(el("div", "ap-lens-head", "grounded reader lens · SmolLM2-135M"));
      lensCol.appendChild(el("p", "ap-lens-body", ""));
      if (lastResult && lastResult.hits && lastResult.hits.length) {
        var rank = el("div", "ap-ranks");
        lastResult.hits.forEach(function (h) {
          var rb = el("button", "ap-rank" + (h.page === entry.page ? " on" : ""));
          rb.type = "button";
          rb.innerHTML = "<span>p." + h.page + " " + esc(h.title) + "</span><b>" + h.score.toFixed(1) + "%</b>";
          rb.addEventListener("click", function () {
            anchorText = h.anchor;
            renderPage(h.entry);
            ctx.blip(640, 0.04);
          });
          rank.appendChild(rb);
        });
        lensCol.appendChild(rank);
      }
      streamLens(text);
    }

    function renderReadout(entry) {
      var qv = entry.qv;
      var preview = [];
      for (var i = 0; i < 8; i++) preview.push((qv.q[i] >= 0 ? "+" : "") + qv.q[i]);
      var topLine = lastResult && lastResult.hits[0]
        ? 'query "' + lastResult.query + '" → flipped to p.' + lastResult.hits[0].page + " in " + lastLatencyMs.toFixed(2) + " ms (cos " + lastResult.hits[0].score.toFixed(1) + "%)"
        : "indexed " + index.entries.length + " pages · " + index.dim + "-dim Int8 vectors · ready";
      out.textContent =
        topLine + "\n" +
        "cache: " + index.totalInt8Bytes + " B (Int8) vs " + index.totalFp32Bytes + " B (FP32) = " + index.ratio + "× smaller · scale=" + qv.scale.toFixed(5) + "\n" +
        "p." + entry.page + " int8[0..7]: [" + preview.join(", ") + "]";
    }

    function runFlip(q, jump) {
      var t0 = performance.now();
      var res = lm.queryTinyIndex(index, q, 3);
      lastLatencyMs = Math.max(0.05, performance.now() - t0);
      lastResult = res;
      if (res.hits.length && jump !== false) {
        returnPage = res.hits[0].page !== activePage ? activePage : returnPage;
        anchorText = res.hits[0].anchor;
        renderPage(res.hits[0].entry);
      } else {
        var curE = index.entries.find(function (e) { return e.page === activePage; }) || index.entries[0];
        renderPage(curE);
      }
    }

    searchRow.addEventListener("submit", function (e) {
      e.preventDefault();
      runFlip(input.value || QUERIES[0], true);
      ctx.blip(800, 0.05);
    });
    input.addEventListener("input", function () {
      if (input.value.trim().length >= 3) runFlip(input.value, true);
    });

    /* initial boot: run first query so the viewer sees a live Int8 flip immediately */
    input.value = "fixed point overflow";
    runFlip(input.value, true);

    return function () { clearInterval(streamTmr); };
  }

  /* ================= RAT AGENT HARNESS (LINUCB + GIT WORKTREE RACE) ================= */
  function rat(stage, ctx) {
    var sm = window.StudioMath;
    if (!sm || !sm.RAT_TASKS || !sm.createRatBandit) {
      stage.innerHTML = '<p class="loading">rat simulator unavailable.</p>';
      return function () {};
    }
    var tasks = sm.RAT_TASKS;
    var state = sm.createRatBandit();
    var taskIdx = 0;
    var mode = "dual"; // single | dual | full
    var alpha = 0.45;
    var seed = 42;
    var lastRun = null;

    function nextRand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function esc(s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    var head = el("div", "demo-head");
    head.appendChild(el("b", null, "rat harness · linucb router + parallel git worktrees"));
    var taskRow = el("div", "pills");
    var taskBtns = tasks.map(function (t, idx) {
      var b = pill(t.label, function () {
        taskIdx = idx;
        dispatch(1);
        ctx.blip(640 + idx * 50, 0.04);
      });
      taskRow.appendChild(b);
      return b;
    });
    head.appendChild(taskRow);
    stage.appendChild(head);

    var ctrlBar = el("div", "rat-controls");
    var modeGroup = el("div", "rat-ctrl-group");
    modeGroup.appendChild(el("span", "rat-ctrl-lbl", "worktrees:"));
    var modeDefs = [
      ["single", "1 lane"],
      ["dual", "2-way race"],
      ["full", "3-way race"],
    ];
    var modeBtns = modeDefs.map(function (pair) {
      var b = pill(pair[1], function () {
        mode = pair[0];
        dispatch(1);
        ctx.blip(540, 0.04);
      });
      modeGroup.appendChild(b);
      return { id: pair[0], btn: b };
    });

    var alphaGroup = el("div", "rat-ctrl-group");
    alphaGroup.appendChild(el("span", "rat-ctrl-lbl", "explore α:"));
    var alphaVals = [0.2, 0.45, 0.9];
    var alphaBtns = alphaVals.map(function (val) {
      var b = pill(val.toFixed(2), function () {
        alpha = val;
        renderOnly();
        ctx.blip(700, 0.03);
      });
      alphaGroup.appendChild(b);
      return { val: val, btn: b };
    });

    var actGroup = el("div", "rat-ctrl-group rat-act-group");
    var runBtn = el("button", "pill on", "dispatch race ↵");
    runBtn.type = "button";
    runBtn.addEventListener("click", function () { dispatch(1); ctx.blip(780, 0.05); });
    var burstBtn = pill("run 5 rounds", function () { dispatch(5); ctx.blip(860, 0.06); });
    var resetBtn = pill("reset bandit", function () {
      state = sm.createRatBandit();
      seed = 42;
      dispatch(1);
      ctx.blip(420, 0.04);
    });
    actGroup.appendChild(runBtn);
    actGroup.appendChild(burstBtn);
    actGroup.appendChild(resetBtn);

    ctrlBar.appendChild(modeGroup);
    ctrlBar.appendChild(alphaGroup);
    ctrlBar.appendChild(actGroup);
    stage.appendChild(ctrlBar);

    var taskCard = el("div", "rat-task-card");
    var grid = el("div", "rat-grid");
    var armsCol = el("div", "rat-panel");
    var lanesCol = el("div", "rat-panel");
    grid.appendChild(armsCol);
    grid.appendChild(lanesCol);
    var out = el("pre", "readout");
    stage.appendChild(taskCard);
    stage.appendChild(grid);
    stage.appendChild(out);

    function dispatch(rounds) {
      var task = tasks[taskIdx];
      var r = null;
      for (var i = 0; i < (rounds || 1); i++) {
        r = sm.runRatRace(state, task, alpha, mode, nextRand);
        state = r.state;
      }
      lastRun = r;
      renderOnly();
    }

    function renderOnly() {
      var task = tasks[taskIdx];
      var ranked = sm.scoreRatArms(state, task, alpha);
      taskBtns.forEach(function (b, idx) { b.classList.toggle("on", idx === taskIdx); });
      modeBtns.forEach(function (m) { m.btn.classList.toggle("on", m.id === mode); });
      alphaBtns.forEach(function (a) { a.btn.classList.toggle("on", a.val === alpha); });

      taskCard.innerHTML =
        '<div class="rat-task-meta"><span>target · ' + esc(task.file) + "</span>" +
        '<span>ctx [complexity ' + task.ctx[0].toFixed(2) + " · scope " + task.ctx[1].toFixed(2) + " · strict " + task.ctx[2].toFixed(2) + "]</span></div>" +
        '<p class="rat-task-prompt">' + esc(task.prompt) + "</p>";

      var armsHtml = '<div class="rat-panel-head">linucb arm scores · round ' + state.round + "</div><div class=\"rat-arms-list\">";
      ranked.forEach(function (entry, idx) {
        var pct = Math.max(8, Math.min(100, Math.round(entry.ucb * 100)));
        armsHtml +=
          '<div class="rat-arm-row' + (idx === 0 ? " is-top" : "") + '">' +
            '<div class="rat-arm-top"><b>' + esc(entry.arm.name) + "</b><span>ucb " + entry.ucb.toFixed(2) + "</span></div>" +
            '<div class="rat-bar-track"><div class="rat-bar-fill" style="width:' + pct + '%"></div></div>' +
            '<div class="rat-arm-sub">mean ' + entry.mean.toFixed(2) + " + bonus " + entry.bonus.toFixed(2) + " · " + entry.arm.tokens.toLocaleString("en-US") + " tok · pulls " + entry.pulls + "</div>" +
          "</div>";
      });
      armsHtml += "</div>";
      armsCol.innerHTML = armsHtml;

      var lanesHtml = '<div class="rat-panel-head">git worktree race · deterministic gates</div><div class="rat-lanes-list">';
      if (lastRun) {
        lastRun.lanes.forEach(function (lane) {
          var isWin = lastRun.winner && !lastRun.escalated && lastRun.winner.branch === lane.branch;
          lanesHtml +=
            '<div class="rat-lane' + (isWin ? " is-winner" : "") + (lane.verified ? "" : " is-fail") + '">' +
              '<div class="rat-lane-top"><span class="rat-branch">' + esc(lane.branch) + "</span>" +
              '<span class="rat-badge">' + (isWin ? "merged ✓" : lane.verified ? "passed" : "discarded") + "</span></div>" +
              '<div class="rat-gates">' +
                '<span class="' + (lane.compileOk ? "ok" : "bad") + '">compile ' + (lane.compileOk ? "✓" : "✗") + "</span>" +
                '<span class="' + (lane.testsOk ? "ok" : "bad") + '">tests ' + (lane.testsOk ? "✓" : "✗") + "</span>" +
                '<span class="' + (lane.diffOk ? "ok" : "bad") + '">diff ' + (lane.diffOk ? "✓" : "✗") + "</span>" +
                '<span class="rat-ms">' + lane.latencyMs + " ms</span>" +
              "</div>" +
            "</div>";
        });
        if (lastRun.escalated) {
          lanesHtml +=
            '<div class="rat-lane is-winner">' +
              '<div class="rat-lane-top"><span class="rat-branch">wt/fallback-verify</span><span class="rat-badge">escalated ✓</span></div>' +
              '<div class="rat-gates"><span class="ok">compile ✓</span><span class="ok">tests ✓</span><span class="ok">diff ✓</span><span class="rat-ms">2640 ms</span></div>' +
            "</div>";
        }
      }
      lanesHtml += "</div>";
      lanesCol.innerHTML = lanesHtml;

      if (lastRun) {
        var dietSign = lastRun.savedPct >= 0 ? "-" : "+";
        var cumSign = lastRun.cumSavedPct >= 0 ? "-" : "+";
        out.textContent =
          "merged: " + lastRun.winner.branch + " (" + lastRun.winner.name + ")  ·  " + task.summary + "\n" +
          "round tokens: " + lastRun.tokensUsed.toLocaleString("en-US") + " vs frontier " + lastRun.frontierTokens.toLocaleString("en-US") +
          " (" + dietSign + Math.abs(lastRun.savedPct) + "%)   |   cumulative diet across " + state.round + " rounds: " +
          cumSign + Math.abs(lastRun.cumSavedPct) + "% tokens";
      }
    }

    dispatch(1);
    return function () {};
  }

  window.Demos = { eq: eq, vrptw: vrptw, iching: iching, reasoning: reasoning, agentp: agentp, rat: rat };
})();

