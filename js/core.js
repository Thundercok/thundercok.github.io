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
        routing: {
            badge: "routing",
            text: "developing learning-guided optimization methods, with DDQN + ALNS + MILP for vehicle routing.",
        },
        "ml-evals": {
            badge: "ml evals",
            text: "studying whether language models causally use their written reasoning steps, using controlled interventions and fine-tuning experiments.",
        },
        local: {
            badge: "local apps",
            text: "building adaptive, reliable local-first systems with on-device models, evidence checks, and deterministic controls.",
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

    function initFocusTiles() {
        const tiles = Array.from(document.querySelectorAll(".choice-tile[data-focus]"));
        const noteEl = document.getElementById("focus-note");
        const badgeEl = document.getElementById("focus-badge");
        if (tiles.length === 0 || !noteEl) return;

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
                noteEl.textContent = entry.text;
                if (badgeEl) badgeEl.textContent = entry.badge;
                replayAnim(tile, "is-tile-bounce");
                replayAnim(noteEl, "is-focus-pop");
                replayAnim(badgeEl, "is-focus-pop");
            });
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
            let active = false;

            invalidateRects.push(() => {
                cachedRect = null;
            });

            function captureRestingRect() {
                const r = tile.getBoundingClientRect();
                // Compensate for any in-flight magnetic offset so re-entry never drifts the resting box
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

                if (Math.abs(dx) < 0.04 && Math.abs(dy) < 0.04) {
                    currentX = targetX;
                    currentY = targetY;
                } else {
                    currentX += dx * 0.24;
                    currentY += dy * 0.24;
                    rafId = window.requestAnimationFrame(step);
                }

                tile.style.setProperty("--mag-x", `${currentX.toFixed(2)}px`);
                tile.style.setProperty("--mag-y", `${currentY.toFixed(2)}px`);
            }

            function updateTarget(clientX, clientY) {
                if (!cachedRect) captureRestingRect();
                const offset = computeMagneticOffset(clientX, clientY, cachedRect);
                targetX = offset.x;
                targetY = offset.y;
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
                if (rafId !== null) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
                tile.classList.remove("is-magnetic");
                tile.classList.add("is-settling");
                tile.style.setProperty("--mag-x", "0px");
                tile.style.setProperty("--mag-y", "0px");

                if (settleTimer !== null) {
                    window.clearTimeout(settleTimer);
                }
                settleTimer = window.setTimeout(clearSettling, 340);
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

    function createMetricNode(label, value, sub) {
        const box = document.createElement("div");
        box.className = "gh-metric";

        const lbl = document.createElement("span");
        lbl.className = "gh-metric-label";
        lbl.textContent = label;

        const val = document.createElement("span");
        val.className = "gh-sticker-val";
        val.textContent = value;

        const subEl = document.createElement("span");
        subEl.className = "gh-metric-sub";
        subEl.textContent = sub;

        box.append(lbl, val, subEl);
        return box;
    }

    function renderGitHubStats(root, subtitleEl, data) {
        const { contributions, repositories, fetchedAt, username } = data;
        root.textContent = "";
        root.dataset.state = "loaded";

        if (subtitleEl && fetchedAt) {
            const updatedTime = new Date(fetchedAt).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
            });
            const rangeText = contributions.dateRange
                ? `${formatShortMonthDay(contributions.dateRange.start)} – ${formatIsoDate(contributions.dateRange.end)}`
                : "past year";
            subtitleEl.textContent = `@${username} · ${rangeText} · synced ${updatedTime}`;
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
                "this year",
                contributions.total.toLocaleString("en-US"),
                `${contributions.activeDays} active days`
            ),
            createMetricNode(
                "last 30d",
                contributions.last30Days.toLocaleString("en-US"),
                peakSub
            ),
            createMetricNode(
                "streak",
                `${contributions.currentStreak}d`,
                `best ${contributions.longestStreak}d`
            ),
            createMetricNode(
                "repos",
                String(repositories.publicRepos),
                repoSub
            )
        );
        root.appendChild(metricsGrid);

        // Stagger freshly rendered GitHub stat tiles cleanly into view
        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!reducedMotion) {
            Array.from(metricsGrid.children).forEach((el, idx) => {
                el.style.setProperty("--reveal-delay", `${idx * 55}ms`);
                el.classList.add("reveal-pending");
                window.requestAnimationFrame(() => {
                    window.requestAnimationFrame(() => {
                        el.classList.add("is-revealed");
                    });
                });
            });
        }

        // 2. Contribution Heatmap
        const calBlock = document.createElement("div");
        calBlock.className = "gh-calendar-block";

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
        grid.setAttribute("aria-label", "GitHub daily contributions over the past year");

        const inspector = document.createElement("span");
        inspector.className = "gh-inspector";
        inspector.setAttribute("aria-live", "polite");
        const defaultInspectorText = contributions.busiestDay
            ? `busiest: ${formatContributionLabel(contributions.busiestDay)}`
            : "click any square to inspect";
        inspector.textContent = defaultInspectorText;

        let selectedCell = null;

        contributions.weeks.forEach((week) => {
            const mLbl = document.createElement("span");
            mLbl.className = "gh-month-lbl";
            mLbl.textContent = week.monthLabel || "";
            monthsRow.appendChild(mLbl);

            const weekCol = document.createElement("div");
            weekCol.className = "gh-week";

            week.days.forEach((day) => {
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
                cell.dataset.count = String(day.count);
                const label = formatContributionLabel(day);
                cell.dataset.label = label;
                cell.setAttribute("aria-label", label);
                cell.title = label;

                weekCol.appendChild(cell);
            });

            grid.appendChild(weekCol);
        });

        const inspectCell = (target) => {
            const cell = target && target.closest ? target.closest(".gh-cell") : null;
            if (cell && cell.dataset.label) {
                inspector.textContent = cell.dataset.label;
            }
            return cell;
        };

        grid.addEventListener("mouseover", (e) => inspectCell(e.target));
        grid.addEventListener("focusin", (e) => inspectCell(e.target));
        grid.addEventListener("click", (e) => {
            const cell = inspectCell(e.target);
            if (!cell) return;
            if (selectedCell) selectedCell.classList.remove("selected");
            selectedCell = cell;
            cell.classList.add("selected");
        });

        grid.addEventListener("mouseleave", () => {
            if (!selectedCell) {
                inspector.textContent = defaultInspectorText;
            }
        });

        calFrame.append(monthsSpacer, monthsRow, weekdaysCol, grid);
        calScroll.appendChild(calFrame);
        calBlock.appendChild(calScroll);

        // Calendar Footer: Inspector + Legend
        const calFooter = document.createElement("div");
        calFooter.className = "gh-calendar-footer";

        const legend = document.createElement("span");
        legend.className = "gh-legend";
        legend.setAttribute("aria-hidden", "true");

        const lessLbl = document.createElement("span");
        lessLbl.textContent = "less";
        legend.appendChild(lessLbl);

        for (let lv = 0; lv <= 4; lv++) {
            const swatch = document.createElement("span");
            swatch.className = "gh-legend-swatch";
            swatch.dataset.level = String(lv);
            legend.appendChild(swatch);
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
            document.querySelectorAll(".swirl-card:not(.hero-card), .project-tile, .bio-row")
        );
        if (targets.length === 0) return;

        const vh = window.innerHeight || 900;
        const toObserve = [];

        targets.forEach((el) => {
            const rect = el.getBoundingClientRect();
            // Never hide content already visible in the initial viewport
            if (rect.top < vh * 0.94) return;

            let siblingIdx = 0;
            if (el.classList.contains("project-tile") || el.classList.contains("bio-row")) {
                const siblings = el.parentElement
                    ? Array.from(el.parentElement.querySelectorAll(`.${el.classList.contains("project-tile") ? "project-tile" : "bio-row"}`))
                    : [];
                siblingIdx = Math.max(0, siblings.indexOf(el)) % 4;
            }
            el.style.setProperty("--reveal-delay", `${siblingIdx * 55}ms`);
            el.classList.add("reveal-pending");
            toObserve.push(el);
        });

        if (toObserve.length === 0) return;

        const observer = new IntersectionObserver(
            (entries) => {
                for (let i = 0; i < entries.length; i++) {
                    const entry = entries[i];
                    if (!entry.isIntersecting) continue;
                    const el = entry.target;
                    el.classList.add("is-revealed");
                    observer.unobserve(el);
                    // Clean up reveal classes after transition so magnetic tile transforms have full priority
                    window.setTimeout(() => {
                        el.classList.remove("reveal-pending", "is-revealed");
                        el.style.removeProperty("--reveal-delay");
                    }, 900);
                }
            },
            {
                root: null,
                rootMargin: "0px 0px -36px 0px",
                threshold: 0.06,
            }
        );

        toObserve.forEach((el) => observer.observe(el));
    }

    function boot() {
        initLookRail();
        initFocusTiles();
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
