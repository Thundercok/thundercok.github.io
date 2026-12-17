// Huy Huỳnh — Tinyant Look Rail · Focus Switcher · Scroll-Spy · Live GitHub Stats
(() => {
    "use strict";

    const LOOK_THEME_COLORS = {
        purpl: "#fdf7eb",
        day: "#fffbf0",
        dusk: "#f8e4e6",
        night: "#1a122c",
    };

    const FOCUS_NOTES = {
        agents: {
            badge: "agents",
            text: "routing tasks across coding agent CLIs via contextual bandits, parallel git worktree races, and deterministic verifiers in RAT.",
        },
        systems: {
            badge: "systems",
            text: "shrinking SmolLM2-135M + MiniLM-L6 into a static browser PDF reader, direct-mode Rust terminal chat, and fixed-point C audio DSP on a TempoTec V1.",
        },
        reasoning: {
            badge: "reasoning",
            text: "pre-registered counterfactual trace studies on Qwen3-8B, deterministic I Ching Z₂⁶ MCP grounding, and honest equal-time VRPTW benchmarks.",
        },
    };

    function initLookRail() {
        const buttons = Array.from(document.querySelectorAll("[data-look-set]"));
        if (buttons.length === 0) return;

        const themeMeta = document.querySelector('meta[name="theme-color"]');

        function applyLook(look, persist = true) {
            const validLook = LOOK_THEME_COLORS[look] ? look : "purpl";
            document.documentElement.setAttribute("data-look", validLook);
            if (themeMeta) {
                themeMeta.setAttribute("content", LOOK_THEME_COLORS[validLook]);
            }
            buttons.forEach((btn) => {
                const active = btn.getAttribute("data-look-set") === validLook;
                btn.classList.toggle("active", active);
                btn.setAttribute("aria-pressed", active ? "true" : "false");
            });
            if (window.AmbientBackdrop && typeof window.AmbientBackdrop.setLook === "function") {
                window.AmbientBackdrop.setLook(validLook);
            }
            if (persist) {
                try {
                    window.localStorage.setItem("portfolio-look", validLook);
                } catch {
                    // ignore storage errors in restricted iframes
                }
            }
        }

        let saved = null;
        try {
            saved = window.localStorage.getItem("portfolio-look");
        } catch {
            saved = null;
        }
        applyLook(saved || "purpl", false);

        buttons.forEach((btn) => {
            btn.addEventListener("click", (e) => {
                const nextLook = btn.getAttribute("data-look-set") || "purpl";
                const currentLook = document.documentElement.getAttribute("data-look") || "purpl";
                if (nextLook === currentLook) return;

                const rect = btn.getBoundingClientRect();
                const hasPointerCoords = e && typeof e.clientX === "number" && (e.clientX !== 0 || e.clientY !== 0);
                const originX = hasPointerCoords ? e.clientX : rect.left + rect.width * 0.5;
                const originY = hasPointerCoords ? e.clientY : rect.top + rect.height * 0.5;

                if (window.AmbientBackdrop && typeof window.AmbientBackdrop.triggerThemeRipple === "function") {
                    window.AmbientBackdrop.triggerThemeRipple(
                        originX,
                        originY,
                        () => {
                            applyLook(nextLook, true);
                        },
                        nextLook
                    );
                } else {
                    applyLook(nextLook, true);
                }
            });
        });
    }

    function initKineticHero() {
        const reducedMotion =
            window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const title = document.querySelector(".hero-title");
        if (title && !title.dataset.kineticInit && !reducedMotion) {
            const rawText = (title.textContent || "").trim();
            if (rawText.length > 0) {
                title.dataset.kineticInit = "true";
                title.setAttribute("aria-label", rawText);
                title.classList.add("is-kinetic");
                title.textContent = "";

                let charIndex = 0;
                for (let i = 0; i < rawText.length; i++) {
                    const ch = rawText[i];
                    const span = document.createElement("span");
                    span.setAttribute("aria-hidden", "true");
                    if (ch === " ") {
                        span.className = "hero-char hero-char-space";
                        span.textContent = "\u00A0";
                    } else {
                        span.className = "hero-char";
                        span.textContent = ch;
                        span.style.setProperty("--char-delay", `${45 + charIndex * 36}ms`);
                        charIndex += 1;

                        span.addEventListener("pointerenter", () => {
                            span.classList.remove("is-char-hop");
                            void span.offsetWidth;
                            span.classList.add("is-char-hop");
                        });
                        span.addEventListener("animationend", (e) => {
                            if (e.animationName === "hero-char-hop") {
                                span.classList.remove("is-char-hop");
                            }
                        });
                    }
                    title.appendChild(span);
                }
            }
        }

        // Subtle magnetic pull on hero CTA pills
        const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
        if (reducedMotion || !finePointer) return;
        const pills = Array.from(document.querySelectorAll(".hero-pills .pill-btn, .hero-jump"));
        pills.forEach((pill) => {
            let rect = null;
            pill.addEventListener("pointerenter", () => {
                rect = pill.getBoundingClientRect();
            }, { passive: true });
            pill.addEventListener("pointermove", (e) => {
                if (e.pointerType === "touch") return;
                if (!rect) rect = pill.getBoundingClientRect();
                const off = computeMagneticOffset(e.clientX, e.clientY, rect, 4.5, 3.5);
                pill.style.transform = `translate3d(${off.x}px, ${(off.y - 1.5).toFixed(2)}px, 0)`;
            }, { passive: true });
            const reset = () => {
                rect = null;
                pill.style.transform = "";
            };
            pill.addEventListener("pointerleave", reset, { passive: true });
            pill.addEventListener("pointercancel", reset, { passive: true });
        });
    }


    function initFocusTiles() {
        const tilesWrap = document.querySelector(".choice-tiles");
        const tiles = Array.from(document.querySelectorAll(".choice-tile[data-focus]"));
        const noteEl = document.getElementById("focus-note");
        const badgeEl = document.getElementById("focus-badge");
        if (tiles.length === 0 || !noteEl) return;

        let indicator = null;
        if (tilesWrap) {
            indicator = document.createElement("span");
            indicator.className = "choice-indicator";
            indicator.setAttribute("aria-hidden", "true");
            tilesWrap.insertBefore(indicator, tilesWrap.firstChild);
            tilesWrap.classList.add("has-indicator");
        }

        function syncIndicator(activeTile, instant = false) {
            if (!indicator || !activeTile) return;
            const prevTransition = indicator.style.transition;
            if (instant) {
                indicator.style.transition = "none";
            }
            indicator.style.width = `${activeTile.offsetWidth}px`;
            indicator.style.height = `${activeTile.offsetHeight}px`;
            indicator.style.transform = `translate3d(${activeTile.offsetLeft}px, ${activeTile.offsetTop}px, 0)`;
            if (instant) {
                void indicator.offsetWidth;
                indicator.style.transition = prevTransition;
            }
        }

        const initialActive = tiles.find((t) => t.classList.contains("active")) || tiles[0];
        syncIndicator(initialActive, true);
        window.addEventListener("resize", () => {
            const current = tiles.find((t) => t.classList.contains("active")) || tiles[0];
            syncIndicator(current, true);
        }, { passive: true });

        function replayAnim(el, cls) {
            if (!el) return;
            el.classList.remove(cls);
            void el.offsetWidth;
            el.classList.add(cls);
        }

        tiles.forEach((tile) => {
            tile.addEventListener("click", () => {
                const key = tile.getAttribute("data-focus");
                const entry = key && FOCUS_NOTES[key];
                if (!entry) return;

                tiles.forEach((t) => {
                    const isActive = t === tile;
                    t.classList.toggle("active", isActive);
                    t.setAttribute("aria-selected", isActive ? "true" : "false");
                });
                syncIndicator(tile, false);
                noteEl.textContent = entry.text;
                if (badgeEl) badgeEl.textContent = entry.badge;
                replayAnim(tile, "is-tile-bounce");
                replayAnim(noteEl, "is-focus-pop");
                replayAnim(badgeEl, "is-focus-pop");
            });
        });
    }

    function initProjectsSeeMore() {
        const btn = document.getElementById("projects-see-more-btn");
        const panel = document.getElementById("experimental-projects");
        if (!btn || !panel) return;

        const labelEl = btn.querySelector(".project-more-label");
        const countEl = btn.querySelector(".project-more-count");
        const tiles = Array.from(panel.querySelectorAll(".project-tile-exp"));
        const expCount = tiles.length;
        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let hideTimer = null;

        btn.addEventListener("click", () => {
            const willExpand = btn.getAttribute("aria-expanded") !== "true";
            btn.setAttribute("aria-expanded", willExpand ? "true" : "false");

            if (labelEl) {
                labelEl.textContent = willExpand ? "show fewer" : "see more";
            }
            if (countEl) {
                countEl.textContent = willExpand
                    ? "hide archive"
                    : `${expCount} more projects`;
            }

            if (hideTimer !== null) {
                window.clearTimeout(hideTimer);
                hideTimer = null;
            }

            if (willExpand) {
                panel.hidden = false;
                tiles.forEach((tile, idx) => {
                    tile.style.setProperty("--exp-delay", `${idx * 45}ms`);
                });
                // Trigger CSS grid-row expansion on next frame so transitions play smoothly
                window.requestAnimationFrame(() => {
                    panel.dataset.expanded = "true";
                    panel.classList.add("is-open");
                });
            } else {
                panel.dataset.expanded = "false";
                panel.classList.remove("is-open");
                if (reducedMotion) {
                    panel.hidden = true;
                } else {
                    hideTimer = window.setTimeout(() => {
                        hideTimer = null;
                        if (panel.dataset.expanded !== "true") {
                            panel.hidden = true;
                        }
                    }, 360);
                }
            }
        });
    }

    function computeMagneticOffset(clientX, clientY, rect, maxX = 5, maxY = 4) {
        if (
            !rect ||
            !Number.isFinite(rect.width) ||
            !Number.isFinite(rect.height) ||
            rect.width <= 0 ||
            rect.height <= 0
        ) {
            return { x: 0, y: 0 };
        }
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const nx = Math.max(-1, Math.min(1, (clientX - cx) / (rect.width * 0.5)));
        const ny = Math.max(-1, Math.min(1, (clientY - cy) / (rect.height * 0.5)));
        const round2 = (v) => Math.round(v * 100) / 100 || 0;
        return {
            x: round2(nx * maxX),
            y: round2(ny * maxY),
        };
    }

    function computeCardTilt(clientX, clientY, rect, maxTiltDeg = 6) {
        if (
            !rect ||
            !Number.isFinite(rect.width) ||
            !Number.isFinite(rect.height) ||
            rect.width <= 0 ||
            rect.height <= 0
        ) {
            return { rotateX: 0, rotateY: 0, spotX: 50, spotY: 50 };
        }
        const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
        const nx = (px - 0.5) * 2;
        const ny = (py - 0.5) * 2;
        const round2 = (v) => Math.round(v * 100) / 100 || 0;
        return {
            rotateX: round2(-ny * maxTiltDeg),
            rotateY: round2(nx * maxTiltDeg),
            spotX: round2(px * 100),
            spotY: round2(py * 100),
        };
    }

    function computeHeatmapRipple(originCol, originRow, targetCol, targetRow, maxRadius = 5.2) {
        if (
            !Number.isFinite(originCol) ||
            !Number.isFinite(originRow) ||
            !Number.isFinite(targetCol) ||
            !Number.isFinite(targetRow)
        ) {
            return null;
        }
        const dist = Math.hypot(targetCol - originCol, targetRow - originRow);
        if (dist > maxRadius) return null;
        const norm = dist / Math.max(0.01, maxRadius);
        const delayMs = Math.round(dist * 46);
        const scale = Math.round((1.44 - norm * 0.30) * 100) / 100;
        return { delayMs, scale };
    }

    function initMagneticTiles() {
        const tiles = Array.from(document.querySelectorAll(".project-tile"));
        if (tiles.length === 0) return;

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const finePointer = window.matchMedia("(pointer: fine)").matches;
        if (reducedMotion || !finePointer) return;

        const invalidateRects = [];
        const clearCachedRects = () => {
            for (let i = 0; i < invalidateRects.length; i++) {
                invalidateRects[i]();
            }
        };
        window.addEventListener("scroll", clearCachedRects, { passive: true });
        window.addEventListener("resize", clearCachedRects, { passive: true });

        tiles.forEach((tile) => {
            let cachedRect = null;
            let rafId = null;
            let settleTimer = null;
            let targetX = 0;
            let targetY = 0;
            let currentX = 0;
            let currentY = 0;
            let targetTiltX = 0;
            let targetTiltY = 0;
            let currentTiltX = 0;
            let currentTiltY = 0;
            let spotX = 50;
            let spotY = 50;
            let active = false;

            invalidateRects.push(() => {
                cachedRect = null;
            });

            function captureRestingRect() {
                const r = tile.getBoundingClientRect();
                cachedRect = {
                    left: r.left - currentX,
                    top: r.top - currentY,
                    width: r.width,
                    height: r.height,
                };
            }

            function clearSettling() {
                if (settleTimer !== null) {
                    window.clearTimeout(settleTimer);
                    settleTimer = null;
                }
                tile.classList.remove("is-settling");
            }

            function step() {
                rafId = null;
                if (!active) return;

                const dx = targetX - currentX;
                const dy = targetY - currentY;
                const dtx = targetTiltX - currentTiltX;
                const dty = targetTiltY - currentTiltY;

                if (
                    Math.abs(dx) < 0.04 &&
                    Math.abs(dy) < 0.04 &&
                    Math.abs(dtx) < 0.04 &&
                    Math.abs(dty) < 0.04
                ) {
                    currentX = targetX;
                    currentY = targetY;
                    currentTiltX = targetTiltX;
                    currentTiltY = targetTiltY;
                } else {
                    currentX += dx * 0.22;
                    currentY += dy * 0.22;
                    currentTiltX += dtx * 0.20;
                    currentTiltY += dty * 0.20;
                    rafId = window.requestAnimationFrame(step);
                }

                tile.style.setProperty("--mag-x", `${currentX.toFixed(2)}px`);
                tile.style.setProperty("--mag-y", `${currentY.toFixed(2)}px`);
                tile.style.setProperty("--tilt-x", `${currentTiltX.toFixed(2)}deg`);
                tile.style.setProperty("--tilt-y", `${currentTiltY.toFixed(2)}deg`);
                tile.style.setProperty("--spot-x", `${spotX.toFixed(1)}%`);
                tile.style.setProperty("--spot-y", `${spotY.toFixed(1)}%`);
            }

            function updateTarget(clientX, clientY) {
                if (!cachedRect) captureRestingRect();
                const offset = computeMagneticOffset(clientX, clientY, cachedRect, 6, 4.5);
                const tilt = computeCardTilt(clientX, clientY, cachedRect, 6);
                targetX = offset.x;
                targetY = offset.y;
                targetTiltX = tilt.rotateX;
                targetTiltY = tilt.rotateY;
                spotX = tilt.spotX;
                spotY = tilt.spotY;
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(step);
                }
            }

            tile.addEventListener("pointerenter", (e) => {
                if (e.pointerType === "touch") return;
                clearSettling();
                active = true;
                captureRestingRect();
                tile.classList.add("is-magnetic");
                updateTarget(e.clientX, e.clientY);
            }, { passive: true });

            tile.addEventListener("pointermove", (e) => {
                if (e.pointerType === "touch") return;
                if (!active) {
                    clearSettling();
                    active = true;
                    tile.classList.add("is-magnetic");
                }
                updateTarget(e.clientX, e.clientY);
            }, { passive: true });

            const reset = () => {
                active = false;
                cachedRect = null;
                targetX = 0;
                targetY = 0;
                currentX = 0;
                currentY = 0;
                targetTiltX = 0;
                targetTiltY = 0;
                currentTiltX = 0;
                currentTiltY = 0;
                if (rafId !== null) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
                tile.classList.remove("is-magnetic");
                tile.classList.add("is-settling");
                tile.style.setProperty("--mag-x", "0px");
                tile.style.setProperty("--mag-y", "0px");
                tile.style.setProperty("--tilt-x", "0deg");
                tile.style.setProperty("--tilt-y", "0deg");

                if (settleTimer !== null) {
                    window.clearTimeout(settleTimer);
                }
                settleTimer = window.setTimeout(clearSettling, 400);
            };

            tile.addEventListener("transitionend", (e) => {
                if (e.target === tile && e.propertyName === "transform" && !active) {
                    clearSettling();
                }
            }, { passive: true });
            tile.addEventListener("pointerleave", reset, { passive: true });
            tile.addEventListener("pointercancel", reset, { passive: true });
        });
    }

    function pickActiveSection(orderedIds, stateById, viewportHeight = 900) {
        const focalY = Math.max(120, Number(viewportHeight) * 0.36);
        let bestId = null;
        let bestScore = -Infinity;

        for (let i = 0; i < orderedIds.length; i++) {
            const id = orderedIds[i];
            const entry = stateById.get(id);
            if (!entry || !entry.isIntersecting) continue;

            const top = Number.isFinite(entry.top) ? entry.top : 0;
            const bottom = Number.isFinite(entry.bottom) ? entry.bottom : top + 1;
            // Favor sections spanning the reading focal line, then largest visible overlap
            const containsFocal = top <= focalY && bottom >= focalY;
            const overlapTop = Math.max(0, top);
            const overlapBottom = Math.min(viewportHeight, bottom);
            const visiblePx = Math.max(0, overlapBottom - overlapTop);
            const distToFocal = containsFocal
                ? 0
                : Math.min(Math.abs(top - focalY), Math.abs(bottom - focalY));

            const score = (containsFocal ? 10000 : 0) + visiblePx - distToFocal * 0.5;
            if (score > bestScore) {
                bestScore = score;
                bestId = id;
            }
        }

        return bestId;
    }

    function initScrollSpy() {
        const sections = Array.from(document.querySelectorAll("[data-spy-section], section[id]"))
            .filter((el, idx, arr) => arr.indexOf(el) === idx);
        const navLinks = Array.from(document.querySelectorAll(".nav-link[data-section]"));

        if (sections.length === 0 || navLinks.length === 0 || typeof IntersectionObserver === "undefined") {
            return;
        }

        const orderedIds = sections.map((sec) => sec.getAttribute("data-spy-section") || sec.id);
        const linkBySection = new Map();
        navLinks.forEach((link) => {
            const key = link.getAttribute("data-section");
            if (key) linkBySection.set(key, link);
        });

        const stateById = new Map();
        let currentActive = null;

        function setActive(id) {
            const nextActive = id && linkBySection.has(id) ? id : null;
            if (nextActive === currentActive) return;
            currentActive = nextActive;

            navLinks.forEach((link) => {
                const isMatch = nextActive !== null && link.getAttribute("data-section") === nextActive;
                link.classList.toggle("active", isMatch);
                if (isMatch) {
                    link.setAttribute("aria-current", "location");
                } else {
                    link.removeAttribute("aria-current");
                }
            });
        }

        const observer = new IntersectionObserver(
            (entries) => {
                for (let i = 0; i < entries.length; i++) {
                    const entry = entries[i];
                    const id = entry.target.getAttribute("data-spy-section") || entry.target.id;
                    if (!id) continue;
                    stateById.set(id, {
                        isIntersecting: entry.isIntersecting,
                        top: entry.boundingClientRect.top,
                        bottom: entry.boundingClientRect.bottom,
                        ratio: entry.intersectionRatio,
                    });
                }

                const activeId = pickActiveSection(
                    orderedIds,
                    stateById,
                    window.innerHeight || 900
                );
                if (activeId !== null) {
                    setActive(activeId);
                }
            },
            {
                root: null,
                rootMargin: "-10% 0px -20% 0px",
                threshold: [0, 0.15, 0.35, 0.6],
            }
        );

        sections.forEach((sec) => observer.observe(sec));
    }

    function formatIsoDate(dateStr) {
        if (!dateStr) return "";
        const [y, m, d] = dateStr.split("-").map(Number);
        const date = new Date(Date.UTC(y, m - 1, d));
        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
        });
    }

    function formatShortMonthDay(dateStr) {
        if (!dateStr) return "";
        const [y, m, d] = dateStr.split("-").map(Number);
        const date = new Date(Date.UTC(y, m - 1, d));
        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
        });
    }

    function formatContributionLabel(day) {
        const dateLabel = formatIsoDate(day.date);
        if (day.count === 0) {
            return `0 contributions on ${dateLabel}`;
        }
        const noun = day.count === 1 ? "contribution" : "contributions";
        return `${day.count.toLocaleString("en-US")} ${noun} on ${dateLabel}`;
    }

    function createMetricNode(label, value, sub, index = 0, countSpec = null) {
        const box = document.createElement("div");
        box.className = "gh-metric gh-metric-pending";
        box.style.setProperty("--metric-delay", `${index * 80}ms`);

        const lbl = document.createElement("span");
        lbl.className = "gh-metric-label";
        lbl.textContent = label;

        const val = document.createElement("span");
        val.className = "gh-sticker-val";
        val.textContent = value;
        if (countSpec && Number.isFinite(countSpec.target)) {
            val.dataset.countTarget = String(countSpec.target);
            val.dataset.countSuffix = countSpec.suffix || "";
            val.dataset.countFormat = countSpec.format || "comma";
            val.dataset.countDelay = String(index * 80);
        }

        const subEl = document.createElement("span");
        subEl.className = "gh-metric-sub";
        subEl.textContent = sub;

        box.append(lbl, val, subEl);
        return box;
    }

    let activityRevealObserver = null;
    let activityRevealScrollHandler = null;
    let activeTooltipCleanup = null;

    function computeTooltipCoords(clientX, clientY, blockRect, tooltipWidth = 176, offsetY = 14) {
        if (
            !blockRect ||
            !Number.isFinite(blockRect.width) ||
            blockRect.width <= 0
        ) {
            return { x: 0, y: 0 };
        }
        const rawX = (Number.isFinite(clientX) ? clientX : blockRect.left) - blockRect.left;
        const rawY = (Number.isFinite(clientY) ? clientY : blockRect.top) - blockRect.top - offsetY;
        const halfW = Math.max(76, (Number.isFinite(tooltipWidth) && tooltipWidth > 0 ? tooltipWidth : 176) * 0.5 + 10);
        const minX = Math.min(halfW, blockRect.width * 0.5);
        const maxX = Math.max(minX, blockRect.width - halfW);
        const clampedX = Math.max(minX, Math.min(maxX, rawX));
        const clampedY = Math.max(28, rawY);
        const round1 = (v) => Math.round(v * 10) / 10 || 0;
        return {
            x: round1(clampedX),
            y: round1(clampedY),
        };
    }

    function cleanupActivityRevealListeners() {
        if (activityRevealObserver) {
            activityRevealObserver.disconnect();
            activityRevealObserver = null;
        }
        if (activityRevealScrollHandler) {
            window.removeEventListener("scroll", activityRevealScrollHandler);
            activityRevealScrollHandler = null;
        }
    }

    function scheduleActivityReveal(root) {
        cleanupActivityRevealListeners();

        const metrics = Array.from(root.querySelectorAll(".gh-metric-pending"));
        const blocks = Array.from(root.querySelectorAll(".gh-block-pending"));
        const allItems = [...metrics, ...blocks];
        if (allItems.length === 0) return;

        const animateCountUps = (instant = false) => {
            const counters = Array.from(root.querySelectorAll(".gh-sticker-val[data-count-target]"));
            counters.forEach((el) => {
                const target = Number(el.dataset.countTarget);
                if (!Number.isFinite(target)) return;
                const suffix = el.dataset.countSuffix || "";
                const useComma = el.dataset.countFormat !== "plain";
                const delayMs = Number(el.dataset.countDelay) || 0;
                const formatVal = (n) => `${useComma ? Math.round(n).toLocaleString("en-US") : Math.round(n)}${suffix}`;

                if (instant || target <= 0) {
                    el.textContent = formatVal(target);
                    return;
                }

                el.textContent = formatVal(0);
                const durationMs = Math.min(920, Math.max(540, 480 + Math.log10(target + 1) * 140));
                const startAt = window.performance.now() + delayMs;
                const tickCounter = (now) => {
                    if (!el.isConnected) return;
                    if (now < startAt) {
                        window.requestAnimationFrame(tickCounter);
                        return;
                    }
                    const p = Math.min(1, (now - startAt) / durationMs);
                    const eased = 1 - Math.pow(1 - p, 3);
                    el.textContent = formatVal(target * eased);
                    if (p < 1) {
                        window.requestAnimationFrame(tickCounter);
                    } else {
                        el.textContent = formatVal(target);
                    }
                };
                window.requestAnimationFrame(tickCounter);
            });
        };

        let revealed = false;
        const applyRevealed = (instant = false) => {
            if (revealed) return;
            revealed = true;
            cleanupActivityRevealListeners();
            allItems.forEach((el) => el.classList.add("is-revealed"));
            animateCountUps(instant);
        };

        const reducedMotion =
            window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reducedMotion || typeof IntersectionObserver === "undefined") {
            applyRevealed(true);
            return;
        }

        const section = root.closest("section") || root;
        const isInViewport = () => {
            const rect = section.getBoundingClientRect();
            const vh = window.innerHeight || 900;
            return rect.top < vh * 0.96 && rect.bottom > 10;
        };

        if (isInViewport()) {
            // Force style flush so initial pending state commits before transitioning
            void root.offsetWidth;
            window.requestAnimationFrame(() => {
                applyRevealed();
            });
            return;
        }

        activityRevealObserver = new IntersectionObserver(
            (entries) => {
                for (let i = 0; i < entries.length; i++) {
                    if (entries[i].isIntersecting) {
                        applyRevealed();
                        break;
                    }
                }
            },
            { threshold: 0, rootMargin: "0px 0px 80px 0px" }
        );
        activityRevealObserver.observe(section);
        if (root !== section) {
            activityRevealObserver.observe(root);
        }

        activityRevealScrollHandler = () => {
            if (isInViewport()) {
                applyRevealed();
            }
        };
        window.addEventListener("scroll", activityRevealScrollHandler, { passive: true });
    }

    function renderGitHubStats(root, subtitleEl, data) {
        if (typeof activeTooltipCleanup === "function") {
            activeTooltipCleanup();
            activeTooltipCleanup = null;
        }
        const { contributions, repositories, fetchedAt, username } = data;
        const activeYear = contributions.year || new Date().getUTCFullYear();
        root.textContent = "";
        root.dataset.state = "loaded";

        if (subtitleEl && fetchedAt) {
            const updatedTime = new Date(fetchedAt).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
            });
            const rangeText = contributions.dateRange
                ? `${formatShortMonthDay(contributions.dateRange.start)} – ${formatIsoDate(contributions.dateRange.end)}`
                : `${activeYear}`;
            subtitleEl.textContent = `@${username} · ${activeYear} commit history (${rangeText}) · synced ${updatedTime}`;
        }

        // 1. 4-Tile Frosted Stat Strip
        const metricsGrid = document.createElement("div");
        metricsGrid.className = "gh-metrics";
        metricsGrid.setAttribute("data-testid", "gh-metrics");

        const peakSub = contributions.busiestDay
            ? `peak ${contributions.busiestDay.count} (${formatShortMonthDay(contributions.busiestDay.date)})`
            : "no peak yet";

        const repoSub = repositories.totalStars > 0
            ? `${repositories.totalStars} star${repositories.totalStars === 1 ? "" : "s"} total`
            : "public repos";

        metricsGrid.append(
            createMetricNode(
                `${activeYear} commits`,
                contributions.total.toLocaleString("en-US"),
                `${contributions.activeDays} active days`,
                0,
                { target: contributions.total, suffix: "", format: "comma" }
            ),
            createMetricNode(
                "last 30d",
                contributions.last30Days.toLocaleString("en-US"),
                peakSub,
                1,
                { target: contributions.last30Days, suffix: "", format: "comma" }
            ),
            createMetricNode(
                "streak",
                `${contributions.currentStreak}d`,
                `best ${contributions.longestStreak}d`,
                2,
                { target: contributions.currentStreak, suffix: "d", format: "plain" }
            ),
            createMetricNode(
                "repos",
                String(repositories.publicRepos),
                repoSub,
                3,
                { target: repositories.publicRepos, suffix: "", format: "plain" }
            )
        );
        root.appendChild(metricsGrid);

        // 2. Current-Year Contribution Heat Map Visualization
        const calBlock = document.createElement("div");
        calBlock.className = "gh-calendar-block gh-block-pending";

        const calHeader = document.createElement("div");
        calHeader.className = "gh-calendar-head";

        const calTitle = document.createElement("span");
        calTitle.className = "gh-calendar-title";
        calTitle.textContent = `${activeYear} commit heatmap`;

        const calFilterStatus = document.createElement("button");
        calFilterStatus.type = "button";
        calFilterStatus.className = "gh-filter-clear";
        calFilterStatus.hidden = true;
        calFilterStatus.textContent = "clear filter ×";

        calHeader.append(calTitle, calFilterStatus);
        calBlock.appendChild(calHeader);

        const calScroll = document.createElement("div");
        calScroll.className = "gh-calendar-scroll";

        const calFrame = document.createElement("div");
        calFrame.className = "gh-calendar-frame";

        const monthsSpacer = document.createElement("div");
        monthsSpacer.className = "gh-months-spacer";

        const monthsRow = document.createElement("div");
        monthsRow.className = "gh-months";
        monthsRow.setAttribute("aria-hidden", "true");

        const weekdaysCol = document.createElement("div");
        weekdaysCol.className = "gh-weekdays";
        weekdaysCol.setAttribute("aria-hidden", "true");
        const dayNames = ["", "Mon", "", "Wed", "", "Fri", ""];
        dayNames.forEach((d) => {
            const span = document.createElement("span");
            span.className = "gh-weekday-lbl";
            span.textContent = d;
            weekdaysCol.appendChild(span);
        });

        const grid = document.createElement("div");
        grid.className = "gh-grid";
        grid.setAttribute("role", "group");
        grid.setAttribute("aria-label", `GitHub daily commit heatmap for ${activeYear}`);

        const tooltip = document.createElement("div");
        tooltip.className = "gh-tooltip";
        tooltip.setAttribute("aria-hidden", "true");
        const tooltipDot = document.createElement("span");
        tooltipDot.className = "gh-tooltip-dot";
        const tooltipText = document.createElement("span");
        tooltip.append(tooltipDot, tooltipText);
        calBlock.appendChild(tooltip);

        const inspector = document.createElement("span");
        inspector.className = "gh-inspector";
        inspector.setAttribute("aria-live", "polite");
        const defaultInspectorText = contributions.busiestDay
            ? `busiest in ${activeYear}: ${formatContributionLabel(contributions.busiestDay)}`
            : "hover or click any day to inspect";
        inspector.textContent = defaultInspectorText;

        let selectedCell = null;
        let activeLevelFilter = null;
        let activeMonthFilter = null;
        const allCells = [];

        contributions.weeks.forEach((week, weekIdx) => {
            const mLbl = document.createElement("span");
            mLbl.className = "gh-month-lbl";
            mLbl.textContent = week.monthLabel || "";
            monthsRow.appendChild(mLbl);

            const weekCol = document.createElement("div");
            weekCol.className = "gh-week gh-week-pending";
            weekCol.style.setProperty("--week-delay", `${Math.min(540, 120 + weekIdx * 9)}ms`);

            week.days.forEach((day, rowIdx) => {
                if (!day) {
                    const empty = document.createElement("span");
                    empty.className = "gh-cell-empty";
                    empty.setAttribute("aria-hidden", "true");
                    weekCol.appendChild(empty);
                    return;
                }

                const cell = document.createElement("button");
                cell.type = "button";
                cell.className = "gh-cell";
                cell.dataset.level = String(day.level);
                cell.dataset.date = day.date;
                cell.dataset.month = day.date.slice(0, 7);
                cell.dataset.count = String(day.count);
                cell.dataset.col = String(weekIdx);
                cell.dataset.row = String(rowIdx);
                const label = formatContributionLabel(day);
                cell.dataset.label = label;
                cell.setAttribute("aria-label", label);
                cell.title = label;

                weekCol.appendChild(cell);
                allCells.push(cell);
            });

            grid.appendChild(weekCol);
        });

        const legendButtons = [];
        const monthBarButtons = [];

        const applyHeatmapFilters = () => {
            const hasFilter = activeLevelFilter !== null || activeMonthFilter !== null;
            calBlock.classList.toggle("has-filter", hasFilter);
            calFilterStatus.hidden = !hasFilter;

            for (let i = 0; i < allCells.length; i++) {
                const cell = allCells[i];
                const matchLevel = activeLevelFilter === null || cell.dataset.level === String(activeLevelFilter);
                const matchMonth = activeMonthFilter === null || cell.dataset.month === activeMonthFilter;
                cell.classList.toggle("is-dimmed", hasFilter && !(matchLevel && matchMonth));
            }

            legendButtons.forEach((btn) => {
                const isActive = activeLevelFilter !== null && btn.dataset.level === String(activeLevelFilter);
                btn.classList.toggle("is-active", isActive);
                btn.setAttribute("aria-pressed", isActive ? "true" : "false");
            });

            monthBarButtons.forEach((btn) => {
                const isActive = activeMonthFilter !== null && btn.dataset.monthKey === activeMonthFilter;
                btn.classList.toggle("is-active", isActive);
                btn.setAttribute("aria-pressed", isActive ? "true" : "false");
            });

            if (activeLevelFilter !== null && activeMonthFilter === null) {
                const counts = Array.isArray(contributions.levelCounts) ? contributions.levelCounts : [];
                const dayCount = counts[activeLevelFilter] || 0;
                inspector.textContent = `heat level ${activeLevelFilter} · ${dayCount} day${dayCount === 1 ? "" : "s"} in ${activeYear}`;
            } else if (activeMonthFilter !== null) {
                const found = (contributions.monthlyTotals || []).find((m) => m.key === activeMonthFilter);
                if (found) {
                    inspector.textContent = `${found.label} ${activeYear} · ${found.total.toLocaleString("en-US")} commits · ${found.activeDays} active days`;
                }
            } else if (!selectedCell) {
                inspector.textContent = defaultInspectorText;
            }
        };

        calFilterStatus.addEventListener("click", () => {
            activeLevelFilter = null;
            activeMonthFilter = null;
            applyHeatmapFilters();
        });

        const reducedMotion =
            window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let ttRafId = null;
        let ttVisible = false;
        let ttLastTs = 0;
        let ttTargetX = 0;
        let ttTargetY = 0;
        let ttCurX = 0;
        let ttCurY = 0;
        let ttBlockRect = null;
        let ttWidth = 176;
        let ttLastCell = null;

        const invalidateTooltipRect = () => {
            ttBlockRect = null;
        };
        window.addEventListener("scroll", invalidateTooltipRect, { passive: true });
        window.addEventListener("resize", invalidateTooltipRect, { passive: true });

        const cancelTooltipRaf = () => {
            if (ttRafId !== null) {
                window.cancelAnimationFrame(ttRafId);
                ttRafId = null;
            }
            ttLastTs = 0;
        };

        activeTooltipCleanup = () => {
            cancelTooltipRaf();
            window.removeEventListener("scroll", invalidateTooltipRect);
            window.removeEventListener("resize", invalidateTooltipRect);
        };

        const applyTooltipTransform = () => {
            tooltip.style.transform = `translate3d(${ttCurX.toFixed(1)}px, ${ttCurY.toFixed(1)}px, 0) translate(-50%, -100%)`;
        };

        const stepTooltip = (ts) => {
            ttRafId = null;
            if (!ttVisible) return;

            if (reducedMotion) {
                ttCurX = ttTargetX;
                ttCurY = ttTargetY;
                applyTooltipTransform();
                return;
            }

            if (ttLastTs === 0) ttLastTs = ts;
            const dt = Math.min(0.05, Math.max(0.001, (ts - ttLastTs) / 1000));
            ttLastTs = ts;

            const dx = ttTargetX - ttCurX;
            const dy = ttTargetY - ttCurY;
            if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
                ttCurX = ttTargetX;
                ttCurY = ttTargetY;
                applyTooltipTransform();
                ttLastTs = 0;
                return;
            }

            const alpha = 1 - Math.exp(-22 * dt);
            ttCurX += dx * alpha;
            ttCurY += dy * alpha;
            applyTooltipTransform();
            ttRafId = window.requestAnimationFrame(stepTooltip);
        };

        const positionTooltip = (clientX, clientY, offsetY = 14) => {
            if (!ttBlockRect) {
                ttBlockRect = calBlock.getBoundingClientRect();
            }
            const coords = computeTooltipCoords(clientX, clientY, ttBlockRect, ttWidth, offsetY);
            ttTargetX = coords.x;
            ttTargetY = coords.y;

            if (!ttVisible) {
                ttVisible = true;
                ttCurX = ttTargetX;
                ttCurY = ttTargetY;
                applyTooltipTransform();
                tooltip.classList.add("is-visible");
                return;
            }

            if (ttRafId === null) {
                ttLastTs = 0;
                ttRafId = window.requestAnimationFrame(stepTooltip);
            }
        };

        const updateTooltipContent = (cell) => {
            if (!cell || !cell.dataset.label) return false;
            inspector.textContent = cell.dataset.label;
            if (cell !== ttLastCell) {
                ttLastCell = cell;
                tooltipDot.dataset.level = cell.dataset.level || "0";
                tooltipText.textContent = cell.dataset.label;
                const measured = tooltip.offsetWidth;
                if (measured > 0) ttWidth = measured;
            }
            return true;
        };

        const showTooltipForCell = (cell, pointerEvent) => {
            if (!updateTooltipContent(cell)) return;
            if (
                pointerEvent &&
                typeof pointerEvent.clientX === "number" &&
                typeof pointerEvent.clientY === "number" &&
                (pointerEvent.clientX !== 0 || pointerEvent.clientY !== 0)
            ) {
                positionTooltip(pointerEvent.clientX, pointerEvent.clientY, 14);
            } else {
                const cellRect = cell.getBoundingClientRect();
                positionTooltip(cellRect.left + cellRect.width * 0.5, cellRect.top, 8);
            }
        };

        const hideTooltip = () => {
            ttVisible = false;
            ttLastCell = null;
            ttBlockRect = null;
            cancelTooltipRaf();
            tooltip.classList.remove("is-visible");
        };

        const inspectCell = (target, pointerEvent = null) => {
            const cell = target && target.closest ? target.closest(".gh-cell") : null;
            if (cell && cell.dataset.label) {
                showTooltipForCell(cell, pointerEvent);
            }
            return cell;
        };

        grid.addEventListener("pointerenter", () => {
            ttBlockRect = calBlock.getBoundingClientRect();
        }, { passive: true });
        grid.addEventListener("pointermove", (e) => {
            if (e.pointerType === "touch") return;
            const cell = e.target && e.target.closest ? e.target.closest(".gh-cell") : null;
            if (cell && cell.dataset.label) {
                showTooltipForCell(cell, e);
            } else if (ttVisible) {
                positionTooltip(e.clientX, e.clientY, 14);
            }
        }, { passive: true });
        grid.addEventListener("mouseover", (e) => inspectCell(e.target, e));
        grid.addEventListener("focusin", (e) => inspectCell(e.target, null));
        const triggerHeatmapRipple = (originCell) => {
            if (reducedMotion || !originCell) return;
            const originCol = Number(originCell.dataset.col);
            const originRow = Number(originCell.dataset.row);
            if (!Number.isFinite(originCol) || !Number.isFinite(originRow)) return;

            for (let i = 0; i < allCells.length; i++) {
                const target = allCells[i];
                const col = Number(target.dataset.col);
                const row = Number(target.dataset.row);
                const wave = computeHeatmapRipple(originCol, originRow, col, row, 5.2);
                if (!wave) continue;

                target.classList.remove("is-ripple-wave");
                target.style.setProperty("--ripple-delay", `${wave.delayMs}ms`);
                target.style.setProperty("--ripple-scale", String(wave.scale));
                void target.offsetWidth;
                target.classList.add("is-ripple-wave");
                target.addEventListener(
                    "animationend",
                    () => {
                        target.classList.remove("is-ripple-wave");
                    },
                    { once: true }
                );
            }
        };

        grid.addEventListener("click", (e) => {
            const cell = inspectCell(e.target, e);
            if (!cell) return;
            if (selectedCell) selectedCell.classList.remove("selected");
            selectedCell = cell;
            cell.classList.add("selected");
            triggerHeatmapRipple(cell);
        });

        grid.addEventListener("mouseleave", () => {
            hideTooltip();
            if (!selectedCell && activeLevelFilter === null && activeMonthFilter === null) {
                inspector.textContent = defaultInspectorText;
            }
        });
        grid.addEventListener("focusout", (e) => {
            if (!grid.contains(e.relatedTarget)) {
                hideTooltip();
            }
        });

        calFrame.append(monthsSpacer, monthsRow, weekdaysCol, grid);
        calScroll.appendChild(calFrame);
        calBlock.appendChild(calScroll);

        // Monthly Commit Cadence Bars (using --heat-0..--heat-4 tokens + staggered spring growth)
        const monthlyTotals = Array.isArray(contributions.monthlyTotals) ? contributions.monthlyTotals : [];
        if (monthlyTotals.length > 0) {
            const maxMonth = monthlyTotals.reduce((m, item) => Math.max(m, item.total), 1);
            const monthlyStrip = document.createElement("div");
            monthlyStrip.className = "gh-monthly-strip";
            monthlyStrip.setAttribute("role", "group");
            monthlyStrip.setAttribute("aria-label", `Monthly commit totals for ${activeYear}`);

            monthlyTotals.forEach((m, monthIdx) => {
                const barBtn = document.createElement("button");
                barBtn.type = "button";
                barBtn.className = "gh-month-bar-btn";
                barBtn.dataset.monthKey = m.key;
                barBtn.setAttribute("aria-pressed", "false");
                barBtn.title = `${m.label} ${activeYear}: ${m.total.toLocaleString("en-US")} commits (${m.activeDays} active days)`;
                barBtn.setAttribute("aria-label", `${m.label} ${activeYear}: ${m.total} commits`);

                const track = document.createElement("span");
                track.className = "gh-month-bar-track";

                const fill = document.createElement("span");
                fill.className = "gh-month-bar-fill";
                fill.dataset.level = String(m.level);
                const pct = m.total > 0 ? Math.max(14, Math.round((m.total / maxMonth) * 100)) : 8;
                fill.style.height = `${pct}%`;
                fill.style.setProperty("--bar-delay", `${180 + monthIdx * 38}ms`);

                const lbl = document.createElement("span");
                lbl.className = "gh-month-bar-lbl";
                lbl.textContent = m.label;

                track.appendChild(fill);
                barBtn.append(track, lbl);

                barBtn.addEventListener("click", () => {
                    activeMonthFilter = activeMonthFilter === m.key ? null : m.key;
                    applyHeatmapFilters();
                });

                monthlyStrip.appendChild(barBtn);
                monthBarButtons.push(barBtn);
            });

            calBlock.appendChild(monthlyStrip);
        }

        // Calendar Footer: Inspector + Interactive --heat-0..--heat-4 Intensity Legend
        const calFooter = document.createElement("div");
        calFooter.className = "gh-calendar-footer";

        const legend = document.createElement("div");
        legend.className = "gh-legend";
        legend.setAttribute("role", "group");
        legend.setAttribute("aria-label", "Filter heatmap by contribution intensity level");

        const lessLbl = document.createElement("span");
        lessLbl.textContent = "less";
        legend.appendChild(lessLbl);

        const levelCounts = Array.isArray(contributions.levelCounts) ? contributions.levelCounts : [];
        for (let lv = 0; lv <= 4; lv++) {
            const swatchBtn = document.createElement("button");
            swatchBtn.type = "button";
            swatchBtn.className = "gh-legend-swatch";
            swatchBtn.dataset.level = String(lv);
            swatchBtn.setAttribute("aria-pressed", "false");
            const daysAtLevel = levelCounts[lv] || 0;
            swatchBtn.title = `Level ${lv} (${daysAtLevel} days in ${activeYear}) — click to filter`;
            swatchBtn.setAttribute("aria-label", `Filter heat level ${lv}, ${daysAtLevel} days`);
            swatchBtn.addEventListener("click", () => {
                activeLevelFilter = activeLevelFilter === lv ? null : lv;
                applyHeatmapFilters();
            });
            legend.appendChild(swatchBtn);
            legendButtons.push(swatchBtn);
        }

        const moreLbl = document.createElement("span");
        moreLbl.textContent = "more";
        legend.appendChild(moreLbl);

        calFooter.append(inspector, legend);
        calBlock.appendChild(calFooter);
        root.appendChild(calBlock);

        // 3. Languages & Latest Push
        if (repositories.topLanguages.length > 0 || repositories.latestPush) {
            const metaStrip = document.createElement("div");
            metaStrip.className = "gh-meta-strip";

            if (repositories.topLanguages.length > 0) {
                const langSpan = document.createElement("span");
                const langStrong = document.createElement("strong");
                langStrong.textContent = "top langs: ";
                langSpan.appendChild(langStrong);
                langSpan.appendChild(
                    document.createTextNode(
                        repositories.topLanguages.map((l) => `${l.name} (${l.count})`).join(" · ")
                    )
                );
                metaStrip.appendChild(langSpan);
            }

            if (repositories.latestPush) {
                const pushSpan = document.createElement("span");
                const pushStrong = document.createElement("strong");
                pushStrong.textContent = "latest push: ";
                pushSpan.appendChild(pushStrong);

                const repoLink = document.createElement("a");
                repoLink.href = repositories.latestPush.url;
                repoLink.target = "_blank";
                repoLink.rel = "noopener noreferrer";
                repoLink.textContent = `${repositories.latestPush.name} ↗`;
                pushSpan.appendChild(repoLink);

                const pushDate = repositories.latestPush.pushedAt.slice(0, 10);
                pushSpan.appendChild(
                    document.createTextNode(` · ${formatIsoDate(pushDate)}`)
                );
                metaStrip.appendChild(pushSpan);
            }

            root.appendChild(metaStrip);
        }

        // Trigger smooth staggered reveal for .gh-metric tiles when #activity is revealed
        scheduleActivityReveal(root);
    }

    function renderGitHubError(root, message, onRetry) {
        root.textContent = "";
        root.dataset.state = "error";

        const wrap = document.createElement("div");
        wrap.className = "gh-error";
        wrap.setAttribute("role", "alert");

        const msg = document.createElement("span");
        msg.textContent = message;

        const retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "pill-btn pill-white";
        retryBtn.textContent = "try again";
        retryBtn.addEventListener("click", onRetry);

        wrap.append(msg, retryBtn);
        root.appendChild(wrap);
    }

    const PTR_THRESHOLD_PX = 58;
    const PTR_MAX_OFFSET_PX = 82;
    const PTR_HOLD_OFFSET_PX = 52;

    function computePullState(rawDeltaY, threshold = PTR_THRESHOLD_PX, maxOffset = PTR_MAX_OFFSET_PX) {
        if (!Number.isFinite(rawDeltaY) || rawDeltaY <= 0) {
            return { offsetPx: 0, progress: 0, armed: false };
        }
        // Smooth tactile rubber-band resistance curve
        const offsetPx = (rawDeltaY * maxOffset) / (rawDeltaY + maxOffset * 0.95);
        const progress = Math.min(1, offsetPx / threshold);
        return {
            offsetPx: Math.round(offsetPx * 10) / 10,
            progress: Math.round(progress * 1000) / 1000,
            armed: offsetPx >= threshold,
        };
    }

    function evaluatePullDirection(dx, dy, deadzone = 10) {
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX < deadzone && absY < deadzone) {
            return "undecided";
        }
        // Reject horizontal scrolls (like swiping across the 53-week GitHub heatmap) or upward drags
        if (dy <= 0 || absX * 1.35 >= absY) {
            return "cancel";
        }
        return "pull";
    }

    function filterBlogPosts(posts, category = "all", query = "") {
        const list = Array.isArray(posts) ? posts : [];
        const cat = String(category || "all").trim().toLowerCase();
        const q = String(query || "").trim().toLowerCase();
        return list.filter((p) => {
            if (!p) return false;
            if (cat && cat !== "all" && String(p.category || "").toLowerCase() !== cat) {
                return false;
            }
            if (!q) return true;
            const hay = `${p.title || ""} ${p.summary || ""} ${p.category || ""} ${p.body || ""}`.toLowerCase();
            return hay.includes(q);
        });
    }

    function paginateBlogPosts(posts, visibleCount = 5, pageStep = 4) {
        const list = Array.isArray(posts) ? posts : [];
        const total = list.length;
        const limit = Math.max(1, Number(visibleCount) || 5);
        const step = Math.max(1, Number(pageStep) || 4);
        const shown = Math.min(total, limit);
        const remaining = Math.max(0, total - shown);
        return {
            items: list.slice(0, shown),
            shown,
            total,
            remaining,
            nextBatch: Math.min(step, remaining),
            hasMore: remaining > 0,
            progressPct: total > 0 ? Math.round((shown / total) * 100) : 100,
        };
    }

    function parseMarkdownBlocks(rawText) {
        const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
        const blocks = [];
        let i = 0;

        while (i < lines.length) {
            const line = lines[i];
            if (!line.trim()) {
                i += 1;
                continue;
            }

            if (line.trim().startsWith("```")) {
                const lang = line.trim().slice(3).trim();
                const codeLines = [];
                i += 1;
                while (i < lines.length && !lines[i].trim().startsWith("```")) {
                    codeLines.push(lines[i]);
                    i += 1;
                }
                if (i < lines.length) i += 1;
                blocks.push({ type: "code", lang, text: codeLines.join("\n") });
                continue;
            }

            const hMatch = line.match(/^(#{2,3})\s+(.+)$/);
            if (hMatch) {
                blocks.push({ type: hMatch[1].length === 2 ? "h2" : "h3", text: hMatch[2].trim() });
                i += 1;
                continue;
            }

            if (line.trim().startsWith(">")) {
                const quoteLines = [];
                while (i < lines.length && lines[i].trim().startsWith(">")) {
                    quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
                    i += 1;
                }
                blocks.push({ type: "quote", text: quoteLines.join(" ") });
                continue;
            }

            if (/^\s*[-*]\s+/.test(line)) {
                const items = [];
                while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
                    items.push(lines[i].replace(/^\s*[-*]\s+/, "").trim());
                    i += 1;
                }
                blocks.push({ type: "list", items });
                continue;
            }

            const paraLines = [];
            while (
                i < lines.length &&
                lines[i].trim() &&
                !lines[i].trim().startsWith("```") &&
                !lines[i].trim().startsWith(">") &&
                !/^(#{2,3})\s+/.test(lines[i]) &&
                !/^\s*[-*]\s+/.test(lines[i])
            ) {
                paraLines.push(lines[i].trim());
                i += 1;
            }
            if (paraLines.length > 0) {
                blocks.push({ type: "p", text: paraLines.join(" ") });
            }
        }
        return blocks;
    }

    // Export pure helpers when imported in Node unit tests
    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            PTR_THRESHOLD_PX,
            PTR_MAX_OFFSET_PX,
            PTR_HOLD_OFFSET_PX,
            computePullState,
            evaluatePullDirection,
            pickActiveSection,
            computeMagneticOffset,
            computeCardTilt,
            computeHeatmapRipple,
            computeTooltipCoords,
            filterBlogPosts,
            paginateBlogPosts,
            parseMarkdownBlocks,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
    }

    function initPullToRefresh(cardEl, onRefresh) {
        const tray = document.getElementById("gh-ptr-tray");
        const label = document.getElementById("gh-ptr-label");
        const body = document.getElementById("gh-ptr-body");
        if (!cardEl || !tray || !label || !body) return;

        let active = false;
        let locked = "undecided";
        let startX = 0;
        let startY = 0;
        let armed = false;
        let refreshing = false;
        let settleTimer = null;

        function setVisual(state, offsetPx, text) {
            tray.dataset.ptrState = state;
            if (text) label.textContent = text;
            body.style.transform = offsetPx > 0 ? `translate3d(0, ${offsetPx.toFixed(1)}px, 0)` : "";
            const trayY = offsetPx > 0 ? Math.min(0, offsetPx - 52) : -18;
            tray.style.transform = `translate3d(0, ${trayY.toFixed(1)}px, 0)`;
        }

        function resetToIdle() {
            body.classList.remove("is-dragging");
            armed = false;
            setVisual("idle", 0, "pull down to refresh");
        }

        function onTouchStart(e) {
            if (refreshing || !e.touches || e.touches.length !== 1) return;
            // Allow interactive buttons/links inside the card to work cleanly unless dragged
            const touch = e.touches[0];
            // If user starts inside the scrollable heatmap and it's scrolled horizontally, still decide by direction
            if (settleTimer) {
                window.clearTimeout(settleTimer);
                settleTimer = null;
            }
            active = true;
            locked = "undecided";
            armed = false;
            startX = touch.clientX;
            startY = touch.clientY;
        }

        function onTouchMove(e) {
            if (!active || refreshing || !e.touches || e.touches.length !== 1) return;
            const touch = e.touches[0];
            const dx = touch.clientX - startX;
            const dy = touch.clientY - startY;

            if (locked === "undecided") {
                locked = evaluatePullDirection(dx, dy, 10);
                if (locked === "cancel") {
                    active = false;
                    return;
                }
                if (locked === "undecided") return;
                body.classList.add("is-dragging");
            }

            if (locked === "pull") {
                if (e.cancelable) e.preventDefault();
                const pull = computePullState(dy);
                const wasArmed = armed;
                armed = pull.armed;
                if (armed && !wasArmed && navigator.vibrate) {
                    try {
                        navigator.vibrate(12);
                    } catch {
                        // ignore unsupported haptic contexts
                    }
                }
                setVisual(
                    armed ? "armed" : "pulling",
                    pull.offsetPx,
                    armed ? "release to refresh" : "pull down to refresh"
                );
            }
        }

        async function onTouchEnd() {
            if (!active) return;
            active = false;
            body.classList.remove("is-dragging");

            if (locked !== "pull") {
                locked = "undecided";
                return;
            }
            locked = "undecided";

            if (!armed) {
                resetToIdle();
                return;
            }

            refreshing = true;
            setVisual("refreshing", PTR_HOLD_OFFSET_PX, "syncing @Thundercok…");
            try {
                await onRefresh();
                setVisual("done", PTR_HOLD_OFFSET_PX, "synced!");
            } catch {
                setVisual("done", PTR_HOLD_OFFSET_PX, "couldn't sync");
            } finally {
                settleTimer = window.setTimeout(() => {
                    refreshing = false;
                    resetToIdle();
                }, 480);
            }
        }

        cardEl.addEventListener("touchstart", onTouchStart, { passive: true });
        cardEl.addEventListener("touchmove", onTouchMove, { passive: false });
        cardEl.addEventListener("touchend", onTouchEnd, { passive: true });
        cardEl.addEventListener("touchcancel", () => {
            if (!refreshing) {
                active = false;
                locked = "undecided";
                resetToIdle();
            }
        }, { passive: true });
    }

    function initGitHubActivity() {
        const root = document.getElementById("gh-activity-root");
        const subtitleEl = document.getElementById("gh-subtitle");
        const refreshBtn = document.getElementById("gh-refresh-btn");
        const activityCard = document.getElementById("activity");

        if (!root) return;

        let inFlight = null;

        async function loadStats(forceRefresh = false) {
            if (inFlight) return inFlight;

            if (refreshBtn) {
                refreshBtn.disabled = true;
                refreshBtn.textContent = "syncing…";
            }
            if (root.dataset.state !== "loaded") {
                root.dataset.state = "loading";
            }

            inFlight = (async () => {
                try {
                    const url = forceRefresh ? "/api/github-stats?refresh=1" : "/api/github-stats";
                    const res = await fetch(url, { headers: { Accept: "application/json" } });
                    const payload = await res.json();
                    if (!res.ok || payload.error) {
                        throw new Error(payload.error || `HTTP ${res.status}`);
                    }
                    renderGitHubStats(root, subtitleEl, payload);
                } catch (err) {
                    renderGitHubError(
                        root,
                        err instanceof Error ? err.message : "couldn't load github stats.",
                        () => loadStats(true)
                    );
                } finally {
                    inFlight = null;
                    if (refreshBtn) {
                        refreshBtn.disabled = false;
                        refreshBtn.textContent = "refresh";
                    }
                }
            })();

            return inFlight;
        }

        if (refreshBtn) {
            refreshBtn.addEventListener("click", () => loadStats(true));
        }

        initPullToRefresh(activityCard, () => loadStats(true));
        loadStats(false);
    }

    function initScrollReveal() {
        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reducedMotion || typeof IntersectionObserver === "undefined") return;

        const targets = Array.from(
            document.querySelectorAll(".swirl-card:not(.hero-card):not(#activity), .project-tile:not(.project-tile-exp), .bio-row")
        );
        if (targets.length === 0) return;

        const vh = window.innerHeight || 900;
        const toObserve = [];

        targets.forEach((el) => {
            const rect = el.getBoundingClientRect();
            // Never hide content already visible in or above the initial viewport
            if (rect.top < vh * 0.96) return;

            let siblingIdx = 0;
            if (el.classList.contains("project-tile") || el.classList.contains("bio-row")) {
                const siblings = el.parentElement
                    ? Array.from(el.parentElement.querySelectorAll(`.${el.classList.contains("project-tile") ? "project-tile" : "bio-row"}`))
                    : [];
                siblingIdx = Math.max(0, siblings.indexOf(el)) % 4;
            }
            el.style.setProperty("--reveal-delay", `${siblingIdx * 45}ms`);
            el.classList.add("reveal-pending");
            toObserve.push(el);
        });

        if (toObserve.length === 0) return;

        const pendingSet = new Set(toObserve);

        const cleanupListeners = () => {
            window.removeEventListener("scroll", onViewportCheck);
            window.removeEventListener("resize", onViewportCheck);
            window.removeEventListener("hashchange", onViewportCheck);
        };

        const revealEl = (el) => {
            if (!pendingSet.has(el)) return;
            pendingSet.delete(el);
            el.classList.add("is-revealed");
            observer.unobserve(el);
            // Clean up reveal classes after transition so interactive transforms stay clean
            window.setTimeout(() => {
                el.classList.remove("reveal-pending", "is-revealed");
                el.style.removeProperty("--reveal-delay");
            }, 720);
            if (pendingSet.size === 0) {
                cleanupListeners();
            }
        };

        const observer = new IntersectionObserver(
            (entries) => {
                for (let i = 0; i < entries.length; i++) {
                    const entry = entries[i];
                    if (entry.isIntersecting || entry.boundingClientRect.top < (window.innerHeight || 900) + 140) {
                        revealEl(entry.target);
                    }
                }
            },
            {
                root: null,
                rootMargin: "140px 0px 180px 0px",
                threshold: 0.01,
            }
        );

        const onViewportCheck = () => {
            const viewH = window.innerHeight || 900;
            pendingSet.forEach((el) => {
                const rect = el.getBoundingClientRect();
                // Reveal anything inside OR already scrolled above the viewport
                if (rect.top < viewH + 180) {
                    revealEl(el);
                }
            });
        };

        toObserve.forEach((el) => observer.observe(el));
        window.addEventListener("scroll", onViewportCheck, { passive: true });
        window.addEventListener("resize", onViewportCheck, { passive: true });
        window.addEventListener("hashchange", onViewportCheck, { passive: true });
        window.requestAnimationFrame(onViewportCheck);
    }

    function initFluidControls() {
        const dock = document.getElementById("fluid-controls");
        const panel = document.getElementById("fluid-panel");
        const toggleBtn = document.getElementById("fluid-panel-toggle");
        const closeBtn = document.getElementById("fluid-panel-close");
        const presetBtns = Array.from(document.querySelectorAll("[data-fluid-preset]"));
        const speedRange = document.getElementById("fluid-speed-range");
        const speedVal = document.getElementById("fluid-speed-val");
        const splashBtn = document.getElementById("fluid-splash-btn");
        const clearBtn = document.getElementById("fluid-clear-btn");

        if (!dock || !panel || !toggleBtn) return;

        let panelOpen = false;

        function syncUiFromEngine() {
            const cfg =
                window.AmbientBackdrop && typeof window.AmbientBackdrop.getFluidConfig === "function"
                    ? window.AmbientBackdrop.getFluidConfig()
                    : { preset: "silk", mixSpeed: 1.0 };

            presetBtns.forEach((btn) => {
                const isActive = btn.getAttribute("data-fluid-preset") === cfg.preset;
                btn.classList.toggle("active", isActive);
                btn.setAttribute("aria-pressed", isActive ? "true" : "false");
            });

            if (speedRange) {
                speedRange.value = String(cfg.mixSpeed);
            }
            if (speedVal) {
                speedVal.textContent = `${Number(cfg.mixSpeed).toFixed(1)}×`;
            }
        }

        function setPanelOpen(nextOpen) {
            panelOpen = Boolean(nextOpen);
            toggleBtn.setAttribute("aria-expanded", panelOpen ? "true" : "false");
            toggleBtn.classList.toggle("is-active", panelOpen);
            if (panelOpen) {
                syncUiFromEngine();
                panel.hidden = false;
                window.requestAnimationFrame(() => {
                    panel.classList.add("is-open");
                });
            } else {
                panel.classList.remove("is-open");
                window.setTimeout(() => {
                    if (!panelOpen) panel.hidden = true;
                }, 200);
            }
        }

        toggleBtn.addEventListener("click", () => {
            setPanelOpen(!panelOpen);
        });

        if (closeBtn) {
            closeBtn.addEventListener("click", () => setPanelOpen(false));
        }

        document.addEventListener("pointerdown", (e) => {
            if (panelOpen && !dock.contains(e.target)) {
                setPanelOpen(false);
            }
        });

        window.addEventListener("keydown", (e) => {
            if (panelOpen && e.key === "Escape") {
                setPanelOpen(false);
                toggleBtn.focus();
            }
        });

        presetBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                const presetId = btn.getAttribute("data-fluid-preset") || "silk";
                if (window.AmbientBackdrop && typeof window.AmbientBackdrop.setPreset === "function") {
                    window.AmbientBackdrop.setPreset(presetId, true);
                    if (typeof window.AmbientBackdrop.splashNow === "function") {
                        window.AmbientBackdrop.splashNow();
                    }
                }
                syncUiFromEngine();
            });
        });

        if (speedRange) {
            const onSpeedChange = () => {
                const val = parseFloat(speedRange.value);
                if (window.AmbientBackdrop && typeof window.AmbientBackdrop.setMixSpeed === "function") {
                    const updated = window.AmbientBackdrop.setMixSpeed(val, true);
                    if (speedVal) speedVal.textContent = `${Number(updated.mixSpeed).toFixed(1)}×`;
                } else if (speedVal && Number.isFinite(val)) {
                    speedVal.textContent = `${val.toFixed(1)}×`;
                }
            };
            speedRange.addEventListener("input", onSpeedChange);
            speedRange.addEventListener("change", onSpeedChange);
        }

        if (splashBtn) {
            splashBtn.addEventListener("click", () => {
                if (window.AmbientBackdrop && typeof window.AmbientBackdrop.splashNow === "function") {
                    window.AmbientBackdrop.splashNow();
                }
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener("click", () => {
                if (window.AmbientBackdrop && typeof window.AmbientBackdrop.clearFluid === "function") {
                    window.AmbientBackdrop.clearFluid();
                }
            });
        }

        syncUiFromEngine();
    }

    function appendInlineMarkdown(parent, text) {
        const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
        let lastIdx = 0;
        let match;
        while ((match = pattern.exec(text)) !== null) {
            if (match.index > lastIdx) {
                parent.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
            }
            const token = match[0];
            if (token.startsWith("**") && token.endsWith("**")) {
                const strong = document.createElement("strong");
                strong.textContent = token.slice(2, -2);
                parent.appendChild(strong);
            } else if (token.startsWith("*") && token.endsWith("*")) {
                const em = document.createElement("em");
                em.textContent = token.slice(1, -1);
                parent.appendChild(em);
            } else if (token.startsWith("`") && token.endsWith("`")) {
                const code = document.createElement("code");
                code.textContent = token.slice(1, -1);
                parent.appendChild(code);
            }
            lastIdx = match.index + token.length;
        }
        if (lastIdx < text.length) {
            parent.appendChild(document.createTextNode(text.slice(lastIdx)));
        }
    }

    function renderMarkdownInto(container, markdown) {
        container.textContent = "";
        const blocks = parseMarkdownBlocks(markdown);
        blocks.forEach((block) => {
            if (block.type === "h2" || block.type === "h3") {
                const el = document.createElement(block.type);
                appendInlineMarkdown(el, block.text);
                container.appendChild(el);
            } else if (block.type === "quote") {
                const bq = document.createElement("blockquote");
                const p = document.createElement("p");
                appendInlineMarkdown(p, block.text);
                bq.appendChild(p);
                container.appendChild(bq);
            } else if (block.type === "code") {
                const pre = document.createElement("pre");
                const code = document.createElement("code");
                code.textContent = block.text;
                pre.appendChild(code);
                container.appendChild(pre);
            } else if (block.type === "list") {
                const ul = document.createElement("ul");
                block.items.forEach((item) => {
                    const li = document.createElement("li");
                    appendInlineMarkdown(li, item);
                    ul.appendChild(li);
                });
                container.appendChild(ul);
            } else if (block.type === "p") {
                const p = document.createElement("p");
                appendInlineMarkdown(p, block.text);
                container.appendChild(p);
            }
        });
    }

    function initBlog() {
        const listRoot = document.getElementById("blog-list-root");
        const subtitleEl = document.getElementById("blog-subtitle");
        const filterBtns = Array.from(document.querySelectorAll(".blog-filter-btn[data-blog-cat]"));
        const searchInput = document.getElementById("blog-search-input");
        const newPostBtn = document.getElementById("blog-new-btn");

        const readerModal = document.getElementById("blog-reader-modal");
        const readerScroll = document.getElementById("reader-scroll");
        const readerProgress = document.getElementById("reader-progress-fill");
        const readerMeta = document.getElementById("reader-meta");
        const readerTitle = document.getElementById("reader-title");
        const readerSummary = document.getElementById("reader-summary");
        const readerBody = document.getElementById("reader-body");
        const readerCloseBtn = document.getElementById("reader-close-btn");
        const readerCopyBtn = document.getElementById("reader-copy-btn");
        const readerDeleteBtn = document.getElementById("reader-delete-btn");
        const readerPrevBtn = document.getElementById("reader-prev-btn");
        const readerNextBtn = document.getElementById("reader-next-btn");

        const composerModal = document.getElementById("blog-composer-modal");
        const composerForm = document.getElementById("blog-composer-form");
        const composerCloseBtn = document.getElementById("composer-close-btn");
        const composerCancelBtn = document.getElementById("composer-cancel-btn");
        const composerSubmitBtn = document.getElementById("composer-submit-btn");
        const composerError = document.getElementById("composer-error");
        const composerTabs = Array.from(document.querySelectorAll(".composer-tab[data-composer-tab]"));
        const titleInput = document.getElementById("post-title-input");
        const catInput = document.getElementById("post-category-input");
        const summaryInput = document.getElementById("post-summary-input");
        const bodyInput = document.getElementById("post-body-input");
        const previewPane = document.getElementById("post-preview-pane");

        const paginationEl = document.getElementById("blog-pagination");
        const pageCountEl = document.getElementById("blog-page-count");
        const pageFillEl = document.getElementById("blog-page-fill");
        const loadMoreBtn = document.getElementById("blog-load-more-btn");
        const loadMoreLabel = document.getElementById("blog-load-more-label");
        const showLessBtn = document.getElementById("blog-show-less-btn");

        if (!listRoot) return;

        const INITIAL_DEFAULT_COUNT = 5;
        const INITIAL_FILTERED_COUNT = 4;
        const PAGE_STEP = 4;

        let allPosts = [];
        let activeCategory = "all";
        let searchQuery = "";
        let visibleCount = INITIAL_DEFAULT_COUNT;
        let lastRenderedCount = 0;
        let activeSlug = null;
        let readerOpen = false;
        let composerOpen = false;

        function getInitialPageSize() {
            return activeCategory === "all" && !searchQuery.trim()
                ? INITIAL_DEFAULT_COUNT
                : INITIAL_FILTERED_COUNT;
        }

        function resetPagination() {
            visibleCount = getInitialPageSize();
            lastRenderedCount = 0;
        }

        function buildMetaLine(post) {
            const parts = [
                post.category || "notes",
                formatIsoDate(post.date),
                `${post.readMinutes || 3} min read`,
            ].filter(Boolean);
            return parts.join(" · ");
        }

        function attachCardTilt(cardEl) {
            const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
            if (reducedMotion || !finePointer) return;

            cardEl.addEventListener("pointermove", (e) => {
                if (e.pointerType === "touch") return;
                const rect = cardEl.getBoundingClientRect();
                const tilt = computeCardTilt(e.clientX, e.clientY, rect, 4.5);
                cardEl.style.setProperty("--tilt-x", `${tilt.rotateX}deg`);
                cardEl.style.setProperty("--tilt-y", `${tilt.rotateY}deg`);
                cardEl.style.setProperty("--spot-x", `${tilt.spotX}%`);
                cardEl.style.setProperty("--spot-y", `${tilt.spotY}%`);
            }, { passive: true });

            cardEl.addEventListener("pointerleave", () => {
                cardEl.style.setProperty("--tilt-x", "0deg");
                cardEl.style.setProperty("--tilt-y", "0deg");
            }, { passive: true });
        }

        function renderPosts() {
            const filtered = filterBlogPosts(allPosts, activeCategory, searchQuery);
            listRoot.textContent = "";
            listRoot.dataset.state = "loaded";

            if (subtitleEl) {
                const count = allPosts.length;
                subtitleEl.textContent = `${count} essay${count === 1 ? "" : "s"} & lab notes · click any post to read`;
            }

            if (filtered.length === 0) {
                if (paginationEl) paginationEl.hidden = true;
                const empty = document.createElement("div");
                empty.className = "blog-empty";
                const msg = document.createElement("p");
                msg.textContent = "No essays match that filter yet.";
                const resetBtn = document.createElement("button");
                resetBtn.type = "button";
                resetBtn.className = "pill-btn pill-white";
                resetBtn.textContent = "show all essays";
                resetBtn.addEventListener("click", () => {
                    activeCategory = "all";
                    searchQuery = "";
                    if (searchInput) searchInput.value = "";
                    filterBtns.forEach((b) => {
                        const isAll = b.getAttribute("data-blog-cat") === "all";
                        b.classList.toggle("active", isAll);
                        b.setAttribute("aria-pressed", isAll ? "true" : "false");
                    });
                    resetPagination();
                    renderPosts();
                });
                empty.append(msg, resetBtn);
                listRoot.appendChild(empty);
                return;
            }

            const showFeatured = activeCategory === "all" && !searchQuery.trim() && filtered.length > 0;
            const page = paginateBlogPosts(filtered, visibleCount, PAGE_STEP);
            const grid = document.createElement("div");
            grid.className = "blog-grid";

            page.items.forEach((post, idx) => {
                const isLead = showFeatured && idx === 0;
                const card = document.createElement("article");
                card.className = isLead ? "blog-card blog-card-featured" : "blog-card";
                if (lastRenderedCount > 0 && idx >= lastRenderedCount) {
                    card.classList.add("is-newly-loaded");
                    card.style.setProperty("--reveal-delay", `${(idx - lastRenderedCount) * 45}ms`);
                }
                card.dataset.postSlug = post.slug;

                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "blog-card-trigger";
                btn.setAttribute("aria-label", `Read essay: ${post.title}`);

                const meta = document.createElement("div");
                meta.className = "blog-card-meta";
                meta.textContent = buildMetaLine(post);

                const heading = document.createElement("h3");
                heading.className = "blog-card-title";
                heading.textContent = post.title;

                const excerpt = document.createElement("p");
                excerpt.className = "blog-card-summary";
                excerpt.textContent = post.summary;

                const foot = document.createElement("div");
                foot.className = "blog-card-foot";
                const readCta = document.createElement("span");
                readCta.className = "blog-read-cta";
                readCta.textContent = isLead ? "read featured essay →" : "read essay →";
                foot.appendChild(readCta);

                btn.append(meta, heading, excerpt, foot);
                btn.addEventListener("click", () => openReader(post.slug));
                card.appendChild(btn);
                attachCardTilt(card);
                grid.appendChild(card);
            });

            listRoot.appendChild(grid);
            lastRenderedCount = page.shown;

            // Update responsive pagination / load-more bar
            const baseSize = getInitialPageSize();
            if (paginationEl) {
                const showBar = page.total > baseSize;
                paginationEl.hidden = !showBar;
                if (showBar) {
                    if (pageCountEl) {
                        pageCountEl.textContent = `showing ${page.shown} of ${page.total} essays`;
                    }
                    if (pageFillEl) {
                        pageFillEl.style.transform = `scaleX(${(page.progressPct / 100).toFixed(4)})`;
                    }
                    if (loadMoreBtn) {
                        loadMoreBtn.hidden = !page.hasMore;
                    }
                    if (loadMoreLabel && page.hasMore) {
                        loadMoreLabel.textContent = `load ${page.nextBatch} more essay${page.nextBatch === 1 ? "" : "s"}`;
                    }
                    if (showLessBtn) {
                        showLessBtn.hidden = page.shown <= baseSize;
                    }
                }
            }
        }

        function updateReaderProgress() {
            if (!readerScroll || !readerProgress) return;
            const maxScroll = Math.max(1, readerScroll.scrollHeight - readerScroll.clientHeight);
            const pct = Math.min(100, Math.max(0, (readerScroll.scrollTop / maxScroll) * 100));
            readerProgress.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
        }

        function openReader(slug, pushHash = true) {
            const idx = allPosts.findIndex((p) => p.slug === slug);
            if (idx === -1 || !readerModal) return;
            const post = allPosts[idx];
            activeSlug = post.slug;

            if (readerMeta) readerMeta.textContent = buildMetaLine(post);
            if (readerTitle) readerTitle.textContent = post.title;
            if (readerSummary) readerSummary.textContent = post.summary;
            if (readerBody) renderMarkdownInto(readerBody, post.body);

            if (readerDeleteBtn) {
                readerDeleteBtn.hidden = Boolean(post.builtin);
            }
            if (readerCopyBtn) {
                readerCopyBtn.textContent = "copy link";
            }

            const prevPost = idx > 0 ? allPosts[idx - 1] : null;
            const nextPost = idx < allPosts.length - 1 ? allPosts[idx + 1] : null;
            if (readerPrevBtn) {
                if (prevPost) {
                    readerPrevBtn.hidden = false;
                    readerPrevBtn.textContent = `← ${prevPost.title}`;
                    readerPrevBtn.onclick = () => openReader(prevPost.slug);
                } else {
                    readerPrevBtn.hidden = true;
                    readerPrevBtn.onclick = null;
                }
            }
            if (readerNextBtn) {
                if (nextPost) {
                    readerNextBtn.hidden = false;
                    readerNextBtn.textContent = `${nextPost.title} →`;
                    readerNextBtn.onclick = () => openReader(nextPost.slug);
                } else {
                    readerNextBtn.hidden = true;
                    readerNextBtn.onclick = null;
                }
            }

            readerOpen = true;
            readerModal.hidden = false;
            document.body.classList.add("has-modal-open");
            if (readerScroll) readerScroll.scrollTop = 0;
            updateReaderProgress();

            window.requestAnimationFrame(() => {
                readerModal.classList.add("is-open");
            });

            if (pushHash) {
                try {
                    window.history.replaceState(null, "", `#post/${encodeURIComponent(post.slug)}`);
                } catch {
                    // ignore history errors in sandboxed frames
                }
            }
        }

        function closeReader() {
            if (!readerOpen || !readerModal) return;
            readerOpen = false;
            activeSlug = null;
            readerModal.classList.remove("is-open");
            document.body.classList.remove("has-modal-open");
            window.setTimeout(() => {
                if (!readerOpen) readerModal.hidden = true;
            }, 220);
            if (window.location.hash.startsWith("#post/")) {
                try {
                    window.history.replaceState(null, "", "#writing");
                } catch {
                    // ignore
                }
            }
        }

        function setComposerTab(tab) {
            const isPreview = tab === "preview";
            composerTabs.forEach((btn) => {
                const active = btn.getAttribute("data-composer-tab") === tab;
                btn.classList.toggle("active", active);
                btn.setAttribute("aria-selected", active ? "true" : "false");
            });
            if (bodyInput) bodyInput.hidden = isPreview;
            if (previewPane) {
                previewPane.hidden = !isPreview;
                if (isPreview) {
                    const draft = bodyInput ? bodyInput.value.trim() : "";
                    if (draft) {
                        renderMarkdownInto(previewPane, draft);
                    } else {
                        previewPane.textContent = "Start writing to preview your essay here.";
                    }
                }
            }
        }

        function openComposer() {
            if (!composerModal) return;
            composerOpen = true;
            if (composerError) composerError.textContent = "";
            setComposerTab("write");
            composerModal.hidden = false;
            document.body.classList.add("has-modal-open");
            window.requestAnimationFrame(() => {
                composerModal.classList.add("is-open");
                if (titleInput) titleInput.focus();
            });
        }

        function closeComposer() {
            if (!composerOpen || !composerModal) return;
            composerOpen = false;
            composerModal.classList.remove("is-open");
            document.body.classList.remove("has-modal-open");
            window.setTimeout(() => {
                if (!composerOpen) composerModal.hidden = true;
            }, 220);
        }

        if (readerScroll) {
            readerScroll.addEventListener("scroll", updateReaderProgress, { passive: true });
        }
        if (readerCloseBtn) {
            readerCloseBtn.addEventListener("click", closeReader);
        }
        if (readerModal) {
            readerModal.addEventListener("click", (e) => {
                if (e.target === readerModal) closeReader();
            });
        }
        if (readerCopyBtn) {
            readerCopyBtn.addEventListener("click", () => {
                if (!activeSlug) return;
                const url = `${window.location.origin}${window.location.pathname}#post/${encodeURIComponent(activeSlug)}`;
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(url).then(() => {
                        readerCopyBtn.textContent = "copied!";
                        window.setTimeout(() => {
                            readerCopyBtn.textContent = "copy link";
                        }, 1500);
                    }).catch(() => {});
                }
            });
        }
        if (readerDeleteBtn) {
            readerDeleteBtn.addEventListener("click", async () => {
                if (!activeSlug) return;
                const slugToDelete = activeSlug;
                readerDeleteBtn.disabled = true;
                try {
                    const res = await fetch(`/api/posts/${encodeURIComponent(slugToDelete)}`, {
                        method: "DELETE",
                    });
                    if (res.ok) {
                        allPosts = allPosts.filter((p) => p.slug !== slugToDelete);
                        closeReader();
                        renderPosts();
                    }
                } finally {
                    readerDeleteBtn.disabled = false;
                }
            });
        }

        if (newPostBtn) {
            newPostBtn.addEventListener("click", openComposer);
        }
        if (composerCloseBtn) {
            composerCloseBtn.addEventListener("click", closeComposer);
        }
        if (composerCancelBtn) {
            composerCancelBtn.addEventListener("click", closeComposer);
        }
        if (composerModal) {
            composerModal.addEventListener("click", (e) => {
                if (e.target === composerModal) closeComposer();
            });
        }
        composerTabs.forEach((btn) => {
            btn.addEventListener("click", () => {
                setComposerTab(btn.getAttribute("data-composer-tab") || "write");
            });
        });

        if (composerForm) {
            composerForm.addEventListener("submit", async (e) => {
                e.preventDefault();
                if (composerError) composerError.textContent = "";
                const payload = {
                    title: titleInput ? titleInput.value.trim() : "",
                    category: catInput ? catInput.value : "notes",
                    summary: summaryInput ? summaryInput.value.trim() : "",
                    body: bodyInput ? bodyInput.value.trim() : "",
                };
                if (payload.title.length < 3) {
                    if (composerError) composerError.textContent = "Give your essay a title (at least 3 characters).";
                    return;
                }
                if (payload.body.length < 15) {
                    if (composerError) composerError.textContent = "Write a little more body text before publishing.";
                    return;
                }

                if (composerSubmitBtn) {
                    composerSubmitBtn.disabled = true;
                    composerSubmitBtn.textContent = "publishing…";
                }
                try {
                    const res = await fetch("/api/posts", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Accept: "application/json" },
                        body: JSON.stringify(payload),
                    });
                    const data = await res.json();
                    if (!res.ok || data.error) {
                        throw new Error(data.error || `HTTP ${res.status}`);
                    }
                    allPosts = [data.post, ...allPosts];
                    if (composerForm) composerForm.reset();
                    closeComposer();
                    activeCategory = "all";
                    searchQuery = "";
                    if (searchInput) searchInput.value = "";
                    filterBtns.forEach((b) => {
                        const isAll = b.getAttribute("data-blog-cat") === "all";
                        b.classList.toggle("active", isAll);
                        b.setAttribute("aria-pressed", isAll ? "true" : "false");
                    });
                    renderPosts();
                    openReader(data.post.slug);
                } catch (err) {
                    if (composerError) {
                        composerError.textContent = err instanceof Error ? err.message : "Could not publish post.";
                    }
                } finally {
                    if (composerSubmitBtn) {
                        composerSubmitBtn.disabled = false;
                        composerSubmitBtn.textContent = "publish post";
                    }
                }
            });
        }

        if (loadMoreBtn) {
            loadMoreBtn.addEventListener("click", () => {
                visibleCount += PAGE_STEP;
                renderPosts();
            });
        }

        if (showLessBtn) {
            showLessBtn.addEventListener("click", () => {
                resetPagination();
                renderPosts();
                const writingSec = document.getElementById("writing");
                if (writingSec) {
                    writingSec.scrollIntoView({ behavior: "smooth", block: "start" });
                }
            });
        }

        filterBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                activeCategory = btn.getAttribute("data-blog-cat") || "all";
                filterBtns.forEach((b) => {
                    const isActive = b === btn;
                    b.classList.toggle("active", isActive);
                    b.setAttribute("aria-pressed", isActive ? "true" : "false");
                });
                resetPagination();
                renderPosts();
            });
        });

        if (searchInput) {
            searchInput.addEventListener("input", () => {
                searchQuery = searchInput.value || "";
                resetPagination();
                renderPosts();
            });
        }

        window.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                if (readerOpen) closeReader();
                if (composerOpen) closeComposer();
            }
        });

        window.BlogApp = {
            getPosts: () => allPosts.slice(),
            openPost: (slug) => openReader(slug),
        };

        async function loadPosts() {
            try {
                let posts;
                try {
                    const res = await fetch("/api/posts", { headers: { Accept: "application/json" } });
                    const data = await res.json();
                    if (!res.ok || !Array.isArray(data.posts)) {
                        throw new Error("Could not load essays.");
                    }
                    posts = data.posts;
                } catch {
                    // Static hosts (GitHub Pages) have no API: read the committed snapshot, read-only.
                    const res = await fetch("data/posts.json", { headers: { Accept: "application/json" } });
                    const list = res.ok ? await res.json() : null;
                    if (!Array.isArray(list)) {
                        throw new Error("Could not load essays.");
                    }
                    posts = list;
                    if (newPostBtn) newPostBtn.hidden = true;
                }
                allPosts = posts;
                resetPagination();
                renderPosts();

                // Honor deep link hash (#post/<slug>)
                if (window.location.hash.startsWith("#post/")) {
                    const slug = decodeURIComponent(window.location.hash.slice(6));
                    if (allPosts.some((p) => p.slug === slug)) {
                        openReader(slug, false);
                    }
                }
            } catch (err) {
                listRoot.dataset.state = "error";
                listRoot.textContent = err instanceof Error ? err.message : "Unable to load essays right now.";
            }
        }

        loadPosts();
    }

    function boot() {
        initLookRail();
        initFluidControls();
        initKineticHero();
        initFocusTiles();
        initBlog();
        initProjectsSeeMore();
        initMagneticTiles();
        initScrollSpy();
        initScrollReveal();
        initGitHubActivity();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();
