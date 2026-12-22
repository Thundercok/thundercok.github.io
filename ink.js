/* Animated WebGL2 Watercolor Fluid Wash Background (ink.js)
   - Domain-warped curl-noise watercolor diffusion in Huy's signature 3 moods:
     * Day:  Dreamy pastel lavender, periwinkle sky, blush rose & misty botanical sage over pearl paper
     * Dusk: Warm sunset rose, apricot peach, dusty orchid & lilac wash
     * Night: Deep midnight plum, twilight indigo, amethyst & subtle nebula rose
   - Interactive pointer wakes, click watercolor-bloom ripples, and fine cotton-paper grain.
   - Always stays alive & interactive even under macOS prefers-reduced-motion (defaults to gentle
     "calm" preset instead of freezing).
   - 4 live presets: wash, silk, surge, calm — synced via window.__inkControl + localStorage. */
(function () {
  var PRESETS = {
    wash:  { curl: 1.08, drift: 0.22, decay: 0.94, diff: 1.00, ripple: 1.05, speed: 1.00 },
    silk:  { curl: 0.74, drift: 0.14, decay: 0.96, diff: 1.24, ripple: 0.80, speed: 0.68 },
    surge: { curl: 1.65, drift: 0.36, decay: 0.90, diff: 0.82, ripple: 1.42, speed: 1.48 },
    calm:  { curl: 0.48, drift: 0.08, decay: 0.97, diff: 1.34, ripple: 0.56, speed: 0.42 }
  };
  var PRESET_ORDER = ["wash", "silk", "surge", "calm"];

  var VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

  var FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uDusk;
uniform float uNight;
uniform vec2 uPointer;
uniform vec2 uVel;
uniform vec3 uRipple;   /* xy = uv, z = age in seconds */
uniform float uCurl;
uniform float uDrift;
uniform float uDiff;
uniform float uRippleAmp;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(11.7, 5.3);
    a *= 0.50;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * aspect * (2.05 / max(0.55, uDiff));

  /* Gentle pointer advection + click watercolor-bloom ripple */
  vec2 ptr = (uPointer - 0.5) * aspect;
  vec2 relPtr = (uv - 0.5) * aspect - ptr;
  float ptrDist = length(relPtr);
  float ptrInfl = exp(-ptrDist * ptrDist * 5.0);
  p -= uVel * ptrInfl * 0.45;
  p += normalize(relPtr + vec2(0.0001)) * ptrInfl * 0.055 * uCurl;

  float ripRing = 0.0;
  if (uRipple.z >= 0.0 && uRipple.z < 3.4) {
    vec2 rRel = (uv - uRipple.xy) * aspect;
    float rDist = length(rRel);
    float radius = uRipple.z * 0.34;
    float wave = exp(-pow((rDist - radius) / 0.085, 2.0)) * exp(-uRipple.z * 1.15);
    ripRing = wave * uRippleAmp;
    p += normalize(rRel + vec2(0.0001)) * ripRing * 0.18;
  }

  /* Two-stage curl-like domain warping for organic painterly watercolor ribbons */
  float t = uTime * uDrift;
  vec2 q = vec2(
    fbm(p + vec2(t * 0.44, -t * 0.26)),
    fbm(p + vec2(-t * 0.30 + 4.1, t * 0.38 + 2.7))
  );
  vec2 r = vec2(
    fbm(p + q * (1.85 * uCurl) + vec2(1.7, 9.2) + vec2(t * 0.22, -t * 0.18)),
    fbm(p + q * (1.85 * uCurl) + vec2(8.3, 2.8) + vec2(-t * 0.19, t * 0.24))
  );
  float f = fbm(p + r * (1.42 * uCurl));

  /* Frame edges receive richer pigment like wet-on-wet watercolor border blooms */
  float edgePigment = smoothstep(0.18, 0.72, abs(uv.x - 0.5) * 1.45);
  float washEdge = smoothstep(0.40, 0.54, f) * (1.0 - smoothstep(0.54, 0.68, f));

  /* 1. DAY: Dreamy Lavender, Periwinkle, Blush Rose & Botanical Mint over Pearl Paper */
  vec3 dayPaper = vec3(0.972, 0.962, 0.992);
  vec3 dayLilac = vec3(0.790, 0.730, 0.960);
  vec3 dayPeri  = vec3(0.750, 0.825, 0.985);
  vec3 dayRose  = vec3(0.955, 0.785, 0.878);
  vec3 dayMint  = vec3(0.785, 0.905, 0.865);

  vec3 dayCol = dayPaper;
  dayCol = mix(dayCol, dayLilac, smoothstep(0.28, 0.78, f) * (0.48 + edgePigment * 0.28));
  dayCol = mix(dayCol, dayPeri,  smoothstep(0.36, 0.84, r.x) * (0.42 + edgePigment * 0.22));
  dayCol = mix(dayCol, dayRose,  smoothstep(0.44, 0.88, q.y) * (0.36 + (1.0 - uv.x) * 0.16));
  dayCol = mix(dayCol, dayMint,  smoothstep(0.42, 0.84, r.y * (1.0 - f)) * (0.38 + uv.x * 0.22));
  /* Feathery watercolor pooling seam */
  dayCol = mix(dayCol, vec3(0.62, 0.54, 0.88), washEdge * (0.14 + edgePigment * 0.14));
  dayCol = mix(dayCol, vec3(0.46, 0.34, 0.84), clamp(ripRing * 0.24 + ptrInfl * length(uVel) * 0.22, 0.0, 0.28));

  /* 2. DUSK: Warm Rose-Peach, Apricot, Dusty Orchid & Lavender Sunset */
  vec3 duskPaper  = vec3(0.988, 0.952, 0.960);
  vec3 duskRose   = vec3(0.945, 0.715, 0.790);
  vec3 duskPeach  = vec3(0.975, 0.825, 0.725);
  vec3 duskOrchid = vec3(0.820, 0.675, 0.885);
  vec3 duskPlum   = vec3(0.765, 0.625, 0.825);

  vec3 duskCol = duskPaper;
  duskCol = mix(duskCol, duskRose,   smoothstep(0.26, 0.76, f) * (0.52 + edgePigment * 0.28));
  duskCol = mix(duskCol, duskPeach,  smoothstep(0.34, 0.82, r.x) * 0.46);
  duskCol = mix(duskCol, duskOrchid, smoothstep(0.42, 0.86, q.y) * (0.44 + edgePigment * 0.20));
  duskCol = mix(duskCol, duskPlum,   smoothstep(0.44, 0.84, r.y * (1.0 - f)) * 0.34);
  duskCol = mix(duskCol, vec3(0.78, 0.44, 0.64), washEdge * (0.16 + edgePigment * 0.14));
  duskCol = mix(duskCol, vec3(0.72, 0.34, 0.56), clamp(ripRing * 0.24 + ptrInfl * length(uVel) * 0.22, 0.0, 0.28));

  /* 3. NIGHT: Deep Midnight Plum, Twilight Indigo, Smoky Amethyst & Nebula Rose */
  vec3 nightPaper  = vec3(0.072, 0.056, 0.122);
  vec3 nightPlum   = vec3(0.185, 0.128, 0.320);
  vec3 nightIndigo = vec3(0.125, 0.140, 0.305);
  vec3 nightRose   = vec3(0.285, 0.140, 0.275);
  vec3 nightAura   = vec3(0.480, 0.365, 0.820);

  vec3 nightCol = nightPaper;
  nightCol = mix(nightCol, nightPlum,   smoothstep(0.30, 0.78, f) * (0.64 + edgePigment * 0.24));
  nightCol = mix(nightCol, nightIndigo, smoothstep(0.36, 0.84, r.x) * 0.56);
  nightCol = mix(nightCol, nightRose,   smoothstep(0.46, 0.88, q.y * r.y) * 0.48);
  nightCol += nightAura * washEdge * (0.12 + edgePigment * 0.12);
  nightCol += vec3(0.34, 0.24, 0.62) * clamp(ripRing * 0.42 + ptrInfl * 0.11, 0.0, 0.36);

  vec3 dayDusk = mix(dayCol, duskCol, uDusk);
  vec3 col = mix(dayDusk, nightCol, uNight);

  /* Tactile fine cold-press watercolor paper grain */
  float grain = (hash(gl_FragCoord.xy + fract(uTime) * 0.01) - 0.5) * mix(0.022, 0.030, uNight);
  col += grain;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  function detectSoftwareGl() {
    try {
      var probe = document.createElement("canvas");
      var gl = probe.getContext("webgl2");
      if (!gl) return { hasWebGL: false, isSoftwareGl: true };
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      var param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      var gpu = String(gl.getParameter(param) || "");
      var lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      return {
        hasWebGL: true,
        isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i.test(gpu)
      };
    } catch (e) {
      return { hasWebGL: false, isSoftwareGl: true };
    }
  }

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function initInkBackground() {
    var canvas = document.getElementById("ink-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "ink-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.insertBefore(canvas, document.body.firstChild);
    }

    var reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var savedPreset = "";
    try { savedPreset = localStorage.getItem("ink-preset") || ""; } catch (e) {}
    var activePreset = PRESETS[savedPreset] ? savedPreset : (reducedMotion ? "calm" : "wash");

    var probe = detectSoftwareGl();
    var gl = null;
    var prog = null;
    var uniforms = {};
    var ctx2d = null;
    var useWebGL = false;

    if (probe.hasWebGL) {
      try {
        gl = canvas.getContext("webgl2", {
          antialias: false,
          alpha: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: probe.isSoftwareGl,
          powerPreference: "low-power"
        });
        if (gl) {
          var vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
          var fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
          if (vs && fs) {
            prog = gl.createProgram();
            gl.attachShader(prog, vs);
            gl.attachShader(prog, fs);
            gl.linkProgram(prog);
            if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
              gl.useProgram(prog);
              uniforms = {
                uRes: gl.getUniformLocation(prog, "uRes"),
                uTime: gl.getUniformLocation(prog, "uTime"),
                uDusk: gl.getUniformLocation(prog, "uDusk"),
                uNight: gl.getUniformLocation(prog, "uNight"),
                uPointer: gl.getUniformLocation(prog, "uPointer"),
                uVel: gl.getUniformLocation(prog, "uVel"),
                uRipple: gl.getUniformLocation(prog, "uRipple"),
                uCurl: gl.getUniformLocation(prog, "uCurl"),
                uDrift: gl.getUniformLocation(prog, "uDrift"),
                uDiff: gl.getUniformLocation(prog, "uDiff"),
                uRippleAmp: gl.getUniformLocation(prog, "uRippleAmp")
              };
              useWebGL = true;
            }
          }
        }
      } catch (e) {
        useWebGL = false;
      }
    }
    if (!useWebGL) ctx2d = canvas.getContext("2d");

    var curMood = document.documentElement.dataset.theme || "day";
    if (curMood !== "day" && curMood !== "dusk" && curMood !== "night") curMood = "day";
    var duskMix = curMood === "dusk" ? 1.0 : 0.0;
    var nightMix = curMood === "night" ? 1.0 : 0.0;
    var ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, vx: 0, vy: 0 };
    var ripple = { x: 0.5, y: 0.5, age: 9.0 };
    var simTime = 12.0;
    var lastNow = performance.now();
    var frameId = 0;
    var frames = 0;
    var w = 1, h = 1;

    function resize() {
      var scale = probe.isSoftwareGl ? 0.38 : 0.48;
      w = Math.max(220, Math.min(640, Math.round(window.innerWidth * scale)));
      h = Math.max(160, Math.min(420, Math.round(window.innerHeight * scale)));
      canvas.width = w;
      canvas.height = h;
      if (useWebGL && gl) {
        gl.viewport(0, 0, w, h);
        renderFrame();
      }
    }

    function setPreset(name) {
      if (!PRESETS[name]) return;
      activePreset = name;
      try { localStorage.setItem("ink-preset", name); } catch (e) {}
      canvas.dataset.preset = activePreset;
      window.dispatchEvent(new CustomEvent("inkpresetchange", { detail: { preset: activePreset } }));
    }

    function nextPreset() {
      var idx = PRESET_ORDER.indexOf(activePreset);
      var next = PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
      setPreset(next);
      return next;
    }

    function setMood(mood) {
      if (mood === true) curMood = "night";
      else if (mood === false) curMood = "day";
      else if (mood === "day" || mood === "dusk" || mood === "night") curMood = mood;
    }

    window.addEventListener("pointermove", function (e) {
      var nx = e.clientX / Math.max(1, window.innerWidth);
      var ny = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      ptr.vx = Math.max(-0.8, Math.min(0.8, ptr.vx + (nx - ptr.tx) * 2.4));
      ptr.vy = Math.max(-0.8, Math.min(0.8, ptr.vy + (ny - ptr.ty) * 2.4));
      ptr.tx = nx;
      ptr.ty = ny;
    }, { passive: true });

    window.addEventListener("pointerdown", function (e) {
      if (e.target && e.target.closest && e.target.closest("button,a,input,textarea,select,#studio-canvas,.demo-modal,.palette")) return;
      ripple.x = e.clientX / Math.max(1, window.innerWidth);
      ripple.y = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      ripple.age = 0.0;
    }, { passive: true });

    window.addEventListener("resize", resize);
    resize();
    canvas.dataset.preset = activePreset;
    canvas.dataset.renderer = useWebGL ? (probe.isSoftwareGl ? "webgl2-sw" : "webgl2-gpu") : "canvas2d";

    function renderFrame() {
      var p = PRESETS[activePreset] || PRESETS.wash;
      if (useWebGL && gl && prog) {
        gl.useProgram(prog);
        gl.uniform2f(uniforms.uRes, w, h);
        gl.uniform1f(uniforms.uTime, simTime);
        gl.uniform1f(uniforms.uDusk, duskMix);
        gl.uniform1f(uniforms.uNight, nightMix);
        gl.uniform2f(uniforms.uPointer, ptr.x, ptr.y);
        gl.uniform2f(uniforms.uVel, ptr.vx, ptr.vy);
        gl.uniform3f(uniforms.uRipple, ripple.x, ripple.y, ripple.age);
        gl.uniform1f(uniforms.uCurl, p.curl);
        gl.uniform1f(uniforms.uDrift, p.drift);
        gl.uniform1f(uniforms.uDiff, p.diff);
        gl.uniform1f(uniforms.uRippleAmp, p.ripple);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (ctx2d) {
        var g = ctx2d.createLinearGradient(0, 0, w, h);
        if (nightMix > 0.5) {
          g.addColorStop(0, "#130f22");
          g.addColorStop(0.5, "#251a40");
          g.addColorStop(1, "#1e1635");
        } else if (duskMix > 0.5) {
          g.addColorStop(0, "#f5d4df");
          g.addColorStop(0.5, "#fbe6de");
          g.addColorStop(1, "#e5c8e8");
        } else {
          g.addColorStop(0, "#ded4f8");
          g.addColorStop(0.5, "#f7f3fc");
          g.addColorStop(1, "#d8ece6");
        }
        ctx2d.fillStyle = g;
        ctx2d.fillRect(0, 0, w, h);
      }
      frames += 1;
    }

    var saveData = !!(navigator.connection && navigator.connection.saveData);
    var minFrameMs = probe.isSoftwareGl ? 120 : 33;
    var lastDraw = 0;

    function scheduleNext() {
      if (document.hidden || saveData) {
        frameId = 0;
        return;
      }
      if (probe.isSoftwareGl) {
        frameId = window.setTimeout(tick, minFrameMs);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    function tick(nowArg) {
      if (document.hidden) {
        frameId = 0;
        return;
      }
      var now = typeof nowArg === "number" ? nowArg : performance.now();
      if (lastDraw && now - lastDraw < minFrameMs) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      var dt = Math.min(0.08, Math.max(0.01, (now - lastNow) / 1000));
      lastNow = now;
      lastDraw = now;
      var p = PRESETS[activePreset] || PRESETS.wash;
      simTime += dt * p.speed;
      ripple.age += dt;
      ptr.x += (ptr.tx - ptr.x) * Math.min(1, dt * 6.0);
      ptr.y += (ptr.ty - ptr.y) * Math.min(1, dt * 6.0);
      ptr.vx *= Math.pow(p.decay, dt * 60);
      ptr.vy *= Math.pow(p.decay, dt * 60);

      var targetDusk = curMood === "dusk" ? 1.0 : 0.0;
      var targetNight = curMood === "night" ? 1.0 : 0.0;
      duskMix += (targetDusk - duskMix) * Math.min(1, dt * 5.2);
      nightMix += (targetNight - nightMix) * Math.min(1, dt * 5.2);
      if (Math.abs(duskMix - targetDusk) < 0.002) duskMix = targetDusk;
      if (Math.abs(nightMix - targetNight) < 0.002) nightMix = targetNight;

      renderFrame();
      scheduleNext();
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (frameId) {
          if (probe.isSoftwareGl) clearTimeout(frameId);
          else cancelAnimationFrame(frameId);
          frameId = 0;
        }
      } else if (!frameId && !saveData) {
        lastNow = performance.now();
        lastDraw = 0;
        scheduleNext();
      }
    });

    if (saveData) {
      renderFrame();
    } else {
      tick();
    }

    window.__inkControl = {
      setPreset: setPreset,
      nextPreset: nextPreset,
      getPreset: function () { return activePreset; },
      setTheme: setMood,
      setMood: setMood,
      getMood: function () { return curMood; },
      getStats: function () {
        return {
          preset: activePreset,
          mood: curMood,
          renderer: canvas.dataset.renderer,
          frames: frames,
          reducedMotion: reducedMotion
        };
      }
    };
  }

  function bootIdle() {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(initInkBackground, { timeout: 140 });
    } else {
      window.setTimeout(initInkBackground, 16);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootIdle);
  } else {
    bootIdle();
  }
})();
