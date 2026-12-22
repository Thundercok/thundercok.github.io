/* Pure client & server utilities for Huy Huỳnh's Editorial Portfolio:
   - 3-mood lighting cycle (day -> dusk -> night -> day)
   - Live local tabular clock formatting
   - Deterministic project & note filtering and cyclic modal indexing
   - Sunday-aligned full-year GitHub commit art calendar builder
   - Pure LinUCB bandit routing + parallel git worktree race simulator (RAT)
   - Zero DOM dependencies — unit-tested directly with node:test. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.StudioMath = factory();
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  var MOOD_ORDER = ["day", "dusk", "night"];
  var MONTHS_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

  function nextMood(current) {
    var idx = MOOD_ORDER.indexOf(current);
    if (idx < 0) return "dusk";
    return MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
  }

  /* Format live local utility-dock clock with zero-padded tabular numerals */
  function formatDeskClock(dateObj) {
    var d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    var ss = String(d.getSeconds()).padStart(2, "0");
    var days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    return {
      hhmm: hh + ":" + mm,
      secs: ss,
      hhmmss: hh + ":" + mm + ":" + ss,
      dateLabel: days[d.getDay()] + " " + MONTHS_SHORT[d.getMonth()] + " " + d.getDate(),
    };
  }

  /* Pure cyclic index helper for monograph modal prev/next navigation */
  function cycleIndex(current, delta, total) {
    var n = Math.max(1, Number(total) || 1);
    var cur = Number(current) || 0;
    var step = Number(delta) || 0;
    return ((cur + step) % n + n) % n;
  }

  /* Pure random project picker: always chooses a different index when total > 1 */
  function pickRandomIndex(current, total, rngFn) {
    var n = Math.max(1, Number(total) || 1);
    if (n <= 1) return 0;
    var cur = ((Number(current) || 0) % n + n) % n;
    var r = typeof rngFn === "function" ? rngFn() : Math.random();
    var clamped = r >= 1 ? 0.999999 : r < 0 ? 0 : r;
    var step = 1 + Math.floor(clamped * (n - 1));
    return (cur + step) % n;
  }

  /* Pure project archive filter: supports all, live, systems, research, experiments */
  function filterProjects(projects, kind) {
    if (!Array.isArray(projects)) return [];
    var k = String(kind || "all").toLowerCase();
    if (k === "all") return projects.slice();
    return projects.filter(function (p) {
      if (k === "live") return Boolean(p && p.site);
      return Boolean(p && String(p.category || "").toLowerCase() === k);
    });
  }

  /* Pure note ledger filter by topic tag and search substring */
  function filterNotes(notes, tag, query) {
    if (!Array.isArray(notes)) return [];
    var t = String(tag || "all").toLowerCase();
    var q = String(query || "").trim().toLowerCase();
    return notes.filter(function (n) {
      if (!n) return false;
      var tags = Array.isArray(n.tags) ? n.tags : [];
      var okTag = t === "all" || tags.indexOf(t) >= 0;
      if (!okTag) return false;
      if (!q) return true;
      var hay = [n.title || "", n.description || "", tags.join(" ")].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  /* Sunday-aligned full-year GitHub commit art calendar builder.
     Preserves exact pixel-art column/row alignment across 52-53 weeks without slicing days. */
  function buildContributionCalendar(days) {
    if (!Array.isArray(days) || !days.length) {
      return { cells: [], weeks: 0, months: [], activeDays: 0, peakDays: 0 };
    }
    var sorted = days
      .filter(function (d) { return d && typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date); })
      .slice()
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    if (!sorted.length) {
      return { cells: [], weeks: 0, months: [], activeDays: 0, peakDays: 0 };
    }

    var firstDate = new Date(sorted[0].date + "T00:00:00Z");
    var firstDow = firstDate.getUTCDay(); // 0 = Sun .. 6 = Sat
    var cells = [];
    for (var p = 0; p < firstDow; p++) {
      cells.push({ empty: true, weekday: p });
    }

    var months = [];
    var lastMonthKey = "";
    var lastMonthCol = -99;
    var activeDays = 0;
    var peakDays = 0;

    for (var i = 0; i < sorted.length; i++) {
      var item = sorted[i];
      var dt = new Date(item.date + "T00:00:00Z");
      var dow = dt.getUTCDay();
      var lvl = Math.max(0, Math.min(4, Number(item.level) || 0));
      var col = Math.floor(cells.length / 7);
      var mKey = item.date.slice(0, 7);
      var dayNum = Number(item.date.slice(8, 10));
      if (mKey !== lastMonthKey && (dayNum <= 7 || i === 0)) {
        if (col - lastMonthCol >= 3) {
          months.push({ col: col, label: MONTHS_SHORT[dt.getUTCMonth()] });
          lastMonthCol = col;
        }
        lastMonthKey = mKey;
      }
      if (lvl > 0) activeDays++;
      if (lvl >= 3) peakDays++;
      cells.push({
        empty: false,
        date: item.date,
        level: lvl,
        weekday: dow,
        col: col,
      });
    }

    while (cells.length % 7 !== 0) {
      cells.push({ empty: true, weekday: cells.length % 7 });
    }

    return {
      cells: cells,
      weeks: Math.floor(cells.length / 7),
      months: months,
      activeDays: activeDays,
      peakDays: peakDays,
    };
  }

  return {
    MOOD_ORDER: MOOD_ORDER,
    nextMood: nextMood,
    formatDeskClock: formatDeskClock,
    cycleIndex: cycleIndex,
    pickRandomIndex: pickRandomIndex,
    filterProjects: filterProjects,
    filterNotes: filterNotes,
    buildContributionCalendar: buildContributionCalendar,
  };
});
