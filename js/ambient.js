// Huy Huỳnh — Interactive Watercolor Canvas Backdrop
// Soft drifting pigment clouds · Subtle silk contours · Click ripples & fluttering petals · Breeze vine sway
(() => {
    "use strict";

    const PALETTES = {
        purpl: {
            base: [248, 243, 252],
            ink: [43, 26, 61],
            clouds: [
                [214, 198, 245, 0.42],
                [245, 210, 226, 0.36],
                [253, 238, 192, 0.34],
                [192, 234, 224, 0.30],
                [226, 206, 248, 0.34],
                [249, 216, 196, 0.28],
            ],
            contour: [132, 102, 186, 0.08],
            aura: [192, 168, 242, 0.16],
            petals: ["#eab4d2", "#c8bdf2", "#a8e3d0", "#fce7a2", "#f6c6a8", "#ffffff"],
            rippleWash: [168, 138, 224],
            rippleInk: [62, 40, 96],
        },
        day: {
            base: [254, 250, 240],
            ink: [46, 31, 54],
            clouds: [
                [254, 236, 178, 0.44],
                [250, 212, 188, 0.34],
                [202, 228, 250, 0.34],
                [194, 238, 220, 0.30],
                [252, 224, 196, 0.32],
                [238, 216, 246, 0.24],
            ],
            contour: [182, 132, 92, 0.075],
            aura: [248, 210, 146, 0.17],
            petals: ["#f8c6b4", "#fee898", "#b2ead4", "#c4defa", "#ffffff"],
            rippleWash: [236, 178, 118],
            rippleInk: [86, 54, 48],
        },
        dusk: {
            base: [248, 232, 236],
            ink: [46, 24, 58],
            clouds: [
                [242, 184, 204, 0.40],
                [218, 176, 226, 0.36],
                [248, 206, 172, 0.36],
                [186, 218, 212, 0.26],
                [234, 176, 210, 0.34],
                [244, 192, 176, 0.28],
            ],
            contour: [152, 86, 148, 0.08],
            aura: [232, 152, 188, 0.16],
            petals: ["#f0a8c0", "#d4a6dc", "#f7d09c", "#aad4ca", "#fff4f5"],
            rippleWash: [212, 128, 168],
            rippleInk: [84, 38, 72],
        },
        night: {
            base: [24, 17, 40],
            ink: [236, 226, 252],
            clouds: [
                [92, 66, 154, 0.38],
                [128, 66, 120, 0.30],
                [48, 98, 108, 0.28],
                [76, 54, 134, 0.36],
                [112, 74, 142, 0.26],
                [102, 72, 96, 0.24],
            ],
            contour: [198, 180, 244, 0.065],
            aura: [168, 138, 236, 0.14],
            petals: ["#c6b0f5", "#e8a8d0", "#9ad6c6", "#f2cf9a", "#f4eeff"],
            rippleWash: [164, 132, 234],
            rippleInk: [224, 210, 252],
        },
    };

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function clonePalette(p) {
        return {
            base: p.base.slice(),
            ink: p.ink.slice(),
            clouds: p.clouds.map((c) => c.slice()),
            contour: p.contour.slice(),
            aura: p.aura.slice(),
            petals: p.petals.slice(),
            rippleWash: p.rippleWash.slice(),
            rippleInk: p.rippleInk.slice(),
        };
    }

    function rgba(arr, alphaOverride) {
        const a = alphaOverride !== undefined ? alphaOverride : (arr[3] !== undefined ? arr[3] : 1);
        return `rgba(${Math.round(arr[0])}, ${Math.round(arr[1])}, ${Math.round(arr[2])}, ${a.toFixed(3)})`;
    }

    function initAmbient() {
        const canvas = document.getElementById("ambient-canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;

        const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        let reducedMotion = reducedMotionQuery.matches;
        if (reducedMotionQuery.addEventListener) {
            reducedMotionQuery.addEventListener("change", (e) => {
                reducedMotion = e.matches;
                if (reducedMotion) renderFrame(0, 0);
            });
        }

        const vineLeft = document.querySelector(".vine-left");
        const vineRight = document.querySelector(".vine-right");

        const fxCanvas = document.getElementById("fx-canvas");
        const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;

        let width = window.innerWidth;
        let height = window.innerHeight;
        let fxDpr = 1;

        // Low-res offscreen watercolor wash buffer (soft radial washes look identical when upscaled)
        const washCanvas = document.createElement("canvas");
        const WASH_W = 192;
        const WASH_H = 120;
        washCanvas.width = WASH_W;
        washCanvas.height = WASH_H;
        const washCtx = washCanvas.getContext("2d", { alpha: false });

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            // Background watercolor canvas renders cleanly at 0.5x scale and CSS upscales silkily
            canvas.width = Math.max(1, Math.round(width * 0.5));
            canvas.height = Math.max(1, Math.round(height * 0.5));
            ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
            ctx.imageSmoothingEnabled = true;

            if (fxCanvas && fxCtx) {
                fxDpr = Math.min(window.devicePixelRatio || 1, 1.25);
                fxCanvas.width = Math.max(1, Math.floor(width * fxDpr));
                fxCanvas.height = Math.max(1, Math.floor(height * fxDpr));
                fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
            }
        }

        resize();
        window.addEventListener("resize", resize, { passive: true });

        let currentLook = document.documentElement.getAttribute("data-look") || "purpl";
        if (!PALETTES[currentLook]) currentLook = "purpl";

        let cur = clonePalette(PALETTES[currentLook]);
        let target = PALETTES[currentLook];

        // 6 organic slowly drifting pigment clouds with spring-damped impulse offsets
        const clouds = [
            { bx: 0.16, by: 0.18, r: 0.44, sx: 0.00024, sy: 0.00019, px: 0.2, py: 1.1, ox: 0, oy: 0, vx: 0, vy: 0 },
            { bx: 0.84, by: 0.22, r: 0.46, sx: 0.00021, sy: 0.00026, px: 2.1, py: 0.4, ox: 0, oy: 0, vx: 0, vy: 0 },
            { bx: 0.52, by: 0.12, r: 0.38, sx: 0.00018, sy: 0.00022, px: 4.0, py: 2.5, ox: 0, oy: 0, vx: 0, vy: 0 },
            { bx: 0.20, by: 0.82, r: 0.45, sx: 0.00023, sy: 0.00017, px: 1.4, py: 3.7, ox: 0, oy: 0, vx: 0, vy: 0 },
            { bx: 0.82, by: 0.78, r: 0.48, sx: 0.00019, sy: 0.00024, px: 3.3, py: 5.0, ox: 0, oy: 0, vx: 0, vy: 0 },
            { bx: 0.48, by: 0.56, r: 0.42, sx: 0.00022, sy: 0.00020, px: 5.2, py: 1.8, ox: 0, oy: 0, vx: 0, vy: 0 },
        ];

        // Pointer spring state
        const pointer = {
            tx: width * 0.5,
            ty: height * 0.35,
            x: width * 0.5,
            y: height * 0.35,
            active: false,
            alpha: 0,
        };

        const ripples = [];
        const particles = [];
        let paletteBlendingUntil = 0;
        let fxHadContent = false;

        function spawnBurst(x, y, strength = 1) {
            if (reducedMotion) return;

            if (ripples.length > 8) ripples.shift();

            ripples.push({
                x,
                y,
                radius: 8,
                maxRadius: (95 + Math.random() * 40) * strength,
                age: 0,
                duration: 0.95 + Math.random() * 0.25,
            });

            // Gently nudge nearby pigment clouds outward from click
            const maxDim = Math.max(width, height);
            clouds.forEach((c) => {
                const cx = c.bx * width + c.ox;
                const cy = c.by * height + c.oy;
                const dx = cx - x;
                const dy = cy - y;
                const dist = Math.hypot(dx, dy) || 1;
                if (dist < maxDim * 0.55) {
                    const push = ((1 - dist / (maxDim * 0.55)) * 3.0) * strength;
                    c.vx += (dx / dist) * push;
                    c.vy += (dy / dist) * push;
                }
            });

            // Spawn hand-drawn petals & 4-point sparkles
            const count = Math.round(8 * strength);
            const palettePetals = target.petals;
            for (let i = 0; i < count; i++) {
                if (particles.length > 48) particles.shift();
                const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
                const speed = (1.4 + Math.random() * 2.2) * strength;
                const kind = i % 3 === 0 ? "sparkle" : "petal";
                particles.push({
                    kind,
                    x: x + Math.cos(angle) * 4,
                    y: y + Math.sin(angle) * 4,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 0.55,
                    rot: Math.random() * Math.PI * 2,
                    vrot: (Math.random() - 0.5) * 0.09,
                    size: kind === "sparkle" ? 6 + Math.random() * 4 : 6.5 + Math.random() * 4.5,
                    color: palettePetals[Math.floor(Math.random() * palettePetals.length)],
                    age: 0,
                    life: 1.05 + Math.random() * 0.45,
                    flutter: Math.random() * Math.PI * 2,
                });
            }
            scheduleNext(0);
        }

        function updateVineParallax(clientX, clientY) {
            if (reducedMotion || width <= 900) return;
            const pxShift = (clientX / Math.max(1, width) - 0.5) * 10;
            const pyShift = (clientY / Math.max(1, height) - 0.5) * 6;
            if (vineLeft) {
                vineLeft.style.transform = `translate3d(${(-pxShift * 0.55).toFixed(1)}px, ${(-pyShift * 0.45).toFixed(1)}px, 0)`;
            }
            if (vineRight) {
                vineRight.style.transform = `translate3d(${(-pxShift * 0.55).toFixed(1)}px, ${(pyShift * 0.45).toFixed(1)}px, 0)`;
            }
        }

        function onPointerMove(e) {
            pointer.tx = e.clientX;
            pointer.ty = e.clientY;
            pointer.active = true;
            updateVineParallax(e.clientX, e.clientY);
        }

        function onPointerLeave() {
            pointer.active = false;
        }

        function onPointerDown(e) {
            pointer.tx = e.clientX;
            pointer.ty = e.clientY;
            pointer.active = true;
            const interactive = e.target && e.target.closest && e.target.closest("a, button");
            spawnBurst(e.clientX, e.clientY, interactive ? 0.85 : 1.05);
        }

        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("pointerleave", onPointerLeave, { passive: true });
        window.addEventListener("pointerdown", onPointerDown, { passive: true });

        function blendPalette(dt) {
            const rate = Math.min(1, dt * 5.2);
            for (let i = 0; i < 3; i++) {
                cur.base[i] = lerp(cur.base[i], target.base[i], rate);
                cur.ink[i] = lerp(cur.ink[i], target.ink[i], rate);
                cur.rippleWash[i] = lerp(cur.rippleWash[i], target.rippleWash[i], rate);
                cur.rippleInk[i] = lerp(cur.rippleInk[i], target.rippleInk[i], rate);
            }
            for (let i = 0; i < 4; i++) {
                cur.contour[i] = lerp(cur.contour[i], target.contour[i], rate);
                cur.aura[i] = lerp(cur.aura[i], target.aura[i], rate);
            }
            for (let c = 0; c < cur.clouds.length; c++) {
                for (let j = 0; j < 4; j++) {
                    cur.clouds[c][j] = lerp(cur.clouds[c][j], target.clouds[c][j], rate);
                }
            }
        }

        function drawSilkContours(t, scrollY) {
            ctx.save();
            ctx.strokeStyle = rgba(cur.contour);
            ctx.lineWidth = 1.4;
            const driftY = (scrollY * 0.08) % 160;
            const pxNorm = (pointer.x / Math.max(1, width) - 0.5) * 18;
            const pyNorm = (pointer.y / Math.max(1, height) - 0.5) * 14;

            for (let band = 0; band < 4; band++) {
                const baseY = height * (0.18 + band * 0.24) - driftY * 0.35 + pyNorm * (0.3 + band * 0.15);
                ctx.beginPath();
                const steps = 10;
                for (let i = 0; i <= steps; i++) {
                    const u = i / steps;
                    const x = u * (width + 120) - 60 + pxNorm * 0.5;
                    const wave =
                        Math.sin(u * Math.PI * 2.2 + t * 0.00038 + band * 1.4) * 34 +
                        Math.cos(u * Math.PI * 1.3 - t * 0.00024 + band * 0.9) * 18;
                    const y = baseY + wave;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.stroke();
            }
            ctx.restore();
        }

        function drawSparkle(targetCtx, p, alpha) {
            const s = p.size;
            targetCtx.save();
            targetCtx.translate(p.x, p.y);
            targetCtx.rotate(p.rot);
            targetCtx.globalAlpha = alpha;
            targetCtx.fillStyle = p.color;
            targetCtx.strokeStyle = rgba(cur.ink, 0.72);
            targetCtx.lineWidth = 1.2;
            targetCtx.beginPath();
            targetCtx.moveTo(0, -s);
            targetCtx.quadraticCurveTo(s * 0.18, -s * 0.18, s, 0);
            targetCtx.quadraticCurveTo(s * 0.18, s * 0.18, 0, s);
            targetCtx.quadraticCurveTo(-s * 0.18, s * 0.18, -s, 0);
            targetCtx.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s);
            targetCtx.closePath();
            targetCtx.fill();
            targetCtx.stroke();
            targetCtx.restore();
        }

        function drawPetal(targetCtx, p, alpha) {
            targetCtx.save();
            targetCtx.translate(p.x, p.y);
            targetCtx.rotate(p.rot);
            targetCtx.globalAlpha = alpha;
            targetCtx.fillStyle = p.color;
            targetCtx.strokeStyle = rgba(cur.ink, 0.75);
            targetCtx.lineWidth = 1.25;
            targetCtx.beginPath();
            targetCtx.ellipse(0, 0, p.size, p.size * 0.54, 0, 0, Math.PI * 2);
            targetCtx.fill();
            targetCtx.stroke();
            targetCtx.restore();
        }

        function renderFrame(t, dt) {
            blendPalette(dt);

            // Smooth pointer spring
            pointer.x = lerp(pointer.x, pointer.tx, Math.min(1, dt * 6));
            pointer.y = lerp(pointer.y, pointer.ty, Math.min(1, dt * 6));
            pointer.alpha = lerp(pointer.alpha, pointer.active ? 1 : 0, Math.min(1, dt * 4));

            const scrollY = window.scrollY || 0;
            const washMax = Math.max(WASH_W, WASH_H);

            // 1. Render base paper + soft radial pigment clouds onto tiny offscreen buffer
            washCtx.fillStyle = rgba(cur.base, 1);
            washCtx.fillRect(0, 0, WASH_W, WASH_H);

            const scrollNorm = scrollY * 0.00018;
            const mouseDx = (pointer.x / Math.max(1, width) - 0.5) * 32;
            const mouseDy = (pointer.y / Math.max(1, height) - 0.5) * 24;

            for (let i = 0; i < clouds.length; i++) {
                const c = clouds[i];
                c.vx *= 0.92;
                c.vy *= 0.92;
                c.ox = (c.ox + c.vx) * 0.96;
                c.oy = (c.oy + c.vy) * 0.96;

                const driftX = reducedMotion ? 0 : Math.sin(t * c.sx + c.px) * 0.065;
                const driftY = reducedMotion ? 0 : Math.cos(t * c.sy + c.py + scrollNorm) * 0.06;

                const wx = (c.bx + driftX + (c.ox - mouseDx * (0.35 + (i % 3) * 0.15)) / Math.max(1, width)) * WASH_W;
                const wy = (c.by + driftY + (c.oy - mouseDy * (0.35 + (i % 2) * 0.15)) / Math.max(1, height)) * WASH_H;
                const wr = c.r * washMax;

                const col = cur.clouds[i];
                const grad = washCtx.createRadialGradient(wx, wy, wr * 0.04, wx, wy, wr);
                grad.addColorStop(0, rgba(col, col[3]));
                grad.addColorStop(0.54, rgba(col, col[3] * 0.55));
                grad.addColorStop(1, rgba(col, 0));

                washCtx.fillStyle = grad;
                washCtx.beginPath();
                washCtx.arc(wx, wy, wr, 0, Math.PI * 2);
                washCtx.fill();
            }

            // Soft pointer aura directly on the offscreen buffer
            if (!reducedMotion && pointer.alpha > 0.01) {
                const ax = (pointer.x / Math.max(1, width)) * WASH_W;
                const ay = (pointer.y / Math.max(1, height)) * WASH_H;
                const ar = washMax * 0.22;
                const auraGrad = washCtx.createRadialGradient(ax, ay, 0, ax, ay, ar);
                auraGrad.addColorStop(0, rgba(cur.aura, cur.aura[3] * pointer.alpha));
                auraGrad.addColorStop(1, rgba(cur.aura, 0));
                washCtx.fillStyle = auraGrad;
                washCtx.beginPath();
                washCtx.arc(ax, ay, ar, 0, Math.PI * 2);
                washCtx.fill();
            }

            // Blit smooth offscreen watercolor buffer to main background canvas
            ctx.drawImage(washCanvas, 0, 0, width, height);

            // 2. Delicate silk contour hairlines
            drawSilkContours(t, scrollY);

            // 3. Foreground click ripples & petals on #fx-canvas (zero cost when idle!)
            const layerCtx = fxCtx || ctx;
            const hasFx = ripples.length > 0 || particles.length > 0;
            if (fxCtx && (hasFx || fxHadContent)) {
                fxCtx.clearRect(0, 0, width, height);
                fxHadContent = hasFx;
            }

            for (let i = ripples.length - 1; i >= 0; i--) {
                const r = ripples[i];
                r.age += dt;
                const progress = r.age / r.duration;
                if (progress >= 1) {
                    ripples.splice(i, 1);
                    continue;
                }
                const easeOut = 1 - Math.pow(1 - progress, 3);
                const rad = lerp(r.radius, r.maxRadius, easeOut);
                const fade = (1 - progress) * (1 - progress);

                // Soft pastel watercolor bloom ring
                const wGrad = layerCtx.createRadialGradient(r.x, r.y, rad * 0.52, r.x, r.y, rad);
                wGrad.addColorStop(0, rgba(cur.rippleWash, 0));
                wGrad.addColorStop(0.75, rgba(cur.rippleWash, 0.24 * fade));
                wGrad.addColorStop(1, rgba(cur.rippleWash, 0));
                layerCtx.fillStyle = wGrad;
                layerCtx.beginPath();
                layerCtx.arc(r.x, r.y, rad, 0, Math.PI * 2);
                layerCtx.fill();

                // Hand-inked delicate dashed outer ripple ring
                layerCtx.save();
                layerCtx.strokeStyle = rgba(cur.rippleInk, 0.44 * fade);
                layerCtx.lineWidth = 1.4;
                layerCtx.setLineDash([7, 5]);
                layerCtx.beginPath();
                layerCtx.arc(r.x, r.y, rad * 0.88, 0, Math.PI * 2);
                layerCtx.stroke();
                layerCtx.restore();
            }

            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.age += dt;
                const progress = p.age / p.life;
                if (progress >= 1) {
                    particles.splice(i, 1);
                    continue;
                }
                p.vx *= 0.965;
                p.vy = p.vy * 0.965 + 0.032;
                p.x += p.vx + Math.sin(p.age * 6 + p.flutter) * 0.35;
                p.y += p.vy;
                p.rot += p.vrot;

                const alpha = progress < 0.12 ? progress / 0.12 : 1 - Math.pow((progress - 0.12) / 0.88, 1.5);
                if (p.kind === "sparkle") drawSparkle(layerCtx, p, alpha);
                else drawPetal(layerCtx, p, alpha);
            }
        }

        let lastFrameAt = performance.now();
        let timerId = null;

        function scheduleNext(delayMs) {
            if (reducedMotion || document.hidden) return;
            if (timerId !== null) window.clearTimeout(timerId);
            timerId = window.setTimeout(tick, delayMs);
        }

        function tick() {
            timerId = null;
            if (reducedMotion || document.hidden) return;
            const now = performance.now();
            const dt = Math.min(0.08, Math.max(0.008, (now - lastFrameAt) / 1000));
            lastFrameAt = now;
            renderFrame(now, dt);

            const isInteractive = ripples.length > 0 || particles.length > 0 || now < paletteBlendingUntil;
            scheduleNext(isInteractive ? 24 : 90);
        }

        renderFrame(lastFrameAt, 0.016);
        if (!reducedMotion) {
            scheduleNext(90);
        }

        document.addEventListener("visibilitychange", () => {
            if (!document.hidden && !reducedMotion) {
                lastFrameAt = performance.now();
                scheduleNext(30);
            } else if (timerId !== null) {
                window.clearTimeout(timerId);
                timerId = null;
            }
        });

        window.AmbientBackdrop = {
            setLook(look) {
                if (!PALETTES[look]) return;
                currentLook = look;
                target = PALETTES[look];
                paletteBlendingUntil = performance.now() + 900;
                if (reducedMotion) {
                    cur = clonePalette(target);
                    renderFrame(performance.now(), 0.016);
                } else {
                    spawnBurst(width * 0.5, Math.min(240, height * 0.30), 0.95);
                }
            },
            burst(x, y, strength = 1) {
                spawnBurst(x, y, strength);
            },
            getState() {
                return {
                    look: currentLook,
                    activeRipples: ripples.length,
                    activeParticles: particles.length,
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
