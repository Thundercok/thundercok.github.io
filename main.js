/* Client controller for Huy Huỳnh's Archival Editorial Portfolio:
   - Preserves the full-bleed animated WebGL2 watercolor backdrop (ink.js)
     across Day / Dusk / Night moods and 4 live presets (wash / silk / surge / calm).
   - Drives the captured Top Bar projects dropdown and Floating Utility Dock
     (mood | ink preset | date | tabular clock | / search) on EVERY page.
   - Powers archive filtering, Architecture Dossier Modal (prev/next/Esc/BibTeX),
     notes topic & text filter, live GitHub contribution heatmap, and local Int8 search. */
(function () {
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var ASSET_V = "32";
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

  /* ---------- Floating Utility Dock Live Tabular Clock (All Pages) ---------- */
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

  /* ---------- 3-Mood Watercolor & Surface System (Day / Dusk / Night) ---------- */
  var MOOD_ORDER = ["day", "dusk", "night"];
  var MOOD_COLORS = { day: "#fbf9f5", dusk: "#fbf9f5", night: "#191918" };
  var metaTheme = $('meta[name="theme-color"]');
  var dockMoodBtn = $("#dock-mood");

  function getMood() {
    var m = root.dataset.theme;
    return m === "dusk" || m === "night" ? m : "day";
  }

  function syncThemeUI() {
    var mood = getMood();
    var isNight = mood === "night";
    if (metaTheme) metaTheme.content = MOOD_COLORS[mood] || "#fbf9f5";
    $$("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(mood !== "day"));
    });
    if (dockMoodBtn) {
      dockMoodBtn.textContent = mood;
      dockMoodBtn.setAttribute("aria-label", "Lighting mood: " + mood + ". Click to cycle.");
    }
    if (window.__inkControl && window.__inkControl.setMood) window.__inkControl.setMood(mood);
    else if (window.__inkControl && window.__inkControl.setTheme) window.__inkControl.setTheme(isNight);
  }

  function setMood(mood) {
    if (MOOD_ORDER.indexOf(mood) < 0) mood = "day";
    root.classList.add("theme-switching");
    root.dataset.theme = mood;
    void root.offsetWidth;
    try { localStorage.setItem("theme", mood); } catch (e) {}
    syncThemeUI();
    document.dispatchEvent(new CustomEvent("themechange", { detail: { mood: mood } }));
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

  /* ---------- Top Bar Projects Dropdown Menu ---------- */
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

  /* ---------- Architecture Dossier Modal (Homepage) ---------- */
  var dossierModal = $("#dossier-modal");
  var dossierPanes = $$("[data-dossier-pane]");
  var dossierCounter = $("#dossier-counter");
  var dossierPrev = $("#dossier-prev");
  var dossierNext = $("#dossier-next");
  var dossierClose = $("#dossier-close");
  var dossierIdx = 0;

  function showDossierByIndex(idx) {
    if (!dossierModal || !dossierPanes.length) return;
    var total = dossierPanes.length;
    dossierIdx = window.StudioMath && window.StudioMath.cycleIndex
      ? window.StudioMath.cycleIndex(idx, 0, total)
      : ((idx % total) + total) % total;
    dossierPanes.forEach(function (pane, i) {
      pane.hidden = i !== dossierIdx;
    });
    if (dossierCounter) {
      dossierCounter.textContent = dossierPanes[dossierIdx].dataset.dossierCounter ||
        (String(dossierIdx + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0"));
    }
    var body = $(".dossier-body", dossierModal);
    if (body) body.scrollTop = 0;
  }

  function openDossier(slugOrIdx) {
    if (!dossierModal || !dossierPanes.length) return false;
    var idx = 0;
    if (typeof slugOrIdx === "number") {
      idx = slugOrIdx;
    } else {
      var norm = slugOrIdx === "agentp" ? "agent-p" : slugOrIdx;
      idx = dossierPanes.findIndex(function (p) { return p.dataset.dossierPane === norm; });
      if (idx < 0) return false;
    }
    setProjectsOpen(false);
    dossierModal.hidden = false;
    showDossierByIndex(idx);
    if (dossierClose) dossierClose.focus({ preventScroll: true });
    return true;
  }

  function closeDossier() {
    if (!dossierModal || dossierModal.hidden) return;
    dossierModal.hidden = true;
  }

  if (dossierModal) {
    dossierModal.addEventListener("click", function (e) {
      if (e.target === dossierModal) closeDossier();
    });
    if (dossierClose) dossierClose.addEventListener("click", closeDossier);
    if (dossierPrev) dossierPrev.addEventListener("click", function () { showDossierByIndex(dossierIdx - 1); });
    if (dossierNext) dossierNext.addEventListener("click", function () { showDossierByIndex(dossierIdx + 1); });
  }

  document.addEventListener("click", function (e) {
    var trigger = e.target.closest && e.target.closest("[data-open-dossier]");
    if (!trigger) return;
    openDossier(trigger.dataset.openDossier);
  });

  var randomDossierBtn = $("#random-dossier-btn");
  if (randomDossierBtn && dossierPanes.length) {
    randomDossierBtn.addEventListener("click", function () {
      var nextIdx = window.StudioMath && window.StudioMath.pickRandomIndex
        ? window.StudioMath.pickRandomIndex(dossierIdx, dossierPanes.length)
        : (dossierIdx + 1) % dossierPanes.length;
      openDossier(nextIdx);
    });
  }

  /* ---------- Project Archive Filter Tabs & Hero Focus Jumps ---------- */
  var archiveListEl = $("#archive-list");
  var archiveRows = $$(".archive-row");
  var filterTabs = $$(".filter-bar [data-filter]");
  var archiveEmpty = $("#archive-empty");

  function syncUrlParam(key, val, defaultVal) {
    if (!window.history || !window.history.replaceState) return;
    try {
      var u = new URL(location.href);
      if (!val || val === defaultVal) u.searchParams.delete(key);
      else u.searchParams.set(key, val);
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function pulseList(el) {
    if (!el || still) return;
    el.classList.remove("is-switching");
    void el.offsetWidth;
    el.classList.add("is-switching");
  }

  function applyProjectFilter(kind, skipUrl) {
    if (!archiveRows.length) return;
    var valid = ["all", "live", "systems", "research"].indexOf(kind) >= 0 ? kind : "all";
    filterTabs.forEach(function (tab) {
      var on = tab.dataset.filter === valid;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-pressed", String(on));
    });
    var visible = 0;
    archiveRows.forEach(function (row) {
      var show =
        valid === "all" ||
        (valid === "live" && row.dataset.live === "1") ||
        row.dataset.category === valid;
      row.hidden = !show;
      if (show) visible++;
    });
    if (archiveEmpty) archiveEmpty.hidden = visible > 0;
    pulseList(archiveListEl);
    if (!skipUrl) syncUrlParam("filter", valid, "all");
  }

  filterTabs.forEach(function (tab) {
    tab.addEventListener("click", function () { applyProjectFilter(tab.dataset.filter); });
  });

  if (archiveRows.length) {
    try {
      var initFilter = new URLSearchParams(location.search).get("filter");
      if (initFilter && initFilter !== "all") applyProjectFilter(initFilter, true);
    } catch (e) {}
  }

  $$("[data-focus-filter]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var kind = btn.dataset.focusFilter;
      applyProjectFilter(kind);
      var target = $("#archive");
      if (target) target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    });
  });

  /* ---------- Notes Tag & Search Filter (Homepage + /notes) ---------- */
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

  /* ---------- Full-Year GitHub Commit Art Calendar (Sunday-Aligned 53 Weeks) ---------- */
  var ghGrid = $("#gh-grid");
  var ghMonths = $("#gh-months");
  var ghTotal = $("#gh-total");
  var ghCaption = $("#gh-art-caption");
  var ghSheet = $("#commit-art");
  var ghFrame = $("#gh-calendar-frame");
  var ghContrastBtn = $("#gh-contrast-btn");
  var ghYearBtns = $$("[data-gh-year]");
  var activeGhYear = "2026";
  var baseGhStatText = "github.com/Thundercok";

  function renderGitHubMap(data) {
    if (!ghGrid || !data || !Array.isArray(data.days) || !data.days.length) {
      baseGhStatText = "github.com/Thundercok";
      if (ghTotal) ghTotal.textContent = baseGhStatText;
      return;
    }
    var cal = window.StudioMath && window.StudioMath.buildContributionCalendar
      ? window.StudioMath.buildContributionCalendar(data.days)
      : {
          cells: data.days.map(function (d) { return { empty: false, date: d.date, level: d.level }; }),
          weeks: Math.ceil(data.days.length / 7),
          months: [],
          activeDays: data.days.length,
          peakDays: 0,
        };

    ghGrid.style.setProperty("--gh-weeks", String(cal.weeks));
    var frag = document.createDocumentFragment();
    cal.cells.forEach(function (c) {
      var cell = document.createElement("span");
      if (c.empty) {
        cell.className = "gh-day is-empty";
        cell.setAttribute("aria-hidden", "true");
      } else {
        cell.className = "gh-day l" + c.level;
        cell.dataset.date = c.date;
        cell.dataset.level = String(c.level);
        cell.title = c.date;
      }
      frag.appendChild(cell);
    });
    ghGrid.innerHTML = "";
    ghGrid.appendChild(frag);

    if (ghMonths) {
      ghMonths.style.setProperty("--gh-weeks", String(cal.weeks));
      ghMonths.innerHTML = "";
      cal.months.forEach(function (m) {
        var sp = document.createElement("span");
        sp.className = "gh-month-lbl";
        sp.style.gridColumn = String(m.col + 1);
        sp.textContent = m.label;
        ghMonths.appendChild(sp);
      });
    }

    var yr = data.year || activeGhYear;
    if (ghCaption) {
      ghCaption.textContent =
        yr === "rolling"
          ? "last 12 months · " + cal.weeks + " weeks · sunday-aligned"
          : yr + " yearly commit art · " + cal.weeks + " weeks · sunday-aligned";
    }
    if (typeof data.total === "number") {
      baseGhStatText =
        data.total.toLocaleString("en-US") +
        (yr === "rolling" ? " contributions in the last year" : " contributions in " + yr) +
        " · " + cal.weeks + " weeks";
    } else {
      baseGhStatText = "github.com/Thundercok · " + yr;
    }
    if (ghTotal) ghTotal.textContent = baseGhStatText;
  }

  function loadGitHubYear(year, skipUrl) {
    var yr = ["2026", "2025", "rolling"].indexOf(year) >= 0 ? year : "2026";
    activeGhYear = yr;
    ghYearBtns.forEach(function (btn) {
      var on = btn.dataset.ghYear === activeGhYear;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    if (!skipUrl) syncUrlParam("year", activeGhYear, "2026");
    if (ghTotal) {
      ghTotal.textContent = "loading " + (activeGhYear === "rolling" ? "last 12m" : activeGhYear) + " commit art…";
    }
    var cacheKey = "gh-contrib-v2-" + activeGhYear;
    try {
      var cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (cached && Date.now() - cached.t < 18e5 && cached.d && cached.d.days && cached.d.days.length) {
        renderGitHubMap(cached.d);
        pulseList(ghGrid);
        return;
      }
    } catch (e) {}
    fetch("/api/github-activity?year=" + encodeURIComponent(activeGhYear))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.days && d.days.length) {
          try { localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
        }
        if (activeGhYear === yr) {
          renderGitHubMap(d);
          pulseList(ghGrid);
        }
      })
      .catch(function () {
        if (activeGhYear === yr) renderGitHubMap(null);
      });
  }

  if (ghGrid) {
    ghGrid.addEventListener("pointerover", function (e) {
      var cell = e.target.closest && e.target.closest(".gh-day:not(.is-empty)");
      if (!cell || !ghTotal) return;
      var lvl = Number(cell.dataset.level || 0);
      var lbl = ["quiet (L0)", "base canvas (L1)", "mid stroke (L2)", "ink stroke (L3)", "peak pixel (L4)"][lvl] || "activity";
      ghTotal.textContent = cell.dataset.date + " · " + lbl;
    });
    ghGrid.addEventListener("pointerleave", function () {
      if (ghTotal) ghTotal.textContent = baseGhStatText;
    });
    ghYearBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        loadGitHubYear(btn.dataset.ghYear);
      });
    });
    if (ghContrastBtn && (ghSheet || ghFrame)) {
      ghContrastBtn.addEventListener("click", function () {
        var target = ghSheet || ghFrame;
        var on = target.classList.toggle("is-art-contrast");
        ghContrastBtn.classList.toggle("is-active", on);
        ghContrastBtn.setAttribute("aria-pressed", String(on));
      });
    }
    var initGhYear = "2026";
    try {
      var qYear = new URLSearchParams(location.search).get("year");
      if (qYear && ["2026", "2025", "rolling"].indexOf(qYear) >= 0) initGhYear = qYear;
    } catch (e) {}
    loadGitHubYear(initGhYear, true);
  }

  /* ---------- Keyboard Shortcuts Guide Modal ---------- */
  var shortcutsModal = $("#shortcuts-modal");
  var shortcutsClose = $("#shortcuts-close");
  var openShortcutsBtn = $("#open-shortcuts");

  function openShortcuts() {
    if (!shortcutsModal) return;
    setProjectsOpen(false);
    closeDossier();
    closePalette();
    shortcutsModal.hidden = false;
    if (shortcutsClose) shortcutsClose.focus({ preventScroll: true });
  }
  function closeShortcuts() {
    if (!shortcutsModal || shortcutsModal.hidden) return;
    shortcutsModal.hidden = true;
  }
  if (openShortcutsBtn) openShortcutsBtn.addEventListener("click", openShortcuts);
  if (shortcutsClose) shortcutsClose.addEventListener("click", closeShortcuts);
  if (shortcutsModal) {
    shortcutsModal.addEventListener("click", function (e) {
      if (e.target === shortcutsModal) closeShortcuts();
    });
  }

  /* ---------- Global / and Cmd+K Local Int8 Semantic Search Palette ---------- */
  var palEl = $("#palette"), palIn = $("#palette-in"), palList = $("#palette-list");
  var palClose = $("#palette-close"), palStat = $("#palette-lm-stat");
  var siteIndex = null, siteIndexPromise = null, palMatches = [], palIdx = 0;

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
    if (dossierModal && it.slug && openDossier(it.slug)) return;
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
    closeDossier();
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

  /* ---------- Global Keyboard Shortcuts ---------- */
  addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      palEl && !palEl.hidden ? closePalette() : openPalette();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (palEl && !palEl.hidden) return;

    if (e.key === "Escape") {
      if (shortcutsModal && !shortcutsModal.hidden) {
        e.preventDefault();
        closeShortcuts();
        return;
      }
      if (dossierModal && !dossierModal.hidden) {
        e.preventDefault();
        closeDossier();
        return;
      }
      return;
    }

    var t = e.target;
    var inField = t && t.closest && t.closest("input,textarea,select,[contenteditable='true']");
    if (inField) return;

    if (e.key === "?") {
      e.preventDefault();
      shortcutsModal && !shortcutsModal.hidden ? closeShortcuts() : openShortcuts();
      return;
    }
    if (e.key === "/") {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === "l" || e.key === "L") {
      cycleMoodAction();
      return;
    }

    if (dossierModal && !dossierModal.hidden) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        showDossierByIndex(dossierIdx - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        showDossierByIndex(dossierIdx + 1);
      }
      return;
    }

    /* Secondary page arrow shortcuts (/notes/:slug prev/next + /notes topic filter cycle) */
    if (!document.body.classList.contains("home-page")) {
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

  /* Deep link support: /#agent-p opens its dossier cleanly */
  function applyHash() {
    if (!dossierModal) return;
    var raw = (location.hash || "").replace(/^#/, "");
    if (!raw || raw === "archive" || raw === "live-work" || raw === "notes" || raw === "about-band" || raw === "labs" || raw === "commit-art") return;
    var slug = raw.split(":")[0];
    openDossier(slug);
  }
  applyHash();
  addEventListener("hashchange", applyHash);
})();
