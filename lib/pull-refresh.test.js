const test = require('node:test');
const assert = require('node:assert/strict');
const {
  PTR_THRESHOLD_PX,
  PTR_MAX_OFFSET_PX,
  computePullState,
  evaluatePullDirection,
} = require('../js/core.js');

test('computePullState applies rubber-band damping and arms past threshold', () => {
  const zero = computePullState(0);
  assert.deepEqual(zero, { offsetPx: 0, progress: 0, armed: false });

  const neg = computePullState(-25);
  assert.deepEqual(neg, { offsetPx: 0, progress: 0, armed: false });

  const gentle = computePullState(40);
  assert.ok(gentle.offsetPx > 0 && gentle.offsetPx < PTR_THRESHOLD_PX);
  assert.equal(gentle.armed, false);

  const deep = computePullState(260);
  assert.ok(deep.offsetPx >= PTR_THRESHOLD_PX);
  assert.ok(deep.offsetPx < PTR_MAX_OFFSET_PX);
  assert.equal(deep.armed, true);
  assert.equal(deep.progress, 1);
});

test('evaluatePullDirection accepts downward pulls and rejects horizontal/upward swipes', () => {
  assert.equal(evaluatePullDirection(3, 4), 'undecided');
  assert.equal(evaluatePullDirection(4, 28), 'pull');
  assert.equal(evaluatePullDirection(32, 14), 'cancel'); // horizontal heatmap swipe
  assert.equal(evaluatePullDirection(-30, 12), 'cancel'); // left heatmap swipe
  assert.equal(evaluatePullDirection(2, -22), 'cancel'); // normal upward scroll
});
