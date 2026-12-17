// Huy Huỳnh — Interactive GPU Fluid Silk, Equipotential Iso-Contours & Curl-Noise Streamlines
// Real-time WebGL float32 domain-warped fluid shader + synchronized Hi-DPI RK2 curl-field filament overlay
(() => {
    "use strict";

    const MAX_CLICK_RIPPLES = 4;
    const MAX_CLICK_BLOOMS = 5;
    const MAX_SHADER_CLICKS = 6;
    const MAX_TRAIL_NODES = 12;

    const LOOK_WAVE_TINTS = {
        purpl: {
            core: "rgba(154, 132, 240, 0.42)",
            ring: "rgba(116, 84, 196, 0.24)",
        },
        day: {
            core: "rgba(250, 214, 128, 0.44)",
            ring: "rgba(196, 134, 92, 0.22)",
        },
        dusk: {
            core: "rgba(236, 146, 178, 0.42)",
            ring: "rgba(166, 88, 152, 0.24)",
        },
        night: {
            core: "rgba(136, 98, 232, 0.42)",
            ring: "rgba(82, 186, 178, 0.24)",
        },
    };

    const LOOK_CLICK_PALETTES = {
        purpl: [
            { core: "rgba(128, 102, 232, 0.56)", mid: "rgba(198, 162, 238, 0.28)", rgb: [0.48, 0.36, 0.90] },
            { core: "rgba(224, 136, 192, 0.54)", mid: "rgba(168, 158, 240, 0.26)", rgb: [0.88, 0.48, 0.74] },
            { core: "rgba(88, 198, 174, 0.52)", mid: "rgba(164, 168, 238, 0.26)", rgb: [0.30, 0.78, 0.68] },
            { core: "rgba(176, 126, 236, 0.54)", mid: "rgba(242, 188, 152, 0.26)", rgb: [0.68, 0.46, 0.92] },
        ],
        day: [
            { core: "rgba(104, 166, 238, 0.56)", mid: "rgba(250, 220, 126, 0.28)", rgb: [0.36, 0.64, 0.94] },
            { core: "rgba(238, 154, 98, 0.54)", mid: "rgba(242, 166, 152, 0.26)", rgb: [0.92, 0.58, 0.34] },
            { core: "rgba(88, 196, 162, 0.52)", mid: "rgba(166, 202, 244, 0.26)", rgb: [0.30, 0.76, 0.62] },
            { core: "rgba(236, 192, 78, 0.54)", mid: "rgba(244, 180, 134, 0.26)", rgb: [0.92, 0.74, 0.28] },
        ],
        dusk: [
            { core: "rgba(226, 112, 156, 0.56)", mid: "rgba(242, 168, 130, 0.28)", rgb: [0.88, 0.42, 0.60] },
            { core: "rgba(182, 108, 202, 0.54)", mid: "rgba(234, 140, 172, 0.28)", rgb: [0.72, 0.40, 0.80] },
            { core: "rgba(240, 152, 108, 0.54)", mid: "rgba(244, 192, 132, 0.28)", rgb: [0.94, 0.58, 0.40] },
            { core: "rgba(206, 114, 172, 0.54)", mid: "rgba(184, 132, 204, 0.26)", rgb: [0.80, 0.42, 0.66] },
        ],
        night: [
            { core: "rgba(156, 120, 248, 0.58)", mid: "rgba(98, 72, 196, 0.30)", rgb: [0.64, 0.48, 0.98] },
            { core: "rgba(218, 106, 178, 0.54)", mid: "rgba(128, 92, 204, 0.28)", rgb: [0.88, 0.42, 0.72] },
            { core: "rgba(74, 206, 194, 0.54)", mid: "rgba(92, 84, 192, 0.28)", rgb: [0.28, 0.84, 0.78] },
            { core: "rgba(184, 144, 252, 0.56)", mid: "rgba(176, 104, 160, 0.28)", rgb: [0.74, 0.58, 1.0] },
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
        grainAlpha: 0.04,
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

    function computeFluidPointerImpulse(prevPt, nextPt, vw, vh) {
        const w = Math.max(1, Number(vw) || 1280);
        const h = Math.max(1, Number(vh) || 800);
        const p1 = clampPoint(prevPt && prevPt.x, prevPt && prevPt.y, w, h);
        const p2 = clampPoint(nextPt && nextPt.x, nextPt && nextPt.y, w, h);
        const dxPx = p2.x - p1.x;
        const dyPx = p2.y - p1.y;
        const distPx = Math.hypot(dxPx, dyPx);
        const vx = Math.max(-1, Math.min(1, (dxPx / w) * 14));
        const vy = Math.max(-1, Math.min(1, (-dyPx / h) * 14));
        const speed = Math.min(1, distPx / 48);
        return {
            u: p2.x / w,
            v: 1 - p2.y / h,
            vx: Math.round(vx * 1000) / 1000 || 0,
            vy: Math.round(vy * 1000) / 1000 || 0,
            speed: Math.round(speed * 1000) / 1000 || 0,
            distPx: Math.round(distPx * 10) / 10 || 0,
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

    function computeCanvasDimensions(vw, vh, dpr = 1, scaleFactor = 0.62) {
        const w = Math.max(1, Number(vw) || 1280);
        const h = Math.max(1, Number(vh) || 800);
        const clampedDpr = Math.min(1.35, Math.max(0.75, Number(dpr) || 1));
        const scale = clampedDpr * Math.min(1, Math.max(0.42, Number(scaleFactor) || 0.62));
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

    const FLUID_PRESETS = {
        silk: {
            id: "silk",
            label: "laminar silk",
            modeIndex: 0,
            velAdvect: 0.42,
            velDamping: 0.96,
            viscosity: 0.14,
            curlStrength: 1.0,
            dyeAdvect: 0.48,
            diffusion: 0.09,
            decayRate: 0.22,
            backrunWeight: 0.48,
            contourDensity: 12.0,
            contourOpacity: 0.22,
            swirlBoost: 1.05,
            streamSpeed: 1.0,
            autoInterval: 2.0,
        },
        vortex: {
            id: "vortex",
            label: "kármán vortex",
            modeIndex: 1,
            velAdvect: 0.68,
            velDamping: 0.975,
            viscosity: 0.06,
            curlStrength: 1.75,
            dyeAdvect: 0.74,
            diffusion: 0.06,
            decayRate: 0.18,
            backrunWeight: 0.64,
            contourDensity: 15.0,
            contourOpacity: 0.28,
            swirlBoost: 1.8,
            streamSpeed: 1.55,
            autoInterval: 1.35,
        },
        wet: {
            id: "wet",
            label: "capillary ink",
            modeIndex: 2,
            velAdvect: 0.34,
            velDamping: 0.95,
            viscosity: 0.22,
            curlStrength: 1.25,
            dyeAdvect: 0.40,
            diffusion: 0.22,
            decayRate: 0.14,
            backrunWeight: 0.78,
            contourDensity: 9.5,
            contourOpacity: 0.17,
            swirlBoost: 1.15,
            streamSpeed: 0.88,
            autoInterval: 1.7,
        },
        mist: {
            id: "mist",
            label: "harmonic field",
            modeIndex: 3,
            velAdvect: 0.24,
            velDamping: 0.94,
            viscosity: 0.24,
            curlStrength: 0.72,
            dyeAdvect: 0.28,
            diffusion: 0.14,
            decayRate: 0.28,
            backrunWeight: 0.34,
            contourDensity: 18.0,
            contourOpacity: 0.26,
            swirlBoost: 0.78,
            streamSpeed: 0.72,
            autoInterval: 2.6,
        },
    };

    function resolveFluidConfig(presetId = "silk", mixSpeed = 1.0) {
        const preset = FLUID_PRESETS[presetId] || FLUID_PRESETS.silk;
        const speedNum = Number(mixSpeed);
        const clampedSpeed = Number.isFinite(speedNum)
            ? Math.min(2.2, Math.max(0.4, Math.round(speedNum * 20) / 20))
            : 1.0;

        return {
            preset: preset.id,
            label: preset.label,
            modeIndex: preset.modeIndex,
            mixSpeed: clampedSpeed,
            velAdvect: Number((preset.velAdvect * clampedSpeed).toFixed(4)),
            velDamping: preset.velDamping,
            viscosity: preset.viscosity,
            curlStrength: Number((preset.curlStrength * (0.65 + clampedSpeed * 0.45)).toFixed(4)),
            dyeAdvect: Number((preset.dyeAdvect * clampedSpeed).toFixed(4)),
            diffusion: Number(Math.min(0.36, preset.diffusion * (0.6 + clampedSpeed * 0.5)).toFixed(4)),
            decayRate: Number((preset.decayRate * (0.7 + clampedSpeed * 0.3)).toFixed(4)),
            backrunWeight: preset.backrunWeight,
            contourDensity: preset.contourDensity,
            contourOpacity: preset.contourOpacity,
            swirlBoost: preset.swirlBoost,
            streamSpeed: Number((preset.streamSpeed * (0.55 + clampedSpeed * 0.55)).toFixed(4)),
            autoInterval: Number(Math.max(0.85, preset.autoInterval / Math.max(0.65, clampedSpeed)).toFixed(2)),
        };
    }

    // Pure analytical divergence-free Hamiltonian curl velocity field:
    // v(x, y, t) = (dPsi/dy, -dPsi/dx) + pointer vortex + radial click shockwaves
    function sampleStreamField(nx, ny, timeSec, pointer, shocks, cfg) {
        const aspect = 1.6;
        const x = (nx - 0.5) * aspect;
        const y = ny - 0.5;
        const speed = cfg ? cfg.streamSpeed : 1.0;
        const curlAmp = cfg ? cfg.curlStrength : 1.0;
        const t = timeSec * 0.42 * speed;

        // Multi-harmonic streamfunction psi derivatives (exact analytical curl = divergence-free!)
        const k1x = 2.65;
        const k1y = 2.35;
        const a1 = k1x * x + t * 0.65;
        const b1 = k1y * y - t * 0.52;
        let vx = -Math.sin(a1) * Math.sin(b1) * k1y;
        let vy = -Math.cos(a1) * Math.cos(b1) * k1x;

        const a2 = 4.2 * x - 3.4 * y + t * 0.88;
        const c2 = Math.cos(a2) * 0.44 * curlAmp;
        vx += -3.4 * c2;
        vy += -4.2 * c2;

        const a3 = 2.1 * x + 5.1 * y - t * 0.72;
        const s3 = -Math.sin(a3) * 0.28 * curlAmp;
        vx += 5.1 * s3;
        vy += -2.1 * s3;

        // Interactive cursor potential-flow swirl + wake drag
        if (pointer && Number.isFinite(pointer.x) && Number.isFinite(pointer.y)) {
            const dx = (nx - pointer.x) * aspect;
            const dy = ny - (1 - pointer.y); // pointer.y is WebGL bottom-up; convert to top-down ny
            const d2 = dx * dx + dy * dy + 0.006;
            const influence = Math.exp(-d2 / 0.048);
            const swirl = (1.65 + (pointer.energy || 0) * 3.8) * (cfg ? cfg.swirlBoost : 1.0);
            vx += (-dy / Math.sqrt(d2)) * influence * swirl + (pointer.vx || 0) * influence * 2.4;
            vy += (dx / Math.sqrt(d2)) * influence * swirl - (pointer.vy || 0) * influence * 2.4;
        }

        // Click shockwaves push streamlines radially + impart subtle angular spin
        if (Array.isArray(shocks)) {
            for (let i = 0; i < shocks.length; i += 1) {
                const s = shocks[i];
                const age = timeSec - s.t0;
                if (age < 0 || age > 2.4) continue;
                const dx = (nx - s.u) * aspect;
                const dy = ny - (1 - s.v);
                const r = Math.hypot(dx, dy) + 1e-4;
                const waveR = age * 0.62;
                const band = Math.exp(-Math.pow((r - waveR) / 0.11, 2));
                const fade = Math.max(0, 1 - age / 2.4);
                const push = band * fade * 5.2;
                vx += (dx / r - (dy / r) * 0.45) * push;
                vy += (dy / r + (dx / r) * 0.45) * push;
            }
        }

        const mag = Math.hypot(vx, vy);
        const clamp = 4.6;
        if (mag > clamp) {
            vx = (vx / mag) * clamp;
            vy = (vy / mag) * clamp;
        }
        return { vx, vy, speed: mag };
    }

    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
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
            parseRgbTriplet,
            lerpColor,
            computeCanvasDimensions,
            sampleStreamField,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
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
            grainAlpha: Number.isFinite(grainRaw) ? grainRaw : 0.04,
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
       LAYER 1: FLOAT32 GPU DOMAIN-WARPED FLUID SILK + ISO-CONTOUR SHADER
       - Zero 8-bit FBO quantization freeze: evaluates continuous fluid warp,
         analytic curl caustics, live pointer wake ribbons, click shockwaves,
         and gradient-normalized equipotential iso-contours at 60 FPS.
       ===================================================================== */
    const VERT_SRC = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
            vUv = aPos * 0.5 + 0.5;
            gl_Position = vec4(aPos, 0.0, 1.0);
        }
    `;

    const FLUID_MAGIC_FRAG_SRC = `
        precision highp float;
        varying vec2 vUv;

        uniform vec2 uRes;
        uniform float uTime;
        uniform vec2 uPointer;
        uniform vec2 uPointerVel;
        uniform float uPointerEnergy;

        uniform vec3 uPaper;
        uniform vec3 uLavender;
        uniform vec3 uPink;
        uniform vec3 uMint;
        uniform vec3 uButter;
        uniform vec3 uPeach;
        uniform vec3 uViolet;
        uniform float uGrainAlpha;
        uniform float uDarkMode;

        uniform float uMixSpeed;
        uniform float uCurlStrength;
        uniform float uBackrunWeight;
        uniform float uContourDensity;
        uniform float uContourOpacity;
        uniform float uPresetMode;

        uniform vec4 uShocks[6];       // xy = uv, z = age (sec, <0 inactive), w = strength
        uniform vec3 uShockColors[6];  // rgb tint per click shockwave
        uniform vec4 uTrails[12];      // xy = uv, z = age (sec, <0 inactive), w = speed
        uniform vec3 uTrailColors[12]; // rgb tint per pointer stroke node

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

        float fbm2(vec2 p) {
            float v = 0.56 * noise(p);
            mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
            p = rot * p * 2.02 + vec2(1.73, 9.17);
            v += 0.34 * noise(p);
            return v;
        }

        float fbm3(vec2 p) {
            float v = 0.54 * noise(p);
            mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
            p = rot * p * 2.02 + vec2(1.73, 9.17);
            v += 0.28 * noise(p);
            p = rot * p * 2.02 + vec2(3.11, 5.47);
            v += 0.16 * noise(p);
            return v;
        }

        // Smooth analytical streamfunction psi(p, t) for topographic iso-contours & caustic flow
        float streamPsi(vec2 p, float t, float curlAmp) {
            float psi = sin(p.x * 2.65 + t * 0.65) * cos(p.y * 2.35 - t * 0.52);
            psi += 0.44 * curlAmp * sin(p.x * 4.2 - p.y * 3.4 + t * 0.88);
            psi += 0.28 * curlAmp * cos(p.x * 2.1 + p.y * 5.1 - t * 0.72);
            if (uPresetMode > 2.5) {
                // Harmonic field preset: clean interference wave superposition
                psi += 0.35 * sin(length(p - vec2(-0.45, 0.15)) * 10.5 - t * 1.45);
                psi += 0.35 * sin(length(p - vec2(0.45, -0.15)) * 10.5 - t * 1.32);
            }
            return psi;
        }

        void main() {
            vec2 uv = vUv;
            float aspect = uRes.x / max(1.0, uRes.y);
            vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
            vec2 ptrP = vec2((uPointer.x - 0.5) * aspect, uPointer.y - 0.5);

            float flowRate = 0.46 + uMixSpeed * 0.38;
            float t = uTime * flowRate;

            // 1. Live cursor dipole vortex + wake displacement
            vec2 dPtr = p - ptrP;
            float rPtr2 = dot(dPtr, dPtr) + 0.012;
            float ptrInf = exp(-rPtr2 / 0.095);
            vec2 ptrSwirl = vec2(-dPtr.y, dPtr.x) * (ptrInf * (0.30 + uPointerEnergy * 0.62));
            vec2 pDisplaced = p - ptrSwirl - uPointerVel * ptrInf * 0.18;

            // 2. Accumulate live expanding click shockwaves + pigment ripples
            float shockDisp = 0.0;
            float shockCaustic = 0.0;
            vec3 shockPigment = vec3(0.0);
            float shockWeight = 0.0;

            for (int i = 0; i < 6; i++) {
                vec4 sh = uShocks[i];
                if (sh.z >= 0.0 && sh.z < 2.6) {
                    vec2 sc = vec2((sh.x - 0.5) * aspect, sh.y - 0.5);
                    vec2 ds = p - sc;
                    float dist = length(ds) + 0.0001;
                    float waveR = sh.z * (0.52 + uMixSpeed * 0.16);
                    float env = exp(-pow((dist - waveR) / 0.12, 2.0)) * (1.0 - sh.z / 2.6);
                    float ripple = sin((dist - waveR) * 34.0) * env;
                    pDisplaced -= (ds / dist) * ripple * 0.058 * sh.w;
                    shockDisp += ripple * 0.72;
                    shockCaustic += abs(ripple) * 0.90;
                    float fillEnv = exp(-dist * dist / (0.018 + waveR * waveR * 0.85)) * (1.0 - sh.z / 2.6);
                    shockPigment += uShockColors[i] * (env * 0.65 + fillEnv * 0.45);
                    shockWeight += (env * 0.65 + fillEnv * 0.45);
                }
            }

            // 3. Accumulate live cursor ink-wake ribbon trail
            vec3 trailPigment = vec3(0.0);
            float trailWeight = 0.0;
            for (int i = 0; i < 12; i++) {
                vec4 tr = uTrails[i];
                if (tr.z >= 0.0 && tr.z < 1.85) {
                    vec2 tc = vec2((tr.x - 0.5) * aspect, tr.y - 0.5);
                    vec2 dt = pDisplaced - tc;
                    float life = 1.0 - tr.z / 1.85;
                    float rad = 0.055 + tr.z * (0.045 + uMixSpeed * 0.02);
                    float w = exp(-dot(dt, dt) / (rad * rad)) * life * life * (0.34 + tr.w * 0.62);
                    pDisplaced += vec2(-dt.y, dt.x) * w * 0.36;
                    trailPigment += uTrailColors[i] * w;
                    trailWeight += w;
                }
            }

            // 4. Fast triple-nested Inigo Quilez fluid silk domain warp (always flowing at 60 FPS!)
            float warpScale = mix(1.38, 1.85, clamp((uCurlStrength - 0.7) / 1.2, 0.0, 1.0));
            vec2 q = pDisplaced * warpScale;

            vec2 w1 = vec2(
                fbm2(q + vec2(t * 0.50, -t * 0.38)),
                fbm2(q + vec2(-t * 0.42 + 4.2, t * 0.46 + 1.9))
            );
            vec2 w2 = vec2(
                fbm2(q + w1 * (1.48 * uCurlStrength) + vec2(1.8 - t * 0.36, 6.2 + t * 0.30)),
                fbm2(q + w1 * (1.48 * uCurlStrength) + vec2(8.1 + t * 0.28, 2.5 - t * 0.40))
            );
            float silkA = fbm3(q * 0.92 + w2 * 1.54 + vec2(t * 0.24, -t * 0.20));
            float silkB = fbm3(q * 1.08 - w1 * 1.34 + vec2(-t * 0.26, t * 0.24) + vec2(3.7, 5.1));
            float silkC = fbm2(q * 0.88 + (w1 - w2) * 1.40 + vec2(t * 0.20, t * 0.28) + vec2(7.1, 1.6));

            // 5. Compose rich, luminous watercolor silk harmonized to active 4-look palette
            // Keep vivid flowing ribbons in margins while maintaining airy legibility behind center column
            float marginFrame = smoothstep(0.08, 0.54, abs(uv.x - 0.5));
            float presence = mix(0.62, 1.08, marginFrame);

            vec3 col = uPaper;
            vec3 warmGlow = mix(uButter, uPeach, smoothstep(0.24, 0.76, silkB));

            float mWarm = smoothstep(0.26, 0.78, silkA * 0.58 + silkC * 0.42) * mix(0.46, 0.26, uDarkMode);
            float mLav  = smoothstep(0.22, 0.76, silkA * 0.72 + w2.x * 0.44) * presence * mix(0.76, 0.62, uDarkMode);
            float mPink = smoothstep(0.28, 0.80, silkB * 0.74 + w1.y * 0.42) * presence * mix(0.68, 0.54, uDarkMode);
            float mMint = smoothstep(0.32, 0.82, silkC * 0.76 + (1.0 - w2.y) * 0.38) * presence * mix(0.64, 0.52, uDarkMode);

            col = mix(col, warmGlow, mWarm);
            col = mix(col, mix(uLavender, col * uLavender * 1.12, 0.22), mLav);
            col = mix(col, mix(uPink, col * uPink * 1.10, 0.20), mPink);
            col = mix(col, mix(uMint, col * uMint * 1.08, 0.20), mMint);

            // Wet-edge capillary backrun ridge (especially expressive in Capillary Ink & Vortex presets)
            float silkRidge = smoothstep(0.42, 0.50, silkA) * (1.0 - smoothstep(0.50, 0.59, silkA));
            float silkRidge2 = smoothstep(0.44, 0.52, silkB) * (1.0 - smoothstep(0.52, 0.61, silkB));
            vec3 ridgeCol = mix(uViolet * 0.88, uLavender * 1.28, uDarkMode);
            col = mix(col, ridgeCol, (silkRidge * 0.55 + silkRidge2 * 0.45) * uBackrunWeight * 0.26 * presence);

            // Iridescent shear-curl caustics where fluid streamlines pinch
            float curlPinch = pow(clamp(length(w2 - w1) * 1.35, 0.0, 1.0), 2.2);
            vec3 causticTint = mix(mix(uMint, uLavender, silkA), mix(uPink, uMint, silkB) * 1.35, uDarkMode);
            col += causticTint * curlPinch * mix(0.11, 0.24, uDarkMode) * presence;

            // Blend cursor ink wake ribbon & click shockwave pigment
            if (trailWeight > 0.002) {
                vec3 tCol = trailPigment / max(0.001, trailWeight);
                float tMask = clamp(trailWeight * 0.72, 0.0, 0.72);
                col = mix(col, mix(tCol, tCol * 1.15, uDarkMode), tMask * mix(0.85, 0.78, uDarkMode));
            }
            if (shockWeight > 0.002) {
                vec3 sCol = shockPigment / max(0.001, shockWeight);
                float sMask = clamp(shockWeight * 0.78, 0.0, 0.78);
                col = mix(col, sCol, sMask * mix(0.75, 0.82, uDarkMode));
            }
            col += mix(uViolet * 0.14, uLavender * 0.34, uDarkMode) * shockCaustic;

            // 6. TECHNICAL MAGIC: Live Gradient-Normalized Equipotential Iso-Contours of psi(x, y, t)
            float eps = 0.0045;
            float psiC = streamPsi(pDisplaced, t, uCurlStrength) + (silkA - 0.5) * 0.72 + shockDisp * 0.38;
            float psiX = streamPsi(pDisplaced + vec2(eps, 0.0), t, uCurlStrength) + (silkA - 0.5) * 0.72;
            float psiY = streamPsi(pDisplaced + vec2(0.0, eps), t, uCurlStrength) + (silkA - 0.5) * 0.72;
            float grad = max(0.08, length(vec2(psiX - psiC, psiY - psiC)) / eps);

            float scaled = psiC * uContourDensity;
            float fracLine = abs(fract(scaled + 0.5) - 0.5);
            float pixelWidth = (uContourDensity * grad) / max(320.0, uRes.y);
            float minorContour = 1.0 - smoothstep(pixelWidth * 0.55, pixelWidth * 2.1, fracLine);

            float majorScaled = scaled * 0.25;
            float majorFrac = abs(fract(majorScaled + 0.5) - 0.5);
            float majorContour = 1.0 - smoothstep(pixelWidth * 0.22, pixelWidth * 0.72, majorFrac);

            float contourMask = clamp(minorContour * 0.62 + majorContour * 0.92, 0.0, 1.0);
            float contourStrength = uContourOpacity * mix(0.55, 1.35, marginFrame) * (1.0 + ptrInf * 1.05 + shockCaustic * 0.75);
            vec3 contourInk = mix(uViolet * 0.68, mix(uLavender, uMint, 0.42) * 1.32, uDarkMode);
            col = mix(col, contourInk, clamp(contourMask * contourStrength, 0.0, 0.66));

            // 7. Subtle cold-press cotton paper tooth + soft edge settle
            vec2 paperCoord = gl_FragCoord.xy * 0.62;
            float tooth = (noise(paperCoord * 1.4) * 0.6 + noise(vec2(paperCoord.x * 0.4, paperCoord.y * 1.6)) * 0.4) - 0.5;
            col += tooth * uGrainAlpha * mix(1.65, 1.15, uDarkMode);

            float vig = smoothstep(1.06, 0.24, length((uv - 0.5) * vec2(1.04, 1.12)));
            col = mix(col * mix(0.96, 0.76, uDarkMode), col, vig);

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

    function linkProgram(gl, vsSrc, fsSrc) {
        const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
        const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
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
        return prog;
    }

    function createWebGLMagicRenderer(canvas) {
        let gl = null;
        try {
            gl = canvas.getContext("webgl", {
                alpha: false,
                antialias: false,
                depth: false,
                stencil: false,
                preserveDrawingBuffer: false,
                powerPreference: "high-performance",
            });
        } catch {
            return null;
        }
        if (!gl) return null;

        const prog = linkProgram(gl, VERT_SRC, FLUID_MAGIC_FRAG_SRC);
        if (!prog) return null;

        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

        const locs = {
            aPos: gl.getAttribLocation(prog, "aPos"),
            uRes: gl.getUniformLocation(prog, "uRes"),
            uTime: gl.getUniformLocation(prog, "uTime"),
            uPointer: gl.getUniformLocation(prog, "uPointer"),
            uPointerVel: gl.getUniformLocation(prog, "uPointerVel"),
            uPointerEnergy: gl.getUniformLocation(prog, "uPointerEnergy"),
            uPaper: gl.getUniformLocation(prog, "uPaper"),
            uLavender: gl.getUniformLocation(prog, "uLavender"),
            uPink: gl.getUniformLocation(prog, "uPink"),
            uMint: gl.getUniformLocation(prog, "uMint"),
            uButter: gl.getUniformLocation(prog, "uButter"),
            uPeach: gl.getUniformLocation(prog, "uPeach"),
            uViolet: gl.getUniformLocation(prog, "uViolet"),
            uGrainAlpha: gl.getUniformLocation(prog, "uGrainAlpha"),
            uDarkMode: gl.getUniformLocation(prog, "uDarkMode"),
            uMixSpeed: gl.getUniformLocation(prog, "uMixSpeed"),
            uCurlStrength: gl.getUniformLocation(prog, "uCurlStrength"),
            uBackrunWeight: gl.getUniformLocation(prog, "uBackrunWeight"),
            uContourDensity: gl.getUniformLocation(prog, "uContourDensity"),
            uContourOpacity: gl.getUniformLocation(prog, "uContourOpacity"),
            uPresetMode: gl.getUniformLocation(prog, "uPresetMode"),
            uShocks: gl.getUniformLocation(prog, "uShocks"),
            uShockColors: gl.getUniformLocation(prog, "uShockColors"),
            uTrails: gl.getUniformLocation(prog, "uTrails"),
            uTrailColors: gl.getUniformLocation(prog, "uTrailColors"),
        };

        const shockVec4 = new Float32Array(MAX_SHADER_CLICKS * 4);
        const shockCol3 = new Float32Array(MAX_SHADER_CLICKS * 3);
        const trailVec4 = new Float32Array(MAX_TRAIL_NODES * 4);
        const trailCol3 = new Float32Array(MAX_TRAIL_NODES * 3);

        return {
            kind: "webgl-fluid-contours",
            clear() {},
            resize(width, height) {
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
            },
            render(timeSec, pointer, palette, shocks, trails, cfg) {
                if (gl.isContextLost && gl.isContextLost()) return;
                gl.viewport(0, 0, canvas.width, canvas.height);
                gl.useProgram(prog);
                gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
                gl.enableVertexAttribArray(locs.aPos);
                gl.vertexAttribPointer(locs.aPos, 2, gl.FLOAT, false, 0, 0);

                for (let i = 0; i < MAX_SHADER_CLICKS; i += 1) {
                    const s = shocks[i];
                    const o4 = i * 4;
                    const o3 = i * 3;
                    if (s) {
                        shockVec4[o4] = s.u;
                        shockVec4[o4 + 1] = s.v;
                        shockVec4[o4 + 2] = timeSec - s.t0;
                        shockVec4[o4 + 3] = s.strength;
                        shockCol3[o3] = s.rgb[0];
                        shockCol3[o3 + 1] = s.rgb[1];
                        shockCol3[o3 + 2] = s.rgb[2];
                    } else {
                        shockVec4[o4 + 2] = -1;
                    }
                }

                for (let i = 0; i < MAX_TRAIL_NODES; i += 1) {
                    const tr = trails[i];
                    const o4 = i * 4;
                    const o3 = i * 3;
                    if (tr) {
                        trailVec4[o4] = tr.u;
                        trailVec4[o4 + 1] = tr.v;
                        trailVec4[o4 + 2] = timeSec - tr.t0;
                        trailVec4[o4 + 3] = tr.speed;
                        trailCol3[o3] = tr.rgb[0];
                        trailCol3[o3 + 1] = tr.rgb[1];
                        trailCol3[o3 + 2] = tr.rgb[2];
                    } else {
                        trailVec4[o4 + 2] = -1;
                    }
                }

                gl.uniform2f(locs.uRes, canvas.width, canvas.height);
                gl.uniform1f(locs.uTime, timeSec);
                gl.uniform2f(locs.uPointer, pointer.x, pointer.y);
                gl.uniform2f(locs.uPointerVel, pointer.vx, pointer.vy);
                gl.uniform1f(locs.uPointerEnergy, pointer.energy);
                gl.uniform3fv(locs.uPaper, palette.paper);
                gl.uniform3fv(locs.uLavender, palette.lavender);
                gl.uniform3fv(locs.uPink, palette.pink);
                gl.uniform3fv(locs.uMint, palette.mint);
                gl.uniform3fv(locs.uButter, palette.butter);
                gl.uniform3fv(locs.uPeach, palette.peach);
                gl.uniform3fv(locs.uViolet, palette.violet);
                gl.uniform1f(locs.uGrainAlpha, palette.grainAlpha);
                gl.uniform1f(locs.uDarkMode, palette.darkMode);
                gl.uniform1f(locs.uMixSpeed, cfg.mixSpeed);
                gl.uniform1f(locs.uCurlStrength, cfg.curlStrength);
                gl.uniform1f(locs.uBackrunWeight, cfg.backrunWeight);
                gl.uniform1f(locs.uContourDensity, cfg.contourDensity);
                gl.uniform1f(locs.uContourOpacity, cfg.contourOpacity);
                gl.uniform1f(locs.uPresetMode, cfg.modeIndex);
                gl.uniform4fv(locs.uShocks, shockVec4);
                gl.uniform3fv(locs.uShockColors, shockCol3);
                gl.uniform4fv(locs.uTrails, trailVec4);
                gl.uniform3fv(locs.uTrailColors, trailCol3);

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

    // Crisp fallback renderer when WebGL is unavailable
    function createCanvas2DBaseRenderer(canvas) {
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return null;

        return {
            kind: "canvas2d-fluid-contours",
            clear() {},
            resize(width, height) {
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
            },
            render(timeSec, pointer, palette, shocks, trails, cfg) {
                const w = canvas.width;
                const h = canvas.height;
                const diag = Math.hypot(w, h);
                const t = timeSec * (0.45 + cfg.mixSpeed * 0.25);

                ctx.fillStyle = toRgba(palette.paper, 1);
                ctx.fillRect(0, 0, w, h);

                const washes = [
                    { x: 0.16 + Math.sin(t * 0.8) * 0.12, y: 0.24 + Math.cos(t * 0.7) * 0.11, r: 0.56, rgb: palette.lavender, a: 0.46 },
                    { x: 0.84 + Math.cos(t * 0.75) * 0.12, y: 0.26 + Math.sin(t * 0.85) * 0.10, r: 0.54, rgb: palette.pink, a: 0.42 },
                    { x: 0.18 + Math.cos(t * 0.68) * 0.11, y: 0.78 + Math.sin(t * 0.72) * 0.10, r: 0.52, rgb: palette.mint, a: 0.40 },
                    { x: 0.82 + Math.sin(t * 0.72) * 0.12, y: 0.76 + Math.cos(t * 0.82) * 0.11, r: 0.52, rgb: palette.peach, a: 0.36 },
                ];

                for (let i = 0; i < washes.length; i += 1) {
                    const b = washes[i];
                    const cx = b.x * w + (pointer.x - 0.5) * w * 0.08;
                    const cy = b.y * h + (0.5 - pointer.y) * h * 0.08;
                    const rad = b.r * diag * 0.55;
                    const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
                    g.addColorStop(0, toRgba(b.rgb, b.a));
                    g.addColorStop(0.65, toRgba(b.rgb, b.a * 0.45));
                    g.addColorStop(1, toRgba(b.rgb, 0));
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, w, h);
                }

                for (let i = 0; i < trails.length; i += 1) {
                    const tr = trails[i];
                    const age = timeSec - tr.t0;
                    if (age < 0 || age > 1.8) continue;
                    const life = 1 - age / 1.8;
                    const rad = (0.06 + age * 0.04) * diag;
                    const cx = tr.u * w;
                    const cy = (1 - tr.v) * h;
                    const g = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
                    g.addColorStop(0, toRgba(tr.rgb, life * 0.36));
                    g.addColorStop(1, toRgba(tr.rgb, 0));
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, w, h);
                }

                for (let i = 0; i < shocks.length; i += 1) {
                    const s = shocks[i];
                    const age = timeSec - s.t0;
                    if (age < 0 || age > 2.2) continue;
                    const life = 1 - age / 2.2;
                    ctx.beginPath();
                    ctx.arc(s.u * w, (1 - s.v) * h, age * diag * 0.42, 0, Math.PI * 2);
                    ctx.strokeStyle = toRgba(s.rgb, life * 0.42);
                    ctx.lineWidth = 2.2;
                    ctx.stroke();
                }
            },
        };
    }

    /* =====================================================================
       LAYER 2: SYNCHRONIZED HI-DPI CURL-NOISE STREAMLINE FILAMENTS
       220 RK2-advected tapered ink/luminous ribbons flowing along the exact
       same divergence-free streamfunction psi(x, y, t) as the WebGL shader.
       ===================================================================== */
    function createStreamlineOverlay(canvas) {
        if (!canvas) return null;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        const PARTICLE_COUNT = 220;
        const TAIL_LEN = 10;
        let width = 1280;
        let height = 800;
        let dpr = 1;

        function spawnParticle(p, idx) {
            // Bias 72% of particles toward the outer visual gutters, 28% sweeping gently across the whole stage
            let x;
            if (idx % 10 < 7) {
                x = idx % 2 === 0 ? Math.random() * 0.30 : 0.70 + Math.random() * 0.30;
            } else {
                x = Math.random();
            }
            const y = Math.random();
            p.x = x;
            p.y = y;
            p.age = Math.random() * 2.5;
            p.maxAge = 3.2 + Math.random() * 4.4;
            p.colorSlot = idx % 4;
            p.width = 0.85 + (idx % 3) * 0.42;
            p.tail = [{ x, y }];
            return p;
        }

        const particles = [];
        for (let i = 0; i < PARTICLE_COUNT; i += 1) {
            particles.push(spawnParticle({}, i));
        }

        function resetParticles() {
            for (let i = 0; i < particles.length; i += 1) {
                spawnParticle(particles[i], i);
            }
        }

        return {
            reset: resetParticles,
            resize(vw, vh, nextDpr) {
                width = Math.max(1, vw);
                height = Math.max(1, vh);
                dpr = Math.min(2, Math.max(1, nextDpr || 1));
                const bw = Math.round(width * dpr);
                const bh = Math.round(height * dpr);
                if (canvas.width !== bw || canvas.height !== bh) {
                    canvas.width = bw;
                    canvas.height = bh;
                }
            },
            render(timeSec, dt, pointer, palette, shocks, cfg, reducedMotion) {
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                ctx.clearRect(0, 0, width, height);

                const isDark = palette.darkMode > 0.5;
                const swatchList = [palette.violet, palette.pink, palette.mint, palette.lavender];
                const stepScale = 0.022 * dt * (0.75 + cfg.streamSpeed * 0.45);
                const aspect = width / Math.max(1, height);

                ctx.lineCap = "round";
                ctx.lineJoin = "round";

                for (let i = 0; i < particles.length; i += 1) {
                    const p = particles[i];
                    if (!reducedMotion) {
                        // RK2 midpoint integration in divergence-free Hamiltonian curl field
                        const k1 = sampleStreamField(p.x, p.y, timeSec, pointer, shocks, cfg);
                        const midX = p.x + (k1.vx * stepScale) / Math.max(0.8, aspect * 0.72);
                        const midY = p.y + k1.vy * stepScale;
                        const k2 = sampleStreamField(midX, midY, timeSec, pointer, shocks, cfg);

                        p.x += (k2.vx * stepScale) / Math.max(0.8, aspect * 0.72);
                        p.y += k2.vy * stepScale;
                        p.age += dt;

                        if (p.age > p.maxAge || p.x < -0.04 || p.x > 1.04 || p.y < -0.04 || p.y > 1.04) {
                            spawnParticle(p, i);
                            continue;
                        }

                        p.tail.push({ x: p.x, y: p.y });
                        if (p.tail.length > TAIL_LEN) p.tail.shift();
                    }

                    if (p.tail.length < 2) continue;

                    const lifeFrac = p.age / p.maxAge;
                    const fade = Math.sin(Math.min(1, Math.max(0, lifeFrac)) * Math.PI);
                    // Higher visual crispness in side margins, softer whisper behind center cards
                    const distCenter = Math.abs(p.x - 0.5);
                    const gutterBoost = Math.min(1, Math.max(0.24, (distCenter - 0.08) * 2.5));
                    const baseAlpha = fade * gutterBoost * (isDark ? 0.52 : 0.44);
                    if (baseAlpha < 0.02) continue;

                    const rgb = swatchList[p.colorSlot] || palette.violet;
                    ctx.beginPath();
                    ctx.moveTo(p.tail[0].x * width, p.tail[0].y * height);
                    for (let j = 1; j < p.tail.length; j += 1) {
                        ctx.lineTo(p.tail[j].x * width, p.tail[j].y * height);
                    }
                    ctx.strokeStyle = toRgba(rgb, baseAlpha);
                    ctx.lineWidth = p.width;
                    ctx.stroke();

                    // Tiny luminous head glint on fastest vortex filaments
                    if (fade > 0.35 && gutterBoost > 0.55) {
                        const head = p.tail[p.tail.length - 1];
                        ctx.fillStyle = toRgba(isDark ? palette.lavender : palette.violet, baseAlpha * 1.15);
                        ctx.beginPath();
                        ctx.arc(head.x * width, head.y * height, p.width * 0.95, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }

                // Subtle local vector-field compass ticks waking up right around cursor
                if (!reducedMotion && pointer.energy > 0.03) {
                    const ptrX = pointer.x * width;
                    const ptrY = (1 - pointer.y) * height;
                    const spacing = 46;
                    const radius = 150;
                    const startX = Math.floor((ptrX - radius) / spacing) * spacing;
                    const startY = Math.floor((ptrY - radius) / spacing) * spacing;

                    ctx.lineWidth = 1;
                    for (let gx = startX; gx <= ptrX + radius; gx += spacing) {
                        for (let gy = startY; gy <= ptrY + radius; gy += spacing) {
                            const d = Math.hypot(gx - ptrX, gy - ptrY);
                            if (d > radius) continue;
                            const prox = Math.pow(1 - d / radius, 1.8) * Math.min(1, pointer.energy * 1.6);
                            if (prox < 0.04) continue;
                            const field = sampleStreamField(gx / width, gy / height, timeSec, pointer, shocks, cfg);
                            const mag = Math.max(0.001, field.speed);
                            const ux = field.vx / mag;
                            const uy = field.vy / mag;
                            const len = 7 + Math.min(8, mag * 2.5);
                            ctx.strokeStyle = toRgba(isDark ? palette.mint : palette.violet, prox * (isDark ? 0.34 : 0.24));
                            ctx.beginPath();
                            ctx.moveTo(gx - ux * len * 0.5, gy - uy * len * 0.5);
                            ctx.lineTo(gx + ux * len * 0.5, gy + uy * len * 0.5);
                            ctx.stroke();
                        }
                    }
                }
            },
        };
    }

    function initAmbient() {
        const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        let reducedMotion = reducedMotionQuery.matches;

        const canvas = document.getElementById("ambient-canvas");
        const fieldCanvas = document.getElementById("field-canvas");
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
        let strokeColorIdx = 0;

        let viewportW = window.innerWidth || 1280;
        let viewportH = window.innerHeight || 800;

        let renderer = null;
        if (canvas) {
            renderer = createWebGLMagicRenderer(canvas) || createCanvas2DBaseRenderer(canvas);
        }
        const streamlineOverlay = createStreamlineOverlay(fieldCanvas);

        let targetPalette = readThemePalette();
        let currentPalette = clonePalette(targetPalette);
        const pointerState = { x: 0.5, y: 0.5, vx: 0, vy: 0, energy: 0 };
        const pointerTarget = { x: 0.5, y: 0.5 };
        const shocks = [];
        const trails = [];
        let lastPointerPx = null;
        let pointerStrokeDist = 0;

        let savedPreset = "silk";
        let savedSpeed = 1.0;
        try {
            const p = window.localStorage.getItem("portfolio-fluid-preset");
            if (p && FLUID_PRESETS[p]) savedPreset = p;
            const s = parseFloat(window.localStorage.getItem("portfolio-fluid-speed") || "");
            if (Number.isFinite(s)) savedSpeed = s;
        } catch {
            // ignore storage errors in sandboxed iframes
        }
        let fluidConfig = resolveFluidConfig(savedPreset, savedSpeed);

        let rafId = null;
        let lastTs = 0;
        let elapsedSec = 4.2;
        let nextAutoPulseSec = 5.0;
        let autoPulseIdx = 0;
        let frameCount = 0;
        let resizeRaf = null;

        function getCurrentLook() {
            return document.documentElement.getAttribute("data-look") || "purpl";
        }

        function pushShock(u, v, rgb, strength = 1.0) {
            if (reducedMotion) return;
            shocks.push({
                u: Math.min(0.99, Math.max(0.01, u)),
                v: Math.min(0.99, Math.max(0.01, v)),
                t0: elapsedSec,
                strength,
                rgb: Array.isArray(rgb) ? rgb : currentPalette.lavender,
            });
            while (shocks.length > MAX_SHADER_CLICKS) shocks.shift();
        }

        function pushTrail(u, v, speed, rgb) {
            if (reducedMotion) return;
            trails.push({
                u: Math.min(0.99, Math.max(0.01, u)),
                v: Math.min(0.99, Math.max(0.01, v)),
                t0: elapsedSec,
                speed: Math.min(1.2, Math.max(0.1, speed)),
                rgb: Array.isArray(rgb) ? rgb : currentPalette.lavender,
            });
            while (trails.length > MAX_TRAIL_NODES) trails.shift();
        }

        function splashNow() {
            const look = getCurrentLook();
            const pts = [
                { u: 0.14, v: 0.72 },
                { u: 0.86, v: 0.68 },
                { u: 0.18, v: 0.26 },
                { u: 0.82, v: 0.30 },
            ];
            pts.forEach((pt, idx) => {
                const swatch = pickBloomColor(look, clickCount + idx);
                pushShock(pt.u, pt.v, swatch.rgb, 1.05);
            });
            clickCount += 2;
        }

        function clearFluid() {
            shocks.length = 0;
            trails.length = 0;
            if (streamlineOverlay) streamlineOverlay.reset();
            if (renderer && reducedMotion) {
                renderer.render(elapsedSec, pointerState, currentPalette, shocks, trails, fluidConfig);
                frameCount += 1;
            }
        }

        function setPreset(presetId, persist = true) {
            fluidConfig = resolveFluidConfig(presetId, fluidConfig.mixSpeed);
            nextAutoPulseSec = Math.min(nextAutoPulseSec, elapsedSec + 0.35);
            if (persist) {
                try {
                    window.localStorage.setItem("portfolio-fluid-preset", fluidConfig.preset);
                } catch {
                    // ignore
                }
            }
            return { ...fluidConfig };
        }

        function setMixSpeed(speed, persist = true) {
            fluidConfig = resolveFluidConfig(fluidConfig.preset, speed);
            if (persist) {
                try {
                    window.localStorage.setItem("portfolio-fluid-speed", String(fluidConfig.mixSpeed));
                } catch {
                    // ignore
                }
            }
            return { ...fluidConfig };
        }

        function resizeCanvas() {
            viewportW = window.innerWidth || 1280;
            viewportH = window.innerHeight || 800;
            if (renderer) {
                const dims = computeCanvasDimensions(
                    viewportW,
                    viewportH,
                    window.devicePixelRatio || 1,
                    renderer.kind === "webgl-fluid-contours" ? 0.78 : 0.62
                );
                renderer.resize(dims.width, dims.height);
            }
            if (streamlineOverlay) {
                streamlineOverlay.resize(viewportW, viewportH, window.devicePixelRatio || 1);
            }
            if (reducedMotion) {
                if (renderer) renderer.render(elapsedSec, pointerState, currentPalette, shocks, trails, fluidConfig);
                if (streamlineOverlay) {
                    streamlineOverlay.render(elapsedSec, 0.016, pointerState, currentPalette, shocks, fluidConfig, true);
                }
                frameCount += 1;
            }
        }

        function syncTargetPalette(snapImmediately = false) {
            targetPalette = readThemePalette();
            if (snapImmediately || reducedMotion) {
                currentPalette = clonePalette(targetPalette);
                if (renderer) renderer.render(elapsedSec, pointerState, currentPalette, shocks, trails, fluidConfig);
                if (streamlineOverlay) {
                    streamlineOverlay.render(elapsedSec, 0.016, pointerState, currentPalette, shocks, fluidConfig, reducedMotion);
                }
                frameCount += 1;
            }
        }

        function tick(ts) {
            rafId = null;
            if (!renderer || document.hidden || reducedMotion) {
                lastTs = 0;
                return;
            }

            if (lastTs === 0) lastTs = ts;
            const dt = Math.min(0.04, Math.max(0.004, (ts - lastTs) / 1000));
            lastTs = ts;
            elapsedSec += dt;

            // Gentle autonomous marginal pulse so the field breathes organically even at idle
            if (elapsedSec >= nextAutoPulseSec) {
                nextAutoPulseSec = elapsedSec + fluidConfig.autoInterval * 1.4;
                const side = autoPulseIdx % 2 === 0 ? 0.08 + (autoPulseIdx % 3) * 0.04 : 0.92 - (autoPulseIdx % 3) * 0.04;
                const vPos = 0.22 + ((autoPulseIdx * 0.31) % 0.58);
                const swatch = pickBloomColor(getCurrentLook(), autoPulseIdx);
                pushTrail(side, vPos, 0.52, swatch.rgb);
                autoPulseIdx += 1;
            }

            // Smooth pointer inertia & energy decay
            const pLerp = Math.min(1, dt * 8.5);
            const prevX = pointerState.x;
            const prevY = pointerState.y;
            pointerState.x += (pointerTarget.x - pointerState.x) * pLerp;
            pointerState.y += (pointerTarget.y - pointerState.y) * pLerp;
            pointerState.vx = pointerState.vx * 0.86 + (pointerState.x - prevX) * 18;
            pointerState.vy = pointerState.vy * 0.86 + (pointerState.y - prevY) * 18;
            pointerState.energy *= Math.exp(-dt * 2.4);

            // Prune expired shocks & trails
            while (shocks.length > 0 && elapsedSec - shocks[0].t0 > 2.7) shocks.shift();
            while (trails.length > 0 && elapsedSec - trails[0].t0 > 1.9) trails.shift();

            const colorRate = Math.min(1, dt * 6.5);
            stepPalette(currentPalette, targetPalette, colorRate);

            renderer.render(elapsedSec, pointerState, currentPalette, shocks, trails, fluidConfig);
            if (streamlineOverlay) {
                streamlineOverlay.render(elapsedSec, dt, pointerState, currentPalette, shocks, fluidConfig, false);
            }
            frameCount += 1;

            rafId = window.requestAnimationFrame(tick);
        }

        function startLoop() {
            if (!renderer || document.hidden) return;
            if (reducedMotion) {
                renderer.render(elapsedSec, pointerState, currentPalette, shocks, trails, fluidConfig);
                if (streamlineOverlay) {
                    streamlineOverlay.render(elapsedSec, 0.016, pointerState, currentPalette, shocks, fluidConfig, true);
                }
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
                renderer = createWebGLMagicRenderer(canvas) || createCanvas2DBaseRenderer(canvas);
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
            if (document.hidden) stopLoop();
            else startLoop();
        });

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
            // Prime 14 streamline steps upfront so ribbons are immediately visible on frame 1
            if (streamlineOverlay && !reducedMotion) {
                for (let k = 0; k < 14; k += 1) {
                    streamlineOverlay.render(elapsedSec + k * 0.016, 0.016, pointerState, currentPalette, shocks, fluidConfig, false);
                }
            }
            renderer.render(elapsedSec, pointerState, currentPalette, shocks, trails, fluidConfig);
            frameCount += 1;
        }
        startLoop();

        function spawnBackdropBloom(clientX, clientY, lookOverride) {
            if (reducedMotion) return;

            const vw = viewportW;
            const vh = viewportH;
            const pt = clampPoint(clientX, clientY, vw, vh);
            const look = lookOverride || getCurrentLook();
            const swatch = pickBloomColor(look, clickCount);
            clickCount += 1;

            const u = pt.x / Math.max(1, vw);
            const v = 1 - pt.y / Math.max(1, vh);
            pushShock(u, v, swatch.rgb, 1.15);
            pushTrail(u, v, 1.0, swatch.rgb);
            pointerState.energy = Math.min(1.4, pointerState.energy + 0.85);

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

                if (glowFadeTimer !== null) window.clearTimeout(glowFadeTimer);
                glowFadeTimer = window.setTimeout(() => {
                    glowFadeTimer = null;
                    clickGlow.classList.remove("is-active");
                }, 920);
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
                if (activeWave === wave) activeWave = null;
                if (cleanupTimer !== null) {
                    window.clearTimeout(cleanupTimer);
                    cleanupTimer = null;
                }
                if (wave.parentNode) wave.parentNode.removeChild(wave);
            };

            wave.addEventListener("animationend", finish, { once: true });
            cleanupTimer = window.setTimeout(finish, 600);

            return geom;
        }

        window.addEventListener(
            "pointermove",
            (e) => {
                if (reducedMotion) return;
                const pt = clampPoint(e.clientX, e.clientY, viewportW, viewportH);
                pointerTarget.x = pt.x / Math.max(1, viewportW);
                pointerTarget.y = 1 - pt.y / Math.max(1, viewportH);

                if (lastPointerPx) {
                    const impulse = computeFluidPointerImpulse(lastPointerPx, pt, viewportW, viewportH);
                    if (impulse.distPx >= 2) {
                        pointerState.energy = Math.min(1.2, pointerState.energy + 0.12 + impulse.speed * 0.28);
                        pointerStrokeDist += impulse.distPx;
                        if (pointerStrokeDist > 120) {
                            pointerStrokeDist = 0;
                            strokeColorIdx += 1;
                        }
                        if (impulse.distPx >= 10) {
                            const swatch = pickBloomColor(getCurrentLook(), strokeColorIdx);
                            pushTrail(impulse.u, impulse.v, 0.35 + impulse.speed * 0.75, swatch.rgb);
                        }
                    }
                }
                lastPointerPx = pt;
            },
            { passive: true }
        );

        window.addEventListener(
            "pointerleave",
            () => {
                lastPointerPx = null;
            },
            { passive: true }
        );

        window.addEventListener(
            "pointerdown",
            (e) => {
                if (e.pointerType === "mouse" && e.button !== 0) return;
                if (e.target && e.target.closest && e.target.closest("[data-look-set], [data-no-ripple]")) return;
                lastPointerPx = clampPoint(e.clientX, e.clientY, viewportW, viewportH);
                spawnClickRipple(e.clientX, e.clientY);
                spawnBackdropBloom(e.clientX, e.clientY);
            },
            { passive: true }
        );

        window.AmbientBackdrop = {
            setLook() {
                syncTargetPalette(false);
            },
            setPreset,
            setMixSpeed,
            splashNow,
            clearFluid,
            getFluidConfig() {
                return { ...fluidConfig };
            },
            triggerThemeRipple,
            spawnClickRipple,
            spawnBackdropBloom,
            getDebugState() {
                return {
                    mode: renderer ? renderer.kind : "none",
                    hasStreamlines: Boolean(streamlineOverlay),
                    frameCount,
                    running: rafId !== null,
                    canvasWidth: canvas ? canvas.width : 0,
                    canvasHeight: canvas ? canvas.height : 0,
                    look: getCurrentLook(),
                    fluidConfig: { ...fluidConfig },
                    activeRipples: activeRipples.length,
                    activeBlooms: activeBlooms.length,
                    activeShocks: shocks.length,
                    activeTrails: trails.length,
                    lastThemeRipple,
                    lastClickGlow,
                    reducedMotion,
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
