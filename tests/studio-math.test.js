const test = require("node:test");
const assert = require("node:assert/strict");
const StudioMath = require("../lib/studio-math");
const { renderSchematic } = require("../lib/schematics");
const { PROJECTS } = require("../data/projects");

test("three-mood cycle advances day -> dusk -> night -> day", () => {
  assert.equal(StudioMath.nextMood("day"), "dusk");
  assert.equal(StudioMath.nextMood("dusk"), "night");
  assert.equal(StudioMath.nextMood("night"), "day");
  assert.equal(StudioMath.nextMood("unknown"), "dusk");
});

test("formatDeskClock, cycleIndex, and pickRandomIndex behave deterministically", () => {
  const d = new Date(2026, 11, 20, 7, 5, 9);
  const formatted = StudioMath.formatDeskClock(d);
  assert.equal(formatted.hhmm, "07:05");
  assert.equal(formatted.secs, "09");
  assert.equal(formatted.hhmmss, "07:05:09");
  assert.equal(formatted.dateLabel, "sun dec 20");

  assert.equal(StudioMath.cycleIndex(0, -1, 9), 8);
  assert.equal(StudioMath.cycleIndex(8, 1, 9), 0);
  assert.equal(StudioMath.cycleIndex(3, 1, 9), 4);

  for (let cur = 0; cur < 9; cur++) {
    const low = StudioMath.pickRandomIndex(cur, 9, () => 0);
    const high = StudioMath.pickRandomIndex(cur, 9, () => 0.99999);
    assert.notEqual(low, cur, "random picker never lands on current index (low)");
    assert.notEqual(high, cur, "random picker never lands on current index (high)");
    assert.ok(low >= 0 && low < 9 && high >= 0 && high < 9);
  }
});

test("filterProjects partitions live, systems, research, and experiments accurately", () => {
  assert.equal(StudioMath.filterProjects(PROJECTS, "all").length, 9);
  assert.equal(StudioMath.filterProjects(PROJECTS, "live").length, 3);
  assert.equal(StudioMath.filterProjects(PROJECTS, "systems").length, 4);
  assert.equal(StudioMath.filterProjects(PROJECTS, "research").length, 4);
  assert.equal(StudioMath.filterProjects(PROJECTS, "experiments").length, 1);
  assert.ok(StudioMath.filterProjects(PROJECTS, "live").every((p) => Boolean(p.site)));
});

test("filterNotes filters by tag and free-text query cleanly", () => {
  const sample = [
    { title: "Kubelka-Munk lipstick in a PWA", description: "Optical scattering", tags: ["optics", "browser"] },
    { title: "Fixed-point EQ without an FPU", description: "Q28/Q30 biquad", tags: ["systems", "dsp"] },
    { title: "Equal wall-clock VRPTW", description: "ALNS + HiGHS", tags: ["research", "optimization"] },
  ];
  assert.equal(StudioMath.filterNotes(sample, "all", "").length, 3);
  assert.equal(StudioMath.filterNotes(sample, "dsp", "").length, 1);
  assert.equal(StudioMath.filterNotes(sample, "all", "lipstick").length, 1);
  assert.equal(StudioMath.filterNotes(sample, "dsp", "lipstick").length, 0);
});

test("buildContributionCalendar aligns 2026 commit art on exact Sunday rows without slicing days", () => {
  // 2026-01-01 is a Thursday (UTC weekday 4) -> 4 leading empty pad cells before Jan 1
  const days = [];
  const start = new Date("2026-01-01T00:00:00Z");
  for (let i = 0; i < 365; i++) {
    const dt = new Date(start.getTime() + i * 86400000);
    days.push({ date: dt.toISOString().slice(0, 10), level: i % 10 === 0 ? 4 : 1 });
  }
  const cal = StudioMath.buildContributionCalendar(days);
  assert.equal(cal.weeks, 53);
  assert.equal(cal.cells.length, 53 * 7);
  assert.equal(cal.cells[0].empty, true);
  assert.equal(cal.cells[3].empty, true);
  assert.equal(cal.cells[4].empty, false);
  assert.equal(cal.cells[4].date, "2026-01-01");
  assert.equal(cal.cells[4].weekday, 4);
  assert.equal(cal.activeDays, 365);
  assert.equal(cal.peakDays, 37);
  assert.ok(cal.months.length >= 11 && cal.months[0].label === "jan");
});

test("RAT LinUCB bandit router scores arms and updates posteriors deterministically across races", () => {
  const s0 = StudioMath.createRatBandit();
  const task = StudioMath.RAT_TASKS[0];
  const scored = StudioMath.scoreRatArms(s0, task, 0.45);
  assert.equal(scored.length, 3);
  assert.ok(scored[0].ucb >= scored[1].ucb && scored[1].ucb >= scored[2].ucb);

  const race1 = StudioMath.runRatRace(s0, task, 0.45, "dual", () => 0.15);
  assert.equal(race1.state.round, 1);
  assert.equal(race1.lanes.length, 2);
  assert.equal(race1.winner.verified, true);
  assert.ok(race1.tokensUsed < race1.frontierTokens, "dual worktree race saves tokens over frontier baseline");
  assert.ok(race1.savedPct > 0);
  assert.equal(race1.state.arms[race1.lanes[0].armId].pulls, 1);

  // Escalation path when single lane fails deterministic tests
  const raceFail = StudioMath.runRatRace(s0, StudioMath.RAT_TASKS[3], 0.45, "single", () => 0.99);
  assert.equal(raceFail.escalated, true);
  assert.equal(raceFail.winner.verified, true);
});

test("all 9 projects have complete engineering dossiers, cheeky quips, and valid schematics", () => {
  assert.equal(PROJECTS.length, 9);
  const live = PROJECTS.filter((p) => p.site);
  assert.equal(live.length, 3, "three projects have live websites");
  for (const p of PROJECTS) {
    assert.ok(p.problem && p.problem.length > 20, `${p.slug} has a problem statement`);
    assert.ok(Array.isArray(p.decisions) && p.decisions.length >= 2, `${p.slug} lists engineering decisions`);
    assert.ok(p.results && p.results.length > 20, `${p.slug} states real results/status`);
    assert.ok(!JSON.stringify(p).includes("VRPTW-VI.pdf"), `${p.slug} has no broken PDF link`);
    assert.ok(p.quip && p.quip.length >= 10 && p.quip.length <= 64, `${p.slug} has cheeky hover quip`);
    assert.ok(p.site || p.repo, `${p.slug} has a direct product redirect URL`);
    const svg = renderSchematic(p.schematic, p.title);
    assert.ok(svg.startsWith("<svg") && svg.includes("</svg>"), `${p.slug} renders valid inline SVG`);
  }
});
