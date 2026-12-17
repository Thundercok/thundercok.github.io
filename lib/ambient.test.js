const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_CLICK_RIPPLES,
  MAX_CLICK_BLOOMS,
  MAX_SHADER_CLICKS,
  FLUID_PRESETS,
  clampPoint,
  computeThemeRippleGeometry,
  pickBloomColor,
  computeClickGlowOffset,
  computeFluidPointerImpulse,
  resolveFluidConfig,
  sampleStreamField,
  parseRgbTriplet,
  lerpColor,
  computeCanvasDimensions,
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
  assert.ok(MAX_SHADER_CLICKS >= 4 && MAX_SHADER_CLICKS <= 8);
});

test('pickBloomColor cycles look-specific watercolor palettes safely', () => {
  const first = pickBloomColor('purpl', 0);
  const second = pickBloomColor('purpl', 1);
  const wrapped = pickBloomColor('purpl', 4);
  assert.ok(first.core && first.mid && Array.isArray(first.rgb));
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

test('computeFluidPointerImpulse maps screen pointer motion into clamped WebGL fluid velocity', () => {
  const impulse = computeFluidPointerImpulse({ x: 200, y: 400 }, { x: 240, y: 360 }, 1440, 900);
  assert.ok(impulse.vx > 0 && impulse.vx <= 1);
  assert.ok(impulse.vy > 0 && impulse.vy <= 1); // upward screen movement = +v in WebGL UV
  assert.ok(impulse.speed > 0 && impulse.speed <= 1);
  assert.ok(impulse.u > 0 && impulse.u < 1 && impulse.v > 0 && impulse.v < 1);
  // Extreme jump clamps cleanly within [-1, 1]
  const extreme = computeFluidPointerImpulse({ x: 0, y: 0 }, { x: 1440, y: 900 }, 1440, 900);
  assert.equal(extreme.vx, 1);
  assert.equal(extreme.vy, -1);
  assert.equal(extreme.speed, 1);
});

test('parseRgbTriplet parses CSS space-separated triplets, hex strings, and fallbacks', () => {
  const parsed = parseRgbTriplet('241 238 248');
  assert.ok(Math.abs(parsed[0] - 241 / 255) < 1e-6);
  assert.ok(Math.abs(parsed[1] - 238 / 255) < 1e-6);
  assert.ok(Math.abs(parsed[2] - 248 / 255) < 1e-6);

  const hex = parseRgbTriplet('#ff8000');
  assert.ok(Math.abs(hex[0] - 1) < 1e-6);
  assert.ok(Math.abs(hex[1] - 128 / 255) < 1e-6);
  assert.ok(Math.abs(hex[2] - 0) < 1e-6);

  const fb = [0.2, 0.3, 0.4];
  assert.deepEqual(parseRgbTriplet('invalid', fb), fb);
});

test('lerpColor interpolates RGB colors smoothly within [0, 1]', () => {
  assert.deepEqual(lerpColor([0, 0.2, 1], [1, 0.6, 0], 0.5), [0.5, 0.4, 0.5]);
  assert.deepEqual(lerpColor([0.1, 0.2, 0.3], [0.9, 0.8, 0.7], 0), [0.1, 0.2, 0.3]);
  assert.deepEqual(lerpColor([0.1, 0.2, 0.3], [0.9, 0.8, 0.7], 2), [0.9, 0.8, 0.7]);
});

test('computeCanvasDimensions caps backing buffer for GPU performance', () => {
  const standard = computeCanvasDimensions(1440, 900, 2, 0.78);
  assert.ok(standard.width >= 320 && standard.width <= 1360);
  assert.ok(standard.height >= 240 && standard.height <= 1360);

  const huge = computeCanvasDimensions(5120, 2880, 3, 0.9);
  assert.ok(huge.width <= 1360 && huge.height <= 1360);
});

test('resolveFluidConfig resolves known presets, falls back to silk, and clamps mixSpeed', () => {
  assert.deepEqual(Object.keys(FLUID_PRESETS).sort(), ['mist', 'silk', 'vortex', 'wet']);

  const silkFast = resolveFluidConfig('silk', 2.0);
  const silkSlow = resolveFluidConfig('silk', 0.5);
  assert.equal(silkFast.preset, 'silk');
  assert.equal(silkFast.mixSpeed, 2.0);
  assert.ok(silkFast.dyeAdvect > silkSlow.dyeAdvect);
  assert.ok(silkFast.autoInterval < silkSlow.autoInterval);

  const vortex = resolveFluidConfig('vortex', 9.9);
  assert.equal(vortex.preset, 'vortex');
  assert.equal(vortex.mixSpeed, 2.2);

  const fallback = resolveFluidConfig('nonexistent', 0.05);
  assert.equal(fallback.preset, 'silk');
  assert.equal(fallback.mixSpeed, 0.4);
});

test('sampleStreamField produces finite evolving curl velocity and responds to pointer and shockwaves', () => {
  const cfg = resolveFluidConfig('silk', 1.0);
  const calmPtr = { x: 0.5, y: 0.5, vx: 0, vy: 0, energy: 0 };
  const f0 = sampleStreamField(0.18, 0.35, 1.0, calmPtr, [], cfg);
  const f1 = sampleStreamField(0.18, 0.35, 2.4, calmPtr, [], cfg);

  assert.ok(Number.isFinite(f0.vx) && Number.isFinite(f0.vy) && Number.isFinite(f0.speed));
  assert.ok(f0.speed > 0.05);
  // Field must evolve dynamically over time (never static!)
  assert.ok(Math.hypot(f1.vx - f0.vx, f1.vy - f0.vy) > 0.05);

  // Active cursor near sample point deflects flow vector
  const activePtr = { x: 0.22, y: 0.65, vx: 0.6, vy: 0.3, energy: 0.9 };
  const fPtr = sampleStreamField(0.18, 0.35, 1.0, activePtr, [], cfg);
  assert.ok(Math.hypot(fPtr.vx - f0.vx, fPtr.vy - f0.vy) > 0.2);

  // Expanding click shockwave pushes field radially along wave front
  const shock = [{ u: 0.14, v: 0.65, t0: 0.85, strength: 1.0 }];
  const fShock = sampleStreamField(0.18, 0.35, 1.0, calmPtr, shock, cfg);
  assert.ok(Math.hypot(fShock.vx - f0.vx, fShock.vy - f0.vy) > 0.1);
});

