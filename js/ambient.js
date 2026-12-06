// Huy Huỳnh — GPU-Accelerated Watercolor Canvas Backdrop (WebGL + 2D Fallback)
// Dynamically reads CSS theme custom properties and animates via requestAnimationFrame
(() => {
    "use strict";

    const MAX_CLICK_RIPPLES = 4;
    const MAX_CLICK_BLOOMS = 5;
    const MAX_SHADER_CLICKS = 6;

    const LOOK_WAVE_TINTS = {
        purpl: {
            core: "rgba(185, 176, 242, 0.42)",
            ring: "rgba(154, 130, 218, 0.22)",
        },
        day: {
            core: "rgba(254, 232, 152, 0.44)",
            ring: "rgba(244, 198, 154, 0.22)",
        },
        dusk: {
            core: "rgba(240, 162, 186, 0.42)",
            ring: "rgba(218, 144, 192, 0.22)",
        },
        night: {
            core: "rgba(118, 88, 206, 0.38)",
            ring: "rgba(68, 48, 128, 0.22)",
        },
    };

    const LOOK_CLICK_PALETTES = {
        purpl: [
            { core: "rgba(164, 150, 238, 0.56)", mid: "rgba(218, 174, 224, 0.28)", rgb: [0.64, 0.59, 0.93] },
            { core: "rgba(235, 172, 212, 0.54)", mid: "rgba(182, 176, 242, 0.26)", rgb: [0.92, 0.67, 0.83] },
            { core: "rgba(152, 224, 204, 0.50)", mid: "rgba(185, 181, 240, 0.26)", rgb: [0.60, 0.88, 0.80] },
            { core: "rgba(192, 156, 236, 0.54)", mid: "rgba(248, 208, 176, 0.26)", rgb: [0.75, 0.61, 0.93] },
        ],
        day: [
            { core: "rgba(162, 206, 248, 0.56)", mid: "rgba(254, 234, 148, 0.28)", rgb: [0.64, 0.81, 0.97] },
            { core: "rgba(252, 200, 152, 0.54)", mid: "rgba(246, 188, 176, 0.26)", rgb: [0.98, 0.78, 0.60] },
            { core: "rgba(154, 226, 200, 0.52)", mid: "rgba(189, 215, 247, 0.26)", rgb: [0.60, 0.89, 0.78] },
            { core: "rgba(254, 226, 138, 0.54)", mid: "rgba(250, 204, 162, 0.26)", rgb: [0.99, 0.89, 0.54] },
        ],
        dusk: [
            { core: "rgba(238, 150, 182, 0.56)", mid: "rgba(246, 188, 154, 0.28)", rgb: [0.93, 0.59, 0.71] },
            { core: "rgba(208, 146, 218, 0.54)", mid: "rgba(240, 162, 186, 0.28)", rgb: [0.82, 0.57, 0.85] },
            { core: "rgba(248, 184, 148, 0.54)", mid: "rgba(248, 210, 158, 0.28)", rgb: [0.97, 0.72, 0.58] },
            { core: "rgba(224, 148, 194, 0.54)", mid: "rgba(204, 158, 214, 0.26)", rgb: [0.88, 0.58, 0.76] },
        ],
        night: [
            { core: "rgba(152, 118, 236, 0.52)", mid: "rgba(104, 78, 184, 0.26)", rgb: [0.60, 0.46, 0.93] },
            { core: "rgba(188, 102, 158, 0.48)", mid: "rgba(126, 98, 192, 0.24)", rgb: [0.74, 0.40, 0.62] },
            { core: "rgba(82, 168, 164, 0.46)", mid: "rgba(96, 86, 178, 0.24)", rgb: [0.32, 0.66, 0.64] },
            { core: "rgba(170, 132, 240, 0.50)", mid: "rgba(164, 102, 148, 0.24)", rgb: [0.67, 0.52, 0.94] },
        ],
    };

    const FALLBACK_THEME_PALETTE = {
        paper: [241 / 255, 238 / 255, 248 / 255],
        lavender: [185 / 255, 181 / 255, 240 / 255],
        pink: [235 / 255, 178 / 255, 211 / 255],
        mint: [166 / 255, 229 / 255, 212 / 255],
        butter: [253 / 255, 233 / 255, 156 / 255],
        peach: [247 / 255, 198 / 255, 165 / 255],
        violet: [116 / 255, 84 / 255, 196 / 255],
        grainAlpha: 0.045,
        darkMode: 0,
    };

    function clampPoint(x, y, vw, vh) {
        const w = Math.max(1, Number(vw) || 1280);
        const h = Math.max(1, Number(vh) || 800);
        return {
            x: Math.min(w, Math.max(0, Number.isFinite(x) ? x : w * 0.5)),
            y: Math.min(h, Math.max(0, Number.isFinite(y) ? y : h * 0.5)),
        };
    }

    function computeThemeRippleGeometry(x, y, vw, vh) {
        const w = Math.max(1, Number(vw) || 1280);
        const h = Math.max(1, Number(vh) || 800);
        const pt = clampPoint(x, y, w, h);
        const farX = Math.max(pt.x, w - pt.x);
        const farY = Math.max(pt.y, h - pt.y);
        return {
            x: Math.round(pt.x),
            y: Math.round(pt.y),
            radius: Math.ceil(Math.hypot(farX, farY)) + 16,
        };
    }

    function pickBloomColor(look, clickIndex = 0) {
        const palette = LOOK_CLICK_PALETTES[look] || LOOK_CLICK_PALETTES.purpl;
        const n = Number.isFinite(clickIndex) ? Math.abs(Math.floor(clickIndex)) : 0;
        return palette[n % palette.length];
    }

    function computeClickGlowOffset(x, y, vw, vh) {
        const w = Math.max(1, Number(vw) || 1280);
        const h = Math.max(1, Number(vh) || 800);
        const pt = clampPoint(x, y, w, h);
        return {
            gx: Math.round(pt.x - w * 0.5) || 0,
            gy: Math.round(pt.y - h * 0.5) || 0,
        };
    }

    function parseRgbTriplet(raw, fallback = [0.95, 0.93, 0.97]) {
        if (typeof raw !== "string") return fallback.slice();
        const trimmed = raw.trim();
        if (!trimmed) return fallback.slice();

        if (trimmed[0] === "#") {
            const hex = trimmed.slice(1);
            if (hex.length === 3) {
                const r = parseInt(hex[0] + hex[0], 16);
                const g = parseInt(hex[1] + hex[1], 16);
                const b = parseInt(hex[2] + hex[2], 16);
                if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
                    return [r / 255, g / 255, b / 255];
                }
            } else if (hex.length === 6) {
                const r = parseInt(hex.slice(0, 2), 16);
                const g = parseInt(hex.slice(2, 4), 16);
                const b = parseInt(hex.slice(4, 6), 16);
                if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
                    return [r / 255, g / 255, b / 255];
                }
            }
            return fallback.slice();
        }

        const nums = trimmed.match(/\d+(\.\d+)?/g);
        if (!nums || nums.length < 3) return fallback.slice();
        const r = Math.min(255, Math.max(0, Number(nums[0])));
        const g = Math.min(255, Math.max(0, Number(nums[1])));
        const b = Math.min(255, Math.max(0, Number(nums[2])));
        if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
            return fallback.slice();
        }
        return [r / 255, g / 255, b / 255];
    }

    function lerpColor(a, b, t) {
        const k = Math.min(1, Math.max(0, Number(t) || 0));
        return [
            a[0] + (b[0] - a[0]) * k,
            a[1] + (b[1] - a[1]) * k,
            a[2] + (b[2] - a[2]) * k,
        ];
    }

    function computeCanvasDimensions(vw, vh, dpr = 1, scaleFactor = 0.58) {
        const w = Math.max(1, Number(vw) || 1280);
        const h = Math.max(1, Number(vh) || 800);
        const clampedDpr = Math.min(1.25, Math.max(0.75, Number(dpr) || 1));
        const scale = clampedDpr * Math.min(1, Math.max(0.45, Number(scaleFactor) || 0.58));
        const maxDim = 960;
        let width = Math.max(320, Math.round(w * scale));
        let height = Math.max(240, Math.round(h * scale));
        if (width > maxDim) {
            const ratio = maxDim / width;
            width = maxDim;
            height = Math.max(200, Math.round(height * ratio));
        }
        if (height > maxDim) {
            const ratio = maxDim / height;
            height = maxDim;
            width = Math.max(240, Math.round(width * ratio));
        }
        return { width, height };
    }

    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            MAX_CLICK_RIPPLES,
            MAX_CLICK_BLOOMS,
            MAX_SHADER_CLICKS,
            clampPoint,
            computeThemeRippleGeometry,
            pickBloomColor,
            computeClickGlowOffset,
            parseRgbTriplet,
            lerpColor,
            computeCanvasDimensions,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
    }

    // Only preload the marbled hero card textures (page background is now 100% live GPU canvas)
    const CARD_SWIRL_PLATES = [
        "src/assets/images/card_swirl_light_1796466604822.jpg",
        "src/assets/images/card_swirl_night_1796466606432.jpg",
    ];

    function preloadCardPlates() {
        const load = () => {
            CARD_SWIRL_PLATES.forEach((src) => {
                const img = new Image();
                img.decoding = "async";
                img.src = src;
            });
        };
        if (typeof window.requestIdleCallback === "function") {
            window.requestIdleCallback(load, { timeout: 1500 });
        } else {
            window.setTimeout(load, 600);
        }
    }

    function clonePalette(p) {
        return {
            paper: p.paper.slice(),
            lavender: p.lavender.slice(),
            pink: p.pink.slice(),
            mint: p.mint.slice(),
            butter: p.butter.slice(),
            peach: p.peach.slice(),
            violet: p.violet.slice(),
            grainAlpha: p.grainAlpha,
            darkMode: p.darkMode,
        };
    }

    function readThemePalette() {
        const cs = window.getComputedStyle(document.documentElement);
        const grainRaw = parseFloat(cs.getPropertyValue("--canvas-grain-alpha"));
        const darkRaw = parseFloat(cs.getPropertyValue("--canvas-dark-mode"));
        return {
            paper: parseRgbTriplet(cs.getPropertyValue("--p-paper"), FALLBACK_THEME_PALETTE.paper),
            lavender: parseRgbTriplet(cs.getPropertyValue("--p-lavender"), FALLBACK_THEME_PALETTE.lavender),
            pink: parseRgbTriplet(cs.getPropertyValue("--p-pink"), FALLBACK_THEME_PALETTE.pink),
            mint: parseRgbTriplet(cs.getPropertyValue("--p-mint"), FALLBACK_THEME_PALETTE.mint),
            butter: parseRgbTriplet(cs.getPropertyValue("--p-butter"), FALLBACK_THEME_PALETTE.butter),
            peach: parseRgbTriplet(cs.getPropertyValue("--p-peach"), FALLBACK_THEME_PALETTE.peach),
            violet: parseRgbTriplet(cs.getPropertyValue("--p-violet"), FALLBACK_THEME_PALETTE.violet),
            grainAlpha: Number.isFinite(grainRaw) ? grainRaw : 0.045,
            darkMode: Number.isFinite(darkRaw) ? darkRaw : 0,
        };
    }

    function stepPalette(current, target, rate) {
        let delta = 0;
        const keys = ["paper", "lavender", "pink", "mint", "butter", "peach", "violet"];
        for (let i = 0; i < keys.length; i += 1) {
            const k = keys[i];
            const c = current[k];
            const t = target[k];
            for (let j = 0; j < 3; j += 1) {
                const diff = t[j] - c[j];
                delta = Math.max(delta, Math.abs(diff));
                c[j] += diff * rate;
            }
        }
        const dg = target.grainAlpha - current.grainAlpha;
        const dd = target.darkMode - current.darkMode;
        delta = Math.max(delta, Math.abs(dg), Math.abs(dd));
        current.grainAlpha += dg * rate;
        current.darkMode += dd * rate;
        return delta;
    }

    /* =====================================================================
       WEBGL GPU WATERCOLOR FRAGMENT SHADER
       Renders domain-warped wet-on-wet pastel watercolor washes, drying
       pigment edge granulation, cold-press cotton paper tooth, pointer flow,
       and interactive click pigment blooms directly on the GPU.
       ===================================================================== */
    const VERT_SRC = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
            vUv = aPos * 0.5 + 0.5;
            gl_Position = vec4(aPos, 0.0, 1.0);
        }
    `;

    const FRAG_SRC = `
        precision mediump float;
        varying vec2 vUv;

        uniform vec2 uRes;
        uniform float uTime;
        uniform vec2 uPointer;
        uniform vec3 uPaper;
        uniform vec3 uLavender;
        uniform vec3 uPink;
        uniform vec3 uMint;
        uniform vec3 uButter;
        uniform vec3 uPeach;
        uniform vec3 uViolet;
        uniform float uGrainAlpha;
        uniform float uDarkMode;
        uniform vec4 uClicks[${MAX_SHADER_CLICKS}];
        uniform vec3 uClickColors[${MAX_SHADER_CLICKS}];

        float hash21(vec2 p) {
            p = fract(p * vec2(234.34, 435.345));
            p += dot(p, p + 34.23);
            return fract(p.x * p.y);
        }

        float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
            float v = 0.0;
            float amp = 0.52;
            mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
            for (int i = 0; i < 4; i++) {
                v += amp * noise(p);
                p = rot * p * 2.03 + vec2(1.7, 9.2);
                amp *= 0.50;
            }
            return v;
        }

        // Blend watercolor wash over base surface with subtle pigment pooling along wet edges
        vec3 applyWash(vec3 base, vec3 pigment, float mask, float edgeWeight, float darkMode) {
            float m = clamp(mask, 0.0, 1.0);
            float edge = smoothstep(0.16, 0.48, m) * (1.0 - smoothstep(0.48, 0.84, m));
            // Light themes: translucent watercolor glaze over bright cold-press paper
            vec3 lightPigment = mix(pigment, base * pigment * 1.10, 0.30);
            // Night theme: rich nocturnal indigo/plum/teal ink washes keeping midnight depth
            vec3 darkPigment = mix(base * 1.15, pigment * 0.70, 0.72);
            vec3 washColor = mix(lightPigment, darkPigment, darkMode);
            vec3 edgeColor = mix(pigment * 0.84, pigment * 0.96, darkMode);
            float effectiveMask = m * mix(1.0, 0.56, darkMode);
            vec3 blended = mix(base, washColor, effectiveMask);
            blended = mix(blended, edgeColor, edge * edgeWeight * mix(1.0, 0.65, darkMode));
            return blended;
        }

        void main() {
            vec2 uv = vUv;
            float aspect = uRes.x / max(1.0, uRes.y);
            vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

            // Gentle pointer flow + slow organic fluid drift
            float t = uTime * 0.16;
            vec2 flowOffset = (uPointer - 0.5) * vec2(0.10 * aspect, -0.08);
            vec2 q = p * 1.65 + flowOffset;

            // Two-stage domain warping for natural wet-on-wet watercolor blooms
            vec2 warp1 = vec2(
                fbm(q + vec2(t * 0.65, -t * 0.42)),
                fbm(q + vec2(-t * 0.48 + 4.3, t * 0.56 + 1.8))
            );
            vec2 warp2 = vec2(
                fbm(q + warp1 * 1.45 + vec2(1.9 - t * 0.34, 6.4 + t * 0.28)),
                fbm(q + warp1 * 1.45 + vec2(8.1 + t * 0.25, 2.7 - t * 0.36))
            );

            float fieldA = fbm(q * 0.92 + warp2 * 1.35 + vec2(t * 0.22, -t * 0.16));
            float fieldB = fbm(q * 1.05 - warp1 * 1.20 + vec2(-t * 0.26, t * 0.21) + vec2(3.7, 5.1));
            float fieldC = fbm(q * 0.86 + (warp1 - warp2) * 1.15 + vec2(t * 0.18, t * 0.29) + vec2(7.2, 1.4));

            // Frame the centered portfolio cards with richer watercolor washes in left/right margins
            float edgeFrame = smoothstep(0.14, 0.56, abs(uv.x - 0.5));
            float washBoost = mix(0.50, 1.12, edgeFrame);

            // Organic cloud masks anchored loosely to painterly corners & drifting softly
            float leftUpper = smoothstep(0.95, 0.08, length((uv - vec2(0.14 + sin(t * 1.1) * 0.06, 0.78 + cos(t * 0.9) * 0.06)) * vec2(1.15, 1.0)));
            float rightUpper = smoothstep(0.95, 0.08, length((uv - vec2(0.86 + cos(t * 0.85) * 0.06, 0.76 + sin(t * 1.05) * 0.06)) * vec2(1.15, 1.0)));
            float leftLower = smoothstep(0.92, 0.06, length((uv - vec2(0.16 + cos(t * 0.95) * 0.06, 0.20 + sin(t * 0.8) * 0.06)) * vec2(1.1, 1.0)));
            float rightLower = smoothstep(0.94, 0.06, length((uv - vec2(0.84 + sin(t * 0.82) * 0.06, 0.22 + cos(t * 0.92) * 0.06)) * vec2(1.1, 1.0)));

            float lavMask = smoothstep(0.28, 0.72, fieldA * 0.76 + leftUpper * 0.56 + rightLower * 0.24) * washBoost;
            float pinkMask = smoothstep(0.30, 0.74, fieldB * 0.74 + rightUpper * 0.58 + leftLower * 0.24) * washBoost;
            float mintMask = smoothstep(0.34, 0.76, fieldC * 0.72 + leftLower * 0.50 + rightLower * 0.44) * washBoost;
            float warmMask = smoothstep(0.38, 0.78, (fieldA * 0.5 + fieldC * 0.5) * 0.78 + (1.0 - edgeFrame) * 0.28) * 0.64;

            // Start from cold-press paper base
            vec3 col = uPaper;

            // Layer translucent watercolor washes wet-on-wet
            vec3 warmTint = mix(uButter, uPeach, smoothstep(0.25, 0.75, fieldB));
            col = applyWash(col, warmTint, warmMask * mix(0.62, 0.34, uDarkMode), 0.10, uDarkMode);
            col = applyWash(col, uLavender, lavMask * 0.76, 0.16, uDarkMode);
            col = applyWash(col, uPink, pinkMask * 0.68, 0.15, uDarkMode);
            col = applyWash(col, uMint, mintMask * 0.64, 0.14, uDarkMode);

            // Subtle deeper accent watercolor pools along outer edges
            float accentPool = smoothstep(0.54, 0.84, fieldA * fieldB * 1.98) * edgeFrame;
            vec3 accentCol = mix(mix(uLavender, uViolet, 0.36), mix(uViolet, uPink, 0.35), uDarkMode);
            col = applyWash(col, accentCol, accentPool * 0.48, 0.16, uDarkMode);

            // Interactive wet-pigment click blooms expanding organically through the paper grain
            for (int i = 0; i < ${MAX_SHADER_CLICKS}; i++) {
                vec4 clk = uClicks[i];
                float age = clk.z;
                float active = clk.w;
                if (active > 0.5 && age < 1.0) {
                    vec2 diff = vec2((uv.x - clk.x) * aspect, uv.y - clk.y);
                    float dist = length(diff);
                    float organicPerturb = (warp1.x - 0.5) * 0.09 + (warp2.y - 0.5) * 0.06;
                    float radius = mix(0.02, 0.46, 1.0 - pow(1.0 - age, 2.4));
                    float d = dist + organicPerturb * (0.4 + age * 0.8);
                    float fill = (1.0 - smoothstep(radius * 0.25, radius, d));
                    float wetRing = smoothstep(radius * 0.62, radius * 0.88, d) * (1.0 - smoothstep(radius * 0.88, radius * 1.06, d));
                    float fade = sin(age * 3.14159265) * (1.0 - age * 0.45);
                    float bloomMask = (fill * 0.38 + wetRing * 0.48) * fade;
                    col = applyWash(col, uClickColors[i], bloomMask, 0.16, uDarkMode);
                }
            }

            // Cold-press cotton paper fiber grain + subtle watercolor pigment granulation
            vec2 paperCoord = gl_FragCoord.xy * 0.56;
            float grainFine = noise(paperCoord * 1.45);
            float grainFiber = noise(vec2(paperCoord.x * 0.38, paperCoord.y * 1.65)) * 0.5
                             + noise(vec2(paperCoord.x * 1.65, paperCoord.y * 0.38)) * 0.5;
            float tooth = (grainFine * 0.55 + grainFiber * 0.45) - 0.5;
            col += tooth * uGrainAlpha * mix(2.1, 1.35, uDarkMode);

            // Gentle soft paper vignette so the viewport corners settle naturally
            float vig = smoothstep(0.98, 0.22, length((uv - 0.5) * vec2(1.05, 1.12)));
            col = mix(col * mix(0.965, 0.78, uDarkMode), col, vig);

            gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
    `;

    function compileShader(gl, type, source) {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    function createWebGLRenderer(canvas) {
        let gl = null;
        try {
            gl = canvas.getContext("webgl", {
                alpha: false,
                antialias: false,
                depth: false,
                stencil: false,
                preserveDrawingBuffer: false,
                powerPreference: "low-power",
            });
        } catch {
            return null;
        }
        if (!gl) return null;

        const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
        const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
        if (!vs || !fs) {
            if (vs) gl.deleteShader(vs);
            if (fs) gl.deleteShader(fs);
            return null;
        }

        const prog = gl.createProgram();
        if (!prog) return null;
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.deleteProgram(prog);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            return null;
        }

        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        // Fullscreen single triangle (covers clip-space [-1,1] with 3 vertices)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

        const aPos = gl.getAttribLocation(prog, "aPos");
        gl.useProgram(prog);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        const locs = {
            uRes: gl.getUniformLocation(prog, "uRes"),
            uTime: gl.getUniformLocation(prog, "uTime"),
            uPointer: gl.getUniformLocation(prog, "uPointer"),
            uPaper: gl.getUniformLocation(prog, "uPaper"),
            uLavender: gl.getUniformLocation(prog, "uLavender"),
            uPink: gl.getUniformLocation(prog, "uPink"),
            uMint: gl.getUniformLocation(prog, "uMint"),
            uButter: gl.getUniformLocation(prog, "uButter"),
            uPeach: gl.getUniformLocation(prog, "uPeach"),
            uViolet: gl.getUniformLocation(prog, "uViolet"),
            uGrainAlpha: gl.getUniformLocation(prog, "uGrainAlpha"),
            uDarkMode: gl.getUniformLocation(prog, "uDarkMode"),
            uClicks: gl.getUniformLocation(prog, "uClicks"),
            uClickColors: gl.getUniformLocation(prog, "uClickColors"),
        };

        const clicksFlat = new Float32Array(MAX_SHADER_CLICKS * 4);
        const clickColsFlat = new Float32Array(MAX_SHADER_CLICKS * 3);

        return {
            kind: "webgl-watercolor-canvas",
            resize(width, height) {
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
                gl.viewport(0, 0, width, height);
            },
            render(timeSec, pointer, palette, clicks) {
                if (gl.isContextLost && gl.isContextLost()) return;
                gl.useProgram(prog);
                gl.uniform2f(locs.uRes, canvas.width, canvas.height);
                gl.uniform1f(locs.uTime, timeSec);
                gl.uniform2f(locs.uPointer, pointer.x, pointer.y);
                gl.uniform3fv(locs.uPaper, palette.paper);
                gl.uniform3fv(locs.uLavender, palette.lavender);
                gl.uniform3fv(locs.uPink, palette.pink);
                gl.uniform3fv(locs.uMint, palette.mint);
                gl.uniform3fv(locs.uButter, palette.butter);
                gl.uniform3fv(locs.uPeach, palette.peach);
                gl.uniform3fv(locs.uViolet, palette.violet);
                gl.uniform1f(locs.uGrainAlpha, palette.grainAlpha);
                gl.uniform1f(locs.uDarkMode, palette.darkMode);

                for (let i = 0; i < MAX_SHADER_CLICKS; i += 1) {
                    const c = clicks[i];
                    const o4 = i * 4;
                    const o3 = i * 3;
                    if (c && c.active) {
                        clicksFlat[o4] = c.x;
                        clicksFlat[o4 + 1] = c.y;
                        clicksFlat[o4 + 2] = c.age;
                        clicksFlat[o4 + 3] = 1;
                        clickColsFlat[o3] = c.rgb[0];
                        clickColsFlat[o3 + 1] = c.rgb[1];
                        clickColsFlat[o3 + 2] = c.rgb[2];
                    } else {
                        clicksFlat[o4] = 0;
                        clicksFlat[o4 + 1] = 0;
                        clicksFlat[o4 + 2] = 1;
                        clicksFlat[o4 + 3] = 0;
                        clickColsFlat[o3] = 0;
                        clickColsFlat[o3 + 1] = 0;
                        clickColsFlat[o3 + 2] = 0;
                    }
                }

                gl.uniform4fv(locs.uClicks, clicksFlat);
                gl.uniform3fv(locs.uClickColors, clickColsFlat);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            },
        };
    }

    function toRgba(rgb, alpha) {
        const r = Math.round(Math.min(1, Math.max(0, rgb[0])) * 255);
        const g = Math.round(Math.min(1, Math.max(0, rgb[1])) * 255);
        const b = Math.round(Math.min(1, Math.max(0, rgb[2])) * 255);
        return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    }

    function createCanvas2DRenderer(canvas) {
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return null;

        // Pre-bake cold-press paper grain once into a small repeating tile
        let grainPattern = null;
        try {
            const tile = document.createElement("canvas");
            tile.width = 128;
            tile.height = 128;
            const tctx = tile.getContext("2d");
            if (tctx) {
                const img = tctx.createImageData(128, 128);
                let seed = 4219;
                for (let i = 0; i < img.data.length; i += 4) {
                    seed = (seed * 16807) % 2147483647;
                    const v = 110 + ((seed / 2147483647) * 36) | 0;
                    img.data[i] = v;
                    img.data[i + 1] = v;
                    img.data[i + 2] = v;
                    img.data[i + 3] = 14;
                }
                tctx.putImageData(img, 0, 0);
                grainPattern = ctx.createPattern(tile, "repeat");
            }
        } catch {
            grainPattern = null;
        }

        return {
            kind: "canvas2d-watercolor",
            resize(width, height) {
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
            },
            render(timeSec, pointer, palette, clicks) {
                const w = canvas.width;
                const h = canvas.height;
                const t = timeSec * 0.25;
                const px = (pointer.x - 0.5) * w * 0.05;
                const py = (0.5 - pointer.y) * h * 0.05;

                ctx.fillStyle = toRgba(palette.paper, 1);
                ctx.fillRect(0, 0, w, h);

                const washes = [
                    { x: 0.14 + Math.sin(t * 0.7) * 0.07, y: 0.22 + Math.cos(t * 0.6) * 0.07, r: 0.52, rgb: palette.lavender, a: 0.44 },
                    { x: 0.86 + Math.cos(t * 0.65) * 0.07, y: 0.25 + Math.sin(t * 0.75) * 0.06, r: 0.50, rgb: palette.pink, a: 0.40 },
                    { x: 0.16 + Math.cos(t * 0.58) * 0.06, y: 0.78 + Math.sin(t * 0.62) * 0.06, r: 0.48, rgb: palette.mint, a: 0.38 },
                    { x: 0.85 + Math.sin(t * 0.6) * 0.07, y: 0.76 + Math.cos(t * 0.7) * 0.06, r: 0.48, rgb: palette.peach, a: 0.34 },
                    { x: 0.50 + Math.sin(t * 0.45) * 0.09, y: 0.48 + Math.cos(t * 0.5) * 0.08, r: 0.44, rgb: palette.butter, a: 0.26 },
                ];

                const diag = Math.hypot(w, h);
                for (let i = 0; i < washes.length; i += 1) {
                    const b = washes[i];
                    const cx = b.x * w + px;
                    const cy = b.y * h + py;
                    const rad = b.r * diag * 0.58;
                    const g = ctx.createRadialGradient(cx, cy, rad * 0.06, cx, cy, rad);
                    g.addColorStop(0, toRgba(b.rgb, b.a));
                    g.addColorStop(0.62, toRgba(b.rgb, b.a * 0.52));
                    g.addColorStop(1, toRgba(b.rgb, 0));
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, w, h);
                }

                for (let i = 0; i < clicks.length; i += 1) {
                    const c = clicks[i];
                    if (!c || !c.active || c.age >= 1) continue;
                    const cx = c.x * w;
                    const cy = (1 - c.y) * h;
                    const rad = (0.04 + 0.38 * (1 - Math.pow(1 - c.age, 2.2))) * diag;
                    const fade = Math.sin(c.age * Math.PI) * (1 - c.age * 0.4);
                    const g = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
                    g.addColorStop(0, toRgba(c.rgb, 0.28 * fade));
                    g.addColorStop(0.75, toRgba(c.rgb, 0.22 * fade));
                    g.addColorStop(1, toRgba(c.rgb, 0));
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, w, h);
                }

                if (grainPattern) {
                    ctx.fillStyle = grainPattern;
                    ctx.fillRect(0, 0, w, h);
                }
            },
        };
    }

    function initAmbient() {
        preloadCardPlates();

        const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        let reducedMotion = reducedMotionQuery.matches;

        const canvas = document.getElementById("ambient-canvas");
        const themeWaveLayer = document.getElementById("wc-theme-wave-layer");
        const rippleLayer = document.getElementById("wc-ripple-layer");
        const clickLayer = document.getElementById("ambient-click-layer");
        const clickGlow = document.getElementById("ambient-click-glow");

        const activeRipples = [];
        const activeBlooms = [];
        let activeWave = null;
        let applyTimer = null;
        let cleanupTimer = null;
        let layoutTimer = null;
        let glowFadeTimer = null;
        let glowSnapRaf = null;
        let lastThemeRipple = null;
        let lastClickGlow = null;
        let clickCount = 0;

        let viewportW = window.innerWidth || 1280;
        let viewportH = window.innerHeight || 800;

        // GPU watercolor canvas state
        let renderer = null;
        if (canvas) {
            renderer = createWebGLRenderer(canvas) || createCanvas2DRenderer(canvas);
        }

        let targetPalette = readThemePalette();
        let currentPalette = clonePalette(targetPalette);
        const pointerTarget = { x: 0.5, y: 0.5 };
        const pointerCurrent = { x: 0.5, y: 0.5 };
        const shaderClicks = Array.from({ length: MAX_SHADER_CLICKS }, () => ({
            x: 0.5,
            y: 0.5,
            age: 1,
            active: false,
            rgb: [0.65, 0.59, 0.93],
        }));
        let shaderClickCursor = 0;

        let rafId = null;
        let lastTs = 0;
        let elapsedSec = 12.4; // Non-zero warm start so initial wash composition is lush
        let frameCount = 0;
        let resizeRaf = null;

        function resizeCanvas() {
            viewportW = window.innerWidth || 1280;
            viewportH = window.innerHeight || 800;
            if (!renderer) return;
            const dims = computeCanvasDimensions(
                viewportW,
                viewportH,
                window.devicePixelRatio || 1,
                renderer.kind === "webgl-watercolor-canvas" ? 0.58 : 0.55
            );
            renderer.resize(dims.width, dims.height);
            if (reducedMotion) {
                renderer.render(elapsedSec, pointerCurrent, currentPalette, shaderClicks);
                frameCount += 1;
            }
        }

        function syncTargetPalette(snapImmediately = false) {
            targetPalette = readThemePalette();
            if (snapImmediately || reducedMotion) {
                currentPalette = clonePalette(targetPalette);
                if (renderer) {
                    renderer.render(elapsedSec, pointerCurrent, currentPalette, shaderClicks);
                    frameCount += 1;
                }
            }
        }

        function tick(ts) {
            rafId = null;
            if (!renderer || document.hidden || reducedMotion) {
                lastTs = 0;
                return;
            }

            if (lastTs === 0) {
                lastTs = ts;
            }
            const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
            lastTs = ts;
            elapsedSec += dt;

            // Smooth pointer flow damping
            const pLerp = Math.min(1, dt * 3.8);
            pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * pLerp;
            pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * pLerp;

            // Smooth theme palette interpolation across frames
            const colorRate = Math.min(1, dt * 6.5);
            stepPalette(currentPalette, targetPalette, colorRate);

            // Advance active shader click blooms
            for (let i = 0; i < MAX_SHADER_CLICKS; i += 1) {
                const c = shaderClicks[i];
                if (c.active) {
                    c.age += dt / 2.25;
                    if (c.age >= 1) {
                        c.age = 1;
                        c.active = false;
                    }
                }
            }

            renderer.render(elapsedSec, pointerCurrent, currentPalette, shaderClicks);
            frameCount += 1;

            rafId = window.requestAnimationFrame(tick);
        }

        function startLoop() {
            if (!renderer || document.hidden) return;
            if (reducedMotion) {
                renderer.render(elapsedSec, pointerCurrent, currentPalette, shaderClicks);
                frameCount += 1;
                return;
            }
            if (rafId === null) {
                lastTs = 0;
                rafId = window.requestAnimationFrame(tick);
            }
        }

        function stopLoop() {
            if (rafId !== null) {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            lastTs = 0;
        }

        if (canvas) {
            canvas.addEventListener("webglcontextlost", (e) => {
                e.preventDefault();
                stopLoop();
            });
            canvas.addEventListener("webglcontextrestored", () => {
                renderer = createWebGLRenderer(canvas) || createCanvas2DRenderer(canvas);
                resizeCanvas();
                startLoop();
            });
        }

        if (reducedMotionQuery.addEventListener) {
            reducedMotionQuery.addEventListener("change", (e) => {
                reducedMotion = e.matches;
                if (reducedMotion) {
                    stopLoop();
                    syncTargetPalette(true);
                } else {
                    startLoop();
                }
            });
        }

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) {
                stopLoop();
            } else {
                startLoop();
            }
        });

        // Observe data-look attribute changes so canvas palette always matches CSS theme variables
        if (typeof MutationObserver === "function") {
            const lookObserver = new MutationObserver(() => {
                syncTargetPalette(false);
            });
            lookObserver.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ["data-look"],
            });
        }

        window.addEventListener(
            "resize",
            () => {
                if (resizeRaf !== null) return;
                resizeRaf = window.requestAnimationFrame(() => {
                    resizeRaf = null;
                    resizeCanvas();
                });
            },
            { passive: true }
        );

        resizeCanvas();
        if (renderer) {
            // Paint first frame synchronously so the canvas is live before first paint
            renderer.render(elapsedSec, pointerCurrent, currentPalette, shaderClicks);
            frameCount += 1;
        }
        startLoop();

        function getCurrentLook() {
            return document.documentElement.getAttribute("data-look") || "purpl";
        }

        function injectShaderClick(pt, swatch) {
            if (reducedMotion || !renderer) return;
            const slot = shaderClicks[shaderClickCursor % MAX_SHADER_CLICKS];
            shaderClickCursor += 1;
            slot.x = pt.x / Math.max(1, viewportW);
            slot.y = 1 - pt.y / Math.max(1, viewportH);
            slot.age = 0.001;
            slot.active = true;
            slot.rgb = Array.isArray(swatch.rgb) ? swatch.rgb : currentPalette.lavender;
        }

        function spawnBackdropBloom(clientX, clientY, lookOverride) {
            if (reducedMotion) return;

            const vw = viewportW;
            const vh = viewportH;
            const pt = clampPoint(clientX, clientY, vw, vh);
            const swatch = pickBloomColor(lookOverride || getCurrentLook(), clickCount);
            clickCount += 1;

            injectShaderClick(pt, swatch);

            if (clickLayer) {
                while (activeBlooms.length >= MAX_CLICK_BLOOMS) {
                    const oldest = activeBlooms.shift();
                    if (oldest && oldest.parentNode) oldest.parentNode.removeChild(oldest);
                }

                const bloom = document.createElement("span");
                bloom.className = "ambient-bloom";
                bloom.style.setProperty("--bx", `${pt.x.toFixed(1)}px`);
                bloom.style.setProperty("--by", `${pt.y.toFixed(1)}px`);
                bloom.style.setProperty("--bloom-core", swatch.core);
                bloom.style.setProperty("--bloom-mid", swatch.mid);
                bloom.setAttribute("aria-hidden", "true");

                clickLayer.appendChild(bloom);
                activeBlooms.push(bloom);

                let removed = false;
                const cleanup = () => {
                    if (removed) return;
                    removed = true;
                    const idx = activeBlooms.indexOf(bloom);
                    if (idx !== -1) activeBlooms.splice(idx, 1);
                    if (bloom.parentNode) bloom.parentNode.removeChild(bloom);
                };

                bloom.addEventListener("animationend", cleanup, { once: true });
                window.setTimeout(cleanup, 1550);
            }

            if (clickGlow) {
                const offset = computeClickGlowOffset(pt.x, pt.y, vw, vh);
                lastClickGlow = offset;
                const wasActive = clickGlow.classList.contains("is-active");

                if (glowSnapRaf !== null) {
                    window.cancelAnimationFrame(glowSnapRaf);
                    glowSnapRaf = null;
                }

                clickGlow.style.setProperty("--glow-color", swatch.core);
                clickGlow.style.setProperty("--glow-mid", swatch.mid);

                if (wasActive) {
                    clickGlow.classList.remove("is-snapping");
                    clickGlow.style.setProperty("--gx", `${offset.gx}px`);
                    clickGlow.style.setProperty("--gy", `${offset.gy}px`);
                } else {
                    clickGlow.classList.add("is-snapping");
                    clickGlow.style.setProperty("--gx", `${offset.gx}px`);
                    clickGlow.style.setProperty("--gy", `${offset.gy}px`);
                    glowSnapRaf = window.requestAnimationFrame(() => {
                        glowSnapRaf = null;
                        clickGlow.classList.remove("is-snapping");
                        clickGlow.classList.add("is-active");
                    });
                }

                if (glowFadeTimer !== null) {
                    window.clearTimeout(glowFadeTimer);
                }
                glowFadeTimer = window.setTimeout(() => {
                    glowFadeTimer = null;
                    clickGlow.classList.remove("is-active");
                }, 960);
            }
        }

        function spawnClickRipple(clientX, clientY) {
            if (reducedMotion) return;

            while (activeRipples.length >= MAX_CLICK_RIPPLES) {
                const oldest = activeRipples.shift();
                if (oldest && oldest.parentNode) oldest.parentNode.removeChild(oldest);
            }

            const pt = clampPoint(clientX, clientY, viewportW, viewportH);
            const node = document.createElement("span");
            node.className = "wc-click-ripple";
            node.style.setProperty("--rx", `${pt.x.toFixed(1)}px`);
            node.style.setProperty("--ry", `${pt.y.toFixed(1)}px`);
            node.setAttribute("aria-hidden", "true");

            (rippleLayer || document.body).appendChild(node);
            activeRipples.push(node);

            let removed = false;
            const cleanup = () => {
                if (removed) return;
                removed = true;
                const idx = activeRipples.indexOf(node);
                if (idx !== -1) activeRipples.splice(idx, 1);
                if (node.parentNode) node.parentNode.removeChild(node);
            };

            node.addEventListener("animationend", cleanup, { once: true });
            window.setTimeout(cleanup, 640);
        }

        function clearActiveWave() {
            if (applyTimer !== null) {
                window.clearTimeout(applyTimer);
                applyTimer = null;
            }
            if (cleanupTimer !== null) {
                window.clearTimeout(cleanupTimer);
                cleanupTimer = null;
            }
            if (layoutTimer !== null) {
                window.clearTimeout(layoutTimer);
                layoutTimer = null;
            }
            if (activeWave && activeWave.parentNode) {
                activeWave.parentNode.removeChild(activeWave);
            }
            activeWave = null;
        }

        function triggerThemeRipple(originX, originY, applyThemeFn, nextLook) {
            const geom = computeThemeRippleGeometry(originX, originY, viewportW, viewportH);
            lastThemeRipple = geom;

            const root = document.documentElement;
            root.style.setProperty("--theme-ripple-x", `${geom.x}px`);
            root.style.setProperty("--theme-ripple-y", `${geom.y}px`);
            root.style.setProperty("--theme-ripple-r", `${geom.radius}px`);

            clearActiveWave();

            if (reducedMotion || typeof applyThemeFn !== "function") {
                root.classList.remove("is-theme-switching");
                if (typeof applyThemeFn === "function") applyThemeFn();
                syncTargetPalette(true);
                return geom;
            }

            root.classList.remove("is-theme-switching");
            void root.offsetWidth;
            root.classList.add("is-theme-switching");

            const tint = LOOK_WAVE_TINTS[nextLook] || LOOK_WAVE_TINTS.purpl;
            const baseDia = Math.min(Math.max(viewportW, viewportH) * 0.76, 980);
            const scale = Math.min(2.6, Math.max(1.4, (geom.radius * 2) / Math.max(320, baseDia)));

            const wave = document.createElement("span");
            wave.className = "theme-ripple-wave";
            wave.style.setProperty("--rx", `${geom.x}px`);
            wave.style.setProperty("--ry", `${geom.y}px`);
            wave.style.setProperty("--rs", scale.toFixed(2));
            wave.style.setProperty("--wave-core", tint.core);
            wave.style.setProperty("--wave-ring", tint.ring);
            wave.setAttribute("aria-hidden", "true");

            (themeWaveLayer || document.body).appendChild(wave);
            activeWave = wave;

            spawnBackdropBloom(geom.x, geom.y, nextLook);
            spawnClickRipple(geom.x, geom.y);

            applyTimer = window.setTimeout(() => {
                applyTimer = null;
                applyThemeFn();
                syncTargetPalette(false);
            }, 60);

            layoutTimer = window.setTimeout(() => {
                layoutTimer = null;
                root.classList.remove("is-theme-switching");
            }, 480);

            const finish = () => {
                if (activeWave === wave) {
                    activeWave = null;
                }
                if (cleanupTimer !== null) {
                    window.clearTimeout(cleanupTimer);
                    cleanupTimer = null;
                }
                if (wave.parentNode) {
                    wave.parentNode.removeChild(wave);
                }
            };

            wave.addEventListener("animationend", finish, { once: true });
            cleanupTimer = window.setTimeout(finish, 600);

            return geom;
        }

        const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
        if (finePointer) {
            window.addEventListener(
                "pointermove",
                (e) => {
                    if (reducedMotion || e.pointerType === "touch") return;
                    pointerTarget.x = Math.min(1, Math.max(0, e.clientX / Math.max(1, viewportW)));
                    pointerTarget.y = Math.min(1, Math.max(0, 1 - e.clientY / Math.max(1, viewportH)));
                },
                { passive: true }
            );
        }

        window.addEventListener(
            "pointerdown",
            (e) => {
                if (e.pointerType === "mouse" && e.button !== 0) {
                    return;
                }
                if (e.target && e.target.closest && e.target.closest("[data-look-set]")) {
                    return;
                }
                spawnClickRipple(e.clientX, e.clientY);
                spawnBackdropBloom(e.clientX, e.clientY);
            },
            { passive: true }
        );

        window.AmbientBackdrop = {
            setLook() {
                syncTargetPalette(false);
            },
            burst(x, y) {
                spawnBackdropBloom(x, y);
                spawnClickRipple(x, y);
            },
            triggerThemeRipple,
            getState() {
                return {
                    look: getCurrentLook(),
                    renderer: renderer ? renderer.kind : "css-fallback",
                    canvasSize: canvas ? { width: canvas.width, height: canvas.height } : null,
                    frameCount,
                    running: rafId !== null,
                    themeSwitching: document.documentElement.classList.contains("is-theme-switching"),
                    activeRipples: activeRipples.length,
                    activeBlooms: activeBlooms.length,
                    clickCount,
                    lastClickGlow,
                    activeThemeWave: Boolean(activeWave),
                    lastThemeRipple,
                };
            },
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initAmbient);
    } else {
        initAmbient();
    }
})();
