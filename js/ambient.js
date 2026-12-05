// Huy Huỳnh — Compositor-Only Fluid Watercolor Backdrop, Click Blooms & Look-Rail Theme Wave
// Zero WebGL · Zero global pointermove loops · GPU transform/opacity only
(() => {
    "use strict";

    const MAX_CLICK_RIPPLES = 4;
    const MAX_CLICK_BLOOMS = 5;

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
            { core: "rgba(164, 150, 238, 0.56)", mid: "rgba(218, 174, 224, 0.28)" },
            { core: "rgba(235, 172, 212, 0.54)", mid: "rgba(182, 176, 242, 0.26)" },
            { core: "rgba(152, 224, 204, 0.50)", mid: "rgba(185, 181, 240, 0.26)" },
            { core: "rgba(192, 156, 236, 0.54)", mid: "rgba(248, 208, 176, 0.26)" },
        ],
        day: [
            { core: "rgba(162, 206, 248, 0.56)", mid: "rgba(254, 234, 148, 0.28)" },
            { core: "rgba(252, 200, 152, 0.54)", mid: "rgba(246, 188, 176, 0.26)" },
            { core: "rgba(154, 226, 200, 0.52)", mid: "rgba(189, 215, 247, 0.26)" },
            { core: "rgba(254, 226, 138, 0.54)", mid: "rgba(250, 204, 162, 0.26)" },
        ],
        dusk: [
            { core: "rgba(238, 150, 182, 0.56)", mid: "rgba(246, 188, 154, 0.28)" },
            { core: "rgba(208, 146, 218, 0.54)", mid: "rgba(240, 162, 186, 0.28)" },
            { core: "rgba(248, 184, 148, 0.54)", mid: "rgba(248, 210, 158, 0.28)" },
            { core: "rgba(224, 148, 194, 0.54)", mid: "rgba(204, 158, 214, 0.26)" },
        ],
        night: [
            { core: "rgba(152, 118, 236, 0.52)", mid: "rgba(104, 78, 184, 0.26)" },
            { core: "rgba(188, 102, 158, 0.48)", mid: "rgba(126, 98, 192, 0.24)" },
            { core: "rgba(82, 168, 164, 0.46)", mid: "rgba(96, 86, 178, 0.24)" },
            { core: "rgba(170, 132, 240, 0.50)", mid: "rgba(164, 102, 148, 0.24)" },
        ],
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

    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            MAX_CLICK_RIPPLES,
            MAX_CLICK_BLOOMS,
            clampPoint,
            computeThemeRippleGeometry,
            pickBloomColor,
            computeClickGlowOffset,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
    }

    const BACKDROP_PLATES = [
        "src/assets/images/bg_watercolor_purpl_1796463316655.jpg",
        "src/assets/images/bg_watercolor_day_1796463317756.jpg",
        "src/assets/images/bg_watercolor_night_1796463318638.jpg",
        "src/assets/images/card_swirl_light_1796466604822.jpg",
        "src/assets/images/card_swirl_night_1796466606432.jpg",
    ];

    function preloadBackdrops() {
        const load = () => {
            BACKDROP_PLATES.forEach((src) => {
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

    function initAmbient() {
        preloadBackdrops();

        const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        let reducedMotion = reducedMotionQuery.matches;
        if (reducedMotionQuery.addEventListener) {
            reducedMotionQuery.addEventListener("change", (e) => {
                reducedMotion = e.matches;
            });
        }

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
        window.addEventListener(
            "resize",
            () => {
                viewportW = window.innerWidth || 1280;
                viewportH = window.innerHeight || 800;
            },
            { passive: true }
        );

        function getCurrentLook() {
            return document.documentElement.getAttribute("data-look") || "purpl";
        }

        function spawnBackdropBloom(clientX, clientY, lookOverride) {
            if (reducedMotion) return;

            const vw = viewportW;
            const vh = viewportH;
            const pt = clampPoint(clientX, clientY, vw, vh);
            const swatch = pickBloomColor(lookOverride || getCurrentLook(), clickCount);
            clickCount += 1;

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
                    // Anchor directly under cursor when waking from idle so it blooms cleanly at the click point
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
            const geom = computeThemeRippleGeometry(
                originX,
                originY,
                viewportW,
                viewportH
            );
            lastThemeRipple = geom;

            const root = document.documentElement;
            root.style.setProperty("--theme-ripple-x", `${geom.x}px`);
            root.style.setProperty("--theme-ripple-y", `${geom.y}px`);
            root.style.setProperty("--theme-ripple-r", `${geom.radius}px`);

            clearActiveWave();

            if (reducedMotion || typeof applyThemeFn !== "function") {
                root.classList.remove("is-theme-switching");
                if (typeof applyThemeFn === "function") applyThemeFn();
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
                // Compositor layers pick up per-look CSS custom properties cleanly
            },
            burst(x, y) {
                spawnBackdropBloom(x, y);
                spawnClickRipple(x, y);
            },
            triggerThemeRipple,
            getState() {
                return {
                    look: getCurrentLook(),
                    renderer: "compositor-fluid-watercolor",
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
