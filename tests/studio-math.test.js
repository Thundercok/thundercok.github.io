const test = require("node:test");
const assert = require("node:assert/strict");
const StudioMath = require("../lib/studio-math");
const { renderSchematic } = require("../lib/schematics");
const {
  renderMacLightsIcon,
  renderMacDiceIcon,
  renderMacFolderIcon,
  renderMacNoteIcon,
  renderMonitorStandSvg,
} = require("../lib/room-hardware");
const { PROJECTS } = require("../data/projects");

test("computeRoomParallax separates foreground props from recessed wall cleanly and stays edge-safe", () => {
  const center = StudioMath.computeRoomParallax(0, 0, { viewportW: 1440 });
  assert.equal(center.wallX, 0);
  assert.equal(center.propsX, 0);
  assert.equal(center.rx, 0);
  assert.equal(center.ry, 0);

  const right = StudioMath.computeRoomParallax(1, -0.5, { viewportW: 1440 });
  assert.ok(right.wallX > 0, "recessed wall shifts slightly right when looking right");
  assert.ok(right.propsX < 0, "foreground props shift left relative to wall under first-person parallax");
  assert.ok(Math.abs(right.propsX) > Math.abs(right.deskX), "foreground props have stronger parallax than mid-desk");
  assert.ok(Math.abs(right.propsX) <= 26, "foreground props offset stays strictly bounded");

  const mobile = StudioMath.computeRoomParallax(1, 1, { viewportW: 390 });
  assert.ok(Math.abs(mobile.propsX) < Math.abs(right.propsX), "mobile parallax amplitude is gently attenuated");

  const overlay = StudioMath.computeRoomParallax(1, 1, { viewportW: 1440, overlayOpen: true });
  assert.ok(Math.abs(overlay.propsX) < 6, "room settles quietly while a drawer is open");
});

test("dampRoomParallax converges smoothly and snaps immediately under reducedMotion", () => {
  const state = StudioMath.computeRoomParallax(0, 0, { viewportW: 1440 });
  const target = StudioMath.computeRoomParallax(0.9, -0.6, { viewportW: 1440 });

  let moving = true;
  let frames = 0;
  while (moving && frames < 180) {
    moving = StudioMath.dampRoomParallax(state, target, 1 / 60, false);
    frames++;
  }
  assert.equal(moving, false, "room parallax settles cleanly");
  assert.ok(frames > 12 && frames < 150, `converged smoothly in ${frames} frames`);
  assert.equal(state.propsX, target.propsX);
  assert.equal(state.ry, target.ry);

  const rmState = StudioMath.computeRoomParallax(0, 0, { viewportW: 1440 });
  const rmMoving = StudioMath.dampRoomParallax(rmState, target, 1 / 60, true);
  assert.equal(rmMoving, false);
  assert.equal(rmState.propsX, target.propsX);
});

test("three-mood lamp lighting and mood cycle advance day -> dusk -> night -> day", () => {
  assert.equal(StudioMath.nextMood("day"), "dusk");
  assert.equal(StudioMath.nextMood("dusk"), "night");
  assert.equal(StudioMath.nextMood("night"), "day");

  const dayLight = StudioMath.computeLampLight("day", 0, 0);
  const duskLight = StudioMath.computeLampLight("dusk", 0, 0);
  const nightLight = StudioMath.computeLampLight("night", 0, 0);
  assert.ok(nightLight.intensity > duskLight.intensity && duskLight.intensity > dayLight.intensity);
  assert.equal(nightLight.hue, "amber");
  assert.equal(duskLight.hue, "peach");
});

test("drawer state machine enforces a single active drawer and toggles cleanly", () => {
  assert.equal(StudioMath.selectActiveDrawer(null, "projects"), "projects");
  assert.equal(StudioMath.selectActiveDrawer("projects", "notes"), "notes");
  assert.equal(StudioMath.selectActiveDrawer("notes", "notes"), null);
  assert.equal(StudioMath.selectActiveDrawer("about", "unknown"), null);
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
    assert.notEqual(low, cur, "surprise dice never lands on current index (low)");
    assert.notEqual(high, cur, "surprise dice never lands on current index (high)");
    assert.ok(low >= 0 && low < 9 && high >= 0 && high < 9);
  }
});

test("all 9 projects have concise monitor copy, cheeky quips, valid schematics, and zero interactive demo hooks", () => {
  assert.equal(PROJECTS.length, 9);
  const live = PROJECTS.filter((p) => p.site);
  assert.equal(live.length, 3, "three projects have live websites");
  for (const p of PROJECTS) {
    assert.ok(p.problem && p.problem.length > 20, `${p.slug} has a problem statement`);
    assert.ok(Array.isArray(p.decisions) && p.decisions.length >= 2, `${p.slug} lists engineering decisions`);
    assert.ok(p.results && p.results.length > 20, `${p.slug} states real results/status`);
    assert.ok(!JSON.stringify(p).includes("VRPTW-VI.pdf"), `${p.slug} has no broken PDF link`);
    assert.ok(p.monitorMeta && p.monitorMeta.length <= 36, `${p.slug} has concise non-truncating monitorMeta`);
    assert.ok(p.monitorDesc && p.monitorDesc.length <= 104, `${p.slug} has concise non-truncating monitorDesc`);
    assert.ok(p.quip && p.quip.length >= 10 && p.quip.length <= 64, `${p.slug} has cheeky hover quip`);
    assert.ok(p.site || p.repo, `${p.slug} has a direct product redirect URL`);
    assert.equal(p.demo, undefined, `${p.slug} has gutted interactive demo metadata`);
    const svg = renderSchematic(p.schematic, p.title);
    assert.ok(svg.startsWith("<svg") && svg.includes("</svg>"), `${p.slug} renders valid inline SVG`);
  }

  for (const fn of [renderMacLightsIcon, renderMacDiceIcon, renderMacFolderIcon, renderMacNoteIcon, renderMonitorStandSvg]) {
    const out = fn();
    assert.ok(out.startsWith("<svg") && out.includes("</svg>"), `${fn.name} renders valid SVG`);
  }
});
