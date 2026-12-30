#!/usr/bin/env node
/* Static export for GitHub Pages.

   GitHub Pages serves this repository's main branch as plain files; it never runs server.js.
   This script starts the Express app in-process, requests every page it links to, and writes
   the answers as files at the repository root (index.html, notes/<slug>/index.html, …) so the
   Pages site matches what `node server.js` serves.

   Live-only endpoints (/api/github-activity, /api/github-repos) read GitHub at request time and
   are left out: the client already shows its offline state when they are missing.

   Run `npm run build:static` after changing content and commit the result; the test in
   tests/static-export.test.js fails while the committed files are out of date. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const MANIFEST = ".static-files";
const SKIP_PREFIXES = ["/api/github-activity", "/api/github-repos"];
const PUBLIC_FILES = [
  "/icon.svg",
  "/manifest.webmanifest",
  "/sw.js",
  "/apple-touch-icon.png",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/pwa-maskable-512x512.png",
];

function targetFor(urlPath, contentType) {
  const clean = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  if (clean === "/") return "index.html";
  const rel = clean.replace(/^\/+/, "").replace(/\/+$/, "");
  if (/text\/html/.test(contentType || "") && !path.extname(rel)) return path.join(rel, "index.html");
  return rel;
}

function internalLinks(html) {
  const out = new Set();
  const re = /(?:href|src|content)\s*=\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    let u = m[1].replace(/&amp;/g, "&");
    // Absolute links to the site (og:image, canonical) are followed too; a 404 on one of
    // them is allowed, because other repositories publish their own Pages sites under
    // thundercok.github.io/<repo>/.
    let absolute = false;
    if (u.startsWith("https://thundercok.github.io/")) {
      u = u.slice("https://thundercok.github.io".length);
      absolute = true;
    }
    if (!u.startsWith("/") || u.startsWith("//")) continue;
    out.add((absolute ? "abs:" : "") + u.split("#")[0]);
  }
  return out;
}

async function exportSite({ outDir = ROOT, quiet = false } = {}) {
  // Read by server.js at load time: marks the pages as static so they skip the live GitHub APIs.
  process.env.STATIC_EXPORT = "1";
  const { app } = require(path.join(ROOT, "server.js"));
  const { PROJECTS } = require(path.join(ROOT, "data", "projects.js"));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  const previous = new Set(
    fs.existsSync(path.join(ROOT, MANIFEST))
      ? fs.readFileSync(path.join(ROOT, MANIFEST), "utf8").split("\n").filter(Boolean)
      : []
  );
  const written = new Map();
  const problems = [];

  const queue = ["/", "/notes", "/about", "/cv", "/feed.xml", "/sitemap.xml", "/robots.txt", "/api/search-index", ...PUBLIC_FILES];
  for (const p of PROJECTS) queue.push(`/api/dossier/${encodeURIComponent(p.slug)}`);
  const seen = new Set();

  try {
    while (queue.length) {
      let urlPath = queue.shift();
      const absolute = urlPath.startsWith("abs:");
      if (absolute) urlPath = urlPath.slice(4);
      const key = urlPath.split("?")[0];
      if (seen.has(key) || SKIP_PREFIXES.some((p) => key.startsWith(p))) continue;
      seen.add(key);
      const res = await fetch(base + urlPath, { headers: { "Accept-Encoding": "identity" }, redirect: "manual" });
      if (absolute && res.status === 404) continue;
      if (res.status >= 300) {
        problems.push(`${res.status} ${urlPath}`);
        continue;
      }
      const type = res.headers.get("content-type") || "";
      const body = Buffer.from(await res.arrayBuffer());
      const rel = targetFor(key, type);
      // Never overwrite a source file (style.css, main.js, robots.txt, …): only files this
      // script created before, or new paths, are written.
      if (fs.existsSync(path.join(ROOT, rel)) && !previous.has(rel)) {
        if (/text\/html|xml|json/.test(type)) problems.push(`refusing to overwrite source file ${rel} for ${urlPath}`);
      } else {
        written.set(rel, body);
      }
      if (/text\/html/.test(type)) for (const link of internalLinks(body.toString("utf8"))) queue.push(link);
    }

    const notFound = await fetch(base + "/__static-export-404__", { headers: { "Accept-Encoding": "identity" } });
    written.set("404.html", Buffer.from(await notFound.arrayBuffer()));
  } finally {
    server.close();
  }

  if (problems.length) throw new Error("static export failed:\n" + problems.join("\n"));

  for (const rel of previous) {
    if (!written.has(rel) && outDir === ROOT) fs.rmSync(path.join(outDir, rel), { force: true });
  }
  for (const [rel, body] of written) {
    fs.mkdirSync(path.dirname(path.join(outDir, rel)), { recursive: true });
    fs.writeFileSync(path.join(outDir, rel), body);
  }
  fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
  const list = [...written.keys()].sort();
  fs.writeFileSync(path.join(outDir, MANIFEST), list.join("\n") + "\n");
  if (!quiet) console.log(`wrote ${list.length} files`);
  return list;
}

module.exports = { exportSite, targetFor, internalLinks, MANIFEST };

if (require.main === module) {
  exportSite().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
