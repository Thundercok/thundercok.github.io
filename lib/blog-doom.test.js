const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  SEED_POSTS,
  slugifyTitle,
  estimateReadMinutes,
  normalizePostInput,
  createBlogStore,
} = require('./blog-store.js');
const { filterBlogPosts, paginateBlogPosts, parseMarkdownBlocks } = require('../js/core.js');
const { KONAMI_SEQ, CHEAT_SEQ, createCheatDetector } = require('../js/doom.js');
const {
  fuzzyScore,
  computeNuclearHexagram,
  hammingDistance6,
  computeHexagramTransition,
  computeRbjBiquad,
  evalBiquadDb,
  toFixedPointQ,
  evaluateVrptwRoute,
  scoreVrptwSolution,
  runVrptwRuinAndRepair,
} = require('../js/lab.js');

test('slugifyTitle normalizes diacritics and punctuation into clean URL slugs', () => {
  assert.equal(slugifyTitle('Huy Huỳnh: Notes on DDQN + ALNS!'), 'huy-huynh-notes-on-ddqn-alns');
  assert.ok(slugifyTitle('   ').startsWith('post-'));
});

test('estimateReadMinutes computes sane reading durations', () => {
  assert.equal(estimateReadMinutes('short note'), 1);
  const longText = new Array(540).fill('word').join(' ');
  assert.equal(estimateReadMinutes(longText), 3);
});

test('normalizePostInput validates input and auto-generates summary', () => {
  const badTitle = normalizePostInput({ title: 'hi', body: 'This body is definitely long enough.' });
  assert.ok(badTitle.error);

  const badBody = normalizePostInput({ title: 'Valid Title', body: 'too short' });
  assert.ok(badBody.error);

  const ok = normalizePostInput({
    title: 'My Custom Experiment',
    category: 'unknown-category',
    body: '## Heading\n\nFirst real paragraph explaining how selective abstention works in practice.',
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.post.slug, 'my-custom-experiment');
  assert.equal(ok.post.category, 'notes');
  assert.equal(ok.post.builtin, false);
  assert.ok(ok.post.summary.includes('Heading'));
});

test('createBlogStore persists custom posts, deduplicates slugs, and protects built-in posts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'huy-blog-test-'));
  const dataFile = path.join(tmpDir, 'posts.json');

  try {
    const store = createBlogStore(dataFile);
    const initial = store.listPosts();
    assert.equal(initial.length, SEED_POSTS.length);
    assert.equal(SEED_POSTS.length, 10);

    const created1 = store.addPost({
      title: 'Test Field Note',
      category: 'systems',
      body: 'Testing JSON persistence across store reloads with enough body characters.',
    });
    assert.equal(created1.post.slug, 'test-field-note');

    const created2 = store.addPost({
      title: 'Test Field Note',
      category: 'notes',
      body: 'A second post with the same title gets a deduplicated slug cleanly.',
    });
    assert.equal(created2.post.slug, 'test-field-note-2');

    // Built-in posts cannot be deleted
    const delBuiltin = store.deletePost(SEED_POSTS[0].slug);
    assert.equal(delBuiltin.status, 403);

    // Reload from disk to verify persistence
    const reloaded = createBlogStore(dataFile);
    assert.equal(reloaded.listPosts().length, SEED_POSTS.length + 2);

    const removed = reloaded.deletePost('test-field-note');
    assert.equal(removed.removed.slug, 'test-field-note');
    assert.equal(reloaded.listPosts().length, SEED_POSTS.length + 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('filterBlogPosts filters by category and full-text query case-insensitively', () => {
  const onlyReasoning = filterBlogPosts(SEED_POSTS, 'reasoning', '');
  assert.equal(onlyReasoning.length, 3);
  assert.ok(onlyReasoning.every((p) => p.category === 'reasoning'));

  const queryHit = filterBlogPosts(SEED_POSTS, 'all', 'kubelka');
  assert.equal(queryHit.length, 1);
  assert.equal(queryHit[0].slug, 'kubelka-munk-makeup-optics-in-browser');

  const miss = filterBlogPosts(SEED_POSTS, 'notes', 'kubelka');
  assert.equal(miss.length, 0);
});

test('paginateBlogPosts slices essays cleanly across load-more steps', () => {
  const p1 = paginateBlogPosts(SEED_POSTS, 5, 4);
  assert.equal(p1.shown, 5);
  assert.equal(p1.total, 10);
  assert.equal(p1.remaining, 5);
  assert.equal(p1.nextBatch, 4);
  assert.equal(p1.hasMore, true);
  assert.equal(p1.progressPct, 50);

  const p2 = paginateBlogPosts(SEED_POSTS, 9, 4);
  assert.equal(p2.shown, 9);
  assert.equal(p2.remaining, 1);
  assert.equal(p2.nextBatch, 1);
  assert.equal(p2.hasMore, true);

  const p3 = paginateBlogPosts(SEED_POSTS, 13, 4);
  assert.equal(p3.shown, 10);
  assert.equal(p3.remaining, 0);
  assert.equal(p3.nextBatch, 0);
  assert.equal(p3.hasMore, false);
  assert.equal(p3.progressPct, 100);
});

test('parseMarkdownBlocks parses headings, lists, blockquotes, code blocks, and paragraphs safely', () => {
  const md = [
    'Intro paragraph line.',
    '',
    '## Section Title',
    '',
    '- first item',
    '- second item',
    '',
    '> quoted thought',
    '',
    '```python',
    'print("hello")',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['p', 'h2', 'list', 'quote', 'code']
  );
  assert.deepEqual(blocks[2].items, ['first item', 'second item']);
  assert.equal(blocks[4].lang, 'python');
  assert.equal(blocks[4].text, 'print("hello")');
});

test('createCheatDetector triggers on IDDQD and Konami Code without false positives', () => {
  let count = 0;
  const push = createCheatDetector(() => {
    count += 1;
  });

  // Noise then IDDQD (mixed case)
  ['x', 'y', 'I', 'd', 'D', 'q'].forEach((k) => assert.equal(push(k), false));
  assert.equal(push('d'), true);
  assert.equal(count, 1);

  // Full Konami sequence
  for (let i = 0; i < KONAMI_SEQ.length - 1; i += 1) {
    assert.equal(push(KONAMI_SEQ[i]), false);
  }
  assert.equal(push(KONAMI_SEQ[KONAMI_SEQ.length - 1]), true);
  assert.equal(count, 2);
  assert.equal(CHEAT_SEQ.join(''), 'iddqd');
});

test('fuzzyScore matches subsequences, ranks tight matches higher, and rejects misses', () => {
  const tight = fuzzyScore('smol', 'Agent-P · SmolLM2 in browser');
  const loose = fuzzyScore('smol', 'Systems, Models, Optimization, Lab');
  assert.ok(tight && loose);
  assert.ok(tight.score > loose.score);
  assert.equal(tight.indices.length, 4);
  assert.equal(fuzzyScore('xyzzy', 'Agent-P'), null);
});

test('I Ching Z2^6 lattice computes exact nuclear hexagrams and XOR Hamming transitions', () => {
  assert.equal(computeNuclearHexagram(0b111111), 0b111111);
  assert.equal(computeNuclearHexagram(0b000000), 0b000000);
  assert.equal(hammingDistance6(0b101010, 0b100011), 2);

  const tr = computeHexagramTransition(0b101010, 0b001001);
  assert.equal(tr.primary.bits, 0b101010);
  assert.equal(tr.transformed.bits, 0b100011);
  assert.equal(tr.hamming, 2);
  assert.equal(tr.nuclear.bits, computeNuclearHexagram(0b101010));
});

test('RBJ biquad EQ supports bit-exact bypass, peaking response, and Q28/Q30 int32 scaling', () => {
  const flat = computeRbjBiquad('peaking', 1000, 0, 1.4, 48000);
  assert.equal(flat.bypass, true);
  assert.equal(evalBiquadDb(flat, 1000, 48000), 0);

  const boosted = computeRbjBiquad('peaking', 1000, 6, 1.4, 48000);
  assert.equal(boosted.bypass, false);
  const gainAt1k = evalBiquadDb(boosted, 1000, 48000);
  assert.ok(Math.abs(gainAt1k - 6) < 0.15);

  const q = toFixedPointQ(boosted);
  assert.ok(Number.isInteger(q.b0_q28));
  assert.ok(Number.isInteger(q.a1_q30));
});

test('VRPTW ALNS ruin-and-repair enforces feasibility and never worsens the solution', () => {
  const depot = { id: 0, x: 320, y: 180, ready: 0, due: 1600, service: 0, demand: 0 };
  const nodes = [
    { id: 1, x: 260, y: 140, demand: 2, ready: 0, due: 600, service: 15 },
    { id: 2, x: 240, y: 120, demand: 2, ready: 0, due: 600, service: 15 },
    { id: 3, x: 390, y: 220, demand: 2, ready: 0, due: 600, service: 15 },
    { id: 4, x: 410, y: 240, demand: 2, ready: 0, due: 600, service: 15 },
  ];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const initial = [[1], [2], [3], [4]];
  const before = scoreVrptwSolution(initial, nodeMap, depot, 10);
  assert.equal(before.feasible, true);
  assert.equal(evaluateVrptwRoute([1, 2], nodeMap, depot, 10).feasible, true);

  let curr = initial;
  for (let i = 0; i < 15; i += 1) {
    curr = runVrptwRuinAndRepair(curr, nodes, depot, 10);
  }
  const after = scoreVrptwSolution(curr, nodeMap, depot, 10);
  assert.equal(after.feasible, true);
  assert.ok(after.vehicles <= before.vehicles);
});
