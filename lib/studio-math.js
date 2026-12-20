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

  /* ---------- RAT (Recursive Agentic Tasking) Pure LinUCB + Worktree Race ---------- */
  var RAT_TASKS = [
    {
      id: "q28-overflow",
      label: "patch q28 eq headroom",
      file: "player/src/eq.c",
      prompt: "Prevent int32 overflow when boosting low shelf +12 dB at 48 kHz without an FPU.",
      ctx: [0.35, 0.25, 0.9], // [complexity, diffScope, testStrictness]
      frontierTokens: 16400,
      passRates: { "local-1b": 0.78, "mid-wt": 0.94, "deep-ver": 0.98 },
      summary: "Shifted b0 to Q28 while holding normalized feedback taps in Q30; 0 dB bypass stays bit-exact.",
    },
    {
      id: "vrptw-slack",
      label: "add o(1) time-slack",
      file: "solver/alns_numba.py",
      prompt: "Replace O(n) route walk with precomputed forward slack check inside Numba insertion kernel.",
      ctx: [0.72, 0.55, 0.85],
      frontierTokens: 21800,
      passRates: { "local-1b": 0.42, "mid-wt": 0.88, "deep-ver": 0.96 },
      summary: "Precomputed earliest/latest arrival arrays verify candidate insertions in constant time across 74 instances.",
    },
    {
      id: "ratatui-jsonl",
      label: "fix json-lines framing",
      file: "src/ipc/connector.rs",
      prompt: "Buffer partial UTF-8 lines across Zalo/Messenger connector pipes without blocking the ratatui loop.",
      ctx: [0.48, 0.4, 0.82],
      frontierTokens: 18200,
      passRates: { "local-1b": 0.68, "mid-wt": 0.92, "deep-ver": 0.97 },
      summary: "Framed BufReader line splitter on async mpsc channel keeps 60 fps redraws with zero dropped messages.",
    },
    {
      id: "gsm8k-seal",
      label: "audit sealed split",
      file: "eval/counterfactual.py",
      prompt: "Enforce hash-locked split guard and McNemar paired significance test before scoring GSM-Plus.",
      ctx: [0.88, 0.7, 0.95],
      frontierTokens: 24500,
      passRates: { "local-1b": 0.28, "mid-wt": 0.76, "deep-ver": 0.97 },
      summary: "SHA-256 split manifest + paired McNemar CI gate blocks accidental re-tuning on held-out traces.",
    },
  ];

  var RAT_ARMS = [
    {
      id: "local-1b",
      name: "local-router · 1.5b",
      branch: "wt/a-local",
      tokens: 1450,
      latencyMs: 380,
      base: 0.96,
      prior: [-0.52, -0.32, 0.05],
      costPenalty: 0.04,
    },
    {
      id: "mid-wt",
      name: "worktree-coder · 7b",
      branch: "wt/b-mid",
      tokens: 4900,
      latencyMs: 1120,
      base: 0.72,
      prior: [-0.08, 0.04, 0.12],
      costPenalty: 0.13,
    },
    {
      id: "deep-ver",
      name: "deep-verifier · full",
      branch: "wt/c-deep",
      tokens: 13200,
      latencyMs: 2640,
      base: 0.44,
      prior: [0.32, 0.24, 0.12],
      costPenalty: 0.28,
    },
  ];

  function createRatBandit() {
    var arms = {};
    RAT_ARMS.forEach(function (arm) {
      arms[arm.id] = {
        pulls: 0,
        rewardSum: 0,
        base: arm.base,
        weights: arm.prior.slice(),
        diagA: [1.0, 1.0, 1.0],
      };
    });
    return { round: 0, totalTokens: 0, totalFrontier: 0, wins: 0, arms: arms };
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function scoreRatArms(state, task, alpha) {
    var a = Math.max(0.05, Math.min(1.5, Number(alpha) || 0.45));
    var x = task.ctx;
    return RAT_ARMS.map(function (arm) {
      var st = (state && state.arms && state.arms[arm.id]) || {
        pulls: 0,
        rewardSum: 0,
        base: arm.base,
        weights: arm.prior.slice(),
        diagA: [1.0, 1.0, 1.0],
      };
      var mean = Math.max(0.05, Math.min(0.99, (st.base || 0) + dot3(st.weights, x)));
      var quad =
        (x[0] * x[0]) / st.diagA[0] +
        (x[1] * x[1]) / st.diagA[1] +
        (x[2] * x[2]) / st.diagA[2];
      var bonus = a * Math.sqrt(quad) * 0.24;
      var ucb = mean + bonus - arm.costPenalty * 0.45;
      return {
        arm: arm,
        pulls: st.pulls,
        mean: +mean.toFixed(3),
        bonus: +bonus.toFixed(3),
        ucb: +ucb.toFixed(3),
      };
    }).sort(function (u, v) { return v.ucb - u.ucb; });
  }

  function runRatRace(state, task, alpha, mode, rngFn) {
    var cur = state || createRatBandit();
    var ranked = scoreRatArms(cur, task, alpha);
    var lanesCount = mode === "single" ? 1 : mode === "dual" ? 2 : 3;
    var selected = ranked.slice(0, lanesCount);
    var rnd = typeof rngFn === "function" ? rngFn : Math.random;

    var lanes = selected.map(function (entry, idx) {
      var arm = entry.arm;
      var passProb = (task.passRates && task.passRates[arm.id]) || 0.7;
      var roll = rnd();
      var compileOk = roll < Math.min(0.99, passProb + 0.14);
      var testsOk = compileOk && roll < passProb;
      var diffOk = testsOk && (arm.id !== "deep-ver" || roll < 0.94);
      var verified = compileOk && testsOk && diffOk;
      var reward = verified ? Math.max(0.25, 1.0 - arm.costPenalty) : 0.1;
      return {
        rank: idx + 1,
        armId: arm.id,
        name: arm.name,
        branch: arm.branch,
        ucb: entry.ucb,
        mean: entry.mean,
        bonus: entry.bonus,
        tokens: arm.tokens,
        latencyMs: arm.latencyMs,
        compileOk: compileOk,
        testsOk: testsOk,
        diffOk: diffOk,
        verified: verified,
        reward: +reward.toFixed(3),
      };
    });

    /* Pick cheapest verified lane; if none verified in single-lane mode, escalate cleanly to verifier */
    var passing = lanes.filter(function (l) { return l.verified; }).sort(function (a, b) { return a.tokens - b.tokens; });
    var winner = passing[0] || null;
    var escalated = false;
    var tokensUsed = lanes.reduce(function (sum, l) { return sum + l.tokens; }, 0);
    if (!winner) {
      escalated = true;
      var fallbackArm = RAT_ARMS[2];
      tokensUsed += fallbackArm.tokens;
      winner = {
        rank: lanes.length + 1,
        armId: fallbackArm.id,
        name: fallbackArm.name + " (fallback)",
        branch: "wt/fallback-verify",
        ucb: 0.9,
        tokens: fallbackArm.tokens,
        latencyMs: fallbackArm.latencyMs,
        compileOk: true,
        testsOk: true,
        diffOk: true,
        verified: true,
        reward: 0.62,
      };
    }

    /* Clone and update LinUCB diagonal posterior for every raced lane */
    var nextArms = {};
    Object.keys(cur.arms).forEach(function (k) {
      nextArms[k] = {
        pulls: cur.arms[k].pulls,
        rewardSum: cur.arms[k].rewardSum,
        base: cur.arms[k].base,
        weights: cur.arms[k].weights.slice(),
        diagA: cur.arms[k].diagA.slice(),
      };
    });
    lanes.forEach(function (lane) {
      var st = nextArms[lane.armId];
      if (!st) return;
      st.pulls += 1;
      st.rewardSum += lane.reward;
      var pred = Math.max(0.05, Math.min(0.99, (st.base || 0) + dot3(st.weights, task.ctx)));
      var err = lane.reward - pred;
      for (var d = 0; d < 3; d++) {
        st.diagA[d] = +(st.diagA[d] + task.ctx[d] * task.ctx[d]).toFixed(4);
        st.weights[d] = +(st.weights[d] + (0.18 * err * task.ctx[d]) / st.diagA[d]).toFixed(4);
      }
    });

    var nextState = {
      round: cur.round + 1,
      totalTokens: cur.totalTokens + tokensUsed,
      totalFrontier: cur.totalFrontier + task.frontierTokens,
      wins: cur.wins + (winner.verified ? 1 : 0),
      arms: nextArms,
    };

    var savedPct = Math.round(((task.frontierTokens - tokensUsed) / task.frontierTokens) * 100);
    var cumSavedPct = Math.round(((nextState.totalFrontier - nextState.totalTokens) / nextState.totalFrontier) * 100);

    return {
      state: nextState,
      task: task,
      lanes: lanes,
      winner: winner,
      escalated: escalated,
      tokensUsed: tokensUsed,
      frontierTokens: task.frontierTokens,
      savedPct: savedPct,
      cumSavedPct: cumSavedPct,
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
    RAT_TASKS: RAT_TASKS,
    RAT_ARMS: RAT_ARMS,
    createRatBandit: createRatBandit,
    scoreRatArms: scoreRatArms,
    runRatRace: runRatRace,
  };
});
