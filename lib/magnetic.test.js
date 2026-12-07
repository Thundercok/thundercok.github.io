const test = require('node:test');
const assert = require('node:assert/strict');
const {
  computeMagneticOffset,
  computeCardTilt,
  computeHeatmapRipple,
  computeTooltipCoords,
} = require('../js/core.js');

test('computeMagneticOffset returns zero at tile center and for invalid rects', () => {
  const rect = { left: 100, top: 200, width: 320, height: 180 };
  assert.deepEqual(computeMagneticOffset(260, 290, rect), { x: 0, y: 0 });
  assert.deepEqual(computeMagneticOffset(100, 100, null), { x: 0, y: 0 });
  assert.deepEqual(computeMagneticOffset(100, 100, { left: 0, top: 0, width: 0, height: 100 }), { x: 0, y: 0 });
});

test('computeMagneticOffset pulls subtly toward cursor and clamps outside edges', () => {
  const rect = { left: 100, top: 200, width: 320, height: 180 };
  assert.deepEqual(computeMagneticOffset(420, 380, rect), { x: 5, y: 4 });
  assert.deepEqual(computeMagneticOffset(100, 200, rect), { x: -5, y: -4 });
  assert.deepEqual(computeMagneticOffset(900, -500, rect), { x: 5, y: -4 });
  assert.deepEqual(computeMagneticOffset(340, 335, rect), { x: 2.5, y: 2 });
});

test('computeCardTilt computes clamped 3D perspective angles and spotlight percentages', () => {
  const rect = { left: 100, top: 200, width: 320, height: 160 };
  assert.deepEqual(computeCardTilt(260, 280, rect, 6), { rotateX: 0, rotateY: 0, spotX: 50, spotY: 50 });
  // Top-left corner tilts toward pointer
  assert.deepEqual(computeCardTilt(100, 200, rect, 6), { rotateX: 6, rotateY: -6, spotX: 0, spotY: 0 });
  // Bottom-right corner tilts opposite
  assert.deepEqual(computeCardTilt(420, 360, rect, 6), { rotateX: -6, rotateY: 6, spotX: 100, spotY: 100 });
  // Invalid rect returns neutral center
  assert.deepEqual(computeCardTilt(200, 200, null), { rotateX: 0, rotateY: 0, spotX: 50, spotY: 50 });
});

test('computeHeatmapRipple computes radial wave delay and attenuated scale within radius', () => {
  const origin = computeHeatmapRipple(10, 3, 10, 3, 5);
  assert.deepEqual(origin, { delayMs: 0, scale: 1.44 });
  const neighbor = computeHeatmapRipple(10, 3, 13, 3, 5);
  assert.ok(neighbor && neighbor.delayMs > 0 && neighbor.scale < origin.scale);
  // Outside max radius returns null
  assert.equal(computeHeatmapRipple(10, 3, 20, 3, 5), null);
});

test('computeTooltipCoords tracks cursor relative to calendar block and clamps edges', () => {
  const blockRect = { left: 200, top: 300, width: 640, height: 220 };
  assert.deepEqual(computeTooltipCoords(520, 410, blockRect, 180, 14), { x: 320, y: 96 });
  assert.deepEqual(computeTooltipCoords(210, 380, blockRect, 180, 14), { x: 100, y: 66 });
  assert.deepEqual(computeTooltipCoords(835, 380, blockRect, 180, 14), { x: 540, y: 66 });
  assert.deepEqual(computeTooltipCoords(520, 305, blockRect, 180, 14), { x: 320, y: 28 });
  assert.deepEqual(computeTooltipCoords(520, 410, null), { x: 0, y: 0 });
});
