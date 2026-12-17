// DOOM Shareware (1993) Easter Egg — Lazy-loaded js-dos v8 + same-origin static bundle
// Triggerable via typing "iddqd", Konami Code (↑↑↓↓←→←→BA), or clicking the hidden footer ✿ button
(() => {
    "use strict";

    const JS_DOS_JS_URL = "https://v8.js-dos.com/latest/js-dos.js";
    const JS_DOS_CSS_URL = "https://v8.js-dos.com/latest/js-dos.css";
    const JS_DOS_EMULATORS_PREFIX = "https://v8.js-dos.com/latest/emulators/";
    const DOOM_BUNDLE_URL = "/assets/doom/doom-shareware.jsdos";

    const KONAMI_SEQ = [
        "arrowup",
        "arrowup",
        "arrowdown",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "arrowleft",
        "arrowright",
        "b",
        "a",
    ];
    const CHEAT_SEQ = ["i", "d", "d", "q", "d"];

    function createCheatDetector(onTrigger) {
        const buffer = [];
        const maxLen = Math.max(KONAMI_SEQ.length, CHEAT_SEQ.length);

        return function pushKey(key) {
            if (typeof key !== "string" || !key) return false;
            const norm = key.toLowerCase();
            buffer.push(norm);
            if (buffer.length > maxLen) {
                buffer.shift();
            }

            const endsWith = (seq) => {
                if (buffer.length < seq.length) return false;
                const offset = buffer.length - seq.length;
                for (let i = 0; i < seq.length; i += 1) {
                    if (buffer[offset + i] !== seq[i]) return false;
                }
                return true;
            };

            if (endsWith(CHEAT_SEQ) || endsWith(KONAMI_SEQ)) {
                buffer.length = 0;
                if (typeof onTrigger === "function") {
                    onTrigger();
                }
                return true;
            }
            return false;
        };
    }

    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            KONAMI_SEQ,
            CHEAT_SEQ,
            createCheatDetector,
        };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return;
    }

    let jsDosLoadPromise = null;

    function loadJsDosRuntime() {
        if (typeof window.Dos === "function") {
            return Promise.resolve(window.Dos);
        }
        if (jsDosLoadPromise) {
            return jsDosLoadPromise;
        }

        jsDosLoadPromise = new Promise((resolve, reject) => {
            if (!document.querySelector(`link[href="${JS_DOS_CSS_URL}"]`)) {
                const link = document.createElement("link");
                link.rel = "stylesheet";
                link.href = JS_DOS_CSS_URL;
                document.head.appendChild(link);
            }

            const existing = document.querySelector(`script[src="${JS_DOS_JS_URL}"]`);
            if (existing) {
                existing.addEventListener("load", () => resolve(window.Dos), { once: true });
                existing.addEventListener("error", () => reject(new Error("Could not load js-dos runtime.")), { once: true });
                return;
            }

            const script = document.createElement("script");
            script.src = JS_DOS_JS_URL;
            script.async = true;
            script.onload = () => {
                if (typeof window.Dos === "function") {
                    resolve(window.Dos);
                } else {
                    jsDosLoadPromise = null;
                    reject(new Error("js-dos loaded without global Dos() constructor."));
                }
            };
            script.onerror = () => {
                jsDosLoadPromise = null;
                reject(new Error("Could not load js-dos v8 from CDN."));
            };
            document.head.appendChild(script);
        });

        return jsDosLoadPromise;
    }

    function initDoomEasterEgg() {
        const modal = document.getElementById("doom-modal");
        const cabinet = document.getElementById("doom-cabinet");
        const viewport = document.getElementById("doom-viewport");
        const statusBox = document.getElementById("doom-status");
        const statusTitle = document.getElementById("doom-status-title");
        const statusSub = document.getElementById("doom-status-sub");
        const retryBtn = document.getElementById("doom-retry-btn");
        const closeBtn = document.getElementById("doom-close-btn");
        const restartBtn = document.getElementById("doom-restart-btn");
        const fullscreenBtn = document.getElementById("doom-fullscreen-btn");
        const secretTrigger = document.getElementById("doom-easter-trigger");

        if (!modal || !viewport) return;

        let activeDos = null;
        let activeCi = null;
        let launchSeq = 0;
        let isOpen = false;
        let previousFocus = null;

        function setStatus(visible, title = "", sub = "", showRetry = false) {
            if (!statusBox) return;
            statusBox.hidden = !visible;
            if (statusTitle && title) statusTitle.textContent = title;
            if (statusSub) statusSub.textContent = sub;
            if (retryBtn) retryBtn.hidden = !showRetry;
        }

        function teardownEmulator() {
            launchSeq += 1;
            if (activeCi && typeof activeCi.exit === "function") {
                try {
                    activeCi.exit();
                } catch {
                    // ignore emulator teardown errors
                }
            }
            activeCi = null;

            if (activeDos && typeof activeDos.stop === "function") {
                try {
                    activeDos.stop();
                } catch {
                    // ignore stop errors
                }
            }
            activeDos = null;
            viewport.textContent = "";
        }

        async function bootDoom() {
            teardownEmulator();
            const currentSeq = launchSeq;

            setStatus(
                true,
                "booting dosbox & loading doom1.wad…",
                "downloading 1993 DOOM Shareware (Episode 1) from /assets/doom/doom-shareware.jsdos",
                false
            );

            try {
                const DosCtor = await loadJsDosRuntime();
                if (!isOpen || currentSeq !== launchSeq) return;

                const mountNode = document.createElement("div");
                mountNode.className = "doom-dos-host";
                viewport.textContent = "";
                viewport.appendChild(mountNode);

                const props = DosCtor(mountNode, {
                    url: DOOM_BUNDLE_URL,
                    autoStart: true,
                    kiosk: true,
                    pathPrefix: JS_DOS_EMULATORS_PREFIX,
                    theme: "dark",
                    onEvent: (event, ci) => {
                        if (currentSeq !== launchSeq) return;
                        if (event === "ci-ready") {
                            activeCi = ci || null;
                            setStatus(false);
                        } else if (event === "bnd-play") {
                            setStatus(false);
                        }
                    },
                });
                activeDos = props || null;

                // Safety hide if canvas renders before explicit ci-ready event fires
                window.setTimeout(() => {
                    if (!isOpen || currentSeq !== launchSeq) return;
                    const canvas = mountNode.querySelector("canvas");
                    if (canvas) {
                        setStatus(false);
                    }
                }, 4200);
            } catch (err) {
                if (!isOpen || currentSeq !== launchSeq) return;
                setStatus(
                    true,
                    "couldn't boot DOOM Shareware",
                    err instanceof Error ? err.message : "Check network connectivity and try again.",
                    true
                );
            }
        }

        function openDoom() {
            if (isOpen) return;
            previousFocus = document.activeElement;
            isOpen = true;
            modal.hidden = false;
            document.body.classList.add("has-modal-open");
            window.requestAnimationFrame(() => {
                modal.classList.add("is-open");
            });
            bootDoom();
        }

        function closeDoom() {
            if (!isOpen) return;
            isOpen = false;
            modal.classList.remove("is-open");
            document.body.classList.remove("has-modal-open");
            teardownEmulator();
            if (document.fullscreenElement === cabinet && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
            window.setTimeout(() => {
                if (!isOpen) {
                    modal.hidden = true;
                }
            }, 220);
            if (previousFocus && typeof previousFocus.focus === "function") {
                previousFocus.focus();
            }
        }

        if (secretTrigger) {
            secretTrigger.addEventListener("click", openDoom);
        }
        if (closeBtn) {
            closeBtn.addEventListener("click", closeDoom);
        }
        if (restartBtn) {
            restartBtn.addEventListener("click", () => {
                if (isOpen) bootDoom();
            });
        }
        if (retryBtn) {
            retryBtn.addEventListener("click", () => {
                if (isOpen) bootDoom();
            });
        }
        if (fullscreenBtn && cabinet) {
            fullscreenBtn.addEventListener("click", () => {
                if (document.fullscreenElement) {
                    document.exitFullscreen().catch(() => {});
                } else if (cabinet.requestFullscreen) {
                    cabinet.requestFullscreen().catch(() => {});
                }
            });
        }

        modal.addEventListener("click", (e) => {
            if (e.target === modal) {
                closeDoom();
            }
        });

        const pushCheatKey = createCheatDetector(() => {
            if (!isOpen) {
                openDoom();
            }
        });

        window.addEventListener("keydown", (e) => {
            if (isOpen) {
                if (e.key === "Escape" && !document.pointerLockElement) {
                    e.preventDefault();
                    closeDoom();
                }
                return;
            }

            // Never hijack keystrokes while typing in search, blog composer, or editable elements
            const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
            if (tag === "input" || tag === "textarea" || tag === "select" || (e.target && e.target.isContentEditable)) {
                return;
            }
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            pushCheatKey(e.key);
        });

        window.DoomEasterEgg = {
            open: openDoom,
            close: closeDoom,
            isOpen: () => isOpen,
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initDoomEasterEgg);
    } else {
        initDoomEasterEgg();
    }
})();
