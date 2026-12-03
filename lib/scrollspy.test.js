const test = require('node:test');
const assert = require('node:assert/strict');
const { pickActiveSection } = require('../js/core.js');

test('pickActiveSection selects the section spanning the reading focal line', () => {
  const ordered = ['hero', 'work', 'activity', 'about'];

  const atHero = new Map([
    ['hero', { isIntersecting: true, top: 80, bottom: 460 }],
    ['work', { isIntersecting: true, top: 510, bottom: 1400 }],
  ]);
  assert.equal(pickActiveSection(ordered, atHero, 900), 'hero');

  const atWork = new Map([
    ['hero', { isIntersecting: false, top: -400, bottom: -20 }],
    ['work', { isIntersecting: true, top: 60, bottom: 980 }],
    ['activity', { isIntersecting: false, top: 1020, bottom: 1520 }],
  ]);
  assert.equal(pickActiveSection(ordered, atWork, 900), 'work');

  const atBottom = new Map([
    ['work', { isIntersecting: false, top: -1100, bottom: -180 }],
    ['activity', { isIntersecting: true, top: -180, bottom: 190 }],
    ['about', { isIntersecting: true, top: 230, bottom: 580 }],
  ]);
  assert.equal(pickActiveSection(ordered, atBottom, 900), 'about');
});

test('pickActiveSection returns null when no sections are intersecting', () => {
  const ordered = ['hero', 'work', 'activity', 'about'];
  const empty = new Map([
    ['work', { isIntersecting: false, top: 1200, bottom: 2000 }],
  ]);
  assert.equal(pickActiveSection(ordered, empty, 900), null);
});
