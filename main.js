/* Client controller for Huy Huỳnh's Handcrafted Editorial OS Portfolio:
   - Preserves the full-bleed animated WebGL2 trippy watercolor backdrop (ink.js)
     across Day / Dusk / Night moods and 4 live shader presets (wash / silk / surge / calm).
   - Drives 9-project monitor carousel (tabs/pips + prev/next arrows + Left/Right keyboard),
     4 tiny Classic Mac desktop icons (lights, surprise dice, projects folder, notes.txt)
     with cheeky hover quips and direct product launches,
     global detached Utility Dock (mood | ink | date | tabular clock | / search) on EVERY page,
     slide-over drawers, live GitHub heatmap, and local Int8 / semantic search. */
(function () {
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var ASSET_V = "21";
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

  /* ---------- Global Detached Utility Dock Live Clock (Runs on EVERY Page) ---------- */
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

  /* ---------- 3-Mood Watercolor & Ambient Lighting System (Day / Dusk / Night) ---------- */
  var MOOD_ORDER = ["day", "dusk", "night"];
  var MOOD_COLORS = { day: "#fbf9f5", dusk: "#fbf9f5", night: "#191918" };
  var MOOD_QUIPS = {
    day: "blindingly productive",
    dusk: "golden hour procrastination",
    night: "2am commit energy",
  };
  var metaTheme = $('meta[name="theme-color"]');
  var roomStage = $("#content.room-stage");
  var propLampState = $("#prop-lamp-state");
  var dockMoodBtn = $("#dock-mood");
  var lightsQuip = $("#lights-quip");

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
    if (dockMoodBtn) {
      dockMoodBtn.textContent = mood;
      dockMoodBtn.setAttribute("aria-label", "Lighting mood: " + mood + ". Click to cycle.");
    }
    if (lightsQuip) lightsQuip.textContent = MOOD_QUIPS[mood] || MOOD_QUIPS.day;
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

  function cycleMoodAction() {
    var cur = getMood();
    var next = window.StudioMath && window.StudioMath.nextMood
      ? window.StudioMath.nextMood(cur)
      : MOOD_ORDER[(MOOD_ORDER.indexOf(cur) + 1) % MOOD_ORDER.length];
    setMood(next);
  }
  $$("[data-theme-toggle]").forEach(function (btn) {
    btn.addEventListener("click", cycleMoodAction);
  });

  /* ---------- Projects Dropdown Menu (Live Websites First) ---------- */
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
  var noteTagBtns = [];
  var selectNoteTagByIndex = null;
  if (notesListEl) {
    var noteRows = $$("li", notesListEl);
    noteTagBtns = $$("[data-note-tag]");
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

    selectNoteTagByIndex = function (idx) {
      if (!noteTagBtns.length) return;
      var wrapped = ((idx % noteTagBtns.length) + noteTagBtns.length) % noteTagBtns.length;
      var target = noteTagBtns[wrapped];
      activeNoteTag = target.dataset.noteTag;
      noteTagBtns.forEach(function (o, i) {
        var on = i === wrapped;
        o.classList.toggle("is-active", on);
        o.setAttribute("aria-pressed", String(on));
      });
      filterNotesList();
    };

    noteTagBtns.forEach(function (b, idx) {
      b.addEventListener("click", function () { selectNoteTagByIndex(idx); });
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
      if (homeProjectRunner(it.slug)) return;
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

  /* ---------- Global Keyboard Shortcuts (All Pages) ---------- */
  addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      palEl && !palEl.hidden ? closePalette() : openPalette();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (palEl && !palEl.hidden) return;
    var t = e.target;
    var inField = t && t.closest && t.closest("input,textarea,select,[contenteditable='true']");
    if (inField) return;

    if (e.key === "/") {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === "l" || e.key === "L") {
      cycleMoodAction();
      return;
    }

    /* Secondary page arrow shortcuts (/notes/:slug prev/next + /notes topic filter cycle) */
    if (!roomStage) {
      if (e.key === "ArrowLeft") {
        var prevLink = $("[data-nav-prev]");
        if (prevLink && prevLink.href) {
          e.preventDefault();
          location.href = prevLink.href;
          return;
        }
        if (selectNoteTagByIndex && noteTagBtns.length) {
          var curIdx = noteTagBtns.findIndex(function (b) { return b.classList.contains("is-active"); });
          e.preventDefault();
          selectNoteTagByIndex((curIdx < 0 ? 0 : curIdx) - 1);
        }
      } else if (e.key === "ArrowRight") {
        var nextLink = $("[data-nav-next]");
        if (nextLink && nextLink.href) {
          e.preventDefault();
          location.href = nextLink.href;
          return;
        }
        if (selectNoteTagByIndex && noteTagBtns.length) {
          var curIdx2 = noteTagBtns.findIndex(function (b) { return b.classList.contains("is-active"); });
          e.preventDefault();
          selectNoteTagByIndex((curIdx2 < 0 ? 0 : curIdx2) + 1);
        }
      }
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

  /* 2. Inline Notes.txt Markdown Reader inside Notes Drawer */
  var drawerNotesIndex = $("#drawer-notes-index");
  var drawerNoteReader = $("#drawer-note-reader");
  var readerTitle = $("#reader-title");
  var readerMeta = $("#reader-meta");
  var readerProjectSlot = $("#reader-project-slot");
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
    if (readerProjectSlot) readerProjectSlot.innerHTML = "";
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
        if (readerProjectSlot) {
          if (n.project && n.project.url) {
            readerProjectSlot.innerHTML =
              '<div class="note-demo-bar"><span>companion project · ' +
              escHtml(n.project.title.toLowerCase()) +
              '</span><a class="btn-primary has-quip" href="' +
              escHtml(n.project.url) +
              '" target="_blank" rel="noopener" data-quip="' +
              escHtml(n.project.quip || "") +
              '">' +
              escHtml(n.project.label) +
              "</a></div>";
          } else {
            readerProjectSlot.innerHTML = "";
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

  /* 3. Classic-OS 9-Project Monitor Carousel (Pips + Prev/Next Arrows + Keyboard) */
  var monPips = $$("[data-monitor-tab]");
  var monSlides = $$("[data-monitor-slide]");
  var monIndexEl = $("#mon-index");
  var monPrev = $("#mon-prev");
  var monNext = $("#mon-next");
  var monScreen = $("#desk-monitor-screen");
  var monActiveIdx = 0;

  function setMonitorIndex(nextIdx, animate) {
    var total = monSlides.length;
    if (!total) return;
    monActiveIdx = window.StudioMath && window.StudioMath.cycleIndex
      ? window.StudioMath.cycleIndex(nextIdx, 0, total)
      : ((nextIdx % total) + total) % total;
    var activeSlug = monSlides[monActiveIdx].dataset.monitorSlide;
    monPips.forEach(function (pip) {
      var on = pip.dataset.monitorTab === activeSlug;
      pip.classList.toggle("is-active", on);
      pip.setAttribute("aria-pressed", String(on));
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
    if (animate && monScreen && !still) {
      monScreen.classList.remove("is-flipping");
      void monScreen.offsetWidth;
      monScreen.classList.add("is-flipping");
    }
  }

  function stepMonitor(delta) {
    var next = window.StudioMath && window.StudioMath.cycleIndex
      ? window.StudioMath.cycleIndex(monActiveIdx, delta, monSlides.length)
      : (monActiveIdx + delta + monSlides.length) % monSlides.length;
    setMonitorIndex(next, true);
  }

  monPips.forEach(function (pip, idx) {
    pip.addEventListener("click", function () { setMonitorIndex(idx, true); });
  });
  if (monPrev) monPrev.addEventListener("click", function () { stepMonitor(-1); });
  if (monNext) monNext.addEventListener("click", function () { stepMonitor(1); });

  /* Focus strip quick jumps directly on the monitor */
  $$("[data-monitor-jump]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var slug = btn.dataset.monitorJump;
      var idx = monSlides.findIndex(function (s) { return s.dataset.monitorSlide === slug; });
      if (idx >= 0) setMonitorIndex(idx, true);
    });
  });

  /* 4. Surprise Dice Classic Mac Icon (Tumble + Random Project Jump + Direct Launch Bubble) */
  var diceBtn = $("#surprise-dice");
  var diceSlot = $("#dice-slot");
  var diceQuipText = $("#dice-quip-text");
  var diceQuipLink = $("#dice-quip-link");
  var diceFace = 5;
  var dicePinTimer = null;
  var diceRollTimer = null;
  var DICE_INTROS = [
    "fate rolled",
    "no refunds:",
    "dice picked",
    "try this one:",
    "random drop:",
    "certified side quest:",
  ];

  function rollSurpriseDice() {
    if (!diceBtn || !monSlides.length) return;
    var nextIdx = window.StudioMath && window.StudioMath.pickRandomIndex
      ? window.StudioMath.pickRandomIndex(monActiveIdx, monSlides.length)
      : (monActiveIdx + 1) % monSlides.length;

    /* Pick a new die face 1..6 */
    var nextFace = 1 + ((diceFace + Math.floor(Math.random() * 5)) % 6);
    diceFace = nextFace;
    diceBtn.dataset.face = String(diceFace);

    if (!still) {
      diceBtn.classList.remove("is-rolling");
      void diceBtn.offsetWidth;
      diceBtn.classList.add("is-rolling");
      clearTimeout(diceRollTimer);
      diceRollTimer = setTimeout(function () { diceBtn.classList.remove("is-rolling"); }, 380);
    }

    setMonitorIndex(nextIdx, true);

    var slide = monSlides[nextIdx];
    if (slide && diceQuipText && diceQuipLink) {
      var rawTitle = (slide.dataset.title || "").toLowerCase();
      var shortTitle = rawTitle.length > 26 && rawTitle.indexOf(" — ") > 0
        ? rawTitle.split(" — ")[0]
        : rawTitle;
      var url = slide.dataset.url || "#";
      var intro = DICE_INTROS[(diceFace - 1) % DICE_INTROS.length];
      diceQuipText.textContent = intro + " " + shortTitle;
      diceQuipLink.href = url;
      diceQuipLink.hidden = false;
      if (diceSlot) {
        diceSlot.classList.add("is-pinned");
        clearTimeout(dicePinTimer);
        dicePinTimer = setTimeout(function () {
          diceSlot.classList.remove("is-pinned");
        }, 6500);
      }
    }
  }
  if (diceBtn) diceBtn.addEventListener("click", rollSurpriseDice);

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

  function jumpToProject(slug) {
    var norm = slug === "agentp" ? "agent-p" : slug;
    var slideIdx = monSlides.findIndex(function (s) { return s.dataset.monitorSlide === norm; });
    if (slideIdx >= 0) setMonitorIndex(slideIdx, true);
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
    return true;
  }
  homeProjectRunner = jumpToProject;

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
    var maxDays = window.innerWidth <= 560 ? 182 : 252;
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
        (data.source === "github-contributions" ? " · last year" : " recent events");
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

  /* 7. Multi-Plane CSS 3D Room Parallax Engine (Compositor-Only, Self-Settling) */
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
    var overlayOpen = !!activeDrawer || (palEl && !palEl.hidden);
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
    if (e.pointerType === "touch" || window.innerWidth <= 1040) return;
    var vw = window.innerWidth || 1440;
    var vh = window.innerHeight || 900;
    pointerNx = (e.clientX / vw) * 2 - 1;
    pointerNy = (e.clientY / vh) * 2 - 1;
    scheduleParallax();
  }, { passive: true });

  window.addEventListener("resize", function () {
    pointerNx = 0;
    pointerNy = 0;
    scheduleParallax();
  });

  document.addEventListener("pointerleave", function () {
    pointerNx = 0;
    pointerNy = 0;
    scheduleParallax();
  });

  /* 8. Home Keyboard Shortcuts (Escape, Left/Right Monitor Arrows, 'r' Surprise Dice) */
  addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (palEl && !palEl.hidden) return;
    var t = e.target;
    var inField = t && t.closest && t.closest("input,textarea,select,[contenteditable='true']");
    if (e.key === "Escape") {
      if (activeDrawer) { closeDrawer(); return; }
      if (diceSlot) diceSlot.classList.remove("is-pinned");
      return;
    }
    if (inField || activeDrawer) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepMonitor(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepMonitor(1);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      rollSurpriseDice();
    }
  });

  function applyHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    if (!raw) return;
    if (raw === "projects") { openDrawer("projects"); return; }
    if (raw === "notes" || raw === "notes-recent") { showNotesIndex(); openDrawer("notes"); return; }
    if (raw === "about") { openDrawer("about"); return; }
    var slug = raw.split(":")[0];
    if (slug === "agentp") slug = "agent-p";
    jumpToProject(slug);
  }
  applyHash();
  addEventListener("hashchange", applyHash);
})();
