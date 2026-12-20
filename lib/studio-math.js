/* Pure First-Person CSS 3D Watercolor Wall & Desk kinematics:
   - Four depth-separated parallax planes (watercolor wall, pinned boards, desk & monitor, foreground props).
   - Frame-rate-independent exponential damping with strict edge-safe amplitude bounds.
   - Mood-driven desk lamp lighting & mutually-exclusive drawer state machine.
   - Zero DOM dependencies — unit-tested directly with node:test. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.StudioMath = factory();
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  var MOOD_ORDER = ["day", "dusk", "night"];

  /* Depth scale per spatial plane (negative = recessed behind desk plane, positive = closer to viewer) */
  var ROOM_PLANES = {
    wall: { depth: -1.0, maxX: 10, maxY: 6 },
    pinned: { depth: -0.35, maxX: 16, maxY: 10 },
    desk: { depth: 0.12, maxX: 22, maxY: 12 },
    props: { depth: 0.46, maxX: 30, maxY: 16 },
  };

  var VALID_DRAWERS = {
    projects: true,
    notes: true,
    about: true,
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function damp(current, target, lambda, dt) {
    if (dt <= 0) return current;
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  function nextMood(current) {
    var idx = MOOD_ORDER.indexOf(current);
    if (idx < 0) return "dusk";
    return MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
  }

  /* Compute edge-safe 4-plane CSS 3D parallax targets from normalized pointer coordinates in [-1, 1].
     Moving head/cursor right shifts closer foreground props slightly left relative to the recessed wall,
     producing natural first-person parallax without ever breaking clickability or clipping viewport edges. */
  function computeRoomParallax(pointerNx, pointerNy, opts) {
    var o = opts || {};
    var vw = Math.max(320, o.viewportW || 1440);
    var isMobile = vw <= 760;
    var reducedMotion = !!o.reducedMotion;
    var overlayOpen = !!o.overlayOpen;

    var nx = clamp(Number(pointerNx) || 0, -1, 1);
    var ny = clamp(Number(pointerNy) || 0, -1, 1);

    /* Dampen motion cleanly when a drawer/modal is open or under reduced motion */
    var scale = overlayOpen ? 0.18 : reducedMotion ? 0.14 : isMobile ? 0.35 : 1.0;

    var px = nx * scale;
    var py = ny * scale;

    /* Subtle room perspective tilt in degrees */
    var rx = clamp(-py * (isMobile ? 0.8 : 1.6), -2.2, 2.2);
    var ry = clamp(px * (isMobile ? 1.0 : 2.2), -2.6, 2.6);

    /* Positive depth moves opposite to head motion; recessed wall moves slightly with head */
    var wallX = clamp(px * ROOM_PLANES.wall.maxX, -ROOM_PLANES.wall.maxX, ROOM_PLANES.wall.maxX);
    var wallY = clamp(py * ROOM_PLANES.wall.maxY, -ROOM_PLANES.wall.maxY, ROOM_PLANES.wall.maxY);

    var pinnedX = clamp(px * ROOM_PLANES.pinned.maxX * 0.45, -10, 10);
    var pinnedY = clamp(py * ROOM_PLANES.pinned.maxY * 0.45, -7, 7);

    var deskX = clamp(-px * ROOM_PLANES.desk.maxX * 0.55, -14, 14);
    var deskY = clamp(-py * ROOM_PLANES.desk.maxY * 0.5, -8, 8);

    var propsX = clamp(-px * ROOM_PLANES.props.maxX * 0.85, -26, 26);
    var propsY = clamp(-py * ROOM_PLANES.props.maxY * 0.75, -13, 13);

    return {
      px: px || 0,
      py: py || 0,
      rx: rx || 0,
      ry: ry || 0,
      wallX: wallX || 0,
      wallY: wallY || 0,
      pinnedX: pinnedX || 0,
      pinnedY: pinnedY || 0,
      deskX: deskX || 0,
      deskY: deskY || 0,
      propsX: propsX || 0,
      propsY: propsY || 0,
    };
  }

  function dampRoomParallax(state, target, dt, reducedMotion) {
    var keys = [
      "px",
      "py",
      "rx",
      "ry",
      "wallX",
      "wallY",
      "pinnedX",
      "pinnedY",
      "deskX",
      "deskY",
      "propsX",
      "propsY",
    ];
    var eps = 0.01;
    var lambda = 8.2;
    var moving = false;
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var cur = typeof state[k] === "number" ? state[k] : 0;
      var tgt = typeof target[k] === "number" ? target[k] : 0;
      var next = reducedMotion ? tgt : damp(cur, tgt, lambda, dt);
      if (Math.abs(next - tgt) > eps) {
        state[k] = next;
        moving = true;
      } else {
        state[k] = tgt;
      }
    }
    return moving;
  }

  /* Compute ambient desk-lamp illumination vector for Day / Dusk / Night moods */
  function computeLampLight(mood, pointerNx, pointerNy) {
    var m = MOOD_ORDER.indexOf(mood) >= 0 ? mood : "day";
    var nx = clamp(Number(pointerNx) || 0, -1, 1);
    var ny = clamp(Number(pointerNy) || 0, -1, 1);

    var intensity = m === "night" ? 0.96 : m === "dusk" ? 0.56 : 0.14;
    var coneX = clamp(18 - nx * 2.4, 12, 26);
    var coneY = clamp(62 - ny * 1.8, 56, 68);
    var hue = m === "night" ? "amber" : m === "dusk" ? "peach" : "sunlight";

    return {
      mood: m,
      intensity: intensity,
      coneX: coneX,
      coneY: coneY,
      hue: hue,
    };
  }

  /* Format live local desk clock with zero-padded tabular numerals */
  function formatDeskClock(dateObj) {
    var d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    var ss = String(d.getSeconds()).padStart(2, "0");
    var days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    var months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    return {
      hhmm: hh + ":" + mm,
      secs: ss,
      hhmmss: hh + ":" + mm + ":" + ss,
      dateLabel: days[d.getDay()] + " " + months[d.getMonth()] + " " + d.getDate(),
    };
  }

  /* Pure mutually-exclusive drawer state transition */
  function selectActiveDrawer(current, requested) {
    if (!requested || !VALID_DRAWERS[requested]) return null;
    if (current === requested) return null;
    return requested;
  }

  /* Pure cyclic index helper for monitor prev/next controls */
  function cycleIndex(current, delta, total) {
    var n = Math.max(1, Number(total) || 1);
    var cur = Number(current) || 0;
    var step = Number(delta) || 0;
    return ((cur + step) % n + n) % n;
  }

  /* Pure surprise-dice picker: always chooses a different index when total > 1 */
  function pickRandomIndex(current, total, rngFn) {
    var n = Math.max(1, Number(total) || 1);
    if (n <= 1) return 0;
    var cur = ((Number(current) || 0) % n + n) % n;
    var r = typeof rngFn === "function" ? rngFn() : Math.random();
    var clamped = r >= 1 ? 0.999999 : r < 0 ? 0 : r;
    var step = 1 + Math.floor(clamped * (n - 1));
    return (cur + step) % n;
  }

  return {
    MOOD_ORDER: MOOD_ORDER,
    ROOM_PLANES: ROOM_PLANES,
    clamp: clamp,
    damp: damp,
    nextMood: nextMood,
    computeRoomParallax: computeRoomParallax,
    dampRoomParallax: dampRoomParallax,
    computeLampLight: computeLampLight,
    formatDeskClock: formatDeskClock,
    selectActiveDrawer: selectActiveDrawer,
    cycleIndex: cycleIndex,
    pickRandomIndex: pickRandomIndex,
  };
});
