/* Client controller for Huy Huỳnh's Handcrafted Editorial OS Portfolio:
   - Preserves the full-bleed animated WebGL2 trippy watercolor backdrop (ink.js)
     across Day / Dusk / Night desk lighting and 4 live ink presets (wash / silk / surge / calm).
   - Drives edge-safe CSS 3D room parallax, classic-OS project monitor (tabs + prev/next arrows),
     tactile desk props (Lamp mood toggle, TempoTec V1 EQ demo, Field Notebook drawer),
     detached tabular-numeral Utility Dock (ink preset | date | clock | / search),
     mutually-exclusive slide-over drawers, 5 lazy-loaded demos, live GitHub map, and / Int8 search. */
(function () {
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var ASSET_V = "20";
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------- Lazy Script Loader ---------- */
  var loadedScripts = {};
  function loadScript(src) {
    if (loadedScripts[src]) return loadedScripts[src];
    loadedScripts[src] = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = function (err) {
        delete loadedScripts[src];
        reject(err);
      };
      document.head.appendChild(s);
    });
    return loadedScripts[src];
  }

  /* ---------- Ink Shader Preset Toggle (wash / silk / surge / calm) ---------- */
  var inkBtn = $("#ink-preset");
  function syncInkLabel(preset) {
    if (!inkBtn) return;
    inkBtn.textContent = preset;
    inkBtn.setAttribute("aria-label", "Ink shader preset: " + preset + ". Click to cycle.");
  }
  var initPreset = (window.__inkControl && window.__inkControl.getPreset && window.__inkControl.getPreset()) ||
    (function () { try { return localStorage.getItem("ink-preset") || ""; } catch (e) { return ""; } })() ||
    (still ? "calm" : "wash");
  syncInkLabel(initPreset);

  function cycleInkAction() {
    if (window.__inkControl && window.__inkControl.nextPreset) {
      var next = window.__inkControl.nextPreset();
      syncInkLabel(next);
    }
  }
  $$("[data-cycle-ink]").forEach(function (b) { b.addEventListener("click", cycleInkAction); });
  window.addEventListener("inkpresetchange", function (e) {
    if (e.detail && e.detail.preset) syncInkLabel(e.detail.preset);
  });

  /* ---------- 3-Mood Watercolor & Warm Ambient Lamp System (Day / Dusk / Night) ---------- */
  var MOOD_ORDER = ["day", "dusk", "night"];
  var MOOD_COLORS = { day: "#fbf9f5", dusk: "#fbf9f5", night: "#191918" };
  var metaTheme = $('meta[name="theme-color"]');
  var roomStage = $("#content.room-stage");
  var propLampState = $("#prop-lamp-state");

  function getMood() {
    var m = root.dataset.theme;
    return m === "dusk" || m === "night" ? m : "day";
  }

  function applyLampVars(nx, ny) {
    if (!roomStage) return;
    var mood = getMood();
    var light = window.StudioMath && window.StudioMath.computeLampLight
      ? window.StudioMath.computeLampLight(mood, nx || 0, ny || 0)
      : { intensity: mood === "night" ? 0.96 : mood === "dusk" ? 0.56 : 0.14, coneX: 18, coneY: 62 };
    roomStage.style.setProperty("--lamp-intensity", String(light.intensity));
    roomStage.style.setProperty("--lamp-x", light.coneX.toFixed(2) + "%");
    roomStage.style.setProperty("--lamp-y", light.coneY.toFixed(2) + "%");
  }

  function syncThemeUI() {
    var mood = getMood();
    var isNight = mood === "night";
    if (metaTheme) metaTheme.content = MOOD_COLORS[mood] || "#fbf9f5";
    $$("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(mood !== "day"));
    });
    if (propLampState) propLampState.textContent = mood;
    if (window.__inkControl && window.__inkControl.setMood) window.__inkControl.setMood(mood);
    else if (window.__inkControl && window.__inkControl.setTheme) window.__inkControl.setTheme(isNight);
    applyLampVars(0, 0);
  }

  function setMood(mood) {
    if (MOOD_ORDER.indexOf(mood) < 0) mood = "day";
    root.classList.add("theme-switching");
    root.dataset.theme = mood;
    void root.offsetWidth;
    try { localStorage.setItem("theme", mood); } catch (e) {}
    syncThemeUI();
    requestAnimationFrame(function () {
      root.classList.remove("theme-switching");
    });
  }
  syncThemeUI();

  $$("[data-theme-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var cur = getMood();
      var next = window.StudioMath && window.StudioMath.nextMood
        ? window.StudioMath.nextMood(cur)
        : MOOD_ORDER[(MOOD_ORDER.indexOf(cur) + 1) % MOOD_ORDER.length];
      setMood(next);
    });
  });

  /* ---------- Projects Dropdown Menu (Live Demo Websites First) ---------- */
  var projectsBtn = $("#projects-btn");
  var projectsMenu = $("#projects-menu");
  function setProjectsOpen(open) {
    if (!projectsBtn || !projectsMenu) return;
    projectsMenu.hidden = !open;
    projectsBtn.setAttribute("aria-expanded", String(open));
  }
  if (projectsBtn && projectsMenu) {
    projectsBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setProjectsOpen(projectsMenu.hidden);
    });
    $$("[data-close-projects]", projectsMenu).forEach(function (a) {
      a.addEventListener("click", function () { setProjectsOpen(false); });
    });
    document.addEventListener("click", function (e) {
      if (!projectsMenu.hidden && !projectsMenu.contains(e.target) && e.target !== projectsBtn) {
        setProjectsOpen(false);
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !projectsMenu.hidden) setProjectsOpen(false);
    });
  }

  /* ---------- Clipboard & Code Copy Helpers ---------- */
  function copyText(str, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(onDone, fallback);
    } else {
      fallback();
    }
    function fallback() {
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

  function enhanceCodeBlocks(scope) {
    $$(".prose pre", scope || document).forEach(function (pre) {
      if ($(".code-copy", pre)) return;
      var code = $("code", pre);
      if (!code) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy";
      btn.textContent = "copy";
      btn.setAttribute("aria-label", "Copy code block");
      var tmr = null;
      btn.addEventListener("click", function () {
        copyText(code.textContent || "", function () {
          clearTimeout(tmr);
          btn.textContent = "copied ✓";
          tmr = setTimeout(function () { btn.textContent = "copy"; }, 1600);
        });
      });
      pre.appendChild(btn);
    });
  }
  enhanceCodeBlocks(document);

  $$("[data-email]").forEach(function (btn) {
    var orig = btn.textContent, tmr = null;
    btn.addEventListener("click", function () {
      copyText(btn.dataset.email, function () {
        clearTimeout(tmr);
        btn.textContent = "copied ✓";
        tmr = setTimeout(function () { btn.textContent = orig; }, 1600);
      });
    });
  });

  $$("[data-copy-bib]").forEach(function (btn) {
    var orig = btn.textContent, tmr = null;
    btn.addEventListener("click", function () {
      var bib = $('[data-bib-for="' + btn.dataset.copyBib + '"]');
      if (!bib) return;
      copyText(bib.textContent.trim(), function () {
        clearTimeout(tmr);
        btn.textContent = "copied ✓";
        tmr = setTimeout(function () { btn.textContent = orig; }, 1800);
      });
    });
  });

  /* ---------- Notes Tag & Search Filter (/notes + Notes Drawer) ---------- */
  var notesListEl = $("#notes-list");
  if (notesListEl) {
    var noteRows = $$("li", notesListEl);
    var noteTagBtns = $$("[data-note-tag]");
    var noteFilterIn = $("#notes-filter-in");
    var noteEmpty = $("#notes-empty");
    var activeNoteTag = "all";

    function filterNotesList() {
      var q = ((noteFilterIn && noteFilterIn.value) || "").trim().toLowerCase();
      var vis = 0;
      noteRows.forEach(function (li) {
        var tags = (li.dataset.tags || "").split(/\s+/).filter(Boolean);
        var hay = li.dataset.search || "";
        var okTag = activeNoteTag === "all" || tags.indexOf(activeNoteTag) >= 0;
        var okQ = !q || hay.indexOf(q) >= 0;
        li.hidden = !(okTag && okQ);
        if (!li.hidden) vis++;
      });
      if (noteEmpty) noteEmpty.hidden = vis > 0;
    }

    noteTagBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        activeNoteTag = b.dataset.noteTag;
        noteTagBtns.forEach(function (o) {
          var on = o === b;
          o.classList.toggle("is-active", on);
          o.setAttribute("aria-pressed", String(on));
        });
        filterNotesList();
      });
    });
    if (noteFilterIn) noteFilterIn.addEventListener("input", filterNotesList);
  }

  /* ---------- Global / and Cmd+K Local Int8 Semantic Search Palette ---------- */
  var palEl = $("#palette"), palIn = $("#palette-in"), palList = $("#palette-list");
  var palClose = $("#palette-close"), palStat = $("#palette-lm-stat");
  var siteIndex = null, siteIndexPromise = null, palMatches = [], palIdx = 0;
  var homeProjectRunner = null;
  var homeNoteRunner = null;
  var homeDrawerOpener = null;

  function ensureSiteIndex() {
    if (siteIndex) return Promise.resolve(siteIndex);
    if (siteIndexPromise) return siteIndexPromise;
    siteIndexPromise = Promise.all([
      loadScript("/tiny-lm.js?v=" + ASSET_V),
      fetch("/api/search-index").then(function (r) { return r.ok ? r.json() : []; }),
    ]).then(function (res) {
      var items = res[1];
      if (window.TinyLM && window.TinyLM.buildSiteIndex) {
        siteIndex = window.TinyLM.buildSiteIndex(items);
        if (palStat) {
          palStat.textContent = "local int8 semantic index · " + siteIndex.entries.length + " docs · " + siteIndex.totalInt8Bytes + " B · 0 api keys";
        }
      } else {
        siteIndex = {
          entries: items.map(function (it) {
            return { item: it, haystack: (it.title + " " + it.sub + " " + (it.text || "")).toLowerCase() };
          }),
        };
      }
      return siteIndex;
    }).catch(function () {
      siteIndexPromise = null;
      return null;
    });
    return siteIndexPromise;
  }

  function runPaletteItem(it) {
    closePalette();
    if (homeProjectRunner && it.slug) {
      if (homeProjectRunner(it.slug, false)) return;
    }
    if (homeNoteRunner && it.kind === "note" && it.id && it.id.indexOf("note:") === 0) {
      homeNoteRunner(it.id.slice(5));
      return;
    }
    if (homeDrawerOpener && it.id === "page:notes") { homeDrawerOpener("notes"); return; }
    if (homeDrawerOpener && it.id === "page:about") { homeDrawerOpener("about"); return; }
    location.href = it.href || "/";
  }

  function renderPalette() {
    if (!palList) return;
    var q = (palIn.value || "").trim();
    if (!siteIndex) {
      palList.innerHTML = '<li class="palette-empty">loading local int8 index…</li>';
      return;
    }
    if (window.TinyLM && window.TinyLM.searchSiteIndex) {
      palMatches = window.TinyLM.searchSiteIndex(siteIndex, q, 10);
    } else {
      var ql = q.toLowerCase();
      palMatches = siteIndex.entries
        .filter(function (e) { return !ql || e.haystack.indexOf(ql) >= 0; })
        .slice(0, 10)
        .map(function (e) { return { item: e.item, score: 0, snippet: "" }; });
    }
    if (palIdx >= palMatches.length) palIdx = 0;
    palList.innerHTML = "";
    if (!palMatches.length) {
      palList.innerHTML = '<li class="palette-empty">no matching project or note.</li>';
      return;
    }
    palMatches.forEach(function (hit, idx) {
      var it = hit.item;
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item" + (idx === palIdx ? " active" : "");
      var badge = hit.score >= 16 && q ? '<span class="pscore">int8 ' + hit.score + "%</span>" : "";
      var subText = hit.snippet && q ? hit.snippet : it.sub;
      btn.innerHTML =
        '<span class="pk">' + escHtml(it.kind) + "</span>" +
        '<span class="pmain"><b>' + escHtml(it.title) + "</b>" + badge +
        '<span class="ps">' + escHtml(subText) + "</span></span>";
      btn.addEventListener("click", function () { runPaletteItem(it); });
      li.appendChild(btn);
      palList.appendChild(li);
    });
  }

  function openPalette() {
    if (!palEl) return;
    setProjectsOpen(false);
    palEl.hidden = false;
    palIn.value = "";
    palIdx = 0;
    renderPalette();
    ensureSiteIndex().then(function () {
      if (palEl && !palEl.hidden) renderPalette();
    });
    palIn.focus();
  }
  function closePalette() {
    if (!palEl || palEl.hidden) return;
    palEl.hidden = true;
  }

  $$("#open-search").forEach(function (btn) {
    btn.addEventListener("click", openPalette);
  });
  if (palClose) palClose.addEventListener("click", closePalette);
  if (palEl) {
    palEl.addEventListener("click", function (e) { if (e.target === palEl) closePalette(); });
    palIn.addEventListener("input", function () { palIdx = 0; renderPalette(); });
    palIn.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); closePalette(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (palMatches.length) { palIdx = (palIdx + 1) % palMatches.length; renderPalette(); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (palMatches.length) { palIdx = (palIdx - 1 + palMatches.length) % palMatches.length; renderPalette(); } }
      else if (e.key === "Enter" && palMatches[palIdx]) { e.preventDefault(); runPaletteItem(palMatches[palIdx].item); }
    });
  }

  addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      palEl && !palEl.hidden ? closePalette() : openPalette();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (palEl && !palEl.hidden) return;
    var t = e.target;
    var inField = t && t.closest && t.closest("#stage,input,textarea,select");
    if (e.key === "/" && !inField) {
      e.preventDefault();
      openPalette();
    }
  });

  /* ---------- HOME DESK & EDITORIAL OS SYSTEMS (Only on /) ---------- */
  if (!roomStage) return;

  /* 1. Mutually-Exclusive Slide-Over Editorial Drawers */
  var drawerBackdrop = $("#drawer-backdrop");
  var drawers = $$("[data-drawer]");
  var activeDrawer = null;

  function setActiveDrawer(next) {
    activeDrawer = next || null;
    setProjectsOpen(false);
    drawers.forEach(function (el) {
      el.hidden = el.dataset.drawer !== activeDrawer;
    });
    if (drawerBackdrop) drawerBackdrop.hidden = !activeDrawer;
    if (activeDrawer) {
      var targetDrawer = $('[data-drawer="' + activeDrawer + '"]');
      var closeBtn = targetDrawer && $("[data-close-drawer]", targetDrawer);
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
    scheduleParallax();
  }

  function openDrawer(name) {
    if (!name) return;
    setActiveDrawer(name);
  }
  function closeDrawer() {
    if (!activeDrawer) return;
    setActiveDrawer(null);
  }
  homeDrawerOpener = openDrawer;

  if (drawerBackdrop) drawerBackdrop.addEventListener("click", closeDrawer);
  $$("[data-close-drawer]").forEach(function (btn) {
    btn.addEventListener("click", closeDrawer);
  });
  document.addEventListener("click", function (e) {
    var trigger = e.target.closest && e.target.closest("[data-open-drawer]");
    if (!trigger) return;
    if (trigger.tagName === "A" && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
    e.preventDefault();
    var target = trigger.dataset.openDrawer;
    if (target === "notes") showNotesIndex();
    openDrawer(target);
  });

  /* 2. Inline Field Notebook Markdown Reader inside Notes Drawer */
  var drawerNotesIndex = $("#drawer-notes-index");
  var drawerNoteReader = $("#drawer-note-reader");
  var readerTitle = $("#reader-title");
  var readerMeta = $("#reader-meta");
  var readerDemoSlot = $("#reader-demo-slot");
  var readerProse = $("#reader-prose");
  var readerFullLink = $("#reader-full-link");
  var readerBackBtn = $("#reader-back-btn");

  function showNotesIndex() {
    if (drawerNotesIndex) drawerNotesIndex.hidden = false;
    if (drawerNoteReader) drawerNoteReader.hidden = true;
  }
  if (readerBackBtn) readerBackBtn.addEventListener("click", showNotesIndex);

  function openNoteInDrawer(slug) {
    if (!slug || !drawerNoteReader) return;
    openDrawer("notes");
    if (drawerNotesIndex) drawerNotesIndex.hidden = true;
    drawerNoteReader.hidden = false;
    if (readerTitle) readerTitle.textContent = "loading note…";
    if (readerMeta) readerMeta.textContent = "";
    if (readerDemoSlot) readerDemoSlot.innerHTML = "";
    if (readerProse) readerProse.innerHTML = '<p class="loading">fetching markdown note…</p>';
    if (readerFullLink) readerFullLink.href = "/notes/" + encodeURIComponent(slug);

    fetch("/api/notes/" + encodeURIComponent(slug))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (n) {
        if (!n) {
          if (readerTitle) readerTitle.textContent = "note not found";
          if (readerProse) readerProse.innerHTML = "<p>Could not load that entry.</p>";
          return;
        }
        if (readerTitle) readerTitle.textContent = n.title;
        var tagStr = n.tags && n.tags.length ? " · " + n.tags.join(" · ") : "";
        if (readerMeta) readerMeta.textContent = n.dateFull + " · " + n.readMin + " min read" + tagStr;
        if (readerDemoSlot) {
          if (n.demo) {
            readerDemoSlot.innerHTML =
              '<div class="note-demo-bar"><span>companion demo · ' +
              escHtml(n.demoLabel || n.demo) +
              '</span><button type="button" class="btn-primary" data-launch-demo="' +
              escHtml(n.demo) +
              '" data-demo-slug="' +
              escHtml(n.demoSlug || "") +
              '">run demo ▸</button></div>';
          } else {
            readerDemoSlot.innerHTML = "";
          }
        }
        if (readerProse) {
          readerProse.innerHTML = n.html;
          enhanceCodeBlocks(drawerNoteReader);
        }
        var body = $("#drawer-notes .drawer-body");
        if (body) body.scrollTop = 0;
      })
      .catch(function () {
        if (readerProse) readerProse.innerHTML = "<p>Could not load note right now.</p>";
      });
  }
  homeNoteRunner = openNoteInDrawer;

  document.addEventListener("click", function (e) {
    var lnk = e.target.closest && e.target.closest("[data-read-note]");
    if (!lnk) return;
    if (lnk.tagName === "A" && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
    e.preventDefault();
    openNoteInDrawer(lnk.dataset.readNote);
  });

  /* 3. Classic-OS Monitor Switcher (Tabs + Prev/Next Arrows + 01 / 04 Index) */
  var monTabs = $$("[data-monitor-tab]");
  var monSlides = $$("[data-monitor-slide]");
  var monIndexEl = $("#mon-index");
  var monPrev = $("#mon-prev");
  var monNext = $("#mon-next");
  var monActiveIdx = 0;

  function setMonitorIndex(nextIdx) {
    var total = monSlides.length;
    if (!total) return;
    monActiveIdx = window.StudioMath && window.StudioMath.cycleIndex
      ? window.StudioMath.cycleIndex(nextIdx, 0, total)
      : ((nextIdx % total) + total) % total;
    var activeSlug = monSlides[monActiveIdx].dataset.monitorSlide;
    monTabs.forEach(function (t) {
      var on = t.dataset.monitorTab === activeSlug;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-pressed", String(on));
    });
    monSlides.forEach(function (slide, idx) {
      var on = idx === monActiveIdx;
      slide.hidden = !on;
      slide.classList.toggle("is-active", on);
    });
    if (monIndexEl) {
      monIndexEl.textContent =
        String(monActiveIdx + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0");
    }
  }

  monTabs.forEach(function (tab, idx) {
    tab.addEventListener("click", function () { setMonitorIndex(idx); });
  });
  if (monPrev) {
    monPrev.addEventListener("click", function () {
      var next = window.StudioMath && window.StudioMath.cycleIndex
        ? window.StudioMath.cycleIndex(monActiveIdx, -1, monSlides.length)
        : (monActiveIdx - 1 + monSlides.length) % monSlides.length;
      setMonitorIndex(next);
    });
  }
  if (monNext) {
    monNext.addEventListener("click", function () {
      var next = window.StudioMath && window.StudioMath.cycleIndex
        ? window.StudioMath.cycleIndex(monActiveIdx, 1, monSlides.length)
        : (monActiveIdx + 1) % monSlides.length;
      setMonitorIndex(next);
    });
  }

  /* 4. Interactive Demo Workbench Modal (5 Lazy-Loaded Instruments) */
  var demoModal = $("#demo-modal");
  var demoModalTitle = $("#demo-modal-title");
  var demoModalLinks = $("#demo-modal-links");
  var demoModalClose = $("#demo-modal-close");
  var stage = $("#stage");
  var stopDemo = null, activeDemoName = null;

  function closeDemo() {
    if (stopDemo) stopDemo();
    stopDemo = activeDemoName = null;
    if (stage) stage.innerHTML = "";
    if (demoModal) demoModal.hidden = true;
    scheduleParallax();
  }

  function openDemo(name, slug) {
    if (!demoModal || !stage || !name) return;
    closeDemo();
    activeDemoName = name;
    var card = slug ? $('.proj-card[data-slug="' + slug + '"]') : null;
    var titleText = card ? ($(".card-title", card).textContent || name) : name;
    if (demoModalTitle) demoModalTitle.textContent = titleText.toLowerCase() + " · interactive demo";
    if (demoModalLinks) {
      demoModalLinks.innerHTML = "";
      if (card) {
        $$(".card-actions a", card).slice(0, 2).forEach(function (a) {
          var lnk = document.createElement("a");
          lnk.href = a.href;
          lnk.textContent = a.textContent;
          if (/^https?:/.test(a.href)) { lnk.target = "_blank"; lnk.rel = "noopener"; }
          demoModalLinks.appendChild(lnk);
        });
      }
    }
    demoModal.hidden = false;
    stage.innerHTML = '<p class="loading">loading interactive demo…</p>';
    scheduleParallax();

    var reqs = [loadScript("/demos.js?v=" + ASSET_V)];
    if (name === "agentp") reqs.unshift(loadScript("/tiny-lm.js?v=" + ASSET_V));

    Promise.all(reqs).then(function () {
      if (activeDemoName !== name || !window.Demos || !window.Demos[name]) return;
      stage.innerHTML = "";
      stopDemo = window.Demos[name](stage, { blip: function () {}, still: still });
      var focusEl = $("input,button,canvas", stage) || demoModalClose;
      if (focusEl) focusEl.focus({ preventScroll: true });
    }).catch(function () {
      stage.innerHTML = '<p class="loading">could not load demo.</p>';
    });
  }

  if (demoModalClose) demoModalClose.addEventListener("click", closeDemo);
  if (demoModal) demoModal.addEventListener("click", function (e) { if (e.target === demoModal) closeDemo(); });
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-launch-demo]");
    if (!btn) return;
    openDemo(btn.dataset.launchDemo, btn.dataset.demoSlug || "");
  });

  /* 5. Projects Drawer Filters & Deep Jump */
  var cards = $$(".proj-card");
  var filterTabs = $$(".filter-bar [data-filter]");
  var liveLabel = $('[data-group-label="live"]');
  var otherLabel = $('[data-group-label="other"]');

  function applyFilter(kind) {
    filterTabs.forEach(function (tab) {
      var on = tab.dataset.filter === kind;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-pressed", String(on));
    });
    var liveVis = 0, otherVis = 0;
    cards.forEach(function (c) {
      var show =
        kind === "all" ||
        (kind === "live" && c.dataset.live === "1") ||
        (kind === "interactive" && !!c.dataset.demo) ||
        c.dataset.category === kind;
      c.hidden = !show;
      if (show) {
        if (c.dataset.live === "1") liveVis++;
        else otherVis++;
      }
    });
    if (liveLabel) liveLabel.hidden = liveVis === 0;
    if (otherLabel) otherLabel.hidden = otherVis === 0;
  }
  filterTabs.forEach(function (tab) {
    tab.addEventListener("click", function () { applyFilter(tab.dataset.filter); });
  });

  function jumpToProject(slug, wantDemo) {
    var norm = slug === "agentp" ? "agent-p" : slug;
    var c = $('.proj-card[data-slug="' + norm + '"]');
    if (!c) return false;
    setProjectsOpen(false);
    openDrawer("projects");
    if (c.hidden) applyFilter("all");
    var det = $(".card-more", c);
    if (det) det.open = true;
    requestAnimationFrame(function () {
      c.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    });
    if (wantDemo && c.dataset.demo) openDemo(c.dataset.demo, norm);
    return true;
  }
  homeProjectRunner = jumpToProject;

  $$("[data-project-jump]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      jumpToProject(a.dataset.projectJump, false);
    });
  });

  /* 6. Live Editorial GitHub Contribution Heatmap */
  var ghGrid = $("#gh-grid"), ghTotal = $("#gh-total");
  var lastGhData = null;
  var baseGhStatText = "github.com/Thundercok";

  function renderGitHubMap(data) {
    lastGhData = data;
    if (!ghGrid || !data || !Array.isArray(data.days) || !data.days.length) {
      baseGhStatText = "github.com/Thundercok";
      if (ghTotal) ghTotal.textContent = baseGhStatText;
      return;
    }
    var maxDays = window.innerWidth <= 560 ? 182 : 364;
    var days = data.days.slice(-maxDays);
    var frag = document.createDocumentFragment();
    days.forEach(function (d) {
      var cell = document.createElement("span");
      cell.className = "gh-day l" + d.level;
      cell.dataset.date = d.date;
      cell.dataset.level = String(d.level);
      cell.title = d.date;
      frag.appendChild(cell);
    });
    ghGrid.innerHTML = "";
    ghGrid.appendChild(frag);
    if (typeof data.total === "number") {
      baseGhStatText =
        data.total.toLocaleString("en-US") +
        (data.source === "github-contributions" ? " contributions · last year" : " recent events");
    }
    if (ghTotal) ghTotal.textContent = baseGhStatText;
  }

  if (ghGrid) {
    ghGrid.addEventListener("pointerover", function (e) {
      var cell = e.target.closest && e.target.closest(".gh-day");
      if (!cell || !ghTotal) return;
      var lvl = Number(cell.dataset.level || 0);
      var lbl = ["quiet", "light", "steady", "active", "heavy"][lvl] || "activity";
      ghTotal.textContent = cell.dataset.date + " · " + lbl;
    });
    ghGrid.addEventListener("pointerleave", function () {
      if (ghTotal) ghTotal.textContent = baseGhStatText;
    });
    var loadedFromCache = false;
    try {
      var cached = JSON.parse(localStorage.getItem("gh-contrib-v1") || "null");
      if (cached && Date.now() - cached.t < 18e5 && cached.d && cached.d.days && cached.d.days.length) {
        renderGitHubMap(cached.d);
        loadedFromCache = true;
      }
    } catch (e) {}
    if (!loadedFromCache) {
      fetch("/api/github-activity")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.days && d.days.length) {
            try { localStorage.setItem("gh-contrib-v1", JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
          }
          renderGitHubMap(d);
        })
        .catch(function () { renderGitHubMap(null); });
    }
    var lastNarrow = window.innerWidth <= 560;
    window.addEventListener("resize", function () {
      var nowNarrow = window.innerWidth <= 560;
      if (nowNarrow !== lastNarrow && lastGhData) {
        lastNarrow = nowNarrow;
        renderGitHubMap(lastGhData);
      }
    });
  }

  /* 7. Detached Utility Dock Live Clock (Tabular Numerals, Zero Jitter) */
  var clockFull = $("#desk-clock-full");
  var clockDate = $("#desk-clock-date");
  function tickClock() {
    if (!clockFull) return;
    var fmt = window.StudioMath && window.StudioMath.formatDeskClock
      ? window.StudioMath.formatDeskClock(new Date())
      : { hhmmss: "00:00:00", dateLabel: "local" };
    clockFull.textContent = fmt.hhmmss || (fmt.hhmm + ":" + fmt.secs);
    if (clockDate) clockDate.textContent = fmt.dateLabel;
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* 8. Multi-Plane CSS 3D Room Parallax Engine (Compositor-Only, Self-Settling) */
  var pointerNx = 0, pointerNy = 0;
  var pState = window.StudioMath && window.StudioMath.computeRoomParallax
    ? window.StudioMath.computeRoomParallax(0, 0, { viewportW: window.innerWidth })
    : { px: 0, py: 0, rx: 0, ry: 0, wallX: 0, wallY: 0, pinnedX: 0, pinnedY: 0, deskX: 0, deskY: 0, propsX: 0, propsY: 0 };
  var pRaf = 0, pLastT = 0;

  function applyParallaxVars() {
    roomStage.style.setProperty("--wall-x", pState.wallX.toFixed(2) + "px");
    roomStage.style.setProperty("--wall-y", pState.wallY.toFixed(2) + "px");
    roomStage.style.setProperty("--pinned-x", pState.pinnedX.toFixed(2) + "px");
    roomStage.style.setProperty("--pinned-y", pState.pinnedY.toFixed(2) + "px");
    roomStage.style.setProperty("--desk-x", pState.deskX.toFixed(2) + "px");
    roomStage.style.setProperty("--desk-y", pState.deskY.toFixed(2) + "px");
    roomStage.style.setProperty("--props-x", pState.propsX.toFixed(2) + "px");
    roomStage.style.setProperty("--props-y", pState.propsY.toFixed(2) + "px");
    roomStage.style.setProperty("--room-rx", pState.rx.toFixed(3) + "deg");
    roomStage.style.setProperty("--room-ry", pState.ry.toFixed(3) + "deg");
    applyLampVars(pState.px, pState.py);
  }

  function stepParallax(now) {
    pRaf = 0;
    var dt = pLastT ? Math.min(0.05, (now - pLastT) / 1000) : 1 / 60;
    pLastT = now;
    var overlayOpen = !!activeDrawer || !!activeDemoName || (palEl && !palEl.hidden);
    var target = window.StudioMath && window.StudioMath.computeRoomParallax
      ? window.StudioMath.computeRoomParallax(pointerNx, pointerNy, {
          viewportW: window.innerWidth,
          reducedMotion: still,
          overlayOpen: overlayOpen,
        })
      : pState;
    var moving = window.StudioMath && window.StudioMath.dampRoomParallax
      ? window.StudioMath.dampRoomParallax(pState, target, dt, still)
      : false;
    applyParallaxVars();
    if (moving) {
      pRaf = requestAnimationFrame(stepParallax);
    } else {
      pLastT = 0;
    }
  }

  function scheduleParallax() {
    if (!pRaf) {
      pLastT = 0;
      pRaf = requestAnimationFrame(stepParallax);
    }
  }

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    var vw = window.innerWidth || 1440;
    var vh = window.innerHeight || 900;
    pointerNx = (e.clientX / vw) * 2 - 1;
    pointerNy = (e.clientY / vh) * 2 - 1;
    scheduleParallax();
  }, { passive: true });

  document.addEventListener("pointerleave", function () {
    pointerNx = 0;
    pointerNy = 0;
    scheduleParallax();
  });

  /* 9. Global Room Shortcuts & Hash Deep Links */
  addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (palEl && !palEl.hidden) return;
    var t = e.target;
    var inField = t && t.closest && t.closest("#stage,input,textarea,select");
    if (e.key === "Escape") {
      if (activeDemoName) { closeDemo(); return; }
      if (activeDrawer) { closeDrawer(); return; }
      return;
    }
    if (inField || activeDemoName) return;
    if (e.key === "l" || e.key === "L") {
      setMood(MOOD_ORDER[(MOOD_ORDER.indexOf(getMood()) + 1) % MOOD_ORDER.length]);
    }
  });

  function applyHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    if (!raw) return;
    if (raw === "projects") { openDrawer("projects"); return; }
    if (raw === "notes" || raw === "notes-recent") { showNotesIndex(); openDrawer("notes"); return; }
    if (raw === "about") { openDrawer("about"); return; }
    var parts = raw.split(":");
    var slug = parts[0] === "agentp" ? "agent-p" : parts[0];
    if (parts[1] === "demo") {
      var demoMap = { "agent-p": "agentp", tempotec: "eq", vrptw: "vrptw", reasoning: "reasoning", archetype: "iching" };
      openDemo(demoMap[slug] || slug, slug);
      return;
    }
    jumpToProject(slug, false);
  }
  applyHash();
  addEventListener("hashchange", applyHash);
})();
