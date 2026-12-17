// Huy Huỳnh — CS Black Magic Lab (VRPTW ALNS · I Ching Z2^6 · RBJ Fixed-Point EQ) & Fuzzy ⌘K Palette
(() => {
    "use strict";

    // =========================================================================
    // 1. PURE CS ALGORITHMS (UNIT-TESTED & EXPORTED FOR NODE)
    // =========================================================================

    function fuzzyScore(query, target) {
        const q = String(query || "").trim().toLowerCase();
        const t = String(target || "");
        const tl = t.toLowerCase();
        if (!q) return { score: 1, indices: [] };

        // Strongly reward exact contiguous substring matches (e.g. "smol" -> "SmolLM2")
        const exactIdx = tl.indexOf(q);
        if (exactIdx !== -1) {
            const indices = [];
            for (let i = 0; i < q.length; i += 1) indices.push(exactIdx + i);
            const prev = exactIdx > 0 ? t[exactIdx - 1] : " ";
            const isBoundary = exactIdx === 0 || /[\s\-_/.·:]/.test(prev);
            const score = 120 + q.length * 14 + (isBoundary ? 24 : 0) - exactIdx * 0.2;
            return { score: Math.round(score * 100) / 100, indices };
        }

        let qi = 0;
        let score = 0;
        let run = 0;
        const indices = [];

        for (let ti = 0; ti < tl.length && qi < q.length; ti += 1) {
            if (tl[ti] === q[qi]) {
                indices.push(ti);
                const prev = ti > 0 ? t[ti - 1] : " ";
                const isBoundary = ti === 0 || /[\s\-_/.·:]/.test(prev);
                score += 10 + (isBoundary ? 14 : 0) + run * 6;
                run += 1;
                qi += 1;
            } else {
                run = 0;
            }
        }
        if (qi < q.length) return null;
        // Prefer tighter, earlier matches
        const span = indices.length > 1 ? indices[indices.length - 1] - indices[0] : 0;
        score -= Math.min(20, span * 0.35) + indices[0] * 0.25;
        return { score: Math.round(score * 100) / 100, indices };
    }

    // I Ching Z2^6 Boolean Lattice (bit 0 = bottom line 1, bit 5 = top line 6)
    const TRIGRAMS = [
        { bits: 0b000, sym: "☷", name: "Khôn · Earth", elem: "Earth" },
        { bits: 0b001, sym: "☳", name: "Chấn · Thunder", elem: "Wood" },
        { bits: 0b010, sym: "☵", name: "Khảm · Water", elem: "Water" },
        { bits: 0b011, sym: "☱", name: "Đoài · Lake", elem: "Metal" },
        { bits: 0b100, sym: "☶", name: "Cấn · Mountain", elem: "Earth" },
        { bits: 0b101, sym: "☲", name: "Ly · Fire", elem: "Fire" },
        { bits: 0b110, sym: "☴", name: "Tốn · Wind", elem: "Wood" },
        { bits: 0b111, sym: "☰", name: "Càn · Heaven", elem: "Metal" },
    ];

    // King Wen sequence mapped by 6-bit integer (b0=line1 ... b5=line6)
    const KING_WEN_NUMBER = [
        2, 24, 7, 19, 15, 36, 46, 11,
        16, 51, 40, 54, 62, 55, 32, 34,
        8, 3, 29, 60, 39, 63, 48, 5,
        45, 17, 47, 58, 31, 49, 28, 43,
        23, 27, 4, 41, 52, 22, 18, 26,
        35, 21, 64, 38, 56, 30, 50, 14,
        20, 42, 59, 61, 53, 37, 57, 9,
        12, 25, 6, 10, 33, 13, 44, 1,
    ];

    function computeNuclearHexagram(state6) {
        const s = state6 & 0x3f;
        const b1 = (s >> 1) & 1;
        const b2 = (s >> 2) & 1;
        const b3 = (s >> 3) & 1;
        const b4 = (s >> 4) & 1;
        // Nuclear hexagram (Hỗ Quái): lower = (b1,b2,b3), upper = (b2,b3,b4)
        return (b1 << 0) | (b2 << 1) | (b3 << 2) | (b2 << 3) | (b3 << 4) | (b4 << 5);
    }

    function hammingDistance6(a, b) {
        let x = (a ^ b) & 0x3f;
        let d = 0;
        while (x) {
            d += x & 1;
            x >>= 1;
        }
        return d;
    }

    function computeHexagramTransition(state6, mask6) {
        const primary = state6 & 0x3f;
        const mask = mask6 & 0x3f;
        const transformed = (primary ^ mask) & 0x3f;
        const nuclear = computeNuclearHexagram(primary);
        const describe = (bits) => ({
            bits,
            binary: `0b${bits.toString(2).padStart(6, "0")}`,
            kingWen: KING_WEN_NUMBER[bits] || 1,
            lower: TRIGRAMS[bits & 0x7],
            upper: TRIGRAMS[(bits >> 3) & 0x7],
            glyph: String.fromCodePoint(0x4dc0 + ((KING_WEN_NUMBER[bits] || 1) - 1)),
        });
        return {
            primary: describe(primary),
            nuclear: describe(nuclear),
            transformed: describe(transformed),
            mask,
            hamming: hammingDistance6(primary, transformed),
        };
    }

    // RBJ Cookbook Biquads & Fixed-Point Q28/Q30 Quantization (matching tempotec-v1-multitool/player/src/eq.c)
    function computeRbjBiquad(type, freqHz, gainDb, qVal, sampleRate = 48000) {
        const fs = Math.max(8000, Number(sampleRate) || 48000);
        const f0 = Math.min(fs * 0.46, Math.max(20, Number(freqHz) || 1000));
        const db = Math.min(12, Math.max(-12, Number(gainDb) || 0));
        const Q = Math.min(6, Math.max(0.3, Number(qVal) || 0.707));

        if (Math.abs(db) < 1e-6) {
            return { b0: 1, b1: 0, b2: 0, a1: 0, a2: 0, bypass: true };
        }

        const A = Math.pow(10, db / 40);
        const w0 = (2 * Math.PI * f0) / fs;
        const cosW = Math.cos(w0);
        const sinW = Math.sin(w0);
        const alpha = sinW / (2 * Q);

        let b0 = 1;
        let b1 = 0;
        let b2 = 0;
        let a0 = 1;
        let a1 = 0;
        let a2 = 0;

        if (type === "lowshelf") {
            const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
            b0 = A * ((A + 1) - (A - 1) * cosW + twoSqrtAAlpha);
            b1 = 2 * A * ((A - 1) - (A + 1) * cosW);
            b2 = A * ((A + 1) - (A - 1) * cosW - twoSqrtAAlpha);
            a0 = (A + 1) + (A - 1) * cosW + twoSqrtAAlpha;
            a1 = -2 * ((A - 1) + (A + 1) * cosW);
            a2 = (A + 1) + (A - 1) * cosW - twoSqrtAAlpha;
        } else if (type === "highshelf") {
            const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
            b0 = A * ((A + 1) + (A - 1) * cosW + twoSqrtAAlpha);
            b1 = -2 * A * ((A - 1) + (A + 1) * cosW);
            b2 = A * ((A + 1) + (A - 1) * cosW - twoSqrtAAlpha);
            a0 = (A + 1) - (A - 1) * cosW + twoSqrtAAlpha;
            a1 = 2 * ((A - 1) - (A + 1) * cosW);
            a2 = (A + 1) - (A - 1) * cosW - twoSqrtAAlpha;
        } else {
            // peaking EQ
            b0 = 1 + alpha * A;
            b1 = -2 * cosW;
            b2 = 1 - alpha * A;
            a0 = 1 + alpha / A;
            a1 = -2 * cosW;
            a2 = 1 - alpha / A;
        }

        return {
            b0: b0 / a0,
            b1: b1 / a0,
            b2: b2 / a0,
            a1: a1 / a0,
            a2: a2 / a0,
            bypass: false,
        };
    }

    function evalBiquadDb(coeffs, freqHz, sampleRate = 48000) {
        if (!coeffs || coeffs.bypass) return 0;
        const w = (2 * Math.PI * freqHz) / sampleRate;
        const c1 = Math.cos(w);
        const s1 = Math.sin(w);
        const c2 = Math.cos(2 * w);
        const s2 = Math.sin(2 * w);

        const numRe = coeffs.b0 + coeffs.b1 * c1 + coeffs.b2 * c2;
        const numIm = -coeffs.b1 * s1 - coeffs.b2 * s2;
        const denRe = 1 + coeffs.a1 * c1 + coeffs.a2 * c2;
        const denIm = -coeffs.a1 * s1 - coeffs.a2 * s2;

        const mag2 = (numRe * numRe + numIm * numIm) / Math.max(1e-18, denRe * denRe + denIm * denIm);
        return 10 * Math.log10(Math.max(1e-18, mag2));
    }

    function toFixedPointQ(coeffs) {
        const Q28 = 268435456; // 2^28
        const Q30 = 1073741824; // 2^30
        return {
            b0_q28: Math.round((coeffs.b0 || 0) * Q28),
            b1_q30: Math.round((coeffs.b1 || 0) * Q30),
            b2_q30: Math.round((coeffs.b2 || 0) * Q30),
            a1_q30: Math.round((coeffs.a1 || 0) * Q30),
            a2_q30: Math.round((coeffs.a2 || 0) * Q30),
        };
    }

    // VRPTW O(1)-style route feasibility & ALNS ruin-and-recreate helper
    function dist2D(a, b) {
        return Math.hypot(a.x - b.x, a.y - b.y);
    }

    function evaluateVrptwRoute(routeIds, nodeMap, depot, capacity = 12) {
        let load = 0;
        let time = 0;
        let dist = 0;
        let prev = depot;

        for (let i = 0; i < routeIds.length; i += 1) {
            const cust = nodeMap.get(routeIds[i]);
            if (!cust) return { feasible: false, dist: Infinity, load };
            load += cust.demand;
            if (load > capacity) return { feasible: false, dist: Infinity, load };
            const travel = dist2D(prev, cust);
            dist += travel;
            const arrival = Math.max(cust.ready, time + travel);
            if (arrival > cust.due) return { feasible: false, dist: Infinity, load };
            time = arrival + cust.service;
            prev = cust;
        }

        const back = dist2D(prev, depot);
        dist += back;
        if (time + back > depot.due) return { feasible: false, dist: Infinity, load };
        return { feasible: true, dist, load };
    }

    function scoreVrptwSolution(routes, nodeMap, depot, capacity = 12) {
        let totalDist = 0;
        let feasible = true;
        const nonEmpty = routes.filter((r) => r.length > 0);
        for (const r of nonEmpty) {
            const ev = evaluateVrptwRoute(r, nodeMap, depot, capacity);
            if (!ev.feasible) {
                feasible = false;
                return { feasible: false, vehicles: nonEmpty.length, dist: Infinity };
            }
            totalDist += ev.dist;
        }
        return { feasible, vehicles: nonEmpty.length, dist: totalDist };
    }

    function runVrptwRuinAndRepair(routes, nodes, depot, capacity = 12, rng = Math.random) {
        const nodeMap = new Map(nodes.map((n) => [n.id, n]));
        const working = routes.map((r) => r.slice()).filter((r) => r.length > 0);
        const allIds = working.flat();
        if (allIds.length < 3) return working;

        // Shaw-inspired spatial + random ruin (remove ~25% of customers)
        const removeCount = Math.max(2, Math.min(7, Math.floor(allIds.length * 0.28)));
        const seedId = allIds[Math.floor(rng() * allIds.length)];
        const seedNode = nodeMap.get(seedId);
        const sortedByNear = allIds
            .slice()
            .sort((a, b) => dist2D(nodeMap.get(a), seedNode) - dist2D(nodeMap.get(b), seedNode));

        const removed = new Set();
        for (let i = 0; i < sortedByNear.length && removed.size < removeCount; i += 1) {
            if (i === 0 || rng() < 0.65) {
                removed.add(sortedByNear[i]);
            }
        }
        while (removed.size < removeCount) {
            removed.add(allIds[Math.floor(rng() * allIds.length)]);
        }

        const partial = working
            .map((r) => r.filter((id) => !removed.has(id)))
            .filter((r) => r.length > 0);

        // Regret-ordered greedy feasible insertion (prioritizing tighter time windows)
        const toInsert = Array.from(removed).sort((a, b) => {
            const na = nodeMap.get(a);
            const nb = nodeMap.get(b);
            return (na.due - na.ready) - (nb.due - nb.ready);
        });

        for (const cid of toInsert) {
            let bestDelta = Infinity;
            let bestChoice = null;

            for (let ri = 0; ri < partial.length; ri += 1) {
                const route = partial[ri];
                const baseDist = evaluateVrptwRoute(route, nodeMap, depot, capacity).dist;
                for (let pos = 0; pos <= route.length; pos += 1) {
                    const cand = route.slice();
                    cand.splice(pos, 0, cid);
                    const ev = evaluateVrptwRoute(cand, nodeMap, depot, capacity);
                    if (ev.feasible) {
                        const delta = ev.dist - baseDist;
                        if (delta < bestDelta) {
                            bestDelta = delta;
                            bestChoice = { ri, pos };
                        }
                    }
                }
            }

            if (bestChoice) {
                partial[bestChoice.ri].splice(bestChoice.pos, 0, cid);
            } else {
                partial.push([cid]);
            }
        }

        // Intra-route 2-opt polish on every resulting route
        for (let ri = 0; ri < partial.length; ri += 1) {
            let r = partial[ri];
            if (r.length < 4) continue;
            let bestDist = evaluateVrptwRoute(r, nodeMap, depot, capacity).dist;
            for (let i = 0; i < r.length - 1; i += 1) {
                for (let k = i + 1; k < r.length; k += 1) {
                    const cand = r.slice(0, i).concat(r.slice(i, k + 1).reverse(), r.slice(k + 1));
                    const ev = evaluateVrptwRoute(cand, nodeMap, depot, capacity);
                    if (ev.feasible && ev.dist + 1e-6 < bestDist) {
                        r = cand;
                        bestDist = ev.dist;
                    }
                }
            }
            partial[ri] = r;
        }

        const prevScore = scoreVrptwSolution(routes, nodeMap, depot, capacity);
        const nextScore = scoreVrptwSolution(partial, nodeMap, depot, capacity);
        const better =
            nextScore.feasible &&
            (nextScore.vehicles < prevScore.vehicles ||
                (nextScore.vehicles === prevScore.vehicles && nextScore.dist < prevScore.dist - 1e-4));

        return better ? partial : routes;
    }

    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            fuzzyScore,
            computeNuclearHexagram,
            hammingDistance6,
            computeHexagramTransition,
            computeRbjBiquad,
            evalBiquadDb,
            toFixedPointQ,
            evaluateVrptwRoute,
            scoreVrptwSolution,
            runVrptwRuinAndRepair,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
    }

    // =========================================================================
    // 2. THEME COLOR HELPER FOR CANVAS/SVG VISUALIZERS
    // =========================================================================
    function getThemeColors() {
        const cs = getComputedStyle(document.documentElement);
        const rgb = (v, fb) => {
            const raw = cs.getPropertyValue(v).trim();
            return raw ? `rgb(${raw})` : fb;
        };
        const rgba = (v, a, fb) => {
            const raw = cs.getPropertyValue(v).trim();
            return raw ? `rgb(${raw} / ${a})` : fb;
        };
        const isDark = document.documentElement.getAttribute("data-look") === "night";
        return {
            isDark,
            ink: rgb("--p-ink", "#2b1d3d"),
            muted: rgb("--p-muted", "#6d5f85"),
            violet: rgb("--p-violet", "#6f4cc8"),
            tileBg: rgb("--tile-bg", "#faf8fd"),
            gridLine: rgba("--card-border", 0.14, "rgba(116,84,196,0.14)"),
            routePalette: isDark
                ? ["#a88bff", "#f28bc6", "#64d8be", "#f8c977", "#7ab8ff", "#ff9d82"]
                : ["#6f4cc8", "#c85296", "#25967e", "#c67d20", "#3a78c9", "#be5744"],
        };
    }

    // =========================================================================
    // 3. LAB TAB 1: VRPTW ALNS + 2-OPT INTERACTIVE CANVAS
    // =========================================================================
    function initVrptwLab() {
        const canvas = document.getElementById("vrptw-canvas");
        const toggleBtn = document.getElementById("vrptw-toggle-btn");
        const ruinBtn = document.getElementById("vrptw-ruin-btn");
        const resetBtn = document.getElementById("vrptw-reset-btn");
        const statFleet = document.getElementById("vrptw-stat-fleet");
        const statDist = document.getElementById("vrptw-stat-dist");
        const statIter = document.getElementById("vrptw-stat-iter");
        const statNodes = document.getElementById("vrptw-stat-nodes");
        if (!canvas || !canvas.getContext) return { redraw() {} };

        const ctx = canvas.getContext("2d");
        const W = 640;
        const H = 360;
        const CAPACITY = 10;
        const DEPOT = { id: 0, x: W * 0.5, y: H * 0.5, ready: 0, due: 1600, service: 0, demand: 0 };

        let nodes = [];
        let routes = [];
        let iterations = 0;
        let running = false;
        let timerId = null;
        let nextId = 1;

        function buildInitialRoutes(list) {
            const nodeMap = new Map(list.map((n) => [n.id, n]));
            const sorted = list.slice().sort((a, b) => a.ready - b.ready);
            const built = [];
            for (const c of sorted) {
                let placed = false;
                for (let ri = 0; ri < built.length; ri += 1) {
                    const cand = built[ri].concat(c.id);
                    if (evaluateVrptwRoute(cand, nodeMap, DEPOT, CAPACITY).feasible) {
                        built[ri] = cand;
                        placed = true;
                        break;
                    }
                }
                if (!placed) built.push([c.id]);
            }
            return built;
        }

        function generateInstance() {
            nodes = [];
            nextId = 1;
            const clusters = [
                { cx: 145, cy: 100, twBase: 40 },
                { cx: 495, cy: 95, twBase: 140 },
                { cx: 155, cy: 268, twBase: 220 },
                { cx: 485, cy: 268, twBase: 90 },
            ];
            for (let i = 0; i < 18; i += 1) {
                const cl = clusters[i % clusters.length];
                const angle = Math.random() * Math.PI * 2;
                const rad = 22 + Math.random() * 68;
                const x = Math.max(38, Math.min(W - 38, cl.cx + Math.cos(angle) * rad));
                const y = Math.max(36, Math.min(H - 36, cl.cy + Math.sin(angle) * rad));
                const d0 = dist2D(DEPOT, { x, y });
                const ready = Math.round(d0 + Math.random() * cl.twBase);
                const due = Math.round(ready + 170 + Math.random() * 240);
                nodes.push({
                    id: nextId++,
                    x,
                    y,
                    demand: 1 + (i % 3),
                    ready,
                    due,
                    service: 18,
                });
            }
            routes = buildInitialRoutes(nodes);
            iterations = 0;
            draw();
        }

        function stepSolver(batch = 4) {
            for (let i = 0; i < batch; i += 1) {
                routes = runVrptwRuinAndRepair(routes, nodes, DEPOT, CAPACITY);
                iterations += 1;
            }
            draw();
        }

        function draw() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
                canvas.width = Math.round(W * dpr);
                canvas.height = Math.round(H * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const theme = getThemeColors();
            ctx.fillStyle = theme.tileBg;
            ctx.fillRect(0, 0, W, H);

            // Subtle graph paper grid
            ctx.strokeStyle = theme.gridLine;
            ctx.lineWidth = 1;
            for (let gx = 40; gx < W; gx += 40) {
                ctx.beginPath();
                ctx.moveTo(gx, 0);
                ctx.lineTo(gx, H);
                ctx.stroke();
            }
            for (let gy = 40; gy < H; gy += 40) {
                ctx.beginPath();
                ctx.moveTo(0, gy);
                ctx.lineTo(W, gy);
                ctx.stroke();
            }

            const nodeMap = new Map(nodes.map((n) => [n.id, n]));

            // Draw vehicle routes
            routes.forEach((route, ri) => {
                if (route.length === 0) return;
                const color = theme.routePalette[ri % theme.routePalette.length];
                ctx.strokeStyle = color;
                ctx.lineWidth = 2.4;
                ctx.lineJoin = "round";
                ctx.lineCap = "round";
                ctx.beginPath();
                ctx.moveTo(DEPOT.x, DEPOT.y);
                for (const cid of route) {
                    const n = nodeMap.get(cid);
                    if (n) ctx.lineTo(n.x, n.y);
                }
                ctx.lineTo(DEPOT.x, DEPOT.y);
                ctx.stroke();

                // Customer dots with time-window ring arc
                for (const cid of route) {
                    const n = nodeMap.get(cid);
                    if (!n) continue;
                    const slackRatio = Math.min(1, Math.max(0.22, (n.due - n.ready) / 420));
                    ctx.beginPath();
                    ctx.arc(n.x, n.y, 8.5, -Math.PI * 0.5, -Math.PI * 0.5 + slackRatio * Math.PI * 2);
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1.6;
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(n.x, n.y, 4.5, 0, Math.PI * 2);
                    ctx.fillStyle = color;
                    ctx.fill();
                }
            });

            // Depot marker
            ctx.save();
            ctx.translate(DEPOT.x, DEPOT.y);
            ctx.fillStyle = theme.violet;
            ctx.strokeStyle = theme.tileBg;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            const score = scoreVrptwSolution(routes, nodeMap, DEPOT, CAPACITY);
            if (statFleet) statFleet.textContent = `${score.vehicles} veh`;
            if (statDist) statDist.textContent = `${Math.round(score.dist)} px`;
            if (statIter) statIter.textContent = String(iterations);
            if (statNodes) statNodes.textContent = String(nodes.length);
        }

        function setRunning(next) {
            running = next;
            if (toggleBtn) toggleBtn.textContent = running ? "pause solver" : "run solver";
            if (timerId) {
                window.clearInterval(timerId);
                timerId = null;
            }
            if (running) {
                timerId = window.setInterval(() => stepSolver(6), 110);
            }
        }

        canvas.addEventListener("click", (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * W;
            const y = ((e.clientY - rect.top) / rect.height) * H;
            const clampedX = Math.max(30, Math.min(W - 30, x));
            const clampedY = Math.max(30, Math.min(H - 30, y));
            if (nodes.length >= 34) return;
            const d0 = dist2D(DEPOT, { x: clampedX, y: clampedY });
            const ready = Math.round(d0 + Math.random() * 140);
            const newNode = {
                id: nextId++,
                x: clampedX,
                y: clampedY,
                demand: 1 + (nodes.length % 3),
                ready,
                due: ready + 240,
                service: 18,
            };
            nodes.push(newNode);
            routes.push([newNode.id]);
            stepSolver(5);
        });

        if (toggleBtn) toggleBtn.addEventListener("click", () => setRunning(!running));
        if (ruinBtn) ruinBtn.addEventListener("click", () => stepSolver(12));
        if (resetBtn) {
            resetBtn.addEventListener("click", () => {
                setRunning(false);
                generateInstance();
            });
        }

        generateInstance();
        return { redraw: draw, pause: () => setRunning(false) };
    }

    // =========================================================================
    // 4. LAB TAB 2: I CHING Z2^6 BOOLEAN LATTICE ORACLE
    // =========================================================================
    function initIChingLab() {
        const svg = document.getElementById("iching-hypercube-svg");
        const editor = document.getElementById("iching-line-editor");
        const readouts = document.getElementById("iching-readouts");
        const hammingEl = document.getElementById("iching-hamming-readout");
        const castBtn = document.getElementById("iching-cast-btn");
        const clearMaskBtn = document.getElementById("iching-clear-mask-btn");
        if (!svg || !editor || !readouts) return { redraw() {} };

        let state6 = 0b101010; // Hexagram #63 (Water over Fire)
        let mask6 = 0b001001; // 2 changing lines

        // Deterministic 6D -> 2D Coxeter-like projection for the 64 vertices of Z2^6
        const basis = [
            [72, -12],
            [52, 46],
            [-46, 56],
            [-74, 14],
            [-42, -52],
            [44, -56],
        ];
        function project6(bits) {
            let x = 280;
            let y = 160;
            for (let b = 0; b < 6; b += 1) {
                const sign = (bits >> b) & 1 ? 1 : -1;
                x += basis[b][0] * sign * 0.72;
                y += basis[b][1] * sign * 0.72;
            }
            return { x, y };
        }

        const coords = [];
        for (let i = 0; i < 64; i += 1) coords.push(project6(i));

        function renderSvg(info) {
            const ns = "http://www.w3.org/2000/svg";
            svg.textContent = "";
            const theme = getThemeColors();

            // Draw all 192 edges of the 6-cube softly
            const edgeGroup = document.createElementNS(ns, "g");
            edgeGroup.setAttribute("stroke", theme.gridLine);
            edgeGroup.setAttribute("stroke-width", "1");
            for (let u = 0; u < 64; u += 1) {
                for (let b = 0; b < 6; b += 1) {
                    const v = u ^ (1 << b);
                    if (v > u) {
                        const line = document.createElementNS(ns, "line");
                        line.setAttribute("x1", coords[u].x.toFixed(1));
                        line.setAttribute("y1", coords[u].y.toFixed(1));
                        line.setAttribute("x2", coords[v].x.toFixed(1));
                        line.setAttribute("y2", coords[v].y.toFixed(1));
                        edgeGroup.appendChild(line);
                    }
                }
            }
            svg.appendChild(edgeGroup);

            // Shortest bit-flip path from primary -> transformed
            let curr = info.primary.bits;
            const pathSteps = [curr];
            for (let b = 0; b < 6; b += 1) {
                if ((info.mask >> b) & 1) {
                    curr ^= 1 << b;
                    pathSteps.push(curr);
                }
            }
            if (pathSteps.length > 1) {
                const poly = document.createElementNS(ns, "polyline");
                poly.setAttribute(
                    "points",
                    pathSteps.map((s) => `${coords[s].x.toFixed(1)},${coords[s].y.toFixed(1)}`).join(" ")
                );
                poly.setAttribute("fill", "none");
                poly.setAttribute("stroke", theme.routePalette[1]);
                poly.setAttribute("stroke-width", "2.8");
                poly.setAttribute("stroke-linecap", "round");
                poly.setAttribute("stroke-linejoin", "round");
                svg.appendChild(poly);
            }

            // 64 state vertices (clickable!)
            for (let u = 0; u < 64; u += 1) {
                const isPrimary = u === info.primary.bits;
                const isNuclear = u === info.nuclear.bits;
                const isTarget = u === info.transformed.bits;
                const circle = document.createElementNS(ns, "circle");
                circle.setAttribute("cx", coords[u].x.toFixed(1));
                circle.setAttribute("cy", coords[u].y.toFixed(1));
                circle.setAttribute("r", isPrimary ? "7.5" : isTarget ? "6.8" : isNuclear ? "5.8" : "2.6");
                circle.setAttribute(
                    "fill",
                    isPrimary
                        ? theme.violet
                        : isTarget
                          ? theme.routePalette[1]
                          : isNuclear
                            ? theme.routePalette[2]
                            : theme.muted
                );
                circle.setAttribute("fill-opacity", isPrimary || isTarget || isNuclear ? "1" : "0.35");
                circle.style.cursor = "pointer";
                circle.addEventListener("click", () => {
                    state6 = u;
                    renderAll();
                });
                const title = document.createElementNS(ns, "title");
                title.textContent = `Hexagram #${KING_WEN_NUMBER[u]} (0b${u.toString(2).padStart(6, "0")})`;
                circle.appendChild(title);
                svg.appendChild(circle);
            }
        }

        function renderAll() {
            const info = computeHexagramTransition(state6, mask6);
            renderSvg(info);

            if (hammingEl) {
                hammingEl.textContent = `hamming distance: ${info.hamming} · XOR mask 0b${info.mask.toString(2).padStart(6, "0")}`;
            }

            // Build 6 interactive line rows (top line 6 -> bottom line 1)
            editor.textContent = "";
            for (let b = 5; b >= 0; b -= 1) {
                const isYang = ((state6 >> b) & 1) === 1;
                const isChanging = ((mask6 >> b) & 1) === 1;

                const row = document.createElement("div");
                row.className = "iching-line-row";

                const lbl = document.createElement("span");
                lbl.className = "iching-bit-idx";
                lbl.textContent = `b${b}`;

                const barBtn = document.createElement("button");
                barBtn.type = "button";
                barBtn.className = `iching-bar-btn ${isYang ? "is-yang" : "is-yin"}${isChanging ? " is-changing" : ""}`;
                barBtn.setAttribute("aria-label", `Toggle line ${b + 1} (${isYang ? "yang 1" : "yin 0"})`);
                if (isYang) {
                    const solid = document.createElement("span");
                    solid.className = "iching-seg";
                    barBtn.appendChild(solid);
                } else {
                    const left = document.createElement("span");
                    left.className = "iching-seg";
                    const right = document.createElement("span");
                    right.className = "iching-seg";
                    barBtn.append(left, right);
                }
                barBtn.addEventListener("click", () => {
                    state6 ^= 1 << b;
                    renderAll();
                });

                const maskBtn = document.createElement("button");
                maskBtn.type = "button";
                maskBtn.className = `iching-mask-btn${isChanging ? " active" : ""}`;
                maskBtn.textContent = isChanging ? "flip" : "hold";
                maskBtn.setAttribute("aria-pressed", isChanging ? "true" : "false");
                maskBtn.addEventListener("click", () => {
                    mask6 ^= 1 << b;
                    renderAll();
                });

                row.append(lbl, barBtn, maskBtn);
                editor.appendChild(row);
            }

            // Readouts: Primary, Nuclear (Hỗ Quái), Transformed
            readouts.textContent = "";
            const cards = [
                { role: "primary", data: info.primary },
                { role: "nuclear · hỗ quái", data: info.nuclear },
                { role: "xor target", data: info.transformed },
            ];
            for (const c of cards) {
                const box = document.createElement("div");
                box.className = "iching-state-box";
                const top = document.createElement("div");
                top.className = "iching-state-role";
                top.textContent = c.role;
                const val = document.createElement("div");
                val.className = "iching-state-val";
                val.textContent = `${c.data.glyph} #${c.data.kingWen}`;
                const bin = document.createElement("div");
                bin.className = "iching-state-bin";
                bin.textContent = c.data.binary;
                const sub = document.createElement("div");
                sub.className = "iching-state-sub";
                sub.textContent = `${c.data.upper.sym} ${c.data.upper.name.split(" · ")[0]} / ${c.data.lower.sym} ${c.data.lower.name.split(" · ")[0]}`;
                box.append(top, val, bin, sub);
                readouts.appendChild(box);
            }
        }

        if (castBtn) {
            castBtn.addEventListener("click", () => {
                state6 = Math.floor(Math.random() * 64);
                mask6 = Math.floor(Math.random() * 64) & (Math.floor(Math.random() * 64) | 0b001010);
                renderAll();
            });
        }
        if (clearMaskBtn) {
            clearMaskBtn.addEventListener("click", () => {
                mask6 = 0;
                renderAll();
            });
        }

        renderAll();
        return { redraw: renderAll };
    }

    // =========================================================================
    // 5. LAB TAB 3: FIXED-POINT RBJ BIQUAD PARAMETRIC EQ (tempotec-v1-multitool)
    // =========================================================================
    function initBiquadLab() {
        const canvas = document.getElementById("biquad-canvas");
        const slidersRoot = document.getElementById("biquad-sliders");
        const qReadout = document.getElementById("biquad-q-readout");
        const peakReadout = document.getElementById("biquad-peak-readout");
        const clipWarn = document.getElementById("biquad-clip-warn");
        const presetBtns = Array.from(document.querySelectorAll("[data-eq-preset]"));
        if (!canvas || !canvas.getContext || !slidersRoot) return { redraw() {} };

        const ctx = canvas.getContext("2d");
        const W = 640;
        const H = 360;
        const SAMPLE_RATE = 48000;

        const EQ_PRESETS = {
            flat: { preamp: 0, gains: [0, 0, 0, 0, 0] },
            bass: { preamp: -4.5, gains: [5.0, 2.5, 0, 0, 1.0] },
            vshape: { preamp: -5.0, gains: [5.5, -2.0, -2.5, 2.0, 4.5] },
            vocal: { preamp: -3.5, gains: [-1.5, 1.0, 3.5, 2.5, 0.5] },
            warm: { preamp: -3.0, gains: [3.0, 2.0, 0.5, -1.5, -2.5] },
        };

        const bands = [
            { label: "60 Hz", type: "lowshelf", freq: 60, q: 0.71, gain: 0 },
            { label: "250 Hz", type: "peaking", freq: 250, q: 1.2, gain: 0 },
            { label: "1 kHz", type: "peaking", freq: 1000, q: 1.4, gain: 0 },
            { label: "4 kHz", type: "peaking", freq: 4000, q: 1.4, gain: 0 },
            { label: "12 kHz", type: "highshelf", freq: 12000, q: 0.71, gain: 0 },
        ];
        let preampDb = 0;
        let selectedBand = 0;

        function buildSliders() {
            slidersRoot.textContent = "";

            // Preamp slider
            const preRow = document.createElement("label");
            preRow.className = "eq-slider-row";
            const preName = document.createElement("span");
            preName.className = "eq-slider-label";
            preName.textContent = "preamp";
            const preInput = document.createElement("input");
            preInput.type = "range";
            preInput.min = "-12";
            preInput.max = "0";
            preInput.step = "0.5";
            preInput.value = String(preampDb);
            preInput.className = "fluid-range";
            const preVal = document.createElement("span");
            preVal.className = "eq-slider-val";
            preVal.textContent = `${preampDb.toFixed(1)} dB`;
            preInput.addEventListener("input", () => {
                preampDb = Number(preInput.value);
                preVal.textContent = `${preampDb.toFixed(1)} dB`;
                presetBtns.forEach((b) => b.classList.remove("active"));
                draw();
            });
            preRow.append(preName, preInput, preVal);
            slidersRoot.appendChild(preRow);

            // 5 EQ band sliders
            bands.forEach((band, idx) => {
                const row = document.createElement("label");
                row.className = "eq-slider-row";
                const name = document.createElement("span");
                name.className = "eq-slider-label";
                name.textContent = band.label;

                const input = document.createElement("input");
                input.type = "range";
                input.min = "-12";
                input.max = "12";
                input.step = "0.5";
                input.value = String(band.gain);
                input.className = "fluid-range";

                const val = document.createElement("span");
                val.className = "eq-slider-val";
                val.textContent = `${band.gain >= 0 ? "+" : ""}${band.gain.toFixed(1)} dB`;

                input.addEventListener("input", () => {
                    band.gain = Number(input.value);
                    selectedBand = idx;
                    val.textContent = `${band.gain >= 0 ? "+" : ""}${band.gain.toFixed(1)} dB`;
                    presetBtns.forEach((b) => b.classList.remove("active"));
                    draw();
                });
                row.append(name, input, val);
                slidersRoot.appendChild(row);
            });
        }

        function draw() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
                canvas.width = Math.round(W * dpr);
                canvas.height = Math.round(H * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const theme = getThemeColors();
            ctx.fillStyle = theme.tileBg;
            ctx.fillRect(0, 0, W, H);

            const padL = 44;
            const padR = 18;
            const padT = 22;
            const padB = 34;
            const plotW = W - padL - padR;
            const plotH = H - padT - padB;

            const logMin = Math.log10(20);
            const logMax = Math.log10(20000);
            const freqToX = (f) => padL + ((Math.log10(f) - logMin) / (logMax - logMin)) * plotW;
            const dbToY = (db) => padT + ((15 - db) / 30) * plotH;

            // Grid lines (dB & decades)
            ctx.strokeStyle = theme.gridLine;
            ctx.fillStyle = theme.muted;
            ctx.font = '11px "IBM Plex Mono", monospace';
            ctx.lineWidth = 1;

            [-12, -6, 0, 6, 12].forEach((db) => {
                const y = dbToY(db);
                ctx.beginPath();
                ctx.moveTo(padL, y);
                ctx.lineTo(W - padR, y);
                ctx.strokeStyle = db === 0 ? theme.muted : theme.gridLine;
                ctx.setLineDash(db === 0 ? [4, 4] : []);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillText(`${db > 0 ? "+" : ""}${db}`, 8, y + 3.5);
            });

            [20, 50, 100, 250, 500, 1000, 2000, 5000, 10000, 20000].forEach((f) => {
                const x = freqToX(f);
                ctx.beginPath();
                ctx.moveTo(x, padT);
                ctx.lineTo(x, H - padB);
                ctx.strokeStyle = theme.gridLine;
                ctx.stroke();
                const label = f >= 1000 ? `${f / 1000}k` : String(f);
                ctx.fillText(label, x - 9, H - 12);
            });

            const coeffsList = bands.map((b) => computeRbjBiquad(b.type, b.freq, b.gain, b.q, SAMPLE_RATE));
            const isBitExactBypass = preampDb === 0 && coeffsList.every((c) => c.bypass);

            // Evaluate summed frequency response across 220 log-spaced points
            let maxPeakDb = -99;
            const points = [];
            for (let i = 0; i <= 220; i += 1) {
                const t = i / 220;
                const f = Math.pow(10, logMin + t * (logMax - logMin));
                let sumDb = preampDb;
                for (const c of coeffsList) {
                    sumDb += evalBiquadDb(c, f, SAMPLE_RATE);
                }
                if (sumDb > maxPeakDb) maxPeakDb = sumDb;
                points.push({ x: freqToX(f), y: Math.max(padT, Math.min(H - padB, dbToY(sumDb))), db: sumDb });
            }

            // Fill under curve relative to 0 dB line
            const zeroY = dbToY(0);
            ctx.beginPath();
            ctx.moveTo(points[0].x, zeroY);
            points.forEach((p) => ctx.lineTo(p.x, p.y));
            ctx.lineTo(points[points.length - 1].x, zeroY);
            ctx.closePath();
            ctx.fillStyle = maxPeakDb > 0.05 ? "rgba(217, 119, 6, 0.16)" : "rgba(116, 84, 196, 0.16)";
            ctx.fill();

            // Response curve
            ctx.beginPath();
            points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.strokeStyle = maxPeakDb > 0.05 ? "#d97706" : theme.violet;
            ctx.lineWidth = 2.6;
            ctx.stroke();

            // Band center markers
            bands.forEach((b, idx) => {
                const x = freqToX(b.freq);
                const y = Math.max(padT, Math.min(H - padB, dbToY(b.gain + preampDb)));
                ctx.beginPath();
                ctx.arc(x, y, idx === selectedBand ? 6 : 4.2, 0, Math.PI * 2);
                ctx.fillStyle = idx === selectedBand ? theme.routePalette[1] : theme.violet;
                ctx.fill();
            });

            if (peakReadout) {
                peakReadout.textContent = isBitExactBypass
                    ? "peak: 0.0 dB · bit-exact bypass (DSP loop skipped)"
                    : `peak: ${maxPeakDb >= 0 ? "+" : ""}${maxPeakDb.toFixed(2)} dB @ 48 kHz`;
            }
            if (clipWarn) {
                clipWarn.hidden = !(maxPeakDb > 0.05);
            }

            if (qReadout) {
                const b = bands[selectedBand];
                const q = toFixedPointQ(coeffsList[selectedBand]);
                qReadout.textContent = `band ${selectedBand + 1} (${b.label}) Q28/Q30 int32 · b0=${q.b0_q28} b1=${q.b1_q30} a1=${q.a1_q30}`;
            }
        }

        presetBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                const key = btn.getAttribute("data-eq-preset") || "flat";
                const preset = EQ_PRESETS[key] || EQ_PRESETS.flat;
                preampDb = preset.preamp;
                preset.gains.forEach((g, idx) => {
                    if (bands[idx]) bands[idx].gain = g;
                });
                presetBtns.forEach((b) => b.classList.toggle("active", b === btn));
                buildSliders();
                draw();
            });
        });

        buildSliders();
        draw();
        return { redraw: draw };
    }

    // =========================================================================
    // 6. LAB TABS CONTROLLER
    // =========================================================================
    function initCsLab() {
        const tabBtns = Array.from(document.querySelectorAll("[data-lab-tab]"));
        const panels = Array.from(document.querySelectorAll("[data-lab-panel]"));
        if (tabBtns.length === 0) return null;

        const vrptw = initVrptwLab();
        const iching = initIChingLab();
        const biquad = initBiquadLab();

        function activateTab(id) {
            tabBtns.forEach((btn) => {
                const active = btn.getAttribute("data-lab-tab") === id;
                btn.classList.toggle("active", active);
                btn.setAttribute("aria-selected", active ? "true" : "false");
            });
            panels.forEach((panel) => {
                const active = panel.getAttribute("data-lab-panel") === id;
                panel.hidden = !active;
            });
            if (id !== "vrptw" && vrptw.pause) vrptw.pause();
            if (id === "vrptw") vrptw.redraw();
            if (id === "iching") iching.redraw();
            if (id === "biquad") biquad.redraw();
        }

        tabBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                activateTab(btn.getAttribute("data-lab-tab") || "vrptw");
            });
        });

        // Re-render canvas/SVG colors whenever the user changes the 4-look palette
        const observer = new MutationObserver(() => {
            vrptw.redraw();
            iching.redraw();
            biquad.redraw();
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-look"] });

        const api = { activateTab };
        window.CsLab = api;
        return api;
    }

    // =========================================================================
    // 7. FUZZY COMMAND PALETTE (⌘K / /)
    // =========================================================================
    function initCommandPalette() {
        const modal = document.getElementById("cmdk-modal");
        const input = document.getElementById("cmdk-input");
        const listEl = document.getElementById("cmdk-list");
        const closeBtn = document.getElementById("cmdk-close-btn");
        const heroTrigger = document.getElementById("hero-cmdk-btn");
        if (!modal || !input || !listEl) return;

        let isOpen = false;
        let activeIdx = 0;
        let currentItems = [];
        let previousFocus = null;

        function collectCommands() {
            const items = [];

            // Live blog essays from BlogApp
            const posts = window.BlogApp && typeof window.BlogApp.getPosts === "function" ? window.BlogApp.getPosts() : [];
            posts.forEach((post) => {
                items.push({
                    group: "essay",
                    title: post.title,
                    meta: `${post.category} · ${post.readMinutes || 4} min read`,
                    keywords: `${post.title} ${post.category} ${post.summary || ""}`,
                    run: () => {
                        if (window.BlogApp && typeof window.BlogApp.openPost === "function") {
                            window.BlogApp.openPost(post.slug);
                        }
                    },
                });
            });

            // CS Lab tabs
            [
                { id: "vrptw", title: "CS Lab · VRPTW ALNS + 2-Opt Solver", meta: "interactive optimization canvas" },
                { id: "iching", title: "CS Lab · I Ching Z₂⁶ Boolean Lattice", meta: "6-bit hypercube & nuclear hexagram" },
                { id: "biquad", title: "CS Lab · TempoTec V1 Fixed-Point Biquad EQ", meta: "RBJ cookbook Bode plot + Q28/Q30" },
            ].forEach((demo) => {
                items.push({
                    group: "lab",
                    title: demo.title,
                    meta: demo.meta,
                    keywords: `${demo.title} ${demo.meta} lab`,
                    run: () => {
                        if (window.CsLab) window.CsLab.activateTab(demo.id);
                        const sec = document.getElementById("lab");
                        if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
                    },
                });
            });

            // Actions & Easter eggs
            items.push({
                group: "action",
                title: "Write a new blog essay",
                meta: "open Markdown composer",
                keywords: "write compose new post essay blog",
                run: () => {
                    const btn = document.getElementById("blog-new-btn");
                    if (btn) btn.click();
                },
            });
            items.push({
                group: "easter egg",
                title: "Launch DOOM Shareware (1993) · IDDQD",
                meta: "DOSBox E1M1 in browser",
                keywords: "doom iddqd shareware game easter egg konami",
                run: () => {
                    if (window.DoomEasterEgg) window.DoomEasterEgg.open();
                },
            });

            // 4 Color Looks
            [
                { id: "purpl", label: "Theme · Purpl (Soft Lavender Paper)" },
                { id: "day", label: "Theme · Day (Warm Sunlit Wash)" },
                { id: "dusk", label: "Theme · Dusk (Rose Twilight)" },
                { id: "night", label: "Theme · Night (Deep Ink Studio)" },
            ].forEach((look) => {
                items.push({
                    group: "theme",
                    title: look.label,
                    meta: "switch color look",
                    keywords: `${look.label} theme color dark light`,
                    run: () => {
                        const btn = document.querySelector(`[data-look-set="${look.id}"]`);
                        if (btn) btn.click();
                    },
                });
            });

            // Fluid physics presets
            [
                { id: "silk", label: "Fluid Preset · Silk Wash" },
                { id: "vortex", label: "Fluid Preset · Vortex Ink" },
                { id: "wet", label: "Fluid Preset · Wet Paper" },
                { id: "mist", label: "Fluid Preset · Calm Mist" },
            ].forEach((preset) => {
                items.push({
                    group: "fluid",
                    title: preset.label,
                    meta: "WebGL watercolor simulation",
                    keywords: `${preset.label} fluid watercolor canvas`,
                    run: () => {
                        if (window.AmbientBackdrop && typeof window.AmbientBackdrop.setPreset === "function") {
                            window.AmbientBackdrop.setPreset(preset.id);
                            window.AmbientBackdrop.splashNow();
                        }
                    },
                });
            });

            // Real GitHub projects scraped from DOM so they always stay synced
            document.querySelectorAll("#work .project-tile").forEach((tile) => {
                const name = tile.querySelector(".project-name")?.textContent?.trim();
                const tech = tile.querySelector(".project-tech")?.textContent?.trim() || "";
                const href = tile.querySelector(".project-links a")?.getAttribute("href");
                if (name && href) {
                    items.push({
                        group: "repo",
                        title: name,
                        meta: tech,
                        keywords: `${name} ${tech} github repo`,
                        run: () => {
                            const sec = document.getElementById("work");
                            if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
                        },
                    });
                }
            });

            return items;
        }

        function appendHighlighted(parent, text, indices) {
            if (!indices || indices.length === 0) {
                parent.textContent = text;
                return;
            }
            const set = new Set(indices);
            let buf = "";
            let inMark = false;
            const flush = () => {
                if (!buf) return;
                if (inMark) {
                    const m = document.createElement("mark");
                    m.className = "cmdk-mark";
                    m.textContent = buf;
                    parent.appendChild(m);
                } else {
                    parent.appendChild(document.createTextNode(buf));
                }
                buf = "";
            };
            for (let i = 0; i < text.length; i += 1) {
                const hit = set.has(i);
                if (hit !== inMark) {
                    flush();
                    inMark = hit;
                }
                buf += text[i];
            }
            flush();
        }

        function renderList() {
            const q = input.value.trim();
            const all = collectCommands();
            const scored = [];
            for (const item of all) {
                const titleHit = fuzzyScore(q, item.title);
                const kwHit = titleHit || fuzzyScore(q, item.keywords);
                if (kwHit) {
                    scored.push({
                        item,
                        score: titleHit ? titleHit.score + 20 : kwHit.score,
                        indices: titleHit ? titleHit.indices : [],
                    });
                }
            }
            scored.sort((a, b) => b.score - a.score);
            currentItems = scored.slice(0, 12);
            if (activeIdx >= currentItems.length) activeIdx = 0;

            listEl.textContent = "";
            if (currentItems.length === 0) {
                const empty = document.createElement("div");
                empty.className = "cmdk-empty";
                empty.textContent = "No matching essays, repos, or commands.";
                listEl.appendChild(empty);
                return;
            }

            currentItems.forEach((entry, idx) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `cmdk-item${idx === activeIdx ? " is-active" : ""}`;
                btn.setAttribute("role", "option");
                btn.setAttribute("aria-selected", idx === activeIdx ? "true" : "false");

                const left = document.createElement("div");
                left.className = "cmdk-item-main";

                const titleEl = document.createElement("span");
                titleEl.className = "cmdk-item-title";
                appendHighlighted(titleEl, entry.item.title, entry.indices);

                const metaEl = document.createElement("span");
                metaEl.className = "cmdk-item-meta";
                metaEl.textContent = entry.item.meta;

                left.append(titleEl, metaEl);

                const kind = document.createElement("span");
                kind.className = "cmdk-item-group";
                kind.textContent = entry.item.group;

                btn.append(left, kind);
                btn.addEventListener("pointerenter", () => {
                    activeIdx = idx;
                    updateActiveClass();
                });
                btn.addEventListener("click", () => {
                    closePalette();
                    entry.item.run();
                });
                listEl.appendChild(btn);
            });
        }

        function updateActiveClass() {
            Array.from(listEl.children).forEach((el, idx) => {
                const active = idx === activeIdx;
                el.classList.toggle("is-active", active);
                el.setAttribute("aria-selected", active ? "true" : "false");
                if (active && el.scrollIntoView) {
                    el.scrollIntoView({ block: "nearest" });
                }
            });
        }

        function openPalette() {
            if (isOpen) return;
            previousFocus = document.activeElement;
            isOpen = true;
            activeIdx = 0;
            input.value = "";
            modal.hidden = false;
            document.body.classList.add("has-modal-open");
            renderList();
            window.requestAnimationFrame(() => {
                modal.classList.add("is-open");
                input.focus();
            });
        }

        function closePalette() {
            if (!isOpen) return;
            isOpen = false;
            modal.classList.remove("is-open");
            document.body.classList.remove("has-modal-open");
            window.setTimeout(() => {
                if (!isOpen) modal.hidden = true;
            }, 180);
            if (previousFocus && typeof previousFocus.focus === "function") {
                previousFocus.focus();
            }
        }

        input.addEventListener("input", () => {
            activeIdx = 0;
            renderList();
        });

        input.addEventListener("keydown", (e) => {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                if (currentItems.length > 0) {
                    activeIdx = (activeIdx + 1) % currentItems.length;
                    updateActiveClass();
                }
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (currentItems.length > 0) {
                    activeIdx = (activeIdx - 1 + currentItems.length) % currentItems.length;
                    updateActiveClass();
                }
            } else if (e.key === "Enter") {
                e.preventDefault();
                const picked = currentItems[activeIdx];
                if (picked) {
                    closePalette();
                    picked.item.run();
                }
            }
        });

        if (closeBtn) closeBtn.addEventListener("click", closePalette);
        if (heroTrigger) heroTrigger.addEventListener("click", openPalette);
        modal.addEventListener("click", (e) => {
            if (e.target === modal) closePalette();
        });

        window.addEventListener("keydown", (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                if (isOpen) closePalette();
                else openPalette();
                return;
            }
            if (isOpen && e.key === "Escape") {
                e.preventDefault();
                closePalette();
                return;
            }
            if (!isOpen && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
                const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
                if (tag !== "input" && tag !== "textarea" && tag !== "select" && !(e.target && e.target.isContentEditable)) {
                    if (window.DoomEasterEgg && window.DoomEasterEgg.isOpen()) return;
                    e.preventDefault();
                    openPalette();
                }
            }
        });

        window.CommandPalette = { open: openPalette, close: closePalette };
    }

    function bootLab() {
        initCsLab();
        initCommandPalette();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bootLab);
    } else {
        bootLab();
    }
})();
