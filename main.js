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

  /* ---------- email copy (runs on all pages) ---------- */
  function copyText(str, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(onDone, fallbackCopy);
    } else fallbackCopy();
    function fallbackCopy() {
      var ta = document.createElement("textarea");
      ta.value = str;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      ta.remove();
      onDone();
    }
  }
  $$("[data-email]").forEach(function (btn) {
    var orig = btn.textContent, tmr = null;
    btn.addEventListener("click", function () {
      var addr = btn.dataset.email;
      copyText(addr, function () {
        clearTimeout(tmr);
        btn.textContent = "copied ✓";
        blip(920, 0.06);
        tmr = setTimeout(function () { btn.textContent = orig; }, 1600);
      });
    });
  });

  var box = $("#dialog");
  if (!box) return; /* note & cv pages stop here */

  /* ---------- cards: slight tilt, staggered drop-in ---------- */
  var stks = $$(".stk");
  stks.forEach(function (li, i) {
    li.style.setProperty("--tilt", (((i * 7919) % 11) - 5) * 0.06 + "deg");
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

  /* ---------- live github stats on cards, one cached request ---------- */
  function ago(iso) {
    var d = Math.max(0, (Date.now() - new Date(iso)) / 864e5);
    return d < 1 ? "today" : d < 30 ? Math.floor(d) + "d ago" : d < 365 ? Math.floor(d / 30) + "mo ago" : Math.floor(d / 365) + "y ago";
  }
  function paintStats(repos) {
    var by = {};
    repos.forEach(function (r) { by[r.name.toLowerCase()] = r; });
    stks.forEach(function (li) {
      var a = $$(".say .links a", li).filter(function (l) { return /github\.com\/Thundercok\//i.test(l.href); })[0];
      if (!a) return;
      var r = by[a.href.split("/").pop().toLowerCase()];
      if (!r) return;
      var bits = [r.language, r.stargazers_count ? "★ " + r.stargazers_count : "", "pushed " + ago(r.pushed_at)].filter(Boolean);
      var s = document.createElement("span");
      s.className = "gh";
      s.textContent = bits.join(" · ");
      $("button", li).appendChild(s);
    });
  }
  try {
    var cache = JSON.parse(localStorage.getItem("gh-repos") || "null");
    if (cache && Date.now() - cache.t < 36e5) paintStats(cache.d);
    else fetch("https://api.github.com/users/Thundercok/repos?per_page=100&sort=pushed")
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (d) {
        var slim = d.map(function (r) { return { name: r.name, language: r.language, stargazers_count: r.stargazers_count, pushed_at: r.pushed_at }; });
        localStorage.setItem("gh-repos", JSON.stringify({ t: Date.now(), d: slim }));
        paintStats(slim);
      }).catch(function () {});
  } catch (e) {}

  /* ---------- status filters ---------- */
  var filterBtns = $$(".filter-btn");
  var projectShelves = $$(".shelf[data-shelf]");
  function applyFilter(kind) {
    filterBtns.forEach(function (b) {
      var on = b.dataset.filter === kind;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
    });
    projectShelves.forEach(function (shelf) {
      var vis = 0;
      $$(".stk", shelf).forEach(function (li) {
        var st = ($(".st", li).textContent || "").trim().toLowerCase();
        var sName = shelf.dataset.shelf;
        var show =
          kind === "all" ||
          (kind === "demos" && (!!li.dataset.demo || sName === "demos")) ||
          (kind === "live" && st === "live") ||
          (kind === "research" && sName === "research") ||
          (kind === "building" && sName === "building");
        li.hidden = !show;
        if (show) vis++;
      });
      shelf.hidden = vis === 0;
      if (vis > 0) {
        var ul = $(".stickers", shelf);
        if (ul) ul.classList.add("dropped");
      }
    });
    if (cur >= 0 && stks[cur] && stks[cur].hidden) {
      stks[cur].classList.remove("on");
      if (demoName) closeDemo();
      cur = -1;
    }
  }
  filterBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      applyFilter(b.dataset.filter);
      blip(640, 0.04);
    });
  });

  /* ---------- dialogue box ---------- */
  var bars = $$(".meter i", box), lineEl = $(".line", box), srEl = $(".sr", box), choicesEl = $("#choices"), stage = $("#stage"), foldBtn = $("#fold");
  var queue = [], opts = null, full = "", shown = 0, timer = null;

  function setFolded(folded) {
    box.classList.toggle("folded", folded);
    if (foldBtn) {
      foldBtn.textContent = folded ? "+" : "–";
      foldBtn.setAttribute("aria-expanded", String(!folded));
      foldBtn.setAttribute("aria-label", folded ? "expand dialogue" : "minimize dialogue");
    }
    if (folded && demoName) closeDemo();
  }
  if (foldBtn) {
    foldBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setFolded(!box.classList.contains("folded"));
      blip(520, 0.04);
    });
  }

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
    if (box.classList.contains("folded")) { setFolded(false); return; }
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

  /* ---------- choice menu: links + demo + bibtex, arrows move the ▶ ---------- */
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
        b.addEventListener("click", function () { c.fn(b); });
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
      s.src = "/demos.js?v=6";
      s.onload = ok;
      s.onerror = function () { demosP = null; bad(); };
      document.head.appendChild(s);
    }));
  }
  function syncHash(li, withDemo) {
    if (!li || !li.dataset.slug) return;
    var h = "#" + li.dataset.slug + (withDemo && li.dataset.demo ? ":demo" : "");
    if (location.hash !== h) history.replaceState(null, "", h);
  }
  function closeDemo() {
    if (stopDemo) stopDemo();
    stopDemo = demoName = null;
    stage.hidden = true;
    stage.innerHTML = "";
    box.classList.remove("staged");
    if (cur >= 0 && stks[cur]) syncHash(stks[cur], false);
  }
  function openDemo(name, li) {
    if (demoName === name) return;
    setFolded(false);
    closeDemo();
    demoName = name;
    syncHash(li, true);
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
    var bib = $(".say .bib", li);
    if (bib) {
      var bibTmr = null;
      o.push({
        label: "copy bibtex",
        fn: function (btn) {
          copyText(bib.textContent.trim(), function () {
            clearTimeout(bibTmr);
            btn.textContent = "copied ✓";
            blip(920, 0.05);
            bibTmr = setTimeout(function () { btn.textContent = "copy bibtex"; }, 1800);
          });
        }
      });
    }
    if (li.dataset.slug) {
      var lnkTmr = null;
      o.push({
        label: "copy link",
        fn: function (btn) {
          var url = location.origin + "/#" + li.dataset.slug + (demoName && demoName === li.dataset.demo ? ":demo" : "");
          copyText(url, function () {
            clearTimeout(lnkTmr);
            btn.textContent = "copied ✓";
            blip(920, 0.05);
            lnkTmr = setTimeout(function () { btn.textContent = "copy link"; }, 1800);
          });
        }
      });
    }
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
  function pick(i, fromKey, instant) {
    var vis = stks.filter(function (li) { return !li.hidden; });
    if (!vis.length) return;
    var li;
    if (typeof i === "object" && i.nodeType) {
      li = i;
    } else {
      var nextVisIdx = (i + vis.length) % vis.length;
      li = vis[nextVisIdx];
    }
    cur = stks.indexOf(li);
    stks.forEach(function (o) { o.classList.toggle("on", o === li); });
    setFolded(false);
    if (demoName && li.dataset.demo !== demoName) closeDemo();
    syncHash(li, false);
    var lines = $$(".say p:not(.links)", li).map(function (p) { return p.textContent.trim(); });
    say(lines, choicesFor(li));
    if (instant) done();
    blip(700, 0.06);
    if (fromKey) $("button", li).focus({ preventScroll: false });
  }
  stks.forEach(function (li) {
    $("button", li).addEventListener("click", function () { pick(li); });
  });

  /* ---------- url hash deep links (#slug or #slug:demo) ---------- */
  function applyHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    if (!raw) return false;
    var parts = raw.split(":");
    var slug = parts[0], wantDemo = parts[1] === "demo";
    var li = $('.stk[data-slug="' + slug + '"]');
    if (!li) return false;
    if (li.hidden) applyFilter("all");
    var ul = li.closest(".stickers");
    if (ul) ul.classList.add("dropped");
    pick(li, false, true);
    li.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    if (wantDemo && li.dataset.demo) openDemo(li.dataset.demo, li);
    return true;
  }
  addEventListener("hashchange", applyHash);

  /* ---------- quick keyboard search (/ or cmd/ctrl+k) ---------- */
  var palEl = $("#palette"), palIn = $("#palette-in"), palList = $("#palette-list"), palClose = $("#palette-close"), openSearchBtn = $("#open-search");
  var palItems = [], palMatches = [], palIdx = 0;

  if (palEl && palIn && palList) {
    stks.forEach(function (li) {
      var title = ($("b", li).textContent || "").trim();
      var st = ($(".st", li).textContent || "").trim();
      var tag = ($(".tag", li).textContent || "").trim();
      var sayTxt = $$(".say p:not(.links)", li).map(function (p) { return p.textContent; }).join(" ");
      palItems.push({
        kind: li.dataset.demo ? "demo" : st,
        title: title,
        sub: tag,
        q: (title + " " + st + " " + tag + " " + sayTxt + " " + (li.dataset.slug || "")).toLowerCase(),
        run: function () {
          closePalette();
          if (li.hidden) applyFilter("all");
          pick(li, false, true);
          li.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
          if (li.dataset.demo) openDemo(li.dataset.demo, li);
        }
      });
    });
    $$(".note-list a").forEach(function (a) {
      var title = ($("span", a).textContent || "").trim();
      var href = a.getAttribute("href");
      palItems.push({
        kind: "note",
        title: title,
        sub: ($("time", a).textContent || "").trim(),
        q: ("note " + title).toLowerCase(),
        run: function () { location.href = href; }
      });
    });
    palItems.push(
      {
        kind: "page",
        title: "about",
        sub: "computer tomfoolery, study, contact",
        q: "about bio study education contact email",
        run: function () { location.href = "/about"; }
      },
      {
        kind: "page",
        title: "notes",
        sub: "writing & engineering notes",
        q: "notes writing blog rss",
        run: function () { location.href = "/notes"; }
      },
      {
        kind: "page",
        title: "curriculum vitae",
        sub: "education, research, systems",
        q: "cv resume curriculum vitae contact",
        run: function () { location.href = "/cv"; }
      }
    );
  }

  var notesLoaded = false;
  function ensurePaletteNotes() {
    if (notesLoaded) return;
    notesLoaded = true;
    fetch("/api/notes-index")
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (list) {
        if (!Array.isArray(list)) return;
        list.forEach(function (n) {
          palItems.push({
            kind: "note",
            title: n.title,
            sub: n.date + " · " + n.readMin + " min",
            q: ("note " + n.title + " " + n.slug).toLowerCase(),
            run: function () { location.href = "/notes/" + encodeURIComponent(n.slug); }
          });
        });
        if (palEl && !palEl.hidden) renderPalette();
      })
      .catch(function () {});
  }

  function renderPalette() {
    if (!palList) return;
    var q = (palIn.value || "").trim().toLowerCase();
    palMatches = palItems.filter(function (it) { return !q || it.q.indexOf(q) >= 0; });
    if (palIdx >= palMatches.length) palIdx = 0;
    palList.innerHTML = "";
    if (!palMatches.length) {
      var empty = document.createElement("li");
      empty.className = "palette-empty";
      empty.textContent = "no matching project or note";
      palList.appendChild(empty);
      return;
    }
    palMatches.forEach(function (it, idx) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item" + (idx === palIdx ? " active" : "");
      btn.innerHTML = '<span class="pk">' + it.kind + '</span><b>' + it.title + '</b><span class="ps">' + it.sub + "</span>";
      btn.addEventListener("click", it.run);
      li.appendChild(btn);
      palList.appendChild(li);
    });
  }
  function openPalette() {
    if (!palEl) return;
    ensurePaletteNotes();
    palEl.hidden = false;
    palIn.value = "";
    palIdx = 0;
    renderPalette();
    palIn.focus();
    blip(780, 0.04);
  }
  function closePalette() {
    if (!palEl || palEl.hidden) return;
    palEl.hidden = true;
  }
  if (openSearchBtn) openSearchBtn.addEventListener("click", openPalette);
  if (palClose) palClose.addEventListener("click", closePalette);
  if (palEl) {
    palEl.addEventListener("click", function (e) { if (e.target === palEl) closePalette(); });
    palIn.addEventListener("input", function () { palIdx = 0; renderPalette(); });
    palIn.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); closePalette(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (palMatches.length) { palIdx = (palIdx + 1) % palMatches.length; renderPalette(); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (palMatches.length) { palIdx = (palIdx - 1 + palMatches.length) % palMatches.length; renderPalette(); } }
      else if (e.key === "Enter" && palMatches[palIdx]) { e.preventDefault(); palMatches[palIdx].run(); }
    });
  }

  /* ---------- keys: / or cmd+k search, ←/→ walk visible stickers, enter/space advance, esc closes ---------- */
  addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      palEl && !palEl.hidden ? closePalette() : openPalette();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (palEl && !palEl.hidden) return;
    var t = e.target, inStage = t.closest && t.closest("#stage,input,textarea,select,canvas");
    if (e.key === "/" && !inStage) { e.preventDefault(); openPalette(); return; }
    if (inStage) { if (e.key === "Escape") { closeDemo(); box.focus(); } return; }
    if (e.key === "Escape" && demoName) return closeDemo();
    var onStk = t.closest && t.closest(".stk");
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && (onStk || t === document.body)) {
      e.preventDefault();
      var vis = stks.filter(function (li) { return !li.hidden; });
      var pos = cur >= 0 ? vis.indexOf(stks[cur]) : -1;
      pick(pos + (e.key === "ArrowRight" ? 1 : -1), true);
    } else if ((e.key === "Enter" || e.key === " ") && t === document.body) {
      e.preventDefault();
      next();
    }
  });

  /* boot: deep link if present, else intro */
  if (!applyHash()) {
    say($$(".intro li").map(function (li) { return li.textContent.trim(); }), null);
  }
})();
