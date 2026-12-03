const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_CLICK_RIPPLES,
  clampPoint,
  computeThemeRippleGeometry,
  computeParallaxTargets,
} = require('../js/ambient.js');

test('clampPoint clamps coordinates safely within viewport bounds', () => {
  assert.deepEqual(clampPoint(-50, 2000, 1440, 900), { x: 0, y: 900 });
  assert.deepEqual(clampPoint(28, 120, 1440, 900), { x: 28, y: 120 });
  assert.deepEqual(clampPoint(NaN, Infinity, 1000, 800), { x: 500, y: 400 });
});

test('computeThemeRippleGeometry returns radius large enough to reach the farthest viewport corner', () => {
  const topLeft = computeThemeRippleGeometry(26, 80, 1440, 900);
  assert.equal(topLeft.x, 26);
  assert.equal(topLeft.y, 80);
  const farthest = Math.hypot(1440 - 26, 900 - 80);
  assert.ok(topLeft.radius >= Math.ceil(farthest));

  const center = computeThemeRippleGeometry(720, 450, 1440, 900);
  assert.ok(center.radius < topLeft.radius);
  assert.ok(MAX_CLICK_RIPPLES >= 2 && MAX_CLICK_RIPPLES <= 8);
});

test('computeParallaxTargets returns zero at viewport center and symmetric opposing offsets at edges', () => {
  const center = computeParallaxTargets(720, 450, 1440, 900);
  assert.equal(center.nx, 0);
  assert.equal(center.ny, 0);
  assert.equal(center.vineLeftX, 0);
  assert.equal(center.vineRightX, 0);

  const rightBottom = computeParallaxTargets(1440, 900, 1440, 900);
  assert.equal(rightBottom.nx, 1);
  assert.equal(rightBottom.ny, 1);
  assert.equal(rightBottom.vineLeftX, -9);
  assert.equal(rightBottom.vineRightX, 9);
  assert.equal(rightBottom.vineLeftY, -7);
  assert.equal(rightBottom.vineRightY, 7);
});
