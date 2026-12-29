const test = require("node:test");
const assert = require("node:assert/strict");
const StudioMath = require("../lib/studio-math");
const { renderSchematic } = require("../lib/schematics");
const { PROJECTS } = require("../data/projects");
const { renderOgCardSvg, wrapLines } = require("../lib/og-card");
const { highlightCode, highlightCodeBlocksInHtml } = require("../lib/highlight");
const { loadNotes, findRelatedNotes } = require("../server");
const { extractRepoName, formatRelativePush, mapGitHubReposToProjects } = require("../lib/github-repos");
const { negotiateEncoding, minifyCss, minifyJs } = require("../lib/asset-pack");
const fs = require("fs");
const path = require("path");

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
  assert.equal(StudioMath.filterProjects(PROJECTS, "all").length, 10);
  assert.equal(StudioMath.filterProjects(PROJECTS, "live").length, 2);
  assert.equal(StudioMath.filterProjects(PROJECTS, "systems").length, 4);
  assert.equal(StudioMath.filterProjects(PROJECTS, "research").length, 5);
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

test("StudioMath exports only active portfolio utilities after removing legacy workbench helpers", () => {
  assert.equal(typeof StudioMath.createRatBandit, "undefined");
  assert.equal(typeof StudioMath.buildContributionCalendar, "function");
  assert.equal(typeof StudioMath.filterProjects, "function");
});

test("all 10 projects have complete dossiers, grounded metrics, live hosts, quips, and schematics", () => {
  assert.equal(PROJECTS.length, 10);
  const live = PROJECTS.filter((p) => p.site);
  assert.equal(live.length, 2, "two projects have live websites (agent-p: GitHub Pages is not enabled)");
  for (const p of PROJECTS) {
    assert.ok(p.problem && p.problem.length > 20, `${p.slug} has a problem statement`);
    assert.ok(Array.isArray(p.decisions) && p.decisions.length >= 2, `${p.slug} lists engineering decisions`);
    assert.ok(p.results && p.results.length > 20, `${p.slug} states real results/status`);
    assert.ok(p.metric && p.metric.length >= 12 && p.metric.length <= 68, `${p.slug} has a concise grounded metric`);
    if (p.site) {
      assert.ok(p.liveHost && !p.liveHost.startsWith("http"), `${p.slug} exposes clean display host`);
    }
    assert.ok(!JSON.stringify(p).includes("VRPTW-VI.pdf"), `${p.slug} has no broken PDF link`);
    assert.ok(p.quip && p.quip.length >= 10 && p.quip.length <= 64, `${p.slug} has cheeky hover quip`);
    assert.ok(p.site || p.repo, `${p.slug} has a direct product redirect URL`);
    const svg = renderSchematic(p.schematic, p.title);
    assert.ok(svg.startsWith("<svg") && svg.includes("</svg>"), `${p.slug} renders valid inline SVG`);
  }
});

test("renderOgCardSvg generates valid 1200x630 XML-escaped archival SVG cards", () => {
  const svg = renderOgCardSvg({
    kicker: "hardware & dsp",
    title: "Fixed-Point EQ <Without> & FPU",
    subtitle: "Q28/Q30 biquad cascades on PocketCHIP.",
    meta: "c · dsp · alsa",
  });
  assert.ok(svg.startsWith("<svg") && svg.includes('width="1200"') && svg.includes('height="630"'));
  assert.ok(svg.includes("&lt;Without&gt;") && svg.includes("&amp;"), "escapes XML special characters");
  const lines = wrapLines("one two three four five six seven eight nine ten", 14, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith("…"));
});

test("highlightCode highlights C, Python, and TS safely without XSS", () => {
  const cOut = highlightCode('int32_t x = 42; // <script>alert(1)</script>', "c");
  assert.ok(cOut.includes('<span class="tok-kw">int32_t</span>'));
  assert.ok(cOut.includes('<span class="tok-num">42</span>'));
  assert.ok(cOut.includes('<span class="tok-com">// &lt;script&gt;alert(1)&lt;/script&gt;</span>'));
  assert.ok(!cOut.includes("<script>"));

  const pyOut = highlightCode('def f(x):\n  # comment\n  return "ok"', "python");
  assert.ok(pyOut.includes('<span class="tok-kw">def</span>'));
  assert.ok(pyOut.includes('<span class="tok-com"># comment</span>'));
  assert.ok(pyOut.includes('<span class="tok-str">&quot;ok&quot;</span>'));

  const htmlOut = highlightCodeBlocksInHtml('<pre><code class="language-ts">const n = 7;</code></pre>');
  assert.ok(htmlOut.includes('class="has-code-bar"') && htmlOut.includes('data-lang="ts"'));
  assert.ok(htmlOut.includes('<span class="tok-kw">const</span>'));
});

test("loadNotes memoizes across calls and findRelatedNotes scores arc & tag overlap", () => {
  const first = loadNotes();
  const second = loadNotes();
  assert.strictEqual(first, second, "memoized loadNotes returns identical array reference when files unchanged");
  assert.equal(first.length, 10);
  const sampleNote = first.find((n) => n.slug === "fixed-point-eq-without-an-fpu");
  const related = findRelatedNotes(sampleNote, first, 3);
  assert.equal(related.length, 3);
  assert.ok(related.every((r) => r.slug !== sampleNote.slug));
});

test("github repo signals parse repo names, format push timestamps, and map cleanly", () => {
  assert.deepEqual(extractRepoName("https://github.com/Thundercok/agent-p"), {
    owner: "Thundercok",
    name: "agent-p",
  });
  assert.deepEqual(extractRepoName("https://github.com/Thundercok/chip-player.git"), {
    owner: "Thundercok",
    name: "chip-player",
  });
  assert.equal(extractRepoName("https://example.com/not-github"), null);

  const now = Date.parse("2026-12-21T12:00:00Z");
  assert.equal(formatRelativePush("2026-12-21T08:00:00Z", now), "pushed today");
  assert.equal(formatRelativePush("2026-12-20T08:00:00Z", now), "pushed 1d ago");
  assert.equal(formatRelativePush("2026-12-18T08:00:00Z", now), "pushed 3d ago");
  assert.equal(formatRelativePush("2026-11-30T08:00:00Z", now), "pushed 3w ago");
  assert.equal(formatRelativePush("2025-01-15T08:00:00Z", now), "pushed jan 2025");
  assert.equal(formatRelativePush("", now), "");

  const p0 = PROJECTS.find((p) => p.slug === "agent-p") || PROJECTS[0];
  const p0Repo = extractRepoName(p0.repo);
  const mapped = mapGitHubReposToProjects(
    [
      {
        name: p0Repo.name,
        stargazers_count: 14,
        forks_count: 3,
        language: "TypeScript",
        pushed_at: "2026-12-18T08:00:00Z",
      },
      {
        name: "unrelated-repo",
        stargazers_count: 99,
        forks_count: 10,
        language: "Python",
        pushed_at: "2026-12-21T00:00:00Z",
      },
    ],
    PROJECTS,
    now
  );
  assert.equal(mapped.source, "github-api");
  assert.equal(mapped.matched, 1);
  assert.equal(mapped.totalStars, 14);
  assert.equal(mapped.repos[p0.slug].stars, 14);
  assert.equal(mapped.repos[p0.slug].forks, 3);
  assert.equal(mapped.repos[p0.slug].language, "TypeScript");
  assert.equal(mapped.repos[p0.slug].pushedLabel, "pushed 3d ago");

  const empty = mapGitHubReposToProjects([], PROJECTS, now);
  assert.equal(empty.source, "unavailable");
  assert.equal(empty.matched, 0);
  assert.deepEqual(empty.repos, {});
});

test("asset-pack minifies CSS and all client JS files cleanly without syntax errors", () => {
  assert.equal(negotiateEncoding("gzip, deflate, br"), "br");
  assert.equal(negotiateEncoding("gzip, deflate"), "gzip");
  assert.equal(negotiateEncoding("identity"), "");

  const cssOut = minifyCss("/* comment */ .a { color: red; } @media (min-width: 10px) and (max-width: 20px) { .b { content: '/* keep */'; } }");
  assert.ok(!cssOut.includes("comment"));
  assert.ok(cssOut.includes("and (max-width:20px)"));
  assert.ok(cssOut.includes("'/* keep */'"));

  const jsFiles = ["main.js", "ink.js", "tiny-lm.js", "lib/studio-math.js", "public/sw.js"];
  for (const rel of jsFiles) {
    const raw = fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
    const min = minifyJs(raw);
    assert.ok(min.length < raw.length, `${rel} shrinks after minification`);
    assert.doesNotThrow(() => new Function(min), `${rel} remains valid JS after minification`);
  }
  const minInk = minifyJs(fs.readFileSync(path.join(__dirname, "..", "ink.js"), "utf8"));
  assert.ok(minInk.includes("#version 300 es\nprecision highp float;"), "ink.js preserves GLSL #version newline");
});


