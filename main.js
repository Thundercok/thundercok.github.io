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
  var assetMeta = document.querySelector('meta[name="asset-version"]');
  var ASSET_V = (assetMeta && assetMeta.getAttribute("content")) || "dev";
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
  var MOOD_COLORS = { day: "#fbf9f5", dusk: "#fcf8f3", night: "#141413" };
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

  /* ---------- Subtle Toast Feedback ---------- */
  var toastEl = $("#site-toast");
  var toastTmr = null;
  function showToast(msg) {
    if (!toastEl || !msg) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTmr);
    toastTmr = setTimeout(function () {
      toastEl.classList.remove("is-visible");
      toastEl.hidden = true;
    }, 1800);
  }

  /* ---------- Clipboard, Code Copy & Permalink Helpers ---------- */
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
      if (!pre.dataset.lang) {
        var m = (code.className || "").match(/language-([a-z0-9_+-]+)/i);
        if (m && m[1]) pre.dataset.lang = m[1].toLowerCase();
      }
      pre.classList.add("has-code-bar");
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
          btn.classList.add("is-copied");
          tmr = setTimeout(function () {
            btn.textContent = "copy";
            btn.classList.remove("is-copied");
          }, 1600);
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

  $$("[data-copy-url]").forEach(function (btn) {
    var orig = btn.textContent, tmr = null;
    btn.addEventListener("click", function () {
      var cleanUrl = location.origin + location.pathname;
      copyText(cleanUrl, function () {
        clearTimeout(tmr);
        btn.textContent = "copied ✓";
        showToast("link copied ✓");
        tmr = setTimeout(function () { btn.textContent = orig; }, 1600);
      });
    });
  });

  $$("[data-copy-anchor]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var id = a.dataset.copyAnchor;
      if (!id) return;
      var url = location.origin + location.pathname + "#" + id;
      try { history.replaceState(null, "", "#" + id); } catch (err) {}
      copyText(url, function () {
        var orig = a.textContent;
        a.textContent = "✓";
        showToast("section link copied ✓");
        setTimeout(function () { a.textContent = orig; }, 1400);
      });
    });
  });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-copy-bib]");
    if (!btn) return;
    var bib = $('[data-bib-for="' + btn.dataset.copyBib + '"]');
    if (!bib) return;
    var orig = btn.dataset.origLabel || btn.textContent;
    btn.dataset.origLabel = orig;
    copyText(bib.textContent.trim(), function () {
      clearTimeout(btn._bibTmr);
      btn.textContent = "copied ✓";
      showToast("bibtex copied ✓");
      btn._bibTmr = setTimeout(function () { btn.textContent = orig; }, 1800);
    });
  });

  /* ---------- Note TOC Scroll-Spy (/notes/:slug) ---------- */
  var noteToc = $("#note-toc");
  if (noteToc) {
    var tocLinks = $$("[data-toc-link]", noteToc);
    var tocTargets = tocLinks
      .map(function (a) { return { link: a, el: document.getElementById(a.dataset.tocLink) }; })
      .filter(function (pair) { return Boolean(pair.el); });
    if (tocTargets.length) {
      var tocTicking = false;
      function syncActiveToc() {
        tocTicking = false;
        var active = tocTargets[0];
        for (var i = 0; i < tocTargets.length; i++) {
          if (tocTargets[i].el.getBoundingClientRect().top <= 120) {
            active = tocTargets[i];
          } else {
            break;
          }
        }
        tocTargets.forEach(function (pair) {
          var on = pair === active;
          pair.link.classList.toggle("is-active", on);
          if (on) pair.link.setAttribute("aria-current", "location");
          else pair.link.removeAttribute("aria-current");
        });
      }
      addEventListener("scroll", function () {
        if (!tocTicking) {
          tocTicking = true;
          requestAnimationFrame(syncActiveToc);
        }
      }, { passive: true });
      addEventListener("resize", syncActiveToc, { passive: true });
      syncActiveToc();
    }
  }

  /* ---------- Architecture Dossier Modal (On-Demand /api/dossier/:slug) ---------- */
  var dossierModal = $("#dossier-modal");
  var dossierBody = $("#dossier-body");
  var dossierSlugs = dossierBody && dossierBody.dataset.slugs
    ? dossierBody.dataset.slugs.split(",").filter(Boolean)
    : [];
  var dossierCache = {};
  var dossierInFlight = {};
  var dossierCounter = $("#dossier-counter");
  var dossierSlugChip = $("#dossier-slug-chip");
  var dossierCopyLink = $("#dossier-copy-link");
  var dossierPrev = $("#dossier-prev");
  var dossierNext = $("#dossier-next");
  var dossierClose = $("#dossier-close");
  var dossierIdx = 0;
  var dossierReqSeq = 0;
  var dossierReturnEl = null;
  var dossierCopyTimer = null;

  function fetchDossierSlide(slug) {
    if (dossierCache[slug]) return Promise.resolve(dossierCache[slug]);
    if (dossierInFlight[slug]) return dossierInFlight[slug];
    dossierInFlight[slug] = fetch("/api/dossier/" + encodeURIComponent(slug))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        delete dossierInFlight[slug];
        if (data && data.html) dossierCache[slug] = data;
        return data;
      })
      .catch(function () {
        delete dossierInFlight[slug];
        return null;
      });
    return dossierInFlight[slug];
  }

  function syncDossierHash(slug) {
    if (!window.history || !window.history.replaceState) return;
    try {
      var u = new URL(location.href);
      var target = u.pathname + u.search + (slug ? "#" + slug : "");
      if (location.pathname + location.search + location.hash !== target) {
        history.replaceState(null, "", target);
      }
    } catch (e) {}
  }

  function showDossierByIndex(idx, skipHash) {
    if (!dossierModal || !dossierBody || !dossierSlugs.length) return;
    var total = dossierSlugs.length;
    dossierIdx = window.StudioMath && window.StudioMath.cycleIndex
      ? window.StudioMath.cycleIndex(idx, 0, total)
      : ((idx % total) + total) % total;
    var activeSlug = dossierSlugs[dossierIdx];
    var counterText = String(dossierIdx + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0");

    if (dossierCounter) dossierCounter.textContent = counterText;
    if (dossierSlugChip && activeSlug) dossierSlugChip.textContent = "#" + activeSlug;
    if (dossierCopyLink) {
      clearTimeout(dossierCopyTimer);
      dossierCopyLink.textContent = "copy link";
    }
    if (!skipHash && activeSlug) syncDossierHash(activeSlug);
    dossierBody.scrollTop = 0;

    var seq = ++dossierReqSeq;
    var cached = dossierCache[activeSlug];
    if (cached && cached.html) {
      dossierBody.innerHTML = cached.html;
      if (latestRepoPayload) renderRepoSignals(latestRepoPayload, dossierBody);
      return;
    }

    dossierBody.innerHTML = '<p class="dossier-loading">loading dossier…</p>';
    fetchDossierSlide(activeSlug).then(function (data) {
      if (seq !== dossierReqSeq || !dossierBody) return;
      if (data && data.html) {
        dossierBody.innerHTML = data.html;
        if (latestRepoPayload) renderRepoSignals(latestRepoPayload, dossierBody);
      } else {
        dossierBody.innerHTML = '<p class="dossier-loading">Could not load dossier — <a class="text-link" href="/projects/' + encodeURIComponent(activeSlug) + '">open full page →</a></p>';
      }
    });
  }

  function openDossier(slugOrIdx, skipHash) {
    if (!dossierModal || !dossierSlugs.length) return false;
    var idx = 0;
    if (typeof slugOrIdx === "number") {
      idx = slugOrIdx;
    } else {
      var norm = slugOrIdx === "agentp" ? "agent-p" : slugOrIdx;
      idx = dossierSlugs.indexOf(norm);
      if (idx < 0) return false;
    }
    if (dossierModal.hidden) {
      dossierReturnEl = document.activeElement && document.activeElement.focus ? document.activeElement : null;
    }
    setProjectsOpen(false);
    dossierModal.hidden = false;
    document.body.classList.add("modal-open");
    showDossierByIndex(idx, skipHash);
    if (dossierClose) dossierClose.focus({ preventScroll: true });
    return true;
  }

  function closeDossier(skipHash) {
    if (!dossierModal || dossierModal.hidden) return;
    dossierModal.hidden = true;
    document.body.classList.remove("modal-open");
    if (!skipHash) syncDossierHash("");
    if (dossierReturnEl && document.contains(dossierReturnEl)) {
      dossierReturnEl.focus({ preventScroll: true });
    }
    dossierReturnEl = null;
  }

  if (dossierModal) {
    dossierModal.addEventListener("click", function (e) {
      if (e.target === dossierModal) closeDossier();
    });
    if (dossierClose) dossierClose.addEventListener("click", function () { closeDossier(); });
    if (dossierPrev) dossierPrev.addEventListener("click", function () { showDossierByIndex(dossierIdx - 1); });
    if (dossierNext) dossierNext.addEventListener("click", function () { showDossierByIndex(dossierIdx + 1); });
    if (dossierCopyLink) {
      dossierCopyLink.addEventListener("click", function () {
        var slug = dossierSlugs[dossierIdx] || "";
        if (!slug) return;
        var shareUrl = location.origin + "/projects/" + encodeURIComponent(slug);
        copyText(shareUrl, function () {
          clearTimeout(dossierCopyTimer);
          dossierCopyLink.textContent = "copied ✓";
          showToast("project link copied ✓");
          dossierCopyTimer = setTimeout(function () { dossierCopyLink.textContent = "copy link"; }, 1600);
        });
      });
    }
    /* Gentle hover/focus prefetch so clicking a dossier feels instant */
    function prefetchDossierFromEvent(e) {
      var trigger = e.target && e.target.closest && e.target.closest("[data-open-dossier]");
      if (!trigger) return;
      var slug = trigger.dataset.openDossier;
      if (slug && dossierSlugs.indexOf(slug) >= 0) fetchDossierSlide(slug);
    }
    document.addEventListener("pointerenter", prefetchDossierFromEvent, true);
    document.addEventListener("focusin", prefetchDossierFromEvent, true);
  }

  document.addEventListener("click", function (e) {
    var trigger = e.target.closest && e.target.closest("[data-open-dossier]");
    if (!trigger) return;
    openDossier(trigger.dataset.openDossier);
  });

  var randomDossierBtn = $("#random-dossier-btn");
  if (randomDossierBtn && dossierSlugs.length) {
    randomDossierBtn.addEventListener("click", function () {
      var nextIdx = window.StudioMath && window.StudioMath.pickRandomIndex
        ? window.StudioMath.pickRandomIndex(dossierIdx, dossierSlugs.length)
        : (dossierIdx + 1) % dossierSlugs.length;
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

  /* ---------- Notes Journey Arc / Tag & Search Filter (Homepage + /notes) ---------- */
  var notesListEl = $("#notes-list");
  var noteTagBtns = [];
  var selectNoteTagByIndex = null;
  if (notesListEl) {
    var noteRows = $$("li", notesListEl);
    noteTagBtns = $$("[data-note-tag]");
    var noteArcBtns = $$("[data-note-arc]");
    var noteFilterIn = $("#notes-filter-in");
    var noteEmpty = $("#notes-empty");
    var noteCountEl = $("#notes-live-count");
    var activeNoteTag = "all";
    var activeNoteArc = "all";

    function filterNotesList() {
      var q = ((noteFilterIn && noteFilterIn.value) || "").trim().toLowerCase();
      var vis = 0;
      var visMin = 0;
      noteRows.forEach(function (li) {
        var tags = (li.dataset.tags || "").split(/\s+/).filter(Boolean);
        var arc = li.dataset.arc || "";
        var hay = li.dataset.search || "";
        var okTag = activeNoteTag === "all" || tags.indexOf(activeNoteTag) >= 0;
        var okArc = activeNoteArc === "all" || arc === activeNoteArc;
        var okQ = !q || hay.indexOf(q) >= 0;
        li.hidden = !(okTag && okArc && okQ);
        if (!li.hidden) {
          vis++;
          visMin += Number(li.dataset.readmin || 0);
        }
      });
      if (noteEmpty) noteEmpty.hidden = vis > 0;
      if (noteCountEl) {
        noteCountEl.textContent = "showing " + vis + " of " + noteRows.length + " notes · " + visMin + " min read";
      }
      pulseList(notesListEl);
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

    noteArcBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        var nextArc = b.dataset.noteArc || "all";
        activeNoteArc = activeNoteArc === nextArc && nextArc !== "all" ? "all" : nextArc;
        noteArcBtns.forEach(function (o) {
          var on = (o.dataset.noteArc || "all") === activeNoteArc;
          o.classList.toggle("is-active", on);
          o.setAttribute("aria-pressed", String(on));
        });
        filterNotesList();
      });
    });

    if (noteFilterIn) noteFilterIn.addEventListener("input", filterNotesList);
  }

  /* ---------- Reading Progress Bar on Single Note Pages (/notes/:slug) ---------- */
  var readBar = $("#read-progress-fill");
  if (readBar) {
    var updateReadProgress = function () {
      var doc = document.documentElement;
      var scrollMax = Math.max(1, doc.scrollHeight - window.innerHeight);
      var pct = Math.max(0, Math.min(1, window.scrollY / scrollMax));
      readBar.style.transform = "scaleX(" + pct.toFixed(4) + ")";
    };
    updateReadProgress();
    window.addEventListener("scroll", updateReadProgress, { passive: true });
    window.addEventListener("resize", updateReadProgress, { passive: true });
  }

  /* ---------- Full-Year GitHub Commit Art Calendar (Sunday-Aligned 53 Weeks) ---------- */
  var ghGrid = $("#gh-grid");
  var ghMonths = $("#gh-months");
  var ghTotal = $("#gh-total");
  var ghCaption = $("#gh-art-caption");
  var ghYearBtns = $$("[data-gh-year]");
  var activeGhYear = "2026";
  var baseGhStatText = "github.com/Thundercok";
  var commitArt = $("#commit-art");
  /* GitHub Pages serves the static export: it has no /api/github-* routes. */
  var staticSite = !!document.querySelector('meta[name="site-mode"][content="static"]');

  function renderGitHubMap(data) {
    if (!ghGrid || !data || !Array.isArray(data.days) || !data.days.length) {
      baseGhStatText = "github.com/Thundercok";
      if (ghTotal) ghTotal.textContent = baseGhStatText;
      if (commitArt) commitArt.classList.add("is-unavailable");
      return;
    }
    if (commitArt) commitArt.classList.remove("is-unavailable");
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
    var initGhYear = "2026";
    try {
      var qYear = new URLSearchParams(location.search).get("year");
      if (qYear && ["2026", "2025", "rolling"].indexOf(qYear) >= 0) initGhYear = qYear;
    } catch (e) {}
    if (!staticSite) loadGitHubYear(initGhYear, true);
  }

  /* ---------- Live GitHub Repository Signals (Stars, Language, Last Pushed) ---------- */
  var latestRepoPayload = null;
  var inlineRepoSlots = $$("[data-repo-signal]");
  var fullRepoSlots = $$("[data-repo-signal-full]");
  function renderRepoSignals(payload, scope) {
    if (!payload || !payload.repos) return;
    latestRepoPayload = payload;
    var rootEl = scope || document;
    $$("[data-repo-signal]", rootEl).forEach(function (el) {
      var info = payload.repos[el.dataset.repoSignal];
      if (!info) return;
      var parts = [];
      if (info.stars > 0) parts.push("★ " + info.stars);
      if (info.pushedLabel) parts.push(info.pushedLabel);
      if (!parts.length && info.language) parts.push(info.language.toLowerCase());
      if (!parts.length) return;
      el.textContent = " · " + parts.join(" · ");
      el.hidden = false;
    });
    $$("[data-repo-signal-full]", rootEl).forEach(function (el) {
      var info = payload.repos[el.dataset.repoSignalFull];
      if (!info) return;
      var parts = ["github"];
      if (info.language) parts.push(info.language.toLowerCase());
      if (info.stars > 0) parts.push("★ " + info.stars);
      if (info.forks > 0) parts.push(info.forks + (info.forks === 1 ? " fork" : " forks"));
      if (info.pushedLabel) parts.push(info.pushedLabel);
      el.textContent = parts.join(" · ");
      el.hidden = false;
    });
  }
  if (inlineRepoSlots.length || fullRepoSlots.length || dossierModal) {
    var repoCacheKey = "gh-repos-v1";
    var usedCache = false;
    try {
      var cachedRepos = JSON.parse(localStorage.getItem(repoCacheKey) || "null");
      if (cachedRepos && Date.now() - cachedRepos.t < 18e5 && cachedRepos.d && cachedRepos.d.repos) {
        renderRepoSignals(cachedRepos.d);
        usedCache = true;
      }
    } catch (e) {}
    if (!usedCache && !staticSite) {
      fetch("/api/github-repos")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.source === "github-api" && d.repos) {
            try { localStorage.setItem(repoCacheKey, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
            renderRepoSignals(d);
          }
        })
        .catch(function () {});
    }
  }

  /* ---------- Accessible Dialog Focus Trap Helper ---------- */
  function getFocusableIn(container) {
    if (!container) return [];
    return $$(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      container
    ).filter(function (el) {
      return !el.hidden && !el.closest("[hidden]") && el.offsetParent !== null;
    });
  }
  function trapFocusKeydown(container, e) {
    if (e.key !== "Tab" || !container || container.hidden) return false;
    var items = getFocusableIn(container);
    if (!items.length) return false;
    var first = items[0];
    var last = items[items.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !container.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !container.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
    return true;
  }

  /* ---------- Keyboard Shortcuts Guide Modal ---------- */
  var shortcutsModal = $("#shortcuts-modal");
  var shortcutsClose = $("#shortcuts-close");
  var openShortcutsBtn = $("#open-shortcuts");
  var shortcutsReturnEl = null;

  function openShortcuts() {
    if (!shortcutsModal) return;
    if (shortcutsModal.hidden) {
      shortcutsReturnEl = document.activeElement && document.activeElement.focus ? document.activeElement : null;
    }
    setProjectsOpen(false);
    closeDossier();
    closePalette();
    shortcutsModal.hidden = false;
    if (shortcutsClose) shortcutsClose.focus({ preventScroll: true });
  }
  function closeShortcuts() {
    if (!shortcutsModal || shortcutsModal.hidden) return;
    shortcutsModal.hidden = true;
    if (shortcutsReturnEl && document.contains(shortcutsReturnEl)) {
      shortcutsReturnEl.focus({ preventScroll: true });
    }
    shortcutsReturnEl = null;
  }
  if (openShortcutsBtn) openShortcutsBtn.addEventListener("click", openShortcuts);
  if (shortcutsClose) shortcutsClose.addEventListener("click", closeShortcuts);
  if (shortcutsModal) {
    shortcutsModal.addEventListener("click", function (e) {
      if (e.target === shortcutsModal) closeShortcuts();
    });
  }

  /* ---------- Global / and Cmd+K Local Int8 Search & Quick Actions Palette ---------- */
  var palEl = $("#palette"), palIn = $("#palette-in"), palList = $("#palette-list");
  var palClose = $("#palette-close"), palStat = $("#palette-lm-stat");
  var siteIndex = null, siteIndexPromise = null, palMatches = [], palIdx = 0;

  function getQuickActions() {
    var curMood = getMood();
    var nextMoodVal = window.StudioMath && window.StudioMath.nextMood
      ? window.StudioMath.nextMood(curMood)
      : MOOD_ORDER[(MOOD_ORDER.indexOf(curMood) + 1) % MOOD_ORDER.length];
    var curInk = (inkBtn && inkBtn.textContent) || "wash";
    return [
      {
        id: "act:mood-cycle",
        kind: "action",
        title: "Cycle lighting mood",
        sub: "currently " + curMood + " → switch to " + nextMoodVal + " (shortcut: l)",
        keywords: "theme mood lighting dark light day dusk night toggle switch",
        featured: true,
        run: function () {
          cycleMoodAction();
          showToast("lighting → " + getMood());
        },
      },
      {
        id: "act:ink-cycle",
        kind: "action",
        title: "Cycle ink backdrop preset",
        sub: "currently " + curInk + " · wash / silk / surge / calm",
        keywords: "ink shader watercolor canvas preset wash silk surge calm backdrop",
        featured: true,
        run: function () {
          cycleInkAction();
          showToast("ink → " + ((inkBtn && inkBtn.textContent) || "updated"));
        },
      },
      {
        id: "act:copy-email",
        kind: "action",
        title: "Copy email address",
        sub: "cathuys69@gmail.com",
        keywords: "copy email mail contact address reach out",
        featured: true,
        run: function () {
          copyText("cathuys69@gmail.com", function () {
            showToast("email copied ✓");
          });
        },
      },
      {
        id: "act:print-cv",
        kind: "action",
        title: location.pathname.indexOf("/cv") === 0 ? "Print / save CV as PDF" : "Open printable CV",
        sub: "recruiter summary, research & systems PDF",
        keywords: "cv resume pdf print export download recruiter",
        featured: true,
        run: function () {
          if (location.pathname.indexOf("/cv") === 0) {
            setTimeout(function () { window.print(); }, 80);
          } else {
            location.href = "/cv";
          }
        },
      },
      {
        id: "act:mood-day",
        kind: "action",
        title: "Switch lighting to Day",
        sub: "warm cream archival paper & cobalt accent",
        keywords: "day light mode bright white theme mood",
        featured: false,
        run: function () { setMood("day"); showToast("lighting → day"); },
      },
      {
        id: "act:mood-dusk",
        kind: "action",
        title: "Switch lighting to Dusk",
        sub: "warm peach-rose dusk wash & rust accent",
        keywords: "dusk sunset warm rose theme mood",
        featured: false,
        run: function () { setMood("dusk"); showToast("lighting → dusk"); },
      },
      {
        id: "act:mood-night",
        kind: "action",
        title: "Switch lighting to Night",
        sub: "charcoal dark slate & sky-blue schematics",
        keywords: "night dark mode charcoal theme mood",
        featured: false,
        run: function () { setMood("night"); showToast("lighting → night"); },
      },
      {
        id: "act:random-dossier",
        kind: "action",
        title: "Open random project dossier",
        sub: "inspect a random schematic and architecture breakdown",
        keywords: "random pick surprise dossier project schematic",
        featured: false,
        run: function () {
          if (dossierModal && dossierPanes.length) {
            var pick = window.StudioMath && window.StudioMath.pickRandomIndex
              ? window.StudioMath.pickRandomIndex(dossierIdx, dossierPanes.length)
              : (dossierIdx + 1) % dossierPanes.length;
            openDossier(dossierPanes[pick].dataset.dossierPane);
          } else {
            location.href = "/#agent-p";
          }
        },
      },
      {
        id: "act:shortcuts",
        kind: "action",
        title: "Keyboard shortcuts guide",
        sub: "view all site navigation keys (?)",
        keywords: "keys keyboard shortcuts help guide modal",
        featured: false,
        run: function () { openShortcuts(); },
      },
    ].concat(
      canTriggerPwaInstall()
        ? [
            {
              id: "act:pwa-install",
              kind: "action",
              title: "Install app for offline reading",
              sub: isIosSafari ? "save to Home Screen via Safari Share menu" : "install portfolio & cached notes as an app",
              keywords: "install pwa offline app home screen download",
              featured: false,
              run: function () { triggerPwaInstall(); },
            },
          ]
        : []
    );
  }

  function matchQuickActions(q) {
    var actions = getQuickActions();
    if (!q) {
      return actions
        .filter(function (a) { return a.featured; })
        .map(function (a) { return { item: a, score: 0, snippet: "" }; });
    }
    var tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
    return actions
      .map(function (a, idx) {
        var titleL = a.title.toLowerCase();
        var hay = (a.title + " " + a.sub + " " + a.keywords).toLowerCase();
        var hits = 0;
        var titleHits = 0;
        for (var i = 0; i < tokens.length; i++) {
          if (hay.indexOf(tokens[i]) >= 0) hits++;
          if (titleL.indexOf(tokens[i]) >= 0) titleHits++;
        }
        return { item: a, hits: hits, titleHits: titleHits, idx: idx };
      })
      .filter(function (x) { return x.hits === tokens.length; })
      .sort(function (a, b) { return b.titleHits - a.titleHits || a.idx - b.idx; })
      .slice(0, 4)
      .map(function (x) { return { item: x.item, score: 0, snippet: "" }; });
  }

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
          palStat.textContent = "local int8 semantic index · " + siteIndex.entries.length + " docs · " + siteIndex.totalInt8Bytes + " B · quick actions";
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
    if (it && typeof it.run === "function") {
      it.run();
      return;
    }
    if (dossierModal && it.slug && openDossier(it.slug)) return;
    location.href = it.href || "/";
  }

  function appendPaletteGroup(label, hits, startIdx, q) {
    if (!hits.length) return startIdx;
    var hdr = document.createElement("li");
    hdr.className = "palette-group-lbl";
    hdr.setAttribute("aria-hidden", "true");
    hdr.textContent = label;
    palList.appendChild(hdr);
    hits.forEach(function (hit, offset) {
      var idx = startIdx + offset;
      var it = hit.item;
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item" + (idx === palIdx ? " active" : "");
      var badge = hit.score >= 16 && q ? '<span class="pscore">int8 ' + hit.score + "%</span>" : "";
      var subText = hit.snippet && q ? hit.snippet : it.sub;
      btn.innerHTML =
        '<span class="pk' + (it.kind === "action" ? " is-action" : "") + '">' + escHtml(it.kind) + "</span>" +
        '<span class="pmain"><b>' + escHtml(it.title) + "</b>" + badge +
        '<span class="ps">' + escHtml(subText) + "</span></span>";
      btn.addEventListener("click", function () { runPaletteItem(it); });
      li.appendChild(btn);
      palList.appendChild(li);
    });
    return startIdx + hits.length;
  }

  function renderPalette() {
    if (!palList) return;
    var q = (palIn.value || "").trim();
    var actionHits = matchQuickActions(q);
    var docHits = [];

    if (siteIndex) {
      if (window.TinyLM && window.TinyLM.searchSiteIndex) {
        docHits = window.TinyLM.searchSiteIndex(siteIndex, q, q ? 8 : 6);
      } else {
        var ql = q.toLowerCase();
        docHits = siteIndex.entries
          .filter(function (e) { return !ql || e.haystack.indexOf(ql) >= 0; })
          .slice(0, q ? 8 : 6)
          .map(function (e) { return { item: e.item, score: 0, snippet: "" }; });
      }
    }

    palMatches = actionHits.concat(docHits);
    if (palIdx >= palMatches.length) palIdx = 0;
    palList.innerHTML = "";

    if (!palMatches.length) {
      palList.innerHTML = siteIndex
        ? '<li class="palette-empty">no matching project, note, or action.</li>'
        : '<li class="palette-empty">loading local int8 index…</li>';
      return;
    }

    var cursor = 0;
    if (actionHits.length) {
      cursor = appendPaletteGroup("quick actions", actionHits, cursor, q);
    }
    if (docHits.length) {
      cursor = appendPaletteGroup(q ? "semantic & text matches" : "projects & notes", docHits, cursor, q);
    } else if (!siteIndex) {
      var loading = document.createElement("li");
      loading.className = "palette-empty";
      loading.textContent = "loading local int8 index…";
      palList.appendChild(loading);
    }

    var activeEl = $(".palette-item.active", palList);
    if (activeEl && activeEl.scrollIntoView) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }

  var palReturnEl = null;
  function openPalette() {
    if (!palEl) return;
    if (palEl.hidden) {
      palReturnEl = document.activeElement && document.activeElement.focus ? document.activeElement : null;
    }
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
    if (palReturnEl && document.contains(palReturnEl)) {
      palReturnEl.focus({ preventScroll: true });
    }
    palReturnEl = null;
  }

  $$("#open-search, [data-open-search]").forEach(function (btn) {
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

  /* ---------- PWA Offline Service Worker, Install Prompt & Offline Indicator ---------- */
  var pwaInstallBtn = $("#pwa-install-btn");
  var iosInstallModal = $("#ios-install-modal");
  var iosInstallClose = $("#ios-install-close");
  var offlineBanner = $("#offline-banner");
  var deferredInstallPrompt = null;
  var isStandalone =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    Boolean(window.navigator && window.navigator.standalone);
  var ua = navigator.userAgent || "";
  var isIosSafari = /iPad|iPhone|iPod/.test(ua) && !window.MSStream && !/CriOS|FxiOS|EdgiOS/.test(ua);

  function canTriggerPwaInstall() {
    if (isStandalone) return false;
    return Boolean(deferredInstallPrompt || isIosSafari);
  }

  function syncInstallButton() {
    if (!pwaInstallBtn) return;
    pwaInstallBtn.hidden = !canTriggerPwaInstall();
  }

  var iosInstallReturnEl = null;
  function openIosInstallModal() {
    if (!iosInstallModal) return;
    if (iosInstallModal.hidden) {
      iosInstallReturnEl = document.activeElement && document.activeElement.focus ? document.activeElement : null;
    }
    setProjectsOpen(false);
    closeDossier();
    closePalette();
    closeShortcuts();
    iosInstallModal.hidden = false;
    if (iosInstallClose) iosInstallClose.focus({ preventScroll: true });
  }

  function closeIosInstallModal() {
    if (!iosInstallModal || iosInstallModal.hidden) return;
    iosInstallModal.hidden = true;
    if (iosInstallReturnEl && document.contains(iosInstallReturnEl)) {
      iosInstallReturnEl.focus({ preventScroll: true });
    }
    iosInstallReturnEl = null;
  }

  function triggerPwaInstall() {
    if (deferredInstallPrompt) {
      var promptEv = deferredInstallPrompt;
      deferredInstallPrompt = null;
      syncInstallButton();
      promptEv.prompt();
      if (promptEv.userChoice && promptEv.userChoice.then) {
        promptEv.userChoice.then(function (choice) {
          if (choice && choice.outcome === "accepted") {
            showToast("app installed ✓");
          }
        }).catch(function () {});
      }
      return;
    }
    if (isIosSafari) {
      openIosInstallModal();
    }
  }

  if (pwaInstallBtn) {
    pwaInstallBtn.addEventListener("click", triggerPwaInstall);
  }
  if (iosInstallClose) iosInstallClose.addEventListener("click", closeIosInstallModal);
  if (iosInstallModal) {
    iosInstallModal.addEventListener("click", function (e) {
      if (e.target === iosInstallModal) closeIosInstallModal();
    });
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    syncInstallButton();
  });
  window.addEventListener("appinstalled", function () {
    deferredInstallPrompt = null;
    isStandalone = true;
    syncInstallButton();
    showToast("app installed ✓");
  });
  syncInstallButton();

  function syncOfflineBanner() {
    if (!offlineBanner) return;
    offlineBanner.hidden = navigator.onLine !== false;
  }
  window.addEventListener("online", function () {
    syncOfflineBanner();
    showToast("back online");
  });
  window.addEventListener("offline", syncOfflineBanner);
  syncOfflineBanner();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js?v=" + encodeURIComponent(ASSET_V), { scope: "/" }).catch(function () {});
    });
  }

  /* ---------- Vim-Style j / k List Navigation (Archive & Notes) ---------- */
  var kbdFocusRow = null;
  function clearKbdFocus() {
    if (kbdFocusRow) {
      kbdFocusRow.classList.remove("is-kbd-focus");
      kbdFocusRow = null;
    }
  }
  function getNavigableRows() {
    return $$(".archive-row:not([hidden]), .nl-row:not([hidden])");
  }
  function stepListRow(delta) {
    var rows = getNavigableRows();
    if (!rows.length) return false;
    var cur = kbdFocusRow ? rows.indexOf(kbdFocusRow) : -1;
    var nextIdx = cur < 0 ? (delta > 0 ? 0 : rows.length - 1) : (cur + delta + rows.length) % rows.length;
    clearKbdFocus();
    kbdFocusRow = rows[nextIdx];
    kbdFocusRow.classList.add("is-kbd-focus");
    kbdFocusRow.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "nearest" });
    return true;
  }
  function activateKbdRow() {
    if (!kbdFocusRow || !document.contains(kbdFocusRow) || kbdFocusRow.hidden) return false;
    if (kbdFocusRow.classList.contains("archive-row") && kbdFocusRow.dataset.slug) {
      openDossier(kbdFocusRow.dataset.slug);
      return true;
    }
    var link = $("a.nl-main, a[href]", kbdFocusRow);
    if (link && link.href) {
      location.href = link.href;
      return true;
    }
    return false;
  }
  document.addEventListener("pointerdown", clearKbdFocus, { passive: true });

  /* ---------- Global Keyboard Shortcuts & Modal Focus Traps ---------- */
  addEventListener("keydown", function (e) {
    /* Focus trapping for all active modal dialogs */
    if (e.key === "Tab") {
      if (palEl && !palEl.hidden) { trapFocusKeydown(palEl, e); return; }
      if (iosInstallModal && !iosInstallModal.hidden) { trapFocusKeydown(iosInstallModal, e); return; }
      if (shortcutsModal && !shortcutsModal.hidden) { trapFocusKeydown(shortcutsModal, e); return; }
      if (dossierModal && !dossierModal.hidden) { trapFocusKeydown(dossierModal, e); return; }
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      palEl && !palEl.hidden ? closePalette() : openPalette();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (palEl && !palEl.hidden) {
      if (e.key === "Escape") { e.preventDefault(); closePalette(); }
      return;
    }

    if (e.key === "Escape") {
      if (iosInstallModal && !iosInstallModal.hidden) {
        e.preventDefault();
        closeIosInstallModal();
        return;
      }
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
      if (kbdFocusRow) {
        e.preventDefault();
        clearKbdFocus();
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

    if (e.key === "j") {
      if (stepListRow(1)) e.preventDefault();
      return;
    }
    if (e.key === "k") {
      if (stepListRow(-1)) e.preventDefault();
      return;
    }
    if (e.key === "Enter" && kbdFocusRow && document.activeElement === document.body) {
      if (activateKbdRow()) e.preventDefault();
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
    if (!raw || raw === "archive" || raw === "live-work" || raw === "notes" || raw === "about-band" || raw === "commit-art") return;
    var slug = raw.split(":")[0];
    openDossier(slug, true);
  }
  applyHash();
  addEventListener("hashchange", applyHash);
})();
