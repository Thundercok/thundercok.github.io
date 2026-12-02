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
            btn.addEventListener("click", () => {
                applyLook(btn.getAttribute("data-look-set") || "purpl", true);
            });
        });
    }

    function initFocusTiles() {
        const tiles = Array.from(document.querySelectorAll(".choice-tile[data-focus]"));
        const noteEl = document.getElementById("focus-note");
        const badgeEl = document.getElementById("focus-badge");
        if (tiles.length === 0 || !noteEl) return;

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
            });
        });
    }

    function initScrollSpy() {
        const sections = Array.from(document.querySelectorAll("section[id]"));
        const navLinks = Array.from(document.querySelectorAll(".nav-link[data-section]"));

        if (sections.length === 0 || navLinks.length === 0) return;

        function setActive(id) {
            navLinks.forEach((link) => {
                link.classList.toggle("active", link.getAttribute("data-section") === id);
            });
        }

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
                if (visible.length > 0) {
                    setActive(visible[0].target.id);
                }
            },
            {
                root: null,
                rootMargin: "-15% 0px -65% 0px",
                threshold: 0,
            }
        );

        sections.forEach((sec) => observer.observe(sec));
    }

    let revealObserver = null;

    function createRevealObserver() {
        if (revealObserver) return revealObserver;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reducedMotion || typeof IntersectionObserver === "undefined") {
            return null;
        }

        revealObserver = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const el = entry.target;
                    el.classList.add("is-visible");
                    el.dataset.reveal = "visible";
                    obs.unobserve(el);
                    window.setTimeout(() => {
                        el.style.removeProperty("--reveal-delay");
                    }, 950);
                });
            },
            {
                root: null,
                rootMargin: "0px 0px -8% 0px",
                threshold: 0.08,
            }
        );
        return revealObserver;
    }

    function registerRevealElements(elements, staggerMs = 60, maxStagger = 320) {
        const obs = createRevealObserver();
        const viewportH = window.innerHeight || 900;

        elements.forEach((el, idx) => {
            if (!el || el.dataset.reveal === "visible") return;

            if (!obs) {
                el.dataset.reveal = "visible";
                return;
            }

            const rect = el.getBoundingClientRect();
            const alreadyInView = rect.top < viewportH * 0.92 && rect.bottom > 0;

            el.style.setProperty("--reveal-delay", `${Math.min(idx * staggerMs, maxStagger)}ms`);
            el.classList.add("reveal-ready");

            if (alreadyInView) {
                el.dataset.reveal = "visible";
                window.requestAnimationFrame(() => {
                    el.classList.add("is-visible");
                });
            } else {
                el.dataset.reveal = "pending";
                obs.observe(el);
            }
        });
    }

    function initScrollReveal() {
        const cards = Array.from(document.querySelectorAll(".swirl-card:not(.hero-card)"));
        const projectTiles = Array.from(document.querySelectorAll(".project-tile"));
        const lilItems = Array.from(document.querySelectorAll(".lil-list li"));
        const bioRows = Array.from(document.querySelectorAll(".bio-row"));

        registerRevealElements(cards, 40, 120);
        registerRevealElements(projectTiles, 65, 325);
        registerRevealElements(lilItems, 45, 180);
        registerRevealElements(bioRows, 55, 220);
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
                cell.setAttribute("aria-label", label);
                cell.title = label;

                const showDay = () => {
                    inspector.textContent = label;
                };

                cell.addEventListener("mouseenter", showDay);
                cell.addEventListener("focus", showDay);
                cell.addEventListener("click", () => {
                    if (selectedCell) selectedCell.classList.remove("selected");
                    selectedCell = cell;
                    cell.classList.add("selected");
                    showDay();
                });

                weekCol.appendChild(cell);
            });

            grid.appendChild(weekCol);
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

        // Apply subtle staggered scroll reveal to freshly rendered GitHub stat tiles & heatmap
        const dynamicRevealTargets = [
            ...Array.from(root.querySelectorAll(".gh-metric")),
            root.querySelector(".gh-calendar-block"),
        ].filter(Boolean);
        registerRevealElements(dynamicRevealTargets, 55, 220);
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

    function initGitHubActivity() {
        const root = document.getElementById("gh-activity-root");
        const subtitleEl = document.getElementById("gh-subtitle");
        const refreshBtn = document.getElementById("gh-refresh-btn");

        if (!root) return;

        async function loadStats(forceRefresh = false) {
            if (refreshBtn) {
                refreshBtn.disabled = true;
                refreshBtn.textContent = "syncing…";
            }
            if (root.dataset.state !== "loaded") {
                root.dataset.state = "loading";
            }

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
                if (refreshBtn) {
                    refreshBtn.disabled = false;
                    refreshBtn.textContent = "refresh";
                }
            }
        }

        if (refreshBtn) {
            refreshBtn.addEventListener("click", () => loadStats(true));
        }

        loadStats(false);
    }

    function boot() {
        initLookRail();
        initFocusTiles();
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
