// Huy Huỳnh — Zero-Idle-CPU Paper Tooth, Top-Level Click Ripples & Look-Rail Theme Wave
// Zero WebGL · Zero idle animations · Zero global pointermove loops
(() => {
    "use strict";

    const MAX_CLICK_RIPPLES = 4;

    const LOOK_WAVE_TINTS = {
        purpl: {
            core: "rgba(185, 181, 240, 0.44)",
            ring: "rgba(116, 84, 196, 0.60)",
        },
        day: {
            core: "rgba(254, 234, 148, 0.46)",
            ring: "rgba(186, 126, 96, 0.60)",
        },
        dusk: {
            core: "rgba(240, 162, 186, 0.46)",
            ring: "rgba(158, 81, 138, 0.62)",
        },
        night: {
            core: "rgba(38, 24, 68, 0.64)",
            ring: "rgba(187, 159, 247, 0.70)",
        },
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

    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            MAX_CLICK_RIPPLES,
            clampPoint,
            computeThemeRippleGeometry,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
    }

    function initPaperTooth() {
        const el = document.getElementById("wc-paper-tooth");
        if (!el) return;
        try {
            const tile = document.createElement("canvas");
            tile.width = 128;
            tile.height = 128;
            const ctx = tile.getContext("2d");
            if (!ctx) return;
            const img = ctx.createImageData(128, 128);
            const data = img.data;
            let seed = 1337;
            for (let i = 0; i < data.length; i += 4) {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                const v = (seed >>> 24) & 255;
                const dark = v < 128;
                data[i] = dark ? 56 : 255;
                data[i + 1] = dark ? 40 : 255;
                data[i + 2] = dark ? 86 : 255;
                data[i + 3] = Math.abs(v - 128) * 0.22;
            }
            ctx.putImageData(img, 0, 0);
            el.style.backgroundImage = `url(${tile.toDataURL("image/png")})`;
        } catch {
            // ignore canvas restrictions
        }
    }

    function initAmbient() {
        initPaperTooth();

        const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        let reducedMotion = reducedMotionQuery.matches;
        if (reducedMotionQuery.addEventListener) {
            reducedMotionQuery.addEventListener("change", (e) => {
                reducedMotion = e.matches;
            });
        }

        const themeWaveLayer = document.getElementById("wc-theme-wave-layer");
        const rippleLayer = document.getElementById("wc-ripple-layer");

        const activeRipples = [];
        let activeWave = null;
        let applyTimer = null;
        let cleanupTimer = null;
        let layoutTimer = null;
        let lastThemeRipple = null;

        function spawnClickRipple(clientX, clientY) {
            if (reducedMotion) return;

            while (activeRipples.length >= MAX_CLICK_RIPPLES) {
                const oldest = activeRipples.shift();
                if (oldest && oldest.parentNode) oldest.parentNode.removeChild(oldest);
            }

            const pt = clampPoint(clientX, clientY, window.innerWidth, window.innerHeight);
            const node = document.createElement("span");
            node.className = "wc-click-ripple";
            node.style.setProperty("--rx", `${Math.round(pt.x)}px`);
            node.style.setProperty("--ry", `${Math.round(pt.y)}px`);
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
            window.setTimeout(cleanup, 700);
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
                window.innerWidth,
                window.innerHeight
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
            const scale = Math.max(8, Math.ceil((geom.radius * 2) / 120));

            const wave = document.createElement("span");
            wave.className = "theme-ripple-wave";
            wave.style.setProperty("--rx", `${geom.x}px`);
            wave.style.setProperty("--ry", `${geom.y}px`);
            wave.style.setProperty("--rs", String(scale));
            wave.style.setProperty("--wave-core", tint.core);
            wave.style.setProperty("--wave-ring", tint.ring);
            wave.setAttribute("aria-hidden", "true");

            (themeWaveLayer || document.body).appendChild(wave);
            activeWave = wave;

            spawnClickRipple(geom.x, geom.y);

            applyTimer = window.setTimeout(() => {
                applyTimer = null;
                applyThemeFn();
            }, 60);

            layoutTimer = window.setTimeout(() => {
                layoutTimer = null;
                root.classList.remove("is-theme-switching");
            }, 460);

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
            cleanupTimer = window.setTimeout(finish, 540);

            return geom;
        }

        window.addEventListener(
            "pointerdown",
            (e) => {
                if (e.target && e.target.closest && e.target.closest("[data-look-set]")) {
                    return;
                }
                spawnClickRipple(e.clientX, e.clientY);
            },
            { passive: true }
        );

        window.AmbientBackdrop = {
            setLook() {
                // Static SVG backdrop picks up CSS custom properties cleanly
            },
            burst(x, y) {
                spawnClickRipple(x, y);
            },
            triggerThemeRipple,
            getState() {
                return {
                    look: document.documentElement.getAttribute("data-look") || "purpl",
                    renderer: "zero-idle-compositor",
                    themeSwitching: document.documentElement.classList.contains("is-theme-switching"),
                    activeRipples: activeRipples.length,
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
