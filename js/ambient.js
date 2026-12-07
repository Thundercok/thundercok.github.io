// Huy Huỳnh — Interactive GPU Fluid Watercolor Ink Simulation (WebGL Ping-Pong FBOs + 2D Fallback)
// Dynamically reads CSS theme custom properties and advects wet pigment in real time via requestAnimationFrame
(() => {
    "use strict";

    const MAX_CLICK_RIPPLES = 4;
    const MAX_CLICK_BLOOMS = 5;
    const MAX_SHADER_CLICKS = 6;
    const MAX_FLUID_SPLATS_PER_FRAME = 10;

    const LOOK_WAVE_TINTS = {
        purpl: {
            core: "rgba(185, 176, 242, 0.44)",
            ring: "rgba(154, 130, 218, 0.24)",
        },
        day: {
            core: "rgba(254, 232, 152, 0.46)",
            ring: "rgba(244, 198, 154, 0.24)",
        },
        dusk: {
            core: "rgba(240, 162, 186, 0.44)",
            ring: "rgba(218, 144, 192, 0.24)",
        },
        night: {
            core: "rgba(128, 96, 220, 0.40)",
            ring: "rgba(74, 52, 142, 0.24)",
        },
    };

    const LOOK_CLICK_PALETTES = {
        purpl: [
            { core: "rgba(156, 138, 242, 0.58)", mid: "rgba(222, 172, 228, 0.30)", rgb: [0.60, 0.52, 0.94] },
            { core: "rgba(238, 162, 210, 0.56)", mid: "rgba(176, 170, 244, 0.28)", rgb: [0.94, 0.62, 0.82] },
            { core: "rgba(134, 224, 202, 0.54)", mid: "rgba(178, 176, 242, 0.28)", rgb: [0.50, 0.88, 0.78] },
            { core: "rgba(196, 148, 242, 0.56)", mid: "rgba(250, 202, 168, 0.28)", rgb: [0.76, 0.56, 0.95] },
        ],
        day: [
            { core: "rgba(146, 198, 250, 0.58)", mid: "rgba(254, 230, 140, 0.30)", rgb: [0.55, 0.78, 0.98] },
            { core: "rgba(252, 188, 136, 0.56)", mid: "rgba(248, 178, 168, 0.28)", rgb: [0.99, 0.72, 0.52] },
            { core: "rgba(136, 224, 194, 0.54)", mid: "rgba(182, 212, 248, 0.28)", rgb: [0.50, 0.88, 0.75] },
            { core: "rgba(254, 220, 122, 0.56)", mid: "rgba(250, 196, 152, 0.28)", rgb: [0.99, 0.86, 0.46] },
        ],
        dusk: [
            { core: "rgba(240, 138, 176, 0.58)", mid: "rgba(248, 182, 146, 0.30)", rgb: [0.95, 0.52, 0.68] },
            { core: "rgba(206, 136, 220, 0.56)", mid: "rgba(242, 154, 182, 0.30)", rgb: [0.80, 0.52, 0.86] },
            { core: "rgba(250, 174, 134, 0.56)", mid: "rgba(250, 206, 148, 0.30)", rgb: [0.98, 0.68, 0.50] },
            { core: "rgba(226, 138, 192, 0.56)", mid: "rgba(202, 148, 216, 0.28)", rgb: [0.88, 0.52, 0.74] },
        ],
        night: [
            { core: "rgba(156, 120, 244, 0.54)", mid: "rgba(104, 76, 190, 0.28)", rgb: [0.62, 0.46, 0.96] },
            { core: "rgba(204, 104, 170, 0.50)", mid: "rgba(128, 96, 200, 0.26)", rgb: [0.82, 0.40, 0.68] },
            { core: "rgba(76, 184, 178, 0.48)", mid: "rgba(96, 84, 186, 0.26)", rgb: [0.30, 0.74, 0.72] },
            { core: "rgba(176, 136, 246, 0.52)", mid: "rgba(168, 102, 154, 0.26)", rgb: [0.70, 0.54, 0.98] },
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
        const clampedDpr = Math.min(1.25, Math.max(0.75, Number(dpr) || 1));
        const scale = clampedDpr * Math.min(1, Math.max(0.45, Number(scaleFactor) || 0.62));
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
            computeFluidPointerImpulse,
            parseRgbTriplet,
            lerpColor,
            computeCanvasDimensions,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
    }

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
       WEBGL MULTI-PASS FLUID WATERCOLOR INK SIMULATION
       Pass 1: Velocity advection + curl turbulence + cursor/click impulses
       Pass 2: Wet pigment dye advection + capillary paper bleed + splats
       Pass 3: Cold-press paper display with wet-edge backrun granulation
       ===================================================================== */
    const VERT_SRC = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
            vUv = aPos * 0.5 + 0.5;
            gl_Position = vec4(aPos, 0.0, 1.0);
        }
    `;

    const VEL_FRAG_SRC = `
        precision mediump float;
        varying vec2 vUv;

        uniform sampler2D uVelocity;
        uniform vec2 uTexel;
        uniform float uAspect;
        uniform float uDt;
        uniform float uTime;
        uniform vec2 uSplatPos;
        uniform vec2 uSplatForce;
        uniform float uSplatRadius;
        uniform float uSplatMode; // 0 = none, 1 = directional stroke, 2 = radial swirl burst

        float hash21(vec2 p) {
            p = fract(p * vec2(234.34, 435.345));
            p += dot(p, p + 34.23);
            return fract(p.x * p.y);
        }

        float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
                mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
                mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
                u.y
            );
        }

        vec2 curl(vec2 p) {
            float e = 0.06;
            float n1 = noise(p + vec2(0.0, e));
            float n2 = noise(p - vec2(0.0, e));
            float n3 = noise(p + vec2(e, 0.0));
            float n4 = noise(p - vec2(e, 0.0));
            return vec2(n1 - n2, n4 - n3) / (2.0 * e);
        }

        vec2 decodeVel(vec2 rg) {
            return (rg - 0.5) * 2.0;
        }

        void main() {
            vec4 prevData = texture2D(uVelocity, vUv);
            vec2 vel = decodeVel(prevData.rg);

            // Semi-Lagrangian self-advection
            vec2 prevUv = clamp(vUv - vel * uDt * 0.34, vec2(0.002), vec2(0.998));
            vec4 adv = texture2D(uVelocity, prevUv);
            vec2 advVel = decodeVel(adv.rg);

            // Soft viscous diffusion + curl vorticity so trails swirl organically
            vec2 vL = decodeVel(texture2D(uVelocity, vUv - vec2(uTexel.x, 0.0)).rg);
            vec2 vR = decodeVel(texture2D(uVelocity, vUv + vec2(uTexel.x, 0.0)).rg);
            vec2 vD = decodeVel(texture2D(uVelocity, vUv - vec2(0.0, uTexel.y)).rg);
            vec2 vU = decodeVel(texture2D(uVelocity, vUv + vec2(0.0, uTexel.y)).rg);
            vec2 smoothVel = mix(advVel, (vL + vR + vD + vU) * 0.25, 0.14);

            // Gentle autonomous ambient current so water always flows softly
            vec2 cField = curl(vec2(vUv.x * uAspect, vUv.y) * 2.3 + vec2(uTime * 0.14, -uTime * 0.11));
            vec2 nextVel = smoothVel * 0.962 + cField * uDt * 0.085;
            float energy = adv.b * 0.945;

            if (uSplatMode > 0.5) {
                vec2 diff = vec2((vUv.x - uSplatPos.x) * uAspect, vUv.y - uSplatPos.y);
                float d2 = dot(diff, diff);
                float r2 = max(0.00025, uSplatRadius * uSplatRadius);
                float falloff = exp(-d2 / r2);

                if (uSplatMode < 1.5) {
                    // Directional brushstroke push + gentle curl eddy on sides
                    vec2 perp = vec2(-uSplatForce.y, uSplatForce.x);
                    float side = sign(dot(diff, perp));
                    nextVel += (uSplatForce * 1.18 + perp * side * 0.26) * falloff;
                    energy = min(1.0, energy + falloff * 0.85);
                } else {
                    // Radial click burst + watercolor vortex swirl
                    float dist = max(0.001, sqrt(d2));
                    vec2 radial = diff / dist;
                    vec2 swirl = vec2(-radial.y, radial.x);
                    float ring = exp(-pow((dist - uSplatRadius * 0.55) / (uSplatRadius * 0.65), 2.0));
                    nextVel += (radial * 0.78 + swirl * 0.48) * (falloff * 0.6 + ring * 0.75);
                    energy = min(1.0, energy + (falloff + ring * 0.65) * 0.95);
                }
            }

            nextVel = clamp(nextVel, vec2(-1.0), vec2(1.0));
            gl_FragColor = vec4(nextVel * 0.5 + 0.5, clamp(energy, 0.0, 1.0), 1.0);
        }
    `;

    const DYE_FRAG_SRC = `
        precision mediump float;
        varying vec2 vUv;

        uniform sampler2D uVelocity;
        uniform sampler2D uDye;
        uniform vec2 uTexel;
        uniform float uAspect;
        uniform float uDt;
        uniform float uTime;
        uniform vec2 uSplatPos;
        uniform vec3 uSplatColor;
        uniform float uSplatRadius;
        uniform float uSplatStrength;
        uniform float uSplatMode; // 0 = none, 1 = brush trail, 2 = click splash

        float hash21(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.23);
            return fract(p.x * p.y);
        }

        float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
                mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
                mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
                u.y
            );
        }

        void main() {
            vec4 velData = texture2D(uVelocity, vUv);
            vec2 vel = (velData.rg - 0.5) * 2.0;

            // Advect pigment along the fluid velocity field
            vec2 prevUv = clamp(vUv - vel * uDt * 0.38, vec2(0.002), vec2(0.998));
            vec4 dC = texture2D(uDye, prevUv);

            // Wet-on-wet capillary paper diffusion (gentle organic bleed)
            vec4 dL = texture2D(uDye, prevUv - vec2(uTexel.x, 0.0));
            vec4 dR = texture2D(uDye, prevUv + vec2(uTexel.x, 0.0));
            vec4 dD = texture2D(uDye, prevUv - vec2(0.0, uTexel.y));
            vec4 dU = texture2D(uDye, prevUv + vec2(0.0, uTexel.y));
            vec4 diffused = mix(dC, (dL + dR + dD + dU) * 0.25, 0.085);

            // Slow evaporation so pigment trails linger beautifully then clear naturally
            float decay = exp(-uDt * 0.24);
            vec3 col = diffused.rgb;
            float dens = diffused.a * decay;

            if (uSplatMode > 0.5 && uSplatStrength > 0.001) {
                vec2 diff = vec2((vUv.x - uSplatPos.x) * uAspect, vUv.y - uSplatPos.y);
                float organic = (noise(vec2(vUv.x * uAspect, vUv.y) * 9.5 + uTime * 0.7) - 0.5) * uSplatRadius * 0.55;
                float dist = max(0.0, length(diff) + organic);
                float falloff = exp(-(dist * dist) / max(0.00018, uSplatRadius * uSplatRadius));
                if (uSplatMode > 1.5) {
                    // Watercolor click splash has rich feathery halo + concentrated outer edge
                    float ring = exp(-pow((dist - uSplatRadius * 0.62) / (uSplatRadius * 0.34), 2.0));
                    falloff = clamp(falloff * 0.85 + ring * 0.45, 0.0, 1.0);
                }
                float addAmt = falloff * uSplatStrength;
                float newDens = min(1.0, dens + addAmt * (1.0 - dens * 0.42));
                float mixFactor = addAmt / max(0.001, dens + addAmt);
                col = mix(col, uSplatColor, clamp(mixFactor * 0.92, 0.0, 1.0));
                dens = newDens;
            }

            gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(dens, 0.0, 1.0));
        }
    `;

    const DISPLAY_FRAG_SRC = `
        precision mediump float;
        varying vec2 vUv;

        uniform sampler2D uDye;
        uniform sampler2D uVelocity;
        uniform vec2 uRes;
        uniform vec2 uSimTexel;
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

        vec3 applyWash(vec3 base, vec3 pigment, float mask, float edgeWeight, float darkMode) {
            float m = clamp(mask, 0.0, 1.0);
            float edge = smoothstep(0.16, 0.48, m) * (1.0 - smoothstep(0.48, 0.84, m));
            vec3 lightPigment = mix(pigment, base * pigment * 1.08, 0.28);
            vec3 darkPigment = mix(base * 1.15, pigment * 0.72, 0.74);
            vec3 washColor = mix(lightPigment, darkPigment, darkMode);
            vec3 edgeColor = mix(pigment * 0.82, pigment * 0.98, darkMode);
            float effectiveMask = m * mix(1.0, 0.58, darkMode);
            vec3 blended = mix(base, washColor, effectiveMask);
            blended = mix(blended, edgeColor, edge * edgeWeight * mix(1.0, 0.68, darkMode));
            return blended;
        }

        void main() {
            vec2 uv = vUv;
            float aspect = uRes.x / max(1.0, uRes.y);

            // Sample live fluid velocity & advected pigment dye
            vec4 velData = texture2D(uVelocity, uv);
            vec2 fluidVel = (velData.rg - 0.5) * 2.0;
            float fluidEnergy = velData.b;

            // Distort ambient wash slightly with live fluid velocity so the whole paper reacts to cursor motion
            vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
            float t = uTime * 0.24;
            vec2 flowOffset = (uPointer - 0.5) * vec2(0.11 * aspect, -0.09) - fluidVel * 0.18;
            vec2 q = p * 1.62 + flowOffset;

            vec2 warp1 = vec2(
                fbm(q + vec2(t * 0.72, -t * 0.48)),
                fbm(q + vec2(-t * 0.54 + 4.3, t * 0.62 + 1.8))
            );
            vec2 warp2 = vec2(
                fbm(q + warp1 * 1.48 + vec2(1.9 - t * 0.40, 6.4 + t * 0.34)),
                fbm(q + warp1 * 1.48 + vec2(8.1 + t * 0.30, 2.7 - t * 0.42))
            );

            float fieldA = fbm(q * 0.92 + warp2 * 1.38 + vec2(t * 0.28, -t * 0.22));
            float fieldB = fbm(q * 1.05 - warp1 * 1.24 + vec2(-t * 0.32, t * 0.26) + vec2(3.7, 5.1));
            float fieldC = fbm(q * 0.86 + (warp1 - warp2) * 1.18 + vec2(t * 0.24, t * 0.34) + vec2(7.2, 1.4));

            // Frame centered portfolio cards while keeping vivid watercolor margins
            float edgeFrame = smoothstep(0.12, 0.56, abs(uv.x - 0.5));
            float washBoost = mix(0.52, 1.16, edgeFrame);

            float leftUpper = smoothstep(0.95, 0.08, length((uv - vec2(0.14 + sin(t * 1.15) * 0.07, 0.78 + cos(t * 0.95) * 0.07)) * vec2(1.15, 1.0)));
            float rightUpper = smoothstep(0.95, 0.08, length((uv - vec2(0.86 + cos(t * 0.9) * 0.07, 0.76 + sin(t * 1.1) * 0.07)) * vec2(1.15, 1.0)));
            float leftLower = smoothstep(0.92, 0.06, length((uv - vec2(0.16 + cos(t * 1.0) * 0.07, 0.20 + sin(t * 0.85) * 0.07)) * vec2(1.1, 1.0)));
            float rightLower = smoothstep(0.94, 0.06, length((uv - vec2(0.84 + sin(t * 0.88) * 0.07, 0.22 + cos(t * 0.96) * 0.07)) * vec2(1.1, 1.0)));

            float lavMask = smoothstep(0.28, 0.72, fieldA * 0.76 + leftUpper * 0.56 + rightLower * 0.24) * washBoost;
            float pinkMask = smoothstep(0.30, 0.74, fieldB * 0.74 + rightUpper * 0.58 + leftLower * 0.24) * washBoost;
            float mintMask = smoothstep(0.34, 0.76, fieldC * 0.72 + leftLower * 0.50 + rightLower * 0.44) * washBoost;
            float warmMask = smoothstep(0.38, 0.78, (fieldA * 0.5 + fieldC * 0.5) * 0.78 + (1.0 - edgeFrame) * 0.28) * 0.64;

            vec3 col = uPaper;
            vec3 warmTint = mix(uButter, uPeach, smoothstep(0.25, 0.75, fieldB));
            col = applyWash(col, warmTint, warmMask * mix(0.60, 0.34, uDarkMode), 0.10, uDarkMode);
            col = applyWash(col, uLavender, lavMask * 0.78, 0.16, uDarkMode);
            col = applyWash(col, uPink, pinkMask * 0.70, 0.15, uDarkMode);
            col = applyWash(col, uMint, mintMask * 0.66, 0.14, uDarkMode);

            // Cold-press cotton paper fiber grain (used both for paper tooth & watercolor pigment pooling)
            vec2 paperCoord = gl_FragCoord.xy * 0.56;
            float grainFine = noise(paperCoord * 1.45);
            float grainFiber = noise(vec2(paperCoord.x * 0.38, paperCoord.y * 1.65)) * 0.5
                             + noise(vec2(paperCoord.x * 1.65, paperCoord.y * 0.38)) * 0.5;
            float tooth = (grainFine * 0.55 + grainFiber * 0.45) - 0.5;

            // Composite live advected watercolor dye with authentic wet-edge backrun granulation!
            vec4 dye = texture2D(uDye, uv);
            float dyeL = texture2D(uDye, uv - vec2(uSimTexel.x * 1.6, 0.0)).a;
            float dyeR = texture2D(uDye, uv + vec2(uSimTexel.x * 1.6, 0.0)).a;
            float dyeD = texture2D(uDye, uv - vec2(0.0, uSimTexel.y * 1.6)).a;
            float dyeU = texture2D(uDye, uv + vec2(0.0, uSimTexel.y * 1.6)).a;
            float grad = length(vec2(dyeR - dyeL, dyeU - dyeD));

            // Paper tooth catches extra pigment along wet edges
            float pigmentMask = clamp(dye.a * (1.0 + tooth * 0.45), 0.0, 1.0);
            float backrunEdge = smoothstep(0.03, 0.24, grad) * smoothstep(0.02, 0.18, dye.a);

            vec3 fluidPigmentLight = mix(dye.rgb, col * dye.rgb * 1.04, 0.22);
            vec3 fluidPigmentDark = mix(dye.rgb * 0.92, dye.rgb * 1.12, fluidEnergy * 0.5);
            vec3 livePigment = mix(fluidPigmentLight, fluidPigmentDark, uDarkMode);
            vec3 rimColor = mix(dye.rgb * 0.72, dye.rgb * 1.18, uDarkMode);

            // Stronger presence in margins, softer behind center cards for effortless legibility
            float dyePresence = mix(0.68, 0.92, edgeFrame) * mix(1.0, 0.82, uDarkMode);
            col = mix(col, livePigment, pigmentMask * dyePresence);
            col = mix(col, rimColor, backrunEdge * mix(0.46, 0.34, uDarkMode));

            // Subtle wet water specular sheen right along active swirling cursor wakes
            float wetSheen = fluidEnergy * smoothstep(0.04, 0.35, length(fluidVel));
            col += mix(vec3(0.055, 0.045, 0.075), vec3(0.09, 0.07, 0.15), uDarkMode) * wetSheen;

            // Final paper grain + soft viewport corner settle
            col += tooth * uGrainAlpha * mix(2.05, 1.35, uDarkMode);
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

    function createPingPongFBO(gl, width, height, clearRgba) {
        const makeTarget = () => {
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
            if (status !== gl.FRAMEBUFFER_COMPLETE) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
                gl.deleteFramebuffer(fbo);
                gl.deleteTexture(tex);
                return null;
            }
            gl.viewport(0, 0, width, height);
            gl.clearColor(clearRgba[0], clearRgba[1], clearRgba[2], clearRgba[3]);
            gl.clear(gl.COLOR_BUFFER_BIT);
            return { tex, fbo };
        };

        const a = makeTarget();
        const b = a ? makeTarget() : null;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (!a || !b) {
            if (a) {
                gl.deleteFramebuffer(a.fbo);
                gl.deleteTexture(a.tex);
            }
            return null;
        }

        return {
            width,
            height,
            read: a,
            write: b,
            swap() {
                const tmp = this.read;
                this.read = this.write;
                this.write = tmp;
            },
            destroy() {
                gl.deleteFramebuffer(this.read.fbo);
                gl.deleteTexture(this.read.tex);
                gl.deleteFramebuffer(this.write.fbo);
                gl.deleteTexture(this.write.tex);
            },
        };
    }

    function createWebGLFluidRenderer(canvas) {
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

        const velProg = linkProgram(gl, VERT_SRC, VEL_FRAG_SRC);
        const dyeProg = linkProgram(gl, VERT_SRC, DYE_FRAG_SRC);
        const dispProg = linkProgram(gl, VERT_SRC, DISPLAY_FRAG_SRC);
        if (!velProg || !dyeProg || !dispProg) {
            return null;
        }

        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

        const simW = 240;
        const simH = 152;
        const velFBO = createPingPongFBO(gl, simW, simH, [0.5, 0.5, 0, 1]);
        const dyeFBO = createPingPongFBO(gl, simW, simH, [0, 0, 0, 0]);
        if (!velFBO || !dyeFBO) {
            if (velFBO) velFBO.destroy();
            if (dyeFBO) dyeFBO.destroy();
            return null;
        }

        const velLocs = {
            aPos: gl.getAttribLocation(velProg, "aPos"),
            uVelocity: gl.getUniformLocation(velProg, "uVelocity"),
            uTexel: gl.getUniformLocation(velProg, "uTexel"),
            uAspect: gl.getUniformLocation(velProg, "uAspect"),
            uDt: gl.getUniformLocation(velProg, "uDt"),
            uTime: gl.getUniformLocation(velProg, "uTime"),
            uSplatPos: gl.getUniformLocation(velProg, "uSplatPos"),
            uSplatForce: gl.getUniformLocation(velProg, "uSplatForce"),
            uSplatRadius: gl.getUniformLocation(velProg, "uSplatRadius"),
            uSplatMode: gl.getUniformLocation(velProg, "uSplatMode"),
        };

        const dyeLocs = {
            aPos: gl.getAttribLocation(dyeProg, "aPos"),
            uVelocity: gl.getUniformLocation(dyeProg, "uVelocity"),
            uDye: gl.getUniformLocation(dyeProg, "uDye"),
            uTexel: gl.getUniformLocation(dyeProg, "uTexel"),
            uAspect: gl.getUniformLocation(dyeProg, "uAspect"),
            uDt: gl.getUniformLocation(dyeProg, "uDt"),
            uTime: gl.getUniformLocation(dyeProg, "uTime"),
            uSplatPos: gl.getUniformLocation(dyeProg, "uSplatPos"),
            uSplatColor: gl.getUniformLocation(dyeProg, "uSplatColor"),
            uSplatRadius: gl.getUniformLocation(dyeProg, "uSplatRadius"),
            uSplatStrength: gl.getUniformLocation(dyeProg, "uSplatStrength"),
            uSplatMode: gl.getUniformLocation(dyeProg, "uSplatMode"),
        };

        const dispLocs = {
            aPos: gl.getAttribLocation(dispProg, "aPos"),
            uDye: gl.getUniformLocation(dispProg, "uDye"),
            uVelocity: gl.getUniformLocation(dispProg, "uVelocity"),
            uRes: gl.getUniformLocation(dispProg, "uRes"),
            uSimTexel: gl.getUniformLocation(dispProg, "uSimTexel"),
            uTime: gl.getUniformLocation(dispProg, "uTime"),
            uPointer: gl.getUniformLocation(dispProg, "uPointer"),
            uPaper: gl.getUniformLocation(dispProg, "uPaper"),
            uLavender: gl.getUniformLocation(dispProg, "uLavender"),
            uPink: gl.getUniformLocation(dispProg, "uPink"),
            uMint: gl.getUniformLocation(dispProg, "uMint"),
            uButter: gl.getUniformLocation(dispProg, "uButter"),
            uPeach: gl.getUniformLocation(dispProg, "uPeach"),
            uViolet: gl.getUniformLocation(dispProg, "uViolet"),
            uGrainAlpha: gl.getUniformLocation(dispProg, "uGrainAlpha"),
            uDarkMode: gl.getUniformLocation(dispProg, "uDarkMode"),
        };

        function bindQuad(attribLoc) {
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.enableVertexAttribArray(attribLoc);
            gl.vertexAttribPointer(attribLoc, 2, gl.FLOAT, false, 0, 0);
        }

        function runVelStep(dt, timeSec, aspect, splat) {
            gl.useProgram(velProg);
            bindQuad(velLocs.aPos);
            gl.bindFramebuffer(gl.FRAMEBUFFER, velFBO.write.fbo);
            gl.viewport(0, 0, simW, simH);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, velFBO.read.tex);
            gl.uniform1i(velLocs.uVelocity, 0);
            gl.uniform2f(velLocs.uTexel, 1 / simW, 1 / simH);
            gl.uniform1f(velLocs.uAspect, aspect);
            gl.uniform1f(velLocs.uDt, dt);
            gl.uniform1f(velLocs.uTime, timeSec);
            if (splat) {
                gl.uniform2f(velLocs.uSplatPos, splat.u, splat.v);
                gl.uniform2f(velLocs.uSplatForce, splat.vx, splat.vy);
                gl.uniform1f(velLocs.uSplatRadius, splat.radius);
                gl.uniform1f(velLocs.uSplatMode, splat.mode);
            } else {
                gl.uniform2f(velLocs.uSplatPos, 0.5, 0.5);
                gl.uniform2f(velLocs.uSplatForce, 0, 0);
                gl.uniform1f(velLocs.uSplatRadius, 0.05);
                gl.uniform1f(velLocs.uSplatMode, 0);
            }
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            velFBO.swap();
        }

        function runDyeStep(dt, timeSec, aspect, splat) {
            gl.useProgram(dyeProg);
            bindQuad(dyeLocs.aPos);
            gl.bindFramebuffer(gl.FRAMEBUFFER, dyeFBO.write.fbo);
            gl.viewport(0, 0, simW, simH);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, velFBO.read.tex);
            gl.uniform1i(dyeLocs.uVelocity, 0);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, dyeFBO.read.tex);
            gl.uniform1i(dyeLocs.uDye, 1);
            gl.uniform2f(dyeLocs.uTexel, 1 / simW, 1 / simH);
            gl.uniform1f(dyeLocs.uAspect, aspect);
            gl.uniform1f(dyeLocs.uDt, dt);
            gl.uniform1f(dyeLocs.uTime, timeSec);
            if (splat) {
                gl.uniform2f(dyeLocs.uSplatPos, splat.u, splat.v);
                gl.uniform3fv(dyeLocs.uSplatColor, splat.rgb);
                gl.uniform1f(dyeLocs.uSplatRadius, splat.dyeRadius || splat.radius);
                gl.uniform1f(dyeLocs.uSplatStrength, splat.strength);
                gl.uniform1f(dyeLocs.uSplatMode, splat.mode);
            } else {
                gl.uniform2f(dyeLocs.uSplatPos, 0.5, 0.5);
                gl.uniform3f(dyeLocs.uSplatColor, 0, 0, 0);
                gl.uniform1f(dyeLocs.uSplatRadius, 0.05);
                gl.uniform1f(dyeLocs.uSplatStrength, 0);
                gl.uniform1f(dyeLocs.uSplatMode, 0);
            }
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            dyeFBO.swap();
        }

        return {
            kind: "webgl-fluid-watercolor",
            resize(width, height) {
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
            },
            render(timeSec, dt, pointer, palette, splatQueue) {
                if (gl.isContextLost && gl.isContextLost()) return;
                const aspect = canvas.width / Math.max(1, canvas.height);

                if (splatQueue.length > 0) {
                    const count = Math.min(MAX_FLUID_SPLATS_PER_FRAME, splatQueue.length);
                    const subDt = dt / count;
                    for (let i = 0; i < count; i += 1) {
                        const s = splatQueue.shift();
                        runVelStep(subDt, timeSec, aspect, s);
                        runDyeStep(subDt, timeSec, aspect, s);
                    }
                    if (splatQueue.length > MAX_FLUID_SPLATS_PER_FRAME) {
                        splatQueue.splice(0, splatQueue.length - MAX_FLUID_SPLATS_PER_FRAME);
                    }
                } else {
                    runVelStep(dt, timeSec, aspect, null);
                    runDyeStep(dt, timeSec, aspect, null);
                }

                // Final full-resolution cold-press watercolor paper composition
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
                gl.viewport(0, 0, canvas.width, canvas.height);
                gl.useProgram(dispProg);
                bindQuad(dispLocs.aPos);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, dyeFBO.read.tex);
                gl.uniform1i(dispLocs.uDye, 0);
                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, velFBO.read.tex);
                gl.uniform1i(dispLocs.uVelocity, 1);

                gl.uniform2f(dispLocs.uRes, canvas.width, canvas.height);
                gl.uniform2f(dispLocs.uSimTexel, 1 / simW, 1 / simH);
                gl.uniform1f(dispLocs.uTime, timeSec);
                gl.uniform2f(dispLocs.uPointer, pointer.x, pointer.y);
                gl.uniform3fv(dispLocs.uPaper, palette.paper);
                gl.uniform3fv(dispLocs.uLavender, palette.lavender);
                gl.uniform3fv(dispLocs.uPink, palette.pink);
                gl.uniform3fv(dispLocs.uMint, palette.mint);
                gl.uniform3fv(dispLocs.uButter, palette.butter);
                gl.uniform3fv(dispLocs.uPeach, palette.peach);
                gl.uniform3fv(dispLocs.uViolet, palette.violet);
                gl.uniform1f(dispLocs.uGrainAlpha, palette.grainAlpha);
                gl.uniform1f(dispLocs.uDarkMode, palette.darkMode);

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

        const trails = [];

        return {
            kind: "canvas2d-fluid-watercolor",
            resize(width, height) {
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
            },
            render(timeSec, dt, pointer, palette, splatQueue) {
                const w = canvas.width;
                const h = canvas.height;
                const diag = Math.hypot(w, h);

                while (splatQueue.length > 0) {
                    const s = splatQueue.shift();
                    trails.push({
                        x: s.u * w,
                        y: (1 - s.v) * h,
                        vx: s.vx * w * 0.22,
                        vy: -s.vy * h * 0.22,
                        r: s.radius * diag * 0.9,
                        rgb: s.rgb,
                        alpha: Math.min(0.45, s.strength * 0.55),
                        life: 0,
                        maxLife: s.mode > 1.5 ? 2.4 : 1.7,
                    });
                    if (trails.length > 36) trails.shift();
                }

                const t = timeSec * 0.3;
                const px = (pointer.x - 0.5) * w * 0.06;
                const py = (0.5 - pointer.y) * h * 0.06;

                ctx.fillStyle = toRgba(palette.paper, 1);
                ctx.fillRect(0, 0, w, h);

                const washes = [
                    { x: 0.14 + Math.sin(t * 0.7) * 0.08, y: 0.22 + Math.cos(t * 0.6) * 0.08, r: 0.52, rgb: palette.lavender, a: 0.44 },
                    { x: 0.86 + Math.cos(t * 0.65) * 0.08, y: 0.25 + Math.sin(t * 0.75) * 0.07, r: 0.50, rgb: palette.pink, a: 0.40 },
                    { x: 0.16 + Math.cos(t * 0.58) * 0.07, y: 0.78 + Math.sin(t * 0.62) * 0.07, r: 0.48, rgb: palette.mint, a: 0.38 },
                    { x: 0.85 + Math.sin(t * 0.6) * 0.08, y: 0.76 + Math.cos(t * 0.7) * 0.07, r: 0.48, rgb: palette.peach, a: 0.34 },
                ];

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

                for (let i = trails.length - 1; i >= 0; i -= 1) {
                    const tr = trails[i];
                    tr.life += dt;
                    if (tr.life >= tr.maxLife) {
                        trails.splice(i, 1);
                        continue;
                    }
                    tr.x += tr.vx * dt;
                    tr.y += tr.vy * dt;
                    tr.vx *= 0.94;
                    tr.vy *= 0.94;
                    const p = tr.life / tr.maxLife;
                    const rad = tr.r * (0.75 + p * 1.45);
                    const a = tr.alpha * (1 - p) * (1 - p * 0.3);
                    const g = ctx.createRadialGradient(tr.x, tr.y, rad * 0.12, tr.x, tr.y, rad);
                    g.addColorStop(0, toRgba(tr.rgb, a));
                    g.addColorStop(0.7, toRgba(tr.rgb, a * 0.55));
                    g.addColorStop(1, toRgba(tr.rgb, 0));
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
        let strokeColorIdx = 0;

        let viewportW = window.innerWidth || 1280;
        let viewportH = window.innerHeight || 800;

        let renderer = null;
        if (canvas) {
            renderer = createWebGLFluidRenderer(canvas) || createCanvas2DRenderer(canvas);
        }

        let targetPalette = readThemePalette();
        let currentPalette = clonePalette(targetPalette);
        const pointerTarget = { x: 0.5, y: 0.5 };
        const pointerCurrent = { x: 0.5, y: 0.5 };
        const splatQueue = [];
        let lastPointerPx = null;
        let pointerStrokeDist = 0;

        let rafId = null;
        let lastTs = 0;
        let elapsedSec = 14.2;
        let nextAutoSplatSec = 14.4;
        let autoSplatIdx = 0;
        let frameCount = 0;
        let resizeRaf = null;

        function getCurrentLook() {
            return document.documentElement.getAttribute("data-look") || "purpl";
        }

        function queueSplat(u, v, vx, vy, rgb, radius, strength, mode = 1, dyeRadius = null) {
            if (reducedMotion || !renderer) return;
            splatQueue.push({
                u: Math.min(0.99, Math.max(0.01, u)),
                v: Math.min(0.99, Math.max(0.01, v)),
                vx: Math.max(-1, Math.min(1, vx)),
                vy: Math.max(-1, Math.min(1, vy)),
                rgb: Array.isArray(rgb) ? rgb : currentPalette.lavender,
                radius,
                dyeRadius: dyeRadius || radius,
                strength,
                mode,
            });
        }

        function seedOpeningFluidSplats(lookOverride) {
            const look = lookOverride || getCurrentLook();
            const seeds = [
                { u: 0.14, v: 0.78, vx: 0.42, vy: -0.24 },
                { u: 0.86, v: 0.72, vx: -0.38, vy: -0.22 },
                { u: 0.18, v: 0.24, vx: 0.36, vy: 0.28 },
                { u: 0.82, v: 0.28, vx: -0.40, vy: 0.26 },
            ];
            seeds.forEach((s, i) => {
                const swatch = pickBloomColor(look, i);
                queueSplat(s.u, s.v, s.vx, s.vy, swatch.rgb, 0.11, 0.72, 2, 0.13);
            });
        }

        function resizeCanvas() {
            viewportW = window.innerWidth || 1280;
            viewportH = window.innerHeight || 800;
            if (!renderer) return;
            const dims = computeCanvasDimensions(
                viewportW,
                viewportH,
                window.devicePixelRatio || 1,
                renderer.kind === "webgl-fluid-watercolor" ? 0.60 : 0.55
            );
            renderer.resize(dims.width, dims.height);
            if (reducedMotion) {
                renderer.render(elapsedSec, 0.016, pointerCurrent, currentPalette, splatQueue);
                frameCount += 1;
            }
        }

        function syncTargetPalette(snapImmediately = false) {
            targetPalette = readThemePalette();
            if (snapImmediately || reducedMotion) {
                currentPalette = clonePalette(targetPalette);
                if (renderer) {
                    renderer.render(elapsedSec, 0.016, pointerCurrent, currentPalette, splatQueue);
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
            const dt = Math.min(0.04, Math.max(0.004, (ts - lastTs) / 1000));
            lastTs = ts;
            elapsedSec += dt;

            // Gentle autonomous pigment currents in outer margins so canvas is unmistakably alive at idle
            if (elapsedSec >= nextAutoSplatSec) {
                nextAutoSplatSec = elapsedSec + 2.2;
                const side = autoSplatIdx % 2 === 0 ? 0.08 + (autoSplatIdx % 3) * 0.04 : 0.92 - (autoSplatIdx % 3) * 0.04;
                const vPos = 0.22 + ((autoSplatIdx * 0.29) % 0.60);
                const angle = elapsedSec * 0.7 + autoSplatIdx * 1.4;
                const swatch = pickBloomColor(getCurrentLook(), autoSplatIdx);
                queueSplat(
                    side,
                    vPos,
                    Math.cos(angle) * 0.36,
                    Math.sin(angle) * 0.34,
                    swatch.rgb,
                    0.095,
                    0.34,
                    1,
                    0.115
                );
                autoSplatIdx += 1;
            }

            const pLerp = Math.min(1, dt * 4.5);
            pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * pLerp;
            pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * pLerp;

            const colorRate = Math.min(1, dt * 6.5);
            stepPalette(currentPalette, targetPalette, colorRate);

            renderer.render(elapsedSec, dt, pointerCurrent, currentPalette, splatQueue);
            frameCount += 1;

            rafId = window.requestAnimationFrame(tick);
        }

        function startLoop() {
            if (!renderer || document.hidden) return;
            if (reducedMotion) {
                renderer.render(elapsedSec, 0.016, pointerCurrent, currentPalette, splatQueue);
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
                renderer = createWebGLFluidRenderer(canvas) || createCanvas2DRenderer(canvas);
                resizeCanvas();
                seedOpeningFluidSplats();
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
            if (!reducedMotion) {
                seedOpeningFluidSplats();
            }
            renderer.render(elapsedSec, 0.016, pointerCurrent, currentPalette, splatQueue);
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
            const secondary = pickBloomColor(look, clickCount + 1);
            clickCount += 1;

            // Inject an immediate radial fluid burst + secondary tinted vortex into the WebGL fluid simulation
            const u = pt.x / Math.max(1, vw);
            const v = 1 - pt.y / Math.max(1, vh);
            queueSplat(u, v, 0, 0, swatch.rgb, 0.095, 0.92, 2, 0.115);
            queueSplat(u + 0.015, v - 0.012, 0.35, -0.25, secondary.rgb, 0.068, 0.56, 1, 0.085);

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
            seedOpeningFluidSplats(nextLook);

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

        // Interactive cursor fluid painting: moving across viewport stirs live watercolor wakes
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
                        pointerStrokeDist += impulse.distPx;
                        if (pointerStrokeDist > 160) {
                            pointerStrokeDist = 0;
                            strokeColorIdx += 1;
                        }
                        const swatch = pickBloomColor(getCurrentLook(), strokeColorIdx);
                        // Interpolate intermediate points for fast cursor sweeps so strokes are continuous ribbons
                        const steps = Math.min(4, Math.max(1, Math.ceil(impulse.distPx / 26)));
                        for (let s = 1; s <= steps; s += 1) {
                            const frac = s / steps;
                            const ix = lastPointerPx.x + (pt.x - lastPointerPx.x) * frac;
                            const iy = lastPointerPx.y + (pt.y - lastPointerPx.y) * frac;
                            const u = ix / Math.max(1, viewportW);
                            const v = 1 - iy / Math.max(1, viewportH);
                            const strength = Math.min(0.62, 0.24 + impulse.speed * 0.42);
                            const radius = 0.048 + impulse.speed * 0.028;
                            queueSplat(u, v, impulse.vx, impulse.vy, swatch.rgb, radius, strength, 1, radius * 1.15);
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
                if (e.pointerType === "mouse" && e.button !== 0) {
                    return;
                }
                if (e.target && e.target.closest && e.target.closest("[data-look-set]")) {
                    return;
                }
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
            triggerThemeRipple,
            spawnClickRipple,
            spawnBackdropBloom,
            getDebugState() {
                return {
                    mode: renderer ? renderer.kind : "none",
                    frameCount,
                    running: rafId !== null,
                    canvasWidth: canvas ? canvas.width : 0,
                    canvasHeight: canvas ? canvas.height : 0,
                    look: getCurrentLook(),
                    activeRipples: activeRipples.length,
                    activeBlooms: activeBlooms.length,
                    queuedSplats: splatQueue.length,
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
