const test = require("node:test");
const assert = require("node:assert/strict");
const TinyLM = require("./tiny-lm.js");
const { parseGitHubContributions, loadNotes } = require("./server.js");

test("quantizeInt8 preserves bounds and achieves 4x memory compression", () => {
  const vec = TinyLM.embedFp32("fixed point q28 q30 biquad overflow check");
  const qv = TinyLM.quantizeInt8(vec);

  assert.equal(qv.q.length, TinyLM.DIM);
  assert.ok(qv.q instanceof Int8Array);
  assert.equal(vec.byteLength / qv.q.byteLength, 4);
  for (let i = 0; i < qv.q.length; i++) {
    assert.ok(qv.q[i] >= -127 && qv.q[i] <= 127);
  }
});

test("int8Cosine yields high self-similarity and separates unrelated topics", () => {
  const a = TinyLM.quantizeInt8(TinyLM.embedFp32("kubelka munk lipstick optical scattering"));
  const b = TinyLM.quantizeInt8(TinyLM.embedFp32("kubelka munk lipstick optical scattering"));
  const c = TinyLM.quantizeInt8(TinyLM.embedFp32("vehicle routing time windows alns"));

  const same = TinyLM.int8Cosine(a, b);
  const diff = TinyLM.int8Cosine(a, c);
  assert.ok(same > 0.99, `expected self-similarity > 0.99, got ${same}`);
  assert.ok(same > diff + 0.3, `expected self (${same}) >> diff (${diff})`);
});

test("buildTinyIndex and queryTinyIndex flip accurately across all 5 sample queries", () => {
  const index = TinyLM.buildTinyIndex(TinyLM.AGENT_P_CORPUS);
  assert.equal(index.entries.length, 6);
  assert.equal(index.ratio, 4);

  const cases = [
    ["lipstick scattering", 5],
    ["fixed point overflow", 2],
    ["why plain sft hurts", 4],
    ["time window slack", 3],
    ["hexagram nuclear bits", 6]
  ];

  for (const [query, expectedPage] of cases) {
    const res = TinyLM.queryTinyIndex(index, query, 3);
    assert.ok(res.hits.length >= 1, `no hits for "${query}"`);
    assert.equal(
      res.hits[0].page,
      expectedPage,
      `query "${query}" matched p.${res.hits[0].page} (${res.hits[0].title}) instead of p.${expectedPage}`
    );
    assert.ok(res.hits[0].anchor && res.hits[0].anchor.length > 10, `expected anchor span for "${query}"`);
  }
});

test("buildSiteIndex and searchSiteIndex semantically retrieve real markdown notes", () => {
  const notes = loadNotes();
  assert.ok(notes.length >= 10, `expected at least 10 notes, got ${notes.length}`);

  const items = notes.map((n) => ({
    id: n.slug,
    kind: "note",
    title: n.title,
    sub: n.description,
    text: n.plain,
    tags: n.tags,
    href: `/notes/${n.slug}`
  }));
  const idx = TinyLM.buildSiteIndex(items);

  const q1 = TinyLM.searchSiteIndex(idx, "rust chat terminal", 3);
  assert.ok(q1.length > 0 && q1[0].item.id.includes("aio-cli"), `expected aio-cli note, got ${q1[0] && q1[0].item.id}`);

  const q2 = TinyLM.searchSiteIndex(idx, "lipstick scattering", 3);
  assert.ok(q2.length > 0 && q2[0].item.id.includes("kubelka-munk"), `expected kubelka-munk note, got ${q2[0] && q2[0].item.id}`);

  const q3 = TinyLM.searchSiteIndex(idx, "vietnamese id checksum", 3);
  assert.ok(q3.length > 0 && q3[0].item.id.includes("verified-document-intake"), `expected verified-document-intake note, got ${q3[0] && q3[0].item.id}`);
});

test("parseGitHubContributions extracts dates, levels, and yearly total", () => {
  const sampleHtml = `
    <h2>1,284 contributions in the last year</h2>
    <table>
      <td data-date="2026-12-18" data-level="4" class="ContributionCalendar-day"></td>
      <td data-date="2026-12-17" data-level="2" class="ContributionCalendar-day"></td>
      <td data-date="2026-12-16" data-level="0" class="ContributionCalendar-day"></td>
    </table>
  `;
  const parsed = parseGitHubContributions(sampleHtml);
  assert.equal(parsed.total, 1284);
  assert.equal(parsed.days.length, 3);
  assert.deepEqual(parsed.days[0], { date: "2026-12-16", level: 0 });
  assert.deepEqual(parsed.days[2], { date: "2026-12-18", level: 4 });

  const yearHtml = `<h2>5,523 contributions in 2026</h2><td data-date="2026-01-01" data-level="3"></td>`;
  const parsedYear = parseGitHubContributions(yearHtml);
  assert.equal(parsedYear.total, 5523);
  assert.deepEqual(parsedYear.days, [{ date: "2026-01-01", level: 3 }]);
});
