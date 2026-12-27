/* Offline Service Worker for Huy Huỳnh's Archival Portfolio
   - Precaches core shell, styles, client scripts, search index, and PWA icons.
   - Network-first with automatic cache population for HTML navigations so visited
     engineering essays (/notes/:slug), /cv, and /about remain readable offline.
   - Stale-while-revalidate for static assets and Google Fonts. */

// The page registers /sw.js?v=<content hash of the client assets> (server.js ASSET_V), so a
// deploy that changes any asset installs a new worker with a new cache and new ?v= URLs.
const ASSET_V = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE_NAME = "huy-portfolio-" + ASSET_V;
const CORE_PRECACHE = [
  "/",
  "/notes",
  "/about",
  "/cv",
  "/manifest.webmanifest",
  "/icon.svg",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/apple-touch-icon.png",
  "/style.css?v=" + ASSET_V,
  "/ink.js?v=" + ASSET_V,
  "/lib/studio-math.js?v=" + ASSET_V,
  "/main.js?v=" + ASSET_V,
  "/tiny-lm.js?v=" + ASSET_V,
  "/api/search-index",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_PRECACHE.map((url) =>
            cache.add(new Request(url, { cache: "reload" }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("huy-portfolio-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  const isSameOrigin = url.origin === self.location.origin;
  const isGoogleFont =
    url.origin === "https://fonts.googleapis.com" ||
    url.origin === "https://fonts.gstatic.com";

  if (!isSameOrigin && !isGoogleFont) return;

  // Never serve stale /sw.js
  if (isSameOrigin && url.pathname === "/sw.js") return;

  // HTML page navigations: network-first, falling back to cached page or home shell
  if (req.mode === "navigate" || (isSameOrigin && (req.headers.get("accept") || "").includes("text/html"))) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match("/"))
        )
    );
    return;
  }

  // Live GitHub activity & search index APIs: network-first with cache fallback
  if (isSameOrigin && url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Static assets, OG SVGs, and Google Fonts: stale-while-revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && (res.status === 200 || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
