/* stickers, dialogue box, theme, sound, line boil. no deps. */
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
      '<circle class="f2" cx="38" cy="22" r="8"/>' +
      '<circle class="dot" cx="47" cy="34" r="2.4"/>' +
      '<path d="M56 38l6-1M55 41l6 2"/>' +
      '<path d="M22 44v5M38 44v5"/>',
    book:
      '<path class="f0" d="M32 18C24 12 14 12 6 15v35c8-3 18-3 26 3 8-6 18-6 26-3V15c-8-3-18-3-26 3z"/>' +
      '<path d="M32 18v35"/>' +
      '<path d="M12 25h13M12 31h13M12 37h9M39 25h13M39 31h10"/>' +
      '<path class="f4" d="M50 2l2.5 6.5L59 11l-6.5 2.5L50 20l-2.5-6.5L41 11l6.5-2.5z"/>',
    chat:
      '<path class="f3" d="M11 12h42c4 0 6 2 6 6v20c0 4-2 6-6 6H30l-12 10V44h-7c-4 0-6-2-6-6V18c0-4 2-6 6-6z"/>' +
      '<circle class="dot" cx="21" cy="28" r="3"/><circle class="dot" cx="32" cy="28" r="3"/><circle class="dot" cx="43" cy="28" r="3"/>',
    player:
      '<rect class="f2" x="15" y="4" width="34" height="56" rx="8"/>' +
      '<rect class="f0" x="20" y="10" width="24" height="18" rx="3"/>' +
      '<path d="M30 24v-9l7-2v9"/><circle class="dot" cx="28" cy="24" r="2.4"/><circle class="dot" cx="35" cy="22" r="2.4"/>' +
      '<circle class="f0" cx="32" cy="44" r="10"/><circle class="dot" cx="32" cy="44" r="3"/>',
    hexagram:
      '<rect class="f4" x="10" y="6" width="44" height="52" rx="6"/>' +
      '<g stroke-width="4">' +
      '<path d="M19 15h26"/><path d="M19 22h10M35 22h10"/><path d="M19 29h26"/>' +
      '<path d="M19 36h10M35 36h10"/><path d="M19 43h26"/><path d="M19 50h10M35 50h10"/></g>',
    steps:
      '<path class="f1" d="M6 58V46h13V35h13V24h13V13h13v45z"/>' +
      '<path d="M51 13V3"/><path class="f2" d="M51 3l10 4-10 4z"/>' +
      '<circle class="f0" cx="13" cy="38" r="5"/><path d="M13 43v3"/>',
    route:
      '<path d="M10 52C22 44 12 32 26 30s14 8 24-2" stroke-dasharray="4 5"/>' +
      '<circle class="f3" cx="10" cy="52" r="5"/><circle class="f4" cx="26" cy="30" r="5"/>' +
      '<path class="f2" d="M51 30c-7-8-10-12-10-17a10 10 0 0 1 20 0c0 5-3 9-10 17z"/>' +
      '<circle class="f0" cx="51" cy="13" r="3.5"/>',
    doc:
      '<path class="f0" d="M12 4h27l13 13v43H12z"/><path d="M39 4v13h13"/>' +
      '<path d="M19 26h20M19 33h16M19 40h10"/>' +
      '<circle class="f3" cx="45" cy="49" r="11"/><path d="M40 49l4 4 7-8"/>'
  };
  $$(".stk").forEach(function (li) {
    var d = ICONS[li.dataset.icon];
    if (d) $(".ico", li).innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true">' + d + "</svg>";
  });

  /* ---------- sound: tiny square-wave blips, off by default ---------- */
  var ac = null, soundOn = localStorage.getItem("sound") === "on";
  var soundBtn = $("#sound");
  function paintSound() {
    soundBtn.setAttribute("aria-pressed", soundOn);
    soundBtn.textContent = soundOn ? "♪ on" : "♪ off";
  }
  function blip(f, len) {
    if (!soundOn) return;
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = "square";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.035, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.05));
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + (len || 0.05));
  }
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    localStorage.setItem("sound", soundOn ? "on" : "off");
    paintSound();
    blip(880, 0.08);
  });
  paintSound();

  /* ---------- theme ---------- */
  var meta = $('meta[name="theme-color"]');
  function setTheme(t) {
    root.dataset.theme = t;
    localStorage.setItem("theme", t);
    meta.content = t === "night" ? "#1b1330" : "#f4effa";
    document.dispatchEvent(new Event("themechange"));
  }
  meta.content = root.dataset.theme === "night" ? "#1b1330" : "#f4effa";
  $$("[data-set-theme]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (root.dataset.theme === b.dataset.setTheme) return;
      setTheme(b.dataset.setTheme);
      blip(b.dataset.setTheme === "night" ? 330 : 660, 0.12);
    });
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
    l.addEventListener("animationend", function (e) {
      if (e.animationName === "boing") l.classList.remove("boing");
    });
  });

  /* ---------- dialogue box ---------- */
  var box = $("#dialog"), lineEl = $(".line", box), srEl = $(".sr", box), linksEl = $("#dialog-links");
  var queue = [], links = null, full = "", shown = 0, timer = null;

  function done() {
    clearTimeout(timer);
    timer = null;
    lineEl.textContent = full;
    if (!queue.length && links) {
      linksEl.innerHTML = "";
      links.forEach(function (a) { linksEl.appendChild(a.cloneNode(true)); });
    }
    box.classList.toggle("has-more", queue.length > 0);
  }
  function tick() {
    if (shown >= full.length) return done();
    var ch = full[shown++];
    lineEl.textContent = full.slice(0, shown);
    if (ch !== " " && shown % 2) blip(380 + Math.random() * 120, 0.04);
    timer = setTimeout(tick, /[.,:!?]/.test(ch) ? 140 : 22);
  }
  function next() {
    if (timer) return done();       /* click while typing: finish the line */
    if (!queue.length) return;
    full = queue.shift();
    shown = 0;
    linksEl.innerHTML = "";
    srEl.textContent = full;
    box.classList.remove("has-more");
    if (still) return done();
    tick();
  }
  function say(lines, ls) {
    clearTimeout(timer);
    timer = null;
    queue = lines.slice();
    links = ls;
    next();
  }

  box.tabIndex = 0;
  box.setAttribute("aria-label", "dialogue, press enter for the next line");
  box.addEventListener("click", function (e) {
    if (!e.target.closest("a")) next();
  });
  box.addEventListener("keydown", function (e) {
    if (e.target === box && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); }
  });

  /* stickers */
  var stks = $$(".stk");
  stks.forEach(function (li) {
    $("button", li).addEventListener("click", function () {
      stks.forEach(function (o) { o.classList.toggle("on", o === li); });
      var lines = $$(".say p:not(.links)", li).map(function (p) { return p.textContent.trim(); });
      say(lines, $$(".say .links a", li));
      blip(700, 0.06);
    });
  });

  /* intro */
  say($$(".intro li").map(function (li) { return li.textContent.trim(); }), null);
})();
