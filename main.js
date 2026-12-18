/* project cards, dialogue box with a level meter, choice menu, demos,
   theme wipe, sound. no deps. also runs on note pages. */
(function () {
  var root = document.documentElement;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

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
  function paintMeta() { meta.content = root.dataset.theme === "night" ? "#0f0f0e" : "#efece4"; }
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

  var box = $("#dialog");
  if (!box) return; /* note pages stop here */

  /* ---------- cards: slight tilt, staggered drop-in ---------- */
  var stks = $$(".stk");
  stks.forEach(function (li, i) {
    li.style.setProperty("--tilt", (((i * 7919) % 11) - 5) * 0.2 + "deg");
    li.style.setProperty("--i", i);
    if (li.dataset.demo) li.classList.add("has-demo");
  });
  if (!still && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        $$(".stk", e.target).forEach(function (li, k) { li.style.setProperty("--i", k); });
        e.target.classList.add("dropped");
      });
    }, { threshold: 0.15 });
    root.classList.add("drop");
    $$(".stickers").forEach(function (ul) { io.observe(ul); });
  }

  /* ---------- dialogue box ---------- */
  var bars = $$(".meter i", box), lineEl = $(".line", box), srEl = $(".sr", box), choicesEl = $("#choices"), stage = $("#stage");
  var queue = [], opts = null, full = "", shown = 0, timer = null;

  /* level meter: bars jump on letters, drop on spaces and at rest */
  function level(on) {
    bars.forEach(function (b, k) {
      b.style.height = on ? (20 + Math.random() * 80 * (1 - Math.abs(k - 2) * 0.18)).toFixed(0) + "%" : "15%";
    });
  }
  function done() {
    clearTimeout(timer);
    timer = null;
    lineEl.textContent = full;
    level(false);
    box.classList.toggle("has-more", queue.length > 0);
    if (!queue.length && opts) menu(opts);
  }
  function tick() {
    if (shown >= full.length) return done();
    var ch = full[shown++];
    lineEl.textContent = full.slice(0, shown);
    if (/\s/.test(ch)) level(false);
    else if (shown % 2) { level(true); blip(380 + Math.random() * 120, 0.04); }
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
    stage.innerHTML = '<p class="loading">loading demo…</p>';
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
      ? { label: "close demo", demo: true, fn: function () { closeDemo(); menu(choicesFor(li)); } }
      : { label: "run demo", demo: true, fn: function () { openDemo(dm, li); } });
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
