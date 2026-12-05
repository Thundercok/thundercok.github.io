const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_CLICK_RIPPLES,
  MAX_CLICK_BLOOMS,
  clampPoint,
  computeThemeRippleGeometry,
  pickBloomColor,
  computeClickGlowOffset,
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
  assert.ok(MAX_CLICK_BLOOMS >= 3 && MAX_CLICK_BLOOMS <= 8);
});

test('pickBloomColor cycles look-specific watercolor palettes safely', () => {
  const first = pickBloomColor('purpl', 0);
  const second = pickBloomColor('purpl', 1);
  const wrapped = pickBloomColor('purpl', 4);
  assert.ok(first.core && first.mid);
  assert.notEqual(first.core, second.core);
  assert.deepEqual(wrapped, first);
  // Unknown look falls back to purpl cleanly
  assert.deepEqual(pickBloomColor('unknown', 0), first);
});

test('computeClickGlowOffset maps click position relative to viewport center', () => {
  assert.deepEqual(computeClickGlowOffset(720, 450, 1440, 900), { gx: 0, gy: 0 });
  assert.deepEqual(computeClickGlowOffset(100, 100, 1440, 900), { gx: -620, gy: -350 });
  assert.deepEqual(computeClickGlowOffset(2000, -50, 1440, 900), { gx: 720, gy: -450 });
});
