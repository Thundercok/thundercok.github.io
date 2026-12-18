/* stickers, dialogue box with a talking portrait, choice menu, demos,
   theme wipe, sound, line boil. no deps. also runs on note pages. */
(function () {
  var root = document.documentElement;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- doodles (64x64). f0-f4 = card/lilac/pink/mint/butter fills ---------- */
  var ICONS = {
    rat:
      '<path d="M12 46c-7 1-9 7-5 10s9-1 6-5"/>' +
      '<path class="f1" d="M10 44c0-13 10-22 23-22 11 0 19 7 23 15 2 4-1 7-6 7H10z"/>' +
      '<circle class="f2" cx="38" cy="22" r="8"/><circle class="dot" cx="47" cy="34" r="2.4"/>' +
      '<path d="M56 38l6-1M55 41l6 2M22 44v5M38 44v5"/>',
    book:
      '<path class="f0" d="M32 18C24 12 14 12 6 15v35c8-3 18-3 26 3 8-6 18-6 26-3V15c-8-3-18-3-26 3z"/>' +
      '<path d="M32 18v35M12 25h13M12 31h13M12 37h9M39 25h13M39 31h10"/>' +
      '<path class="f4" d="M50 2l2.5 6.5L59 11l-6.5 2.5L50 20l-2.5-6.5L41 11l6.5-2.5z"/>',
    chat:
      '<path class="f3" d="M11 12h42c4 0 6 2 6 6v20c0 4-2 6-6 6H30l-12 10V44h-7c-4 0-6-2-6-6V18c0-4 2-6 6-6z"/>' +
      '<circle class="dot" cx="21" cy="28" r="3"/><circle class="dot" cx="32" cy="28" r="3"/><circle class="dot" cx="43" cy="28" r="3"/>',
    player:
      '<rect class="f2" x="15" y="4" width="34" height="56" rx="8"/><rect class="f0" x="20" y="10" width="24" height="18" rx="3"/>' +
      '<path d="M30 24v-9l7-2v9"/><circle class="dot" cx="28" cy="24" r="2.4"/><circle class="dot" cx="35" cy="22" r="2.4"/>' +
      '<circle class="f0" cx="32" cy="44" r="10"/><circle class="dot" cx="32" cy="44" r="3"/>',
    music:
      '<path class="f1" d="M8 34a24 24 0 0 1 48 0"/><rect class="f2" x="4" y="32" width="12" height="20" rx="5"/>' +
      '<rect class="f2" x="48" y="32" width="12" height="20" rx="5"/><path d="M26 48v-16l14-4v16"/>' +
      '<circle class="dot" cx="23" cy="48" r="3.5"/><circle class="dot" cx="37" cy="44" r="3.5"/>',
    flask:
      '<path class="f0" d="M24 6h16M27 6v16L11 50c-2 5 1 8 6 8h30c5 0 8-3 6-8L37 22V6"/>' +
      '<path class="f3" d="M18 40h28l7 10c2 5-1 8-6 8H17c-5 0-8-3-6-8z"/>' +
      '<circle class="f0" cx="27" cy="48" r="3"/><circle class="f0" cx="38" cy="45" r="2"/>',
    calc:
      '<path class="f2" d="M14 24h36v32H14z"/><path class="f4" d="M10 18h44v8H10z"/><path d="M32 18v38"/>' +
      '<path class="f3" d="M32 18c-6-10-16-10-14-3 1 4 8 4 14 3zM32 18c6-10 16-10 14-3-1 4-8 4-14 3z"/>',
    steps:
      '<path class="f1" d="M6 58V46h13V35h13V24h13V13h13v45z"/><path d="M51 13V3"/><path class="f2" d="M51 3l10 4-10 4z"/>' +
      '<circle class="f0" cx="13" cy="38" r="5"/><path d="M13 43v3"/>',
    route:
      '<path d="M10 52C22 44 12 32 26 30s14 8 24-2" stroke-dasharray="4 5"/>' +
      '<circle class="f3" cx="10" cy="52" r="5"/><circle class="f4" cx="26" cy="30" r="5"/>' +
      '<path class="f2" d="M51 30c-7-8-10-12-10-17a10 10 0 0 1 20 0c0 5-3 9-10 17z"/><circle class="f0" cx="51" cy="13" r="3.5"/>',
    hexagram:
      '<rect class="f4" x="10" y="6" width="44" height="52" rx="6"/>' +
      '<g stroke-width="4"><path d="M19 15h26M19 22h10M35 22h10M19 29h26M19 36h10M35 36h10M19 43h26M19 50h10M35 50h10"/></g>',
    doc:
      '<path class="f0" d="M12 4h27l13 13v43H12z"/><path d="M39 4v13h13M19 26h20M19 33h16M19 40h10"/>' +
      '<circle class="f3" cx="45" cy="49" r="11"/><path d="M40 49l4 4 7-8"/>',
    face:
      '<rect class="f0" x="6" y="8" width="52" height="48" rx="6"/>' +
      '<path class="f4" d="M32 16c-10 0-15 8-15 17 0 10 7 17 15 17s15-7 15-17c0-9-5-17-15-17z"/>' +
      '<path d="M25 30l3 2M39 30l-3 2M26 41c4 3 9 3 12-1"/><path class="f2" d="M48 10l8 0 0 8"/>',
    hand:
      '<path class="f4" d="M20 34V14a4 4 0 0 1 8 0v16-20a4 4 0 0 1 8 0v20-16a4 4 0 0 1 8 0v22-12a4 4 0 0 1 8 0v18c0 12-8 20-18 20h-2c-8 0-12-4-16-10l-8-12a4 4 0 0 1 6-5z"/>' +
      '<path d="M4 10c3-3 6-3 9 0M2 4c5-4 11-4 15 0"/>',
    nodes:
      '<path d="M14 16l18 16M50 14L32 32M32 32v18"/>' +
      '<circle class="f1" cx="14" cy="16" r="8"/><circle class="f2" cx="50" cy="14" r="8"/>' +
      '<circle class="f3" cx="32" cy="32" r="8"/><circle class="f4" cx="32" cy="52" r="8"/>',
    lipstick:
      '<path class="f2" d="M24 28V14l14-8v22z"/><rect class="f4" x="20" y="28" width="22" height="10" rx="2"/>' +
      '<rect class="f1" x="18" y="38" width="26" height="22" rx="3"/>' +
      '<path class="f4" d="M52 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>',
    cat:
      '<path class="f4" d="M12 30L10 8l14 10c5-2 11-2 16 0L54 8l-2 22c3 4 4 8 4 12 0 11-11 18-24 18S8 53 8 42c0-4 1-8 4-12z"/>' +
      '<circle class="dot" cx="23" cy="38" r="3"/><circle class="dot" cx="41" cy="38" r="3"/>' +
      '<path d="M29 45l3 3 3-3M2 40l12 2M2 48l12-2M62 40l-12 2M62 48l-12-2"/>'
  };

  /* ---------- sound: tiny square-wave blips, off by default ---------- */
  var ac = null, soundOn = localStorage.getItem("sound") === "on";
  var soundBtn = $("#sound");
  function blip(f, len) {
    if (!soundOn) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = "square";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.035, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.05));
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + (len || 0.05));
    } catch (e) {}
  }
  if (soundBtn) {
    soundBtn.setAttribute("aria-pressed", soundOn);
    soundBtn.addEventListener("click", function () {
      soundOn = !soundOn;
      localStorage.setItem("sound", soundOn ? "on" : "off");
      soundBtn.setAttribute("aria-pressed", soundOn);
      blip(880, 0.08);
    });
  }

  /* ---------- theme: new palette spreads out of the button as a wobbly ink blot ---------- */
  var meta = $('meta[name="theme-color"]');
  function paintMeta() { meta.content = root.dataset.theme === "night" ? "#1b1330" : "#f4effa"; }
  function blot(x, y, r, k) {
    var pts = [];
    for (var i = 0; i < 28; i++) {
      var a = (i / 28) * Math.PI * 2, j = r * k * (1 + 0.13 * Math.sin(i * 2.7) + 0.08 * Math.sin(i * 5.3 + 1));
      pts.push((x + Math.cos(a) * j).toFixed(1) + "px " + (y + Math.sin(a) * j).toFixed(1) + "px");
    }
    return "polygon(" + pts.join(",") + ")";
  }
  function setTheme(t, from) {
    var apply = function () {
      root.dataset.theme = t;
      localStorage.setItem("theme", t);
      paintMeta();
      document.dispatchEvent(new Event("themechange"));
    };
    if (still || !document.startViewTransition || !from) return apply();
    var b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.35;
    document.startViewTransition(apply).ready.then(function () {
      root.animate({ clipPath: [blot(x, y, r, 0), blot(x, y, r, 0.35), blot(x, y, r, 1)] },
        { duration: 700, easing: "cubic-bezier(.7,0,.25,1)", pseudoElement: "::view-transition-new(root)" });
    });
  }
  paintMeta();
  var themeBtn = $("#theme");
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var t = root.dataset.theme === "night" ? "day" : "night";
    setTheme(t, themeBtn);
    blip(t === "night" ? 330 : 660, 0.12);
  });

  /* ---------- line boil: re-seed the turbulence ~9 times a second ---------- */
  var noise = $("#boil-noise");
  if (!still && noise) {
    var seed = 0;
    setInterval(function () {
      if (document.hidden) return;
      seed = (seed + 1) % 4;
      noise.setAttribute("seed", seed + 1);
    }, 110);
  }

  /* ---------- title letters: squash on click ---------- */
  $$(".ltr").forEach(function (l, i) {
    l.addEventListener("click", function () {
      l.classList.remove("boing");
      void l.offsetWidth;
      l.classList.add("boing");
      blip([523, 659, 784][i] || 600, 0.09);
    });
    l.addEventListener("animationend", function (e) { if (e.animationName === "boing") l.classList.remove("boing"); });
  });

  var box = $("#dialog");
  if (!box) return; /* note pages stop here */

  /* ---------- stickers: doodle, tilt, staggered slap ---------- */
  var stks = $$(".stk");
  stks.forEach(function (li, i) {
    var d = ICONS[li.dataset.icon];
    if (d) $(".ico", li).innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true">' + d + "</svg>";
    li.style.setProperty("--tilt", (((i * 7919) % 11) - 5) * 0.9 + "deg");
    li.style.setProperty("--i", i);
    if (li.dataset.demo) li.classList.add("has-demo");
  });
  if (!still && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        $$(".stk", e.target).forEach(function (li, k) { li.style.setProperty("--i", k); });
        e.target.classList.add("slapped");
      });
    }, { threshold: 0.15 });
    root.classList.add("slap");
    $$(".stickers").forEach(function (ul) { io.observe(ul); });
  }

  /* ---------- dialogue box ---------- */
  var face = $(".face", box), lineEl = $(".line", box), srEl = $(".sr", box), choicesEl = $("#choices"), stage = $("#stage");
  var queue = [], opts = null, full = "", shown = 0, timer = null, moodT = null;

  function mood(m, ms) {
    face.classList.remove("happy", "talk");
    if (m) face.classList.add(m);
    clearTimeout(moodT);
    if (ms) moodT = setTimeout(function () { face.classList.remove(m); }, ms);
  }
  function done() {
    clearTimeout(timer);
    timer = null;
    lineEl.textContent = full;
    face.classList.remove("open");
    box.classList.toggle("has-more", queue.length > 0);
    if (!queue.length) { mood("happy", 1600); if (opts) menu(opts); }
    else mood(null);
  }
  function tick() {
    if (shown >= full.length) return done();
    var ch = full[shown++];
    lineEl.textContent = full.slice(0, shown);
    if (/\s/.test(ch)) face.classList.remove("open");
    else if (shown % 2) { face.classList.toggle("open"); blip(380 + Math.random() * 120, 0.04); }
    timer = setTimeout(tick, /[.,:!?]/.test(ch) ? 150 : 24);
  }
  function next() {
    if (timer) return done(); /* click while typing: finish the line */
    if (!queue.length) return;
    full = queue.shift();
    shown = 0;
    choicesEl.innerHTML = "";
    srEl.textContent = full;
    box.classList.remove("has-more");
    mood("talk");
    if (still) return done();
    tick();
  }
  function say(lines, o) {
    clearTimeout(timer);
    timer = null;
    queue = lines.slice();
    opts = o;
    next();
  }

  /* ---------- choice menu: links + demo, arrows move the ▶ ---------- */
  function menu(o) {
    choicesEl.innerHTML = "";
    o.forEach(function (c, k) {
      var b;
      if (c.href) {
        b = document.createElement("a");
        b.href = c.href;
        if (/^https?:/.test(c.href)) { b.target = "_blank"; b.rel = "noopener"; }
      } else {
        b = document.createElement("button");
        b.type = "button";
        b.addEventListener("click", c.fn);
      }
      b.className = "choice" + (c.demo ? " demo" : "");
      b.textContent = c.label;
      b.style.setProperty("--k", k);
      b.addEventListener("focus", function () { blip(1040, 0.03); });
      choicesEl.appendChild(b);
    });
  }
  choicesEl.addEventListener("keydown", function (e) {
    var cs = $$(".choice", choicesEl), i = cs.indexOf(document.activeElement);
    if (i < 0) return;
    var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    cs[(i + d + cs.length) % cs.length].focus();
  });

  /* ---------- demos, loaded on first use ---------- */
  var demosP = null, stopDemo = null, demoName = null;
  function loadDemos() {
    return demosP || (demosP = new Promise(function (ok, bad) {
      var s = document.createElement("script");
      s.src = "/demos.js";
      s.onload = ok;
      s.onerror = function () { demosP = null; bad(); };
      document.head.appendChild(s);
    }));
  }
  function closeDemo() {
    if (stopDemo) stopDemo();
    stopDemo = demoName = null;
    stage.hidden = true;
    stage.innerHTML = "";
    box.classList.remove("staged");
  }
  function openDemo(name, li) {
    if (demoName === name) return;
    closeDemo();
    demoName = name;
    stage.hidden = false;
    stage.innerHTML = '<p class="loading">sharpening pencils…</p>';
    box.classList.add("staged");
    loadDemos().then(function () {
      if (demoName !== name) return;
      stage.innerHTML = "";
      stopDemo = window.Demos[name](stage, { blip: blip, still: still });
      menu(choicesFor(li));
      var c = $(".choice", choicesEl);
      if (c) c.focus({ preventScroll: true });
    }, function () { stage.innerHTML = '<p class="loading">demo failed to load. offline?</p>'; });
  }
  function choicesFor(li) {
    var o = $$(".say .links a", li).map(function (a) { return { label: a.textContent.trim(), href: a.getAttribute("href") }; });
    var dm = li.dataset.demo;
    if (dm) o.unshift(demoName === dm
      ? { label: "put it away", demo: true, fn: function () { closeDemo(); menu(choicesFor(li)); } }
      : { label: "play with it", demo: true, fn: function () { openDemo(dm, li); } });
    return o;
  }

  box.tabIndex = 0;
  box.setAttribute("aria-label", "dialogue, press enter for the next line");
  box.addEventListener("click", function (e) {
    if (!e.target.closest("a,button,#stage")) next();
  });
  box.addEventListener("keydown", function (e) {
    if (e.target === box && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); }
  });

  /* ---------- picking a sticker ---------- */
  var cur = -1;
  function pick(i, fromKey) {
    cur = (i + stks.length) % stks.length;
    var li = stks[cur];
    stks.forEach(function (o) { o.classList.toggle("on", o === li); });
    if (demoName && li.dataset.demo !== demoName) closeDemo();
    var lines = $$(".say p:not(.links)", li).map(function (p) { return p.textContent.trim(); });
    say(lines, choicesFor(li));
    blip(700, 0.06);
    if (fromKey) $("button", li).focus({ preventScroll: false });
  }
  stks.forEach(function (li, i) {
    $("button", li).addEventListener("click", function () { pick(i); });
  });

  /* ---------- keys: ←/→ walk the stickers, enter/space advance, esc closes a demo ---------- */
  addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target, inStage = t.closest && t.closest("#stage,input,textarea,select,canvas");
    if (inStage) { if (e.key === "Escape") { closeDemo(); box.focus(); } return; }
    if (e.key === "Escape" && demoName) return closeDemo();
    var onStk = t.closest && t.closest(".stk");
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && (onStk || t === document.body)) {
      e.preventDefault();
      pick(cur + (e.key === "ArrowRight" ? 1 : -1), true);
    } else if ((e.key === "Enter" || e.key === " ") && t === document.body) {
      e.preventDefault();
      next();
    }
  });

  /* intro */
  say($$(".intro li").map(function (li) { return li.textContent.trim(); }), null);
})();
