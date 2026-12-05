const test = require('node:test');
const assert = require('node:assert/strict');
const { computeMagneticOffset } = require('../js/core.js');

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
