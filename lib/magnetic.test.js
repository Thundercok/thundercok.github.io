const test = require('node:test');
const assert = require('node:assert/strict');
const { computeMagneticOffset, computeTooltipCoords } = require('../js/core.js');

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
  // Far beyond tile edges clamps cleanly to max offsets
  assert.deepEqual(computeMagneticOffset(900, -500, rect), { x: 5, y: -4 });
  // Halfway toward right-bottom produces proportional offset
  assert.deepEqual(computeMagneticOffset(340, 335, rect), { x: 2.5, y: 2 });
});

test('computeTooltipCoords tracks cursor relative to calendar block and clamps edges', () => {
  const blockRect = { left: 200, top: 300, width: 640, height: 220 };
  // Center cursor tracks smoothly with vertical offset
  assert.deepEqual(computeTooltipCoords(520, 410, blockRect, 180, 14), { x: 320, y: 96 });
  // Near left/right edges clamps safely inside calendar container
  assert.deepEqual(computeTooltipCoords(210, 380, blockRect, 180, 14), { x: 100, y: 66 });
  assert.deepEqual(computeTooltipCoords(835, 380, blockRect, 180, 14), { x: 540, y: 66 });
  // Near top edge clamps to safe minimum y so tooltip never clips above block
  assert.deepEqual(computeTooltipCoords(520, 305, blockRect, 180, 14), { x: 320, y: 28 });
  // Invalid block rect returns zero safely
  assert.deepEqual(computeTooltipCoords(520, 410, null), { x: 0, y: 0 });
});
