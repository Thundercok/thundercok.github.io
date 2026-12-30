const express = require("express");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const zlib = require("zlib");
const { marked } = require("marked");
const { PROJECTS } = require("./data/projects");
const { renderSchematic } = require("./lib/schematics");
const { renderOgCardSvg } = require("./lib/og-card");
const { highlightCode } = require("./lib/highlight");
const { createRepoSignalsFetcher } = require("./lib/github-repos");
const { negotiateEncoding, createAssetPack } = require("./lib/asset-pack");

const app = express();
app.set("etag", "weak");
const PORT = 3000;
const HOST = "0.0.0.0";
/* Cache-busting version for the client assets: a hash of their bytes, so every deploy that
   changes one of them gets new ?v= URLs. They are served immutable for a year, so a
   hand-maintained number that is not bumped leaves returning visitors on the old file. */
const CLIENT_ASSET_FILES = ["style.css", "main.js", "ink.js", "lib/studio-math.js", "tiny-lm.js", "public/sw.js"];
function computeAssetVersion(files, baseDir = __dirname) {
  const h = crypto.createHash("sha256");
  for (const rel of files) {
    h.update(rel);
    h.update("\0");
    h.update(fs.readFileSync(path.join(baseDir, rel)));
    h.update("\0");
  }
  return h.digest("hex").slice(0, 10);
}
const ASSET_V = computeAssetVersion(CLIENT_ASSET_FILES);
const SITE_URL = process.env.APP_URL || "https://thundercok.github.io";
/* Set by scripts/build-static.js: the exported pages are served by GitHub Pages, which has no
   /api/github-activity or /api/github-repos, so the pages say so instead of fetching them. */
const STATIC_EXPORT = process.env.STATIC_EXPORT === "1";
const COUNT_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const countWord = (n) => COUNT_WORDS[n] || String(n);

const rootDir = __dirname;
const publicDir = path.join(rootDir, "public");
const notesDir = path.join(rootDir, "notes");

/* ---------- lightweight built-in Brotli/Gzip compression + security headers ---------- */
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  const enc = negotiateEncoding(req.headers["accept-encoding"]);
  if (!enc) return next();

  const origSend = res.send.bind(res);
  res.send = function (body) {
    if (
      res.headersSent ||
      !body ||
      res.getHeader("Content-Encoding") ||
      (typeof body !== "string" && !Buffer.isBuffer(body))
    ) {
      return origSend(body);
    }
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
    if (buf.length < 768) return origSend(body);
    const compressed = enc === "br"
      ? zlib.brotliCompressSync(buf, {
          params: {
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
            [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
          },
        })
      : zlib.gzipSync(buf, { level: 6 });
    res.setHeader("Content-Encoding", enc);
    res.setHeader("Vary", "Accept-Encoding");
    res.setHeader("Content-Length", compressed.length);
    return origSend(compressed);
  };
  next();
});

/* ---------- pre-minified + pre-compressed (br/gzip) static asset pipeline ---------- */
app.use((req, res, next) => {
  if (req.path === "/sw.js") res.setHeader("Service-Worker-Allowed", "/");
  next();
});
app.use(
  createAssetPack([
    { route: "/style.css", filePath: path.join(rootDir, "style.css"), contentType: "text/css; charset=utf-8", kind: "css" },
    { route: "/main.js", filePath: path.join(rootDir, "main.js"), contentType: "application/javascript; charset=utf-8", kind: "js" },
    { route: "/ink.js", filePath: path.join(rootDir, "ink.js"), contentType: "application/javascript; charset=utf-8", kind: "js" },
    { route: "/lib/studio-math.js", filePath: path.join(rootDir, "lib", "studio-math.js"), contentType: "application/javascript; charset=utf-8", kind: "js" },
    { route: "/tiny-lm.js", filePath: path.join(rootDir, "tiny-lm.js"), contentType: "application/javascript; charset=utf-8", kind: "js" },
    { route: "/sw.js", filePath: path.join(publicDir, "sw.js"), contentType: "application/javascript; charset=utf-8", kind: "js", cacheControl: "no-cache" },
    { route: "/manifest.webmanifest", filePath: path.join(publicDir, "manifest.webmanifest"), contentType: "application/manifest+json; charset=utf-8", kind: "raw", cacheControl: "public, max-age=3600" },
    { route: "/icon.svg", filePath: path.join(publicDir, "icon.svg"), contentType: "image/svg+xml; charset=utf-8", kind: "raw", cacheControl: "public, max-age=604800, stale-while-revalidate=86400" },
  ])
);

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripMarkdown(md) {
  return String(md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_|~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const renderer = new marked.Renderer();
renderer.code = function (token) {
  const raw = typeof token === "string" ? token : token.text || "";
  const lang = typeof token === "string" ? arguments[1] : token.lang || "";
  const cleanLang = String(lang).trim().split(/\s+/)[0] || "text";
  const safeLang = escapeHtml(cleanLang.toLowerCase());
  return `<pre class="has-code-bar" data-lang="${safeLang}"><code class="language-${safeLang}">${highlightCode(raw, cleanLang)}</code></pre>\n`;
};
marked.setOptions({ gfm: true, breaks: false, renderer });

function formatDate(dateStr) {
  const d = new Date(dateStr + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return { short: dateStr, full: dateStr, iso: dateStr };
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const m = months[d.getUTCMonth()];
  const day = d.getUTCDate();
  const yr = d.getUTCFullYear();
  return { short: `${m} ${day}`, full: `${m} ${day}, ${yr}`, iso: d.toISOString() };
}

function slugifyHeading(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section";
}

function enrichNoteHtml(rawHtml) {
  const headings = [];
  const seen = {};
  const withIds = String(rawHtml || "").replace(/<h2>([\s\S]*?)<\/h2>/g, (_m, inner) => {
    const plain = inner.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
    const base = slugifyHeading(plain);
    seen[base] = (seen[base] || 0) + 1;
    const id = seen[base] === 1 ? base : `${base}-${seen[base]}`;
    headings.push({ id, text: plain });
    return `<h2 id="${escapeHtml(id)}">${inner}<a class="h-anchor" href="#${escapeHtml(id)}" data-copy-anchor="${escapeHtml(id)}" aria-label="Copy link to ${escapeHtml(plain)}">#</a></h2>`;
  });
  const html = withIds
    .replace(/<table>/g, '<div class="table-scroll"><table>')
    .replace(/<\/table>/g, "</table></div>");
  return { html, headings };
}

const JOURNEY_ARCS = [
  { key: "retrospective", num: "00", label: "retrospective" },
  { key: "hardware & dsp", num: "01", label: "hardware & dsp" },
  { key: "optimization & evals", num: "02", label: "optimization & evals" },
  { key: "symbolic & verification", num: "03", label: "symbolic & verification" },
  { key: "local agents & tui", num: "04", label: "local agents & tui" },
  { key: "browser ml & optics", num: "05", label: "browser ml & optics" },
];

let notesMemo = { sig: "", notes: [] };

function loadNotes() {
  if (!fs.existsSync(notesDir)) return [];
  const files = fs.readdirSync(notesDir).filter((f) => f.endsWith(".md")).sort();
  const sig = files
    .map((f) => {
      try {
        const st = fs.statSync(path.join(notesDir, f));
        return `${f}:${st.mtimeMs}:${st.size}`;
      } catch (_e) {
        return `${f}:0:0`;
      }
    })
    .join("|");
  if (notesMemo.sig === sig && notesMemo.notes.length) {
    return notesMemo.notes;
  }
  const notes = files.map((file) => {
    const raw = fs.readFileSync(path.join(notesDir, file), "utf8");
    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    const meta = {};
    let body = raw;
    if (fmMatch) {
      body = fmMatch[2];
      fmMatch[1].split(/\r?\n/).forEach((line) => {
        const idx = line.indexOf(":");
        if (idx > 0) {
          const k = line.slice(0, idx).trim();
          const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
          meta[k] = v;
        }
      });
    }
    const slugMatch = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.md$/);
    const dateStr = meta.date || (slugMatch ? slugMatch[1] : "2026-01-01");
    const slug = slugMatch ? slugMatch[2] : file.replace(/\.md$/, "");
    const title = meta.title || slug.replace(/-/g, " ");
    const description = meta.description || "";
    const projectRef = (meta.demo || "").trim();
    const arc = (meta.arc || "engineering").trim().toLowerCase();
    const stage = (meta.stage || "note").trim().toLowerCase();
    const takeaway = (meta.takeaway || "").trim();
    const tags = (meta.tags || "")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const dates = formatDate(dateStr);
    const plain = stripMarkdown(body);
    const words = plain.split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.round(words / 180));
    const parsed = enrichNoteHtml(marked.parse(body));
    return {
      slug,
      title,
      description,
      projectRef,
      arc,
      stage,
      takeaway,
      tags,
      dateStr,
      dates,
      words,
      readMin,
      headings: parsed.headings,
      plain,
      html: parsed.html,
    };
  });
  notes.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
  notesMemo = { sig, notes };
  return notes;
}

function findRelatedNotes(note, allNotes, limit = 3) {
  if (!note || !Array.isArray(allNotes)) return [];
  const tagSet = new Set(note.tags || []);
  return allNotes
    .filter((other) => other.slug !== note.slug)
    .map((other) => {
      let score = 0;
      if (other.arc && other.arc === note.arc) score += 4;
      for (const t of other.tags || []) {
        if (tagSet.has(t)) score += 2;
      }
      if (note.arc !== "retrospective" && other.arc === "retrospective") score += 1;
      return { other, score };
    })
    .sort((a, b) => b.score - a.score || b.other.dateStr.localeCompare(a.other.dateStr))
    .slice(0, limit)
    .map((x) => x.other);
}

function findCompanionProject(note) {
  if (!note) return null;
  if (note.projectRef) {
    const byRef = PROJECTS.find((p) => p.slug === note.projectRef);
    if (byRef) return byRef;
  }
  return PROJECTS.find((p) => p.noteSlug === note.slug) || null;
}

function renderNoteLedgerRow(n, { isHome = false, detailed = false } = {}) {
  const companion = findCompanionProject(n);
  const searchHay = [n.title, n.description, n.takeaway, n.arc, n.tags.join(" "), companion ? companion.title : ""]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const isRetro = n.arc === "retrospective";
  const metaParts = [n.arc];
  if (n.stage && n.stage !== "note") metaParts.push(n.stage);
  metaParts.push(`${n.readMin} min`);
  if (companion) metaParts.push(companion.title.toLowerCase());
  const sideAction = companion
    ? isHome
      ? `<button type="button" class="nl-side-btn" data-open-dossier="${escapeHtml(companion.slug)}">dossier</button>`
      : `<a class="nl-side-btn" href="/projects/${encodeURIComponent(companion.slug)}">dossier</a>`
    : `<span class="nl-side-tag">overview</span>`;

  return `<li class="nl-row${isRetro ? " is-retro" : ""}" data-arc="${escapeHtml(n.arc)}" data-tags="${escapeHtml(n.tags.join(" "))}" data-readmin="${n.readMin}" data-search="${escapeHtml(searchHay)}">
    <a class="nl-main" href="/notes/${encodeURIComponent(n.slug)}">
      <span class="nl-date-col">
        <time class="nl-date" datetime="${escapeHtml(n.dates.iso)}">${escapeHtml(n.dates.short)}</time>
      </span>
      <span class="nl-copy">
        <span class="nl-title">${escapeHtml(n.title)}</span>
        ${detailed && n.description ? `<span class="nl-desc">${escapeHtml(n.description)}</span>` : ""}
        ${n.takeaway ? `<span class="nl-takeaway">${escapeHtml(n.takeaway)}</span>` : !detailed && n.description ? `<span class="nl-desc">${escapeHtml(n.description)}</span>` : ""}
        <span class="nl-submeta">${escapeHtml(metaParts.join(" · "))}</span>
      </span>
    </a>
    <div class="nl-side">
      ${sideAction}
      <a class="nl-read" href="/notes/${encodeURIComponent(n.slug)}" aria-label="Read ${escapeHtml(n.title)}">read →</a>
    </div>
  </li>`;
}

/* ---------- real GitHub contribution parser + per-year 30-min cache ---------- */
function parseGitHubContributions(html) {
  const days = [];
  const tdRe = /<td\b[^>]*>/gi;
  let m;
  while ((m = tdRe.exec(html)) !== null) {
    const tag = m[0];
    const dateM = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/);
    const lvlM = tag.match(/data-level="(\d)"/);
    if (dateM && lvlM) {
      days.push({ date: dateM[1], level: Math.max(0, Math.min(4, Number(lvlM[1]))) });
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const totalM = html.match(/([\d,]+)\s+contributions?\s+in\s+(?:the\s+last\s+year|\d{4})/i);
  const total = totalM ? Number(totalM[1].replace(/,/g, "")) : null;
  return { total, days };
}

const ghCacheByYear = {};
async function fetchGitHubActivity(yearParam) {
  const raw = String(yearParam || "2026").trim().toLowerCase();
  const isCalendarYear = /^(202[2-9])$/.test(raw);
  const key = isCalendarYear ? raw : "rolling";
  const cached = ghCacheByYear[key];
  if (cached && Date.now() - cached.t < 30 * 60 * 1000) return cached.data;

  const url = isCalendarYear
    ? `https://github.com/users/Thundercok/contributions?from=${key}-01-01&to=${key}-12-31`
    : "https://github.com/users/Thundercok/contributions";

  try {
    const resp = await fetch(url, {
      headers: { "User-Agent": "huy-huynh-portfolio/4.1", Accept: "text/html" },
      signal: AbortSignal.timeout(6000),
    });
    if (resp.ok) {
      const html = await resp.text();
      const parsed = parseGitHubContributions(html);
      if (parsed.days.length >= 28) {
        const data = {
          username: "Thundercok",
          year: key,
          total: parsed.total,
          days: parsed.days,
          source: "github-contributions",
        };
        ghCacheByYear[key] = { t: Date.now(), data };
        return data;
      }
    }
  } catch (e) {}

  if (!isCalendarYear) {
    try {
      const evResp = await fetch("https://api.github.com/users/Thundercok/events/public?per_page=100", {
        headers: { "User-Agent": "huy-huynh-portfolio/4.1", Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(5000),
      });
      if (evResp.ok) {
        const events = await evResp.json();
        const counts = {};
        let total = 0;
        if (Array.isArray(events)) {
          events.forEach((ev) => {
            const d = String(ev.created_at || "").slice(0, 10);
            if (!d) return;
            const n =
              ev.type === "PushEvent" && ev.payload && Array.isArray(ev.payload.commits)
                ? Math.max(1, ev.payload.commits.length)
                : 1;
            counts[d] = (counts[d] || 0) + n;
            total += n;
          });
        }
        const days = [];
        const now = new Date();
        for (let i = 364; i >= 0; i--) {
          const dt = new Date(now.getTime() - i * 86400000);
          const dKey = dt.toISOString().slice(0, 10);
          const c = counts[dKey] || 0;
          const level = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : c <= 6 ? 3 : 4;
          days.push({ date: dKey, level });
        }
        const data = { username: "Thundercok", year: key, total, days, source: "github-events" };
        ghCacheByYear[key] = { t: Date.now(), data };
        return data;
      }
    } catch (e) {}
  }

  return { username: "Thundercok", year: key, total: null, days: [], source: "unavailable" };
}

/* Order live demo websites FIRST, then other projects */
const LIVE_PROJECTS = PROJECTS.filter((p) => p.site);
const OTHER_PROJECTS = PROJECTS.filter((p) => !p.site);
const ORDERED_PROJECTS = [...LIVE_PROJECTS, ...OTHER_PROJECTS];
const fetchRepoSignals = createRepoSignalsFetcher({
  username: "Thundercok",
  projects: ORDERED_PROJECTS,
});

/* ---------- shared HTML helpers ---------- */
function setHtmlCache(res, maxAge = 300) {
  res.setHeader("Cache-Control", `public, max-age=${maxAge}, stale-while-revalidate=3600`);
}

function renderHead({
  title,
  description,
  pathName = "/",
  type = "website",
  ogImagePath = "/og/home.svg",
  ogImageAlt = "Huy Huỳnh — Computer Science Portfolio & Engineering Notes",
  jsonLd = null,
}) {
  const baseUrl = SITE_URL.replace(/\/$/, "");
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const url = escapeHtml(baseUrl + pathName);
  const ogImg = escapeHtml(baseUrl + ogImagePath);
  const ogAlt = escapeHtml(ogImageAlt || title);
  const ldScript = jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : "";

  return `<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="asset-version" content="${ASSET_V}" />${STATIC_EXPORT ? '\n<meta name="site-mode" content="static" />' : ""}
<title>${t}</title>
<meta name="description" content="${d}" />
<meta name="theme-color" content="#fbf9f5" />
<meta name="color-scheme" content="light dark" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="default" />
<meta name="apple-mobile-web-app-title" content="Huy Huỳnh" />
<meta property="og:site_name" content="Huy Huỳnh" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:type" content="${type}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${ogImg}" />
<meta property="og:image:type" content="image/svg+xml" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${ogAlt}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${ogImg}" />
<meta name="twitter:image:alt" content="${ogAlt}" />
<link rel="canonical" href="${url}" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<link rel="icon" type="image/svg+xml" href="/icon.svg" />
<link rel="icon" type="image/png" sizes="192x192" href="/pwa-192x192.png" />
<link rel="alternate" type="application/atom+xml" title="Huy Huỳnh — Engineering Notes" href="/feed.xml" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:opsz,SOFT,wght@9..144,45..50,400;9..144,45..50,600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" media="print" onload="this.media='all'" />
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:opsz,SOFT,wght@9..144,45..50,400;9..144,45..50,600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" /></noscript>
<link rel="stylesheet" href="/style.css?v=${ASSET_V}" />
${ldScript}
<script>
  (function () {
    var t = localStorage.getItem("theme");
    if (t !== "day" && t !== "dusk" && t !== "night") t = "day";
    document.documentElement.dataset.theme = t;
  })();
</script>
<script src="/ink.js?v=${ASSET_V}" defer></script>
<script src="/lib/studio-math.js?v=${ASSET_V}" defer></script>
<script src="/main.js?v=${ASSET_V}" defer></script>`;
}

function renderProjectsMenu() {
  const liveItems = LIVE_PROJECTS.map(
    (p) => `<li>
      <a class="pm-item" href="${escapeHtml(p.site)}" target="_blank" rel="noopener">
        <span class="pm-name">${escapeHtml(p.title.toLowerCase())} ↗</span>
        <span class="pm-sub">${escapeHtml(p.quip || p.subtitle.toLowerCase())}</span>
      </a>
    </li>`
  ).join("");

  const otherItems = OTHER_PROJECTS.map(
    (p) => `<li>
      <a class="pm-item" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">
        <span class="pm-name">${escapeHtml(p.title.toLowerCase())} ↗</span>
        <span class="pm-sub">${escapeHtml(p.quip || p.stack.slice(0, 3).join(" · ").toLowerCase())}</span>
      </a>
    </li>`
  ).join("");

  return `<div class="projects-menu" id="projects-menu" hidden role="menu" aria-label="Projects and live websites">
  <div class="pm-group">
    <div class="pm-label">live websites</div>
    <ul>${liveItems}</ul>
  </div>
  <div class="pm-group">
    <div class="pm-label">github repos &amp; research</div>
    <ul>${otherItems}</ul>
  </div>
  <div class="pm-foot">
    <a href="/#archive" data-close-projects>browse all ${PROJECTS.length} →</a>
    <a href="https://github.com/Thundercok" target="_blank" rel="noopener">github ↗</a>
  </div>
</div>`;
}

/* Captured 3-zone top bar preserved faithfully */
function renderCornerBar(active = "") {
  const link = (href, label, key) =>
    `<a href="${href}" class="ck"${active === key ? ' aria-current="page"' : ""}>${label}</a>`;

  return `<canvas id="ink-canvas" aria-hidden="true"></canvas>
<a class="skip-link" href="#content">skip to content</a>
<header class="corner-wrap">
  <div class="corner">
    <a class="brand" href="/">huy</a>
    <nav class="corner-nav" aria-label="Site navigation">
      <div class="pm-anchor">
        <button type="button" class="ck ck-projects" id="projects-btn" aria-expanded="false" aria-controls="projects-menu">projects<span class="ck-caret" aria-hidden="true">▾</span></button>
        ${renderProjectsMenu()}
      </div>
      ${link("/notes", "notes", "notes")}
      ${link("/about", "about", "about")}
      ${link("/cv", "cv", "cv")}
    </nav>
    <div class="corner-tools">
      <a class="btn-primary corner-cta" href="https://github.com/Thundercok" target="_blank" rel="noopener">github ↗</a>
    </div>
  </div>
</header>`;
}

/* Captured floating Utility Dock preserved faithfully on every page */
function renderUtilityDock() {
  return `<aside class="utility-dock" aria-label="Status bar and quick shortcuts">
  <button type="button" class="dock-btn dock-mood" id="dock-mood" data-theme-toggle title="Cycle day / dusk / night lighting (shortcut: l)" aria-label="Lighting mood: day">day</button>
  <span class="dock-div" aria-hidden="true"></span>
  <button type="button" class="dock-btn dock-ink" id="ink-preset" data-cycle-ink title="Cycle animated watercolor shader preset" aria-label="Ink shader preset: wash">wash</button>
  <span class="dock-div" aria-hidden="true"></span>
  <span class="dock-date" id="desk-clock-date"></span>
  <span class="dock-div" aria-hidden="true"></span>
  <span class="dock-clock" id="desk-clock-full"></span>
  <span class="dock-div" aria-hidden="true"></span>
  <button type="button" class="dock-btn dock-search" id="open-search" aria-label="Open local Int8 semantic search"><kbd>/</kbd> search</button>
</aside>`;
}

function renderFooter() {
  return `<footer class="site-footer">
  <span>huy huỳnh · saigon · taipei · ostrava</span>
  <div class="footer-links">
    <a href="/">home</a>
    <a href="/notes">notes</a>
    <a href="/about">about</a>
    <a href="/cv">cv</a>
    <a href="/feed.xml">rss</a>
    <a href="https://github.com/Thundercok" target="_blank" rel="noopener">github ↗</a>
    <button type="button" id="pwa-install-btn" hidden aria-label="Install app for offline reading">install app</button>
    <button type="button" id="open-shortcuts" aria-label="Keyboard shortcuts guide">keys (?)</button>
    <button type="button" data-email="cathuys69@gmail.com">copy email</button>
  </div>
</footer>`;
}

function renderPaletteHtml() {
  return `<div class="palette" id="palette" hidden role="dialog" aria-modal="true" aria-label="Search projects, notes, and quick actions">
  <div class="palette-box">
    <div class="palette-head">
      <span class="palette-prompt" aria-hidden="true">/</span>
      <input type="text" id="palette-in" placeholder="search projects, notes, or actions (theme, ink, email, cv)…" autocomplete="off" spellcheck="false" aria-label="Search query or command" />
      <button type="button" class="ctrl-btn" id="palette-close" aria-label="Close search">esc</button>
    </div>
    <ul class="palette-list" id="palette-list"></ul>
    <div class="palette-foot">
      <span id="palette-lm-stat">local int8 semantic index · quick actions · 0 api keys</span>
      <span>↑↓ move · ↵ run · ? keys</span>
    </div>
  </div>
</div>
<div class="offline-banner" id="offline-banner" role="status" aria-live="polite" hidden>
  <span class="offline-dot" aria-hidden="true"></span>
  <span>offline mode · reading cached pages &amp; engineering notes</span>
</div>
<div class="site-toast" id="site-toast" role="status" aria-live="polite" hidden></div>
<div class="shortcuts-modal" id="shortcuts-modal" hidden role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
  <div class="shortcuts-box">
    <div class="shortcuts-head">
      <span class="gh-title">keyboard shortcuts</span>
      <button type="button" class="ctrl-btn" id="shortcuts-close" aria-label="Close keyboard shortcuts">esc</button>
    </div>
    <dl class="shortcuts-list">
      <div><dt><kbd>/</kbd> <kbd>⌘K</kbd></dt><dd>open local int8 semantic search</dd></div>
      <div><dt><kbd>l</kbd></dt><dd>cycle day / dusk / night lighting</dd></div>
      <div><dt><kbd>j</kbd> <kbd>k</kbd></dt><dd>step project archive or notes list</dd></div>
      <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>step project dossier, build, or notes</dd></div>
      <div><dt><kbd>?</kbd></dt><dd>toggle this shortcuts guide</dd></div>
      <div><dt><kbd>esc</kbd></dt><dd>close active dialog or menu</dd></div>
    </dl>
  </div>
</div>
<div class="shortcuts-modal" id="ios-install-modal" hidden role="dialog" aria-modal="true" aria-label="Install app on iOS Safari">
  <div class="shortcuts-box">
    <div class="shortcuts-head">
      <span class="gh-title">install for offline reading</span>
      <button type="button" class="ctrl-btn" id="ios-install-close" aria-label="Close install instructions">esc</button>
    </div>
    <div class="ios-install-body">
      <p>Save this portfolio and all cached engineering notes to your Home Screen:</p>
      <ol class="ios-install-steps">
        <li>Tap the <strong>Share</strong> icon in Safari’s bottom toolbar.</li>
        <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
        <li>Tap <strong>Add</strong> — essays you visit stay readable offline.</li>
      </ol>
    </div>
  </div>
</div>`;
}

function renderLiveCard(p, orderedIdx) {
  const num = String(orderedIdx + 1).padStart(2, "0");
  const secondary = [];
  if (p.repo) {
    secondary.push(`<a class="text-link" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">source</a>`);
  }
  if (p.noteSlug) {
    secondary.push(`<a class="text-link" href="/notes/${encodeURIComponent(p.noteSlug)}">note</a>`);
  }
  secondary.push(
    `<button type="button" class="text-link" data-open-dossier="${escapeHtml(p.slug)}">details</button>`
  );

  return `<article class="live-card" data-slug="${escapeHtml(p.slug)}">
  <button type="button" class="live-plate" data-open-dossier="${escapeHtml(p.slug)}" aria-label="Inspect ${escapeHtml(p.title)} architecture schematic">
    <span class="live-plate-bar">
      <span class="meta-idx">${num}</span>
      <span class="live-plate-host">${escapeHtml(p.liveHost || "")}</span>
      <span class="live-plate-inspect">inspect ↗</span>
    </span>
    <span class="live-plate-stage">
      ${renderSchematic(p.schematic, p.title)}
    </span>
  </button>
  <div class="live-card-body">
    <div class="live-title-row">
      <h3 class="live-title">${escapeHtml(p.title)}</h3>
      <span class="live-tag"><span class="live-dot" aria-hidden="true"></span>live · ${escapeHtml(p.year)}</span>
    </div>
    <p class="live-summary">${escapeHtml(p.monitorDesc || p.subtitle)}</p>
    <div class="live-spec-strip">${escapeHtml(p.metric || p.monitorMeta || "")}</div>
    <div class="live-stack-line">${escapeHtml(p.monitorMeta || p.stack.slice(0, 3).join(" · ").toLowerCase())}<span class="repo-signal-inline" data-repo-signal="${escapeHtml(p.slug)}" hidden></span></div>
    <div class="live-actions">
      <a class="btn-primary has-quip" href="${escapeHtml(p.site)}" target="_blank" rel="noopener" data-quip="${escapeHtml(p.quip || "")}">open live site ↗</a>
      <div class="inline-links">${secondary.join("")}</div>
    </div>
  </div>
</article>`;
}

function renderArchiveRow(p, orderedIdx) {
  const num = String(orderedIdx + 1).padStart(2, "0");
  const targetUrl = p.site || p.repo;
  const actionLabel = p.site ? "live site ↗" : "repo ↗";
  const statusText = p.site ? "live" : p.status.toLowerCase();
  const stackLine = p.stack.slice(0, 3).join(" · ").toLowerCase();
  const noteLink = p.noteSlug
    ? `<a class="ar-note-link" href="/notes/${encodeURIComponent(p.noteSlug)}">note</a>`
    : "";

  return `<li class="archive-row" id="${escapeHtml(p.slug)}" data-slug="${escapeHtml(p.slug)}" data-category="${escapeHtml(p.category)}" data-live="${p.site ? "1" : "0"}">
  <span class="ar-idx">${num}</span>
  <div class="ar-main">
    <div class="ar-head-line">
      <button type="button" class="ar-title-btn" data-open-dossier="${escapeHtml(p.slug)}">${escapeHtml(p.title)}</button>
      <span class="ar-status">
        <span class="${p.site ? "ar-live-text" : ""}">${escapeHtml(statusText)}</span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span>${escapeHtml(p.year)}</span>
      </span>
    </div>
    <p class="ar-sub">${escapeHtml(p.subtitle)}</p>
    <div class="ar-specs">
      <span class="ar-metric">${escapeHtml(p.metric || "")}</span>
      <span class="meta-sep" aria-hidden="true">·</span>
      <span class="ar-stack">${escapeHtml(stackLine)}</span>
      <span class="repo-signal-inline" data-repo-signal="${escapeHtml(p.slug)}" hidden></span>
    </div>
  </div>
  <div class="ar-actions">
    ${noteLink}
    <button type="button" class="ctrl-btn" data-open-dossier="${escapeHtml(p.slug)}" aria-label="Inspect ${escapeHtml(p.title)} architecture dossier">dossier</button>
    <a class="ar-ext${p.site ? " ar-ext-live" : ""} has-quip" href="${escapeHtml(targetUrl)}" target="_blank" rel="noopener" data-quip="${escapeHtml(p.quip || "")}">${actionLabel}</a>
  </div>
</li>`;
}

const dossierSlideCache = new Map();

function renderSingleDossierSlide(p, idx) {
  if (dossierSlideCache.has(p.slug)) return dossierSlideCache.get(p.slug);
  const total = String(ORDERED_PROJECTS.length).padStart(2, "0");
  const num = String(idx + 1).padStart(2, "0");
  const targetUrl = p.site || p.repo;
  const primaryLabel = p.site ? "open live site ↗" : "open repo ↗";
  const plateHost = p.liveHost || String(p.repo || "").replace(/^https?:\/\/(www\.)?/, "");
  const decisions = p.decisions.map((d) => `<li>${escapeHtml(d)}</li>`).join("");
  const links = [];
  if (p.site && p.repo) {
    links.push(`<a class="text-link" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">source repo ↗</a>`);
  }
  if (p.weights) {
    links.push(`<a class="text-link" href="${escapeHtml(p.weights)}" target="_blank" rel="noopener">lora weights ↗</a>`);
  }
  if (p.noteSlug) {
    links.push(`<a class="text-link" href="/notes/${encodeURIComponent(p.noteSlug)}">companion note →</a>`);
  }
  if (p.bibtex) {
    links.push(`<button type="button" class="text-link" data-copy-bib="${escapeHtml(p.slug)}">copy bibtex</button>`);
  }
  links.push(`<a class="text-link" href="/projects/${encodeURIComponent(p.slug)}">full page →</a>`);

  const html = `<div class="dossier-pane" data-dossier-pane="${escapeHtml(p.slug)}" data-dossier-idx="${idx}" data-dossier-counter="${num} / ${total}">
  <div class="dossier-grid">
    <div class="dossier-copy">
      <div class="dossier-kicker">${escapeHtml(p.site ? "live website" : p.status.toLowerCase())} · ${escapeHtml(p.category)} · ${escapeHtml(p.year)}</div>
      <h2 class="dossier-title">${escapeHtml(p.title)}</h2>
      <p class="dossier-sub">${escapeHtml(p.subtitle)}</p>
      ${p.metric ? `<div class="dossier-metric">${escapeHtml(p.metric)}</div>` : ""}
      <p class="dossier-repo-signal" data-repo-signal-full="${escapeHtml(p.slug)}" hidden></p>

      <div class="dossier-section">
        <h3>problem</h3>
        <p>${escapeHtml(p.problem)}</p>
      </div>
      <div class="dossier-section">
        <h3>key decisions</h3>
        <ul>${decisions}</ul>
      </div>
      <div class="dossier-section">
        <h3>results &amp; status</h3>
        <p>${escapeHtml(p.results)}</p>
      </div>
    </div>

    <div class="dossier-aside">
      <div class="dossier-schematic-box">
        <div class="dossier-plate-bar">
          <span class="meta-idx">${num}</span>
          <span class="dossier-plate-host">${escapeHtml(plateHost)}</span>
        </div>
        <div class="dossier-plate-stage">
          ${renderSchematic(p.schematic, p.title)}
        </div>
      </div>
      <div class="dossier-stack-block">
        <span class="dossier-stack-label">stack</span>
        <p class="dossier-stack-val">${escapeHtml(p.stack.join(" · "))}</p>
      </div>
      <div class="dossier-cta-stack">
        <a class="btn-primary has-quip" href="${escapeHtml(targetUrl)}" target="_blank" rel="noopener" data-quip="${escapeHtml(p.quip || "")}">${primaryLabel}</a>
        ${links.length ? `<div class="dossier-links">${links.join("")}</div>` : ""}
      </div>
    </div>
  </div>
  ${p.bibtex ? `<script type="text/plain" class="bib-data" data-bib-for="${escapeHtml(p.slug)}">${escapeHtml(p.bibtex)}</script>` : ""}
</div>`;
  dossierSlideCache.set(p.slug, html);
  return html;
}

/* ---------- Home Route: Flowing Editorial Monograph Over Watercolor Backdrop ---------- */
app.get("/", (_req, res) => {
  const notes = loadNotes();
  const liveCount = LIVE_PROJECTS.length;
  const systemsCount = ORDERED_PROJECTS.filter((p) => p.category === "systems").length;
  const researchCount = ORDERED_PROJECTS.filter((p) => p.category === "research").length;

  const liveCardsHtml = LIVE_PROJECTS.map((p) => renderLiveCard(p, ORDERED_PROJECTS.indexOf(p))).join("\n");
  const archiveRowsHtml = ORDERED_PROJECTS.map((p, idx) => renderArchiveRow(p, idx)).join("\n");

  const totalReadMin = notes.reduce((acc, n) => acc + n.readMin, 0);
  const totalWords = notes.reduce((acc, n) => acc + n.words, 0);
  const retroNote = notes.find((n) => n.slug === "across-nine-builds-small-models-and-hard-invariants") || notes[0];
  const arcCounts = {};
  notes.forEach((n) => { arcCounts[n.arc] = (arcCounts[n.arc] || 0) + 1; });
  const homeJourneyArcHtml = [
    `<button type="button" class="journey-arc-btn is-active" data-note-arc="all" aria-pressed="true"><span class="ja-num">all</span><span class="ja-label">full journey</span><span class="ja-count">${notes.length} notes · ${totalReadMin}m</span></button>`,
    ...JOURNEY_ARCS.filter((a) => arcCounts[a.key]).map(
      (a) => `<button type="button" class="journey-arc-btn" data-note-arc="${escapeHtml(a.key)}" aria-pressed="false"><span class="ja-num">${escapeHtml(a.num)}</span><span class="ja-label">${escapeHtml(a.label)}</span><span class="ja-count">${arcCounts[a.key]} ${arcCounts[a.key] === 1 ? "note" : "notes"}</span></button>`
    ),
  ].join("");

  const noteRowsHtml = notes.map((n) => renderNoteLedgerRow(n, { isHome: true, detailed: true })).join("\n");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        name: "Huy Huỳnh",
        url: SITE_URL,
        sameAs: ["https://github.com/Thundercok", "https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora"],
        jobTitle: "Computer Science Student & Systems Engineer",
        knowsAbout: ["Local LLMs", "Fixed-Point DSP", "VRPTW Optimization", "Rust", "C", "Python", "TypeScript"],
      },
      {
        "@type": "WebSite",
        name: "Huy Huỳnh",
        url: SITE_URL,
        description: "Computer science portfolio, live browser tools, architecture schematics, and engineering notes by Huy Huỳnh.",
      },
    ],
  };

  const head = renderHead({
    title: "Huy Huỳnh — Local Models, Solvers & Systems",
    description: `Computer science student building local models, deterministic agent harnesses, routing solvers, and fixed-point pocket audio players across ${PROJECTS.length} builds and ${notes.length} technical essays.`,
    pathName: "/",
    ogImagePath: "/og/home.svg",
    ogImageAlt: "Huy Huỳnh — Local Models, Solvers & Systems Portfolio",
    jsonLd,
  });

  setHtmlCache(res);
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body class="home-page" data-notes-count="${notes.length}">
${renderCornerBar("home")}

<main id="content" class="home-shell">
  <!-- Editorial Split Hero Spread: Intro + Full-Year GitHub Commit Art -->
  <section class="hero-spread" aria-label="Introduction and yearly GitHub commit art">
    <div class="paper-sheet hero-lead">
      <div class="hero-kicker">saigon · taipei · ostrava</div>
      <h1 class="hero-title">hi, i’m huy.</h1>
      <p class="hero-bio">cs student building local models, agent harnesses, routing solvers, and pocket audio players — mostly in python, c, rust, and typescript.</p>
      <div class="hero-actions">
        <a class="btn-primary" href="#live-work">view live sites ↓</a>
        <div class="inline-links">
          <a class="text-link" href="#archive">builds (${PROJECTS.length})</a>
          <a class="text-link" href="#notes">notes (${notes.length})</a>
          <a class="text-link" href="/cv">cv</a>
          <button type="button" class="text-link" data-email="cathuys69@gmail.com">copy email</button>
        </div>
      </div>
      <div class="hero-focus-bar" aria-label="Jump by engineering focus">
        <span class="focus-label">focus</span>
        <button type="button" class="focus-link" data-focus-filter="live">live apps</button>
        <span class="meta-sep" aria-hidden="true">·</span>
        <button type="button" class="focus-link" data-focus-filter="systems">local ai &amp; dsp</button>
        <span class="meta-sep" aria-hidden="true">·</span>
        <button type="button" class="focus-link" data-focus-filter="research">routing &amp; evals</button>
      </div>
    </div>

    <div class="paper-sheet commit-art-sheet${STATIC_EXPORT ? " is-unavailable" : ""}" id="commit-art" aria-label="Yearly GitHub commit art calendar">
      <div class="commit-art-head">
        <span class="gh-title">github commit art</span>
        <div class="commit-art-controls">
          <div class="gh-year-tabs" role="toolbar" aria-label="Select GitHub commit art year">
            <button type="button" class="filter-tab is-active" data-gh-year="2026" aria-pressed="true">2026</button>
            <button type="button" class="filter-tab" data-gh-year="2025" aria-pressed="false">2025</button>
            <button type="button" class="filter-tab" data-gh-year="rolling" aria-pressed="false">last 12m</button>
          </div>
          <a class="gh-handle" href="https://github.com/Thundercok" target="_blank" rel="noopener">@Thundercok ↗</a>
        </div>
      </div>

      <p class="gh-unavailable-msg">the commit art is drawn on my GitHub contribution graph: <a href="https://github.com/Thundercok" target="_blank" rel="noopener">see it on github.com/Thundercok ↗</a></p>
      <div class="gh-calendar-scroll">
        <div class="gh-calendar-frame" id="gh-calendar-frame">
          <div class="gh-month-row" id="gh-months" aria-hidden="true"></div>
          <div class="gh-body-row">
            <div class="gh-weekdays" aria-hidden="true">
              <span></span><span>mon</span><span></span><span>wed</span><span></span><span>fri</span><span></span>
            </div>
            <div class="gh-grid gh-grid-full" id="gh-grid" aria-label="Full-year GitHub commit art contribution heatmap"></div>
          </div>
        </div>
      </div>

      <div class="gh-foot">
        <span class="gh-total" id="gh-total">github.com/Thundercok</span>
        <span class="gh-legend" aria-hidden="true"><span>quiet</span><span class="gh-swatches"><i class="gh-day l0"></i><i class="gh-day l1"></i><i class="gh-day l2"></i><i class="gh-day l3"></i><i class="gh-day l4"></i></span><span>art stroke</span></span>
      </div>
    </div>
  </section>

  <!-- Section 01: Live Websites Showcase -->
  <section class="home-section" id="live-work" aria-labelledby="live-work-title">
    <div class="section-head">
      <div>
        <h2 class="section-title" id="live-work-title">01. Live Websites</h2>
        <p class="section-sub">${countWord(LIVE_PROJECTS.length)} static and interactive ${LIVE_PROJECTS.length === 1 ? "tool" : "tools"} you can open in a browser tab right now.</p>
      </div>
      <a class="section-link" href="#archive">full archive (${PROJECTS.length}) ↓</a>
    </div>
    <div class="live-grid">
      ${liveCardsHtml}
    </div>
  </section>

  <!-- Section 02: Complete Engineering Archive -->
  <section class="home-section" id="archive" aria-labelledby="archive-title">
    <div class="section-head section-head-wrap">
      <div>
        <h2 class="section-title" id="archive-title">02. Systems, Research &amp; Hardware</h2>
        <p class="section-sub">All ${PROJECTS.length} builds — click any title or dossier to inspect the architecture and schematic.</p>
      </div>
      <div class="archive-controls">
        <div class="filter-bar" role="toolbar" aria-label="Filter projects by category">
          <button type="button" class="filter-tab is-active" data-filter="all" aria-pressed="true">all (${PROJECTS.length})</button>
          <button type="button" class="filter-tab" data-filter="live" aria-pressed="false">live (${liveCount})</button>
          <button type="button" class="filter-tab" data-filter="systems" aria-pressed="false">systems (${systemsCount})</button>
          <button type="button" class="filter-tab" data-filter="research" aria-pressed="false">research (${researchCount})</button>
        </div>
        <button type="button" class="ctrl-btn" id="random-dossier-btn" title="Open a random project dossier">random pick</button>
      </div>
    </div>

    <div class="paper-sheet archive-sheet">
      <ul class="archive-list" id="archive-list">
        ${archiveRowsHtml}
      </ul>
      <p class="notes-empty archive-empty" id="archive-empty" hidden>no projects match this filter.</p>
    </div>
  </section>

  <!-- Section 03: Engineering Notes & Developer Journey -->
  <section class="home-section" id="notes" aria-labelledby="notes-title">
    <div class="section-head section-head-wrap">
      <div>
        <h2 class="section-title" id="notes-title">03. Engineering Notes &amp; Journey</h2>
        <p class="section-sub">${notes.length} architecture deep-dives (~${totalWords.toLocaleString()} words · ${totalReadMin} min) spanning every build — from fixed-point C and VRPTW solvers to causal evals, Rust TUIs, and browser optics.</p>
      </div>
      <a class="section-link" href="/notes">full journey archive (${notes.length}) →</a>
    </div>

    <div class="paper-sheet notes-sheet">
      ${retroNote ? `<div class="notes-retro-banner">
        <a class="notes-retro-head" href="/notes/${encodeURIComponent(retroNote.slug)}">
          <div class="notes-retro-copy">
            <span class="notes-retro-kicker">start here · 9-build synthesis · ${retroNote.readMin} min read</span>
            <h3 class="notes-retro-title">${escapeHtml(retroNote.title)}</h3>
            <p class="notes-retro-desc">${escapeHtml(retroNote.description)}</p>
          </div>
          <span class="notes-retro-cta">read essay →</span>
        </a>
        <div class="notes-principles" aria-label="Core systems learnings across nine builds">
          <div class="np-col">
            <span class="np-kicker">01 · invariants outside weights</span>
            <p class="np-body">Q28/Q30 DSP, Z₂⁶ XOR lattices, MST mod-11 checks, O(1) time-slack, and git test gates keep small models honest.</p>
          </div>
          <div class="np-col">
            <span class="np-kicker">02 · honest clocks &amp; sealed splits</span>
            <p class="np-body">300s VRPTW confidence intervals, GSM-Plus null replication, CORRECTION.md, and 12-PDF abstention ablations over cherry-picked demos.</p>
          </div>
          <div class="np-col">
            <span class="np-kicker">03 · local-first close to metal</span>
            <p class="np-body">Fixed-point C on the TempoTec V1, Rust ratatui IPC, 2.23 MB Int8 browser search, and Kubelka-Munk optics with zero cloud lock-in.</p>
          </div>
        </div>
      </div>` : ""}

      <div class="journey-arc-strip home-journey-strip" role="toolbar" aria-label="Filter engineering notes by developer journey chapter">
        ${homeJourneyArcHtml}
      </div>

      <div class="notes-controls notes-controls-bar">
        <span class="notes-live-count" id="notes-live-count">showing ${notes.length} of ${notes.length} notes · ${totalReadMin} min read</span>
        <input type="search" class="notes-search" id="notes-filter-in" placeholder="filter notes or repos…" aria-label="Filter notes" autocomplete="off" spellcheck="false" />
      </div>

      <ul class="note-ledger" id="notes-list">${noteRowsHtml}</ul>
      <p class="notes-empty" id="notes-empty" hidden>no matching notes.</p>
    </div>
  </section>

  <!-- Section 04: Study & Contact -->
  <section class="home-section" id="about-band" aria-labelledby="about-band-title">
    <div class="paper-sheet about-band">
      <div class="about-col">
        <h2 class="about-band-title" id="about-band-title">04. About &amp; Study</h2>
        <p class="about-statement">I practice computer tomfoolery, and things.</p>
        <p class="about-body">Most of my work lives where small local models meet deterministic verification — quantized in-browser retrieval, fixed-point C audio loops on a pocket player, Rust terminal clients, and pre-registered causal evaluations.</p>
      </div>
      <div class="about-col about-col-right">
        <ul class="study-list">
          <li>Ton Duc Thang University, Saigon</li>
          <li>VŠB – Technical University of Ostrava, Moravia-Silesia</li>
          <li>Chinese Culture University, Taipei</li>
        </ul>
        <div class="about-actions">
          <button type="button" class="btn-primary" data-email="cathuys69@gmail.com">copy email</button>
          <a class="text-link" href="/cv">printable cv →</a>
          <a class="text-link" href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">huggingface ↗</a>
          <a class="text-link" href="/feed.xml">atom rss</a>
        </div>
      </div>
    </div>
  </section>
</main>

${renderFooter()}
${renderUtilityDock()}

<!-- Clean Architecture Dossier Modal -->
<div class="dossier-modal" id="dossier-modal" hidden role="dialog" aria-modal="true" aria-label="Project architecture dossier">
  <div class="dossier-box">
    <div class="dossier-head">
      <div class="dossier-nav">
        <button type="button" class="dossier-arrow" id="dossier-prev" aria-label="Previous project (Left arrow)">←</button>
        <span class="dossier-counter" id="dossier-counter">01 / ${String(ORDERED_PROJECTS.length).padStart(2, "0")}</span>
        <button type="button" class="dossier-arrow" id="dossier-next" aria-label="Next project (Right arrow)">→</button>
        <span class="dossier-slug-chip" id="dossier-slug-chip">#agent-p</span>
      </div>
      <div class="dossier-head-tools">
        <button type="button" class="ctrl-btn" id="dossier-copy-link" aria-label="Copy shareable link to this project dossier">copy link</button>
        <button type="button" class="ctrl-btn" id="dossier-close" aria-label="Close project dossier">close · esc</button>
      </div>
    </div>
    <div class="dossier-body" id="dossier-body" data-slugs="${escapeHtml(ORDERED_PROJECTS.map((p) => p.slug).join(","))}">
      <p class="dossier-loading" hidden></p>
    </div>
  </div>
</div>

${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- About Route ---------- */
app.get(["/about", "/about/"], (_req, res) => {
  const head = renderHead({
    title: "About — Huy Huỳnh",
    description: "Background, university study across Saigon, Ostrava, and Taipei, and deterministic systems engineering focus of Huy Huỳnh.",
    pathName: "/about",
    ogImagePath: "/og/about.svg",
    ogImageAlt: "About Huy Huỳnh — Saigon, Taipei, Ostrava",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "About Huy Huỳnh",
      url: SITE_URL.replace(/\/$/, "") + "/about",
      mainEntity: { "@type": "Person", name: "Huy Huỳnh" },
    },
  });

  setHtmlCache(res);
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("about")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/">← home</a>
    <div class="page-nav-tools">
      <button type="button" class="ctrl-btn" data-email="cathuys69@gmail.com">copy email</button>
      <a href="/cv">curriculum vitae →</a>
    </div>
  </div>
  <article class="vellum-sheet sheet">
    <header>
      <p class="note-kicker">background &amp; study · saigon · taipei · ostrava</p>
      <h1 class="note-title">about</h1>
      <p class="note-lead">I practice computer tomfoolery, and things.</p>
    </header>
    <div class="prose">
      <h2>Current focus</h2>
      <p>Local models that run without API keys, agent harnesses backed by deterministic test verification, combinatorial routing solvers under strict wall-clock budgets, and pocket audio players — mostly in Python, C, Rust, TypeScript, and Swift.</p>
      <p>If you want the engineering principles behind these builds, start with the <a href="/notes/across-nine-builds-small-models-and-hard-invariants">retrospective I wrote after the first nine</a>; every build is on the <a href="/#archive">home page</a>.</p>
      <h2>Study</h2>
      <ul>
        <li><strong>Ton Duc Thang University</strong> — Saigon, Vietnam</li>
        <li><strong>VŠB – Technical University of Ostrava</strong> — Moravia-Silesia, Czechia</li>
        <li><strong>Chinese Culture University</strong> — Taipei, Taiwan</li>
      </ul>
      <h2>Contact &amp; Elsewhere</h2>
      <p>
        <a href="https://github.com/Thundercok" target="_blank" rel="noopener">GitHub ↗</a> ·
        <a href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">HuggingFace ↗</a> ·
        <a href="/notes">Engineering Notes</a> ·
        <a href="/cv">Printable CV</a> ·
        <a href="/feed.xml">Atom RSS</a> ·
        <button type="button" class="inline-btn" data-email="cathuys69@gmail.com">cathuys69@gmail.com</button>
      </p>
    </div>
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- Notes Index Route (Full Developer Journey Archive) ---------- */
app.get(["/notes", "/notes/"], (_req, res) => {
  const notes = loadNotes();
  const totalReadMin = notes.reduce((acc, n) => acc + n.readMin, 0);
  const arcCounts = {};
  notes.forEach((n) => { arcCounts[n.arc] = (arcCounts[n.arc] || 0) + 1; });

  const arcCardsHtml = [
    `<button type="button" class="journey-arc-btn is-active" data-note-arc="all" aria-pressed="true">
      <span class="ja-num">all</span>
      <span class="ja-label">full timeline</span>
      <span class="ja-count">${notes.length} notes</span>
    </button>`,
    ...JOURNEY_ARCS.filter((a) => arcCounts[a.key]).map(
      (a) => `<button type="button" class="journey-arc-btn" data-note-arc="${escapeHtml(a.key)}" aria-pressed="false">
        <span class="ja-num">${a.num}</span>
        <span class="ja-label">${escapeHtml(a.label)}</span>
        <span class="ja-count">${arcCounts[a.key]} ${arcCounts[a.key] === 1 ? "note" : "notes"}</span>
      </button>`
    ),
  ].join("");

  const tagCounts = {};
  notes.forEach((n) => n.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
  const topTags = Object.keys(tagCounts)
    .sort((a, b) => tagCounts[b] - tagCounts[a] || a.localeCompare(b))
    .slice(0, 10);
  const tagButtons = [
    `<button type="button" class="filter-tab is-active" data-note-tag="all" aria-pressed="true">all topics</button>`,
    ...topTags.map(
      (t) => `<button type="button" class="filter-tab" data-note-tag="${escapeHtml(t)}" aria-pressed="false">${escapeHtml(t)}</button>`
    ),
  ].join("");

  const items = notes.map((n) => renderNoteLedgerRow(n, { isHome: false, detailed: true })).join("\n");

  const head = renderHead({
    title: "Engineering Notes — Huy Huỳnh",
    description: `${countWord(notes.length)} long-form technical notes on the builds: fixed-point DSP, equal wall-clock VRPTW, symbolic MCP kernels, sealed GSM8K trace interventions, Rust TUIs, and browser optics.`,
    pathName: "/notes",
    ogImagePath: "/og/notes.svg",
    ogImageAlt: "Engineering Notes & Developer Journey — Huy Huỳnh",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Engineering Notes — Huy Huỳnh",
      url: SITE_URL.replace(/\/$/, "") + "/notes",
      description: "Long-form technical essays covering local models, fixed-point C DSP, VRPTW optimization, Rust IPC, and browser optics.",
      numberOfItems: notes.length,
    },
  });

  setHtmlCache(res);
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("notes")}
<main id="content" class="page-shell page-shell-wide">
  <div class="page-nav-row">
    <a href="/">← home</a>
    <a href="/feed.xml">atom feed</a>
  </div>
  <article class="vellum-sheet sheet">
    <header class="sheet-head-row">
      <div>
        <p class="note-kicker">developer journey · saigon · ostrava · taipei</p>
        <h1 class="note-title">engineering notes</h1>
        <p class="tape">${notes.length} entries · ~${totalReadMin} min total · ${PROJECTS.filter((p) => p.noteSlug).length} of ${PROJECTS.length} builds documented with derivations, failures, and honest limits</p>
      </div>
      <input type="search" class="notes-search" id="notes-filter-in" placeholder="filter notes &amp; topics…" aria-label="Filter notes" autocomplete="off" spellcheck="false" />
    </header>

    <div class="journey-arc-strip" role="toolbar" aria-label="Filter by developer journey chapter">
      ${arcCardsHtml}
    </div>

    <div class="notes-controls">
      <div class="notes-tags" role="toolbar" aria-label="Filter notes by topic">${tagButtons}</div>
      <span class="notes-live-count" id="notes-live-count">showing ${notes.length} of ${notes.length} notes · ${totalReadMin} min read</span>
    </div>

    <ul class="note-ledger note-ledger-detailed" id="notes-list">${items}</ul>
    <p class="notes-empty" id="notes-empty" hidden>no matching notes.</p>
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- Single Note Route (Archival Monograph Reader) ---------- */
app.get(["/notes/:slug", "/notes/:slug/"], (req, res) => {
  const notes = loadNotes();
  const idx = notes.findIndex((n) => n.slug === req.params.slug);
  const note = idx >= 0 ? notes[idx] : null;
  if (!note) {
    return renderNotFoundPage(req, res, { kind: "note" });
  }

  const prevNote = idx + 1 < notes.length ? notes[idx + 1] : null;
  const nextNote = idx - 1 >= 0 ? notes[idx - 1] : null;
  const navHtml =
    prevNote || nextNote
      ? `<nav class="note-nav" aria-label="Adjacent notes">
      <div class="note-nav-slot">${
        prevNote
          ? `<span class="note-nav-lbl">← earlier in journey</span><a data-nav-prev href="/notes/${encodeURIComponent(prevNote.slug)}">${escapeHtml(prevNote.title)}</a>`
          : ""
      }</div>
      <div class="note-nav-slot note-nav-right">${
        nextNote
          ? `<span class="note-nav-lbl">next in journey →</span><a data-nav-next href="/notes/${encodeURIComponent(nextNote.slug)}">${escapeHtml(nextNote.title)}</a>`
          : ""
      }</div>
    </nav>`
      : "";

  const companion = findCompanionProject(note);
  const companionLinks = companion
    ? [
        `<a class="btn-primary has-quip" href="${escapeHtml(companion.site || companion.repo)}" target="_blank" rel="noopener" data-quip="${escapeHtml(companion.quip || "")}">${companion.site ? "open live site ↗" : "open repo ↗"}</a>`,
        companion.site && companion.repo
          ? `<a class="text-link" href="${escapeHtml(companion.repo)}" target="_blank" rel="noopener">source repo ↗</a>`
          : "",
        `<a class="text-link" href="/projects/${encodeURIComponent(companion.slug)}">project dossier →</a>`,
      ]
        .filter(Boolean)
        .join("")
    : "";

  const projectCallout = companion
    ? `<section class="note-specimen" aria-label="Companion project architecture">
      <div class="note-specimen-plate">
        ${renderSchematic(companion.schematic, companion.title)}
      </div>
      <div class="note-specimen-body">
        <div class="note-specimen-kicker">companion build · ${escapeHtml(companion.status.toLowerCase())} · ${escapeHtml(companion.year)}</div>
        <h2 class="note-specimen-title">${escapeHtml(companion.title)}</h2>
        ${companion.metric ? `<div class="note-specimen-metric">${escapeHtml(companion.metric)}</div>` : ""}
        <div class="note-specimen-stack">${escapeHtml(companion.stack.join(" · "))}</div>
        <div class="note-specimen-actions">${companionLinks}</div>
      </div>
    </section>`
    : `<div class="note-demo-bar">
      <span>full portfolio archive · ${PROJECTS.length} builds across saigon, ostrava &amp; taipei</span>
      <a class="btn-primary" href="/#archive">browse all ${PROJECTS.length} builds →</a>
    </div>`;

  const tocHtml =
    note.headings && note.headings.length >= 2
      ? `<nav class="note-toc" id="note-toc" aria-label="On this page">
      <span class="note-toc-label">sections</span>
      <ol>${note.headings
        .map(
          (h, i) =>
            `<li><a href="#${escapeHtml(h.id)}" data-toc-link="${escapeHtml(h.id)}"><span class="toc-idx">${String(i + 1).padStart(2, "0")}</span> ${escapeHtml(h.text)}</a></li>`
        )
        .join("")}</ol>
    </nav>`
      : "";

  const related = findRelatedNotes(note, notes, 3);
  const relatedHtml = related.length
    ? `<section class="related-notes" aria-labelledby="related-notes-title">
      <div class="related-notes-head">
        <h2 id="related-notes-title" class="related-notes-title">related engineering notes</h2>
        <a class="related-notes-all" href="/notes">all ${notes.length} notes →</a>
      </div>
      <ul class="related-notes-list">${related
        .map(
          (r) => `<li>
          <a class="rn-link" href="/notes/${encodeURIComponent(r.slug)}">
            <span class="rn-kicker">${escapeHtml(r.arc)} · ${r.readMin} min</span>
            <span class="rn-title">${escapeHtml(r.title)}</span>
            ${r.takeaway ? `<span class="rn-takeaway">${escapeHtml(r.takeaway)}</span>` : ""}
          </a>
        </li>`
        )
        .join("")}</ul>
    </section>`
    : "";

  const tagTape = note.tags.length ? ` · ${note.tags.map(escapeHtml).join(" · ")}` : "";
  const noteOgPath = `/og/note/${encodeURIComponent(note.slug)}.svg`;

  const head = renderHead({
    title: `${note.title} — Huy Huỳnh`,
    description: note.description || "Engineering and research note by Huy Huỳnh.",
    pathName: `/notes/${note.slug}`,
    type: "article",
    ogImagePath: noteOgPath,
    ogImageAlt: `${note.title} — Engineering Note by Huy Huỳnh`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: note.title,
      datePublished: note.dates.iso,
      description: note.description,
      wordCount: note.words,
      keywords: note.tags.join(", "),
      image: SITE_URL.replace(/\/$/, "") + noteOgPath,
      url: SITE_URL.replace(/\/$/, "") + `/notes/${note.slug}`,
      author: { "@type": "Person", name: "Huy Huỳnh", url: SITE_URL },
    },
  });

  const hasToc = Boolean(tocHtml);
  setHtmlCache(res);
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("notes")}
<div class="read-progress" aria-hidden="true"><span id="read-progress-fill"></span></div>
<main id="content" class="page-shell${hasToc ? " page-shell-reader" : ""}">
  <div class="page-nav-row">
    <a href="/notes">← all ${notes.length} notes</a>
    <div class="page-nav-tools">
      <button type="button" class="ctrl-btn" data-copy-url aria-label="Copy link to this note">copy link</button>
      <a href="/">home</a>
    </div>
  </div>
  <div class="note-layout${hasToc ? " has-toc" : ""}">
    ${hasToc ? `<aside class="note-toc-rail" aria-label="Article table of contents">${tocHtml}</aside>` : ""}
    <article class="vellum-sheet sheet">
      <header>
        <p class="note-kicker">${escapeHtml(note.arc)} · ${escapeHtml(note.stage)}</p>
        <h1 class="note-title">${escapeHtml(note.title)}</h1>
        ${note.description ? `<p class="note-lead">${escapeHtml(note.description)}</p>` : ""}
        <p class="tape"><time datetime="${escapeHtml(note.dates.iso)}">${escapeHtml(note.dates.full)}</time> · ${note.readMin} min read · ${note.words} words${tagTape}</p>
      </header>
      ${projectCallout}
      <div class="prose">${note.html}</div>
      ${relatedHtml}
      ${navHtml}
    </article>
  </div>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- Standalone Shareable Project Dossier Route (/projects/:slug) ---------- */
app.get(["/projects/:slug", "/projects/:slug/"], (req, res) => {
  const rawSlug = String(req.params.slug || "").trim().toLowerCase();
  if (rawSlug === "agentp") {
    return res.redirect(301, "/projects/agent-p");
  }
  const idx = ORDERED_PROJECTS.findIndex((p) => p.slug === rawSlug);
  const p = idx >= 0 ? ORDERED_PROJECTS[idx] : null;
  if (!p) {
    return renderNotFoundPage(req, res, { kind: "project" });
  }

  const num = String(idx + 1).padStart(2, "0");
  const total = String(ORDERED_PROJECTS.length).padStart(2, "0");
  const prevProj = ORDERED_PROJECTS[(idx - 1 + ORDERED_PROJECTS.length) % ORDERED_PROJECTS.length];
  const nextProj = ORDERED_PROJECTS[(idx + 1) % ORDERED_PROJECTS.length];
  const targetUrl = p.site || p.repo;
  const primaryLabel = p.site ? "open live site ↗" : "open repo ↗";
  const plateHost = p.liveHost || String(p.repo || "").replace(/^https?:\/\/(www\.)?/, "");
  const notes = loadNotes();
  const companionNote = p.noteSlug ? notes.find((n) => n.slug === p.noteSlug) : null;

  const secondaryLinks = [];
  if (p.site && p.repo) {
    secondaryLinks.push(`<a class="text-link" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">source repo ↗</a>`);
  }
  if (p.weights) {
    secondaryLinks.push(`<a class="text-link" href="${escapeHtml(p.weights)}" target="_blank" rel="noopener">lora weights ↗</a>`);
  }
  if (companionNote) {
    secondaryLinks.push(`<a class="text-link" href="/notes/${encodeURIComponent(companionNote.slug)}">companion note →</a>`);
  }
  if (p.bibtex) {
    secondaryLinks.push(`<button type="button" class="text-link" data-copy-bib="${escapeHtml(p.slug)}">copy bibtex</button>`);
  }

  const decisionsHtml = p.decisions.map((d) => `<li>${escapeHtml(d)}</li>`).join("");
  const ogPath = `/og/project/${encodeURIComponent(p.slug)}.svg`;
  const baseUrl = SITE_URL.replace(/\/$/, "");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": p.site ? "SoftwareApplication" : "SoftwareSourceCode",
    name: p.title,
    description: p.summary || p.subtitle,
    url: baseUrl + `/projects/${p.slug}`,
    codeRepository: p.repo || undefined,
    applicationCategory: p.category === "research" ? "Research" : "DeveloperApplication",
    programmingLanguage: p.stack.slice(0, 4),
    image: baseUrl + ogPath,
    author: { "@type": "Person", name: "Huy Huỳnh", url: SITE_URL },
  };

  const head = renderHead({
    title: `${p.title} — Huy Huỳnh`,
    description: p.summary || p.subtitle,
    pathName: `/projects/${p.slug}`,
    type: "article",
    ogImagePath: ogPath,
    ogImageAlt: `${p.title} — Architecture Dossier by Huy Huỳnh`,
    jsonLd,
  });

  setHtmlCache(res);
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/#archive">← all ${ORDERED_PROJECTS.length} builds</a>
    <div class="page-nav-tools">
      <button type="button" class="ctrl-btn" data-copy-url aria-label="Copy shareable link to ${escapeHtml(p.title)}">copy link</button>
      <a href="/#${encodeURIComponent(p.slug)}">open on home</a>
    </div>
  </div>
  <article class="vellum-sheet sheet project-sheet">
    <header>
      <p class="note-kicker">build ${num} / ${total} · ${escapeHtml(p.site ? "live website" : p.status.toLowerCase())} · ${escapeHtml(p.category)} · ${escapeHtml(p.year)}</p>
      <h1 class="note-title">${escapeHtml(p.title)}</h1>
      <p class="note-lead">${escapeHtml(p.subtitle)}</p>
      ${p.metric ? `<div class="dossier-metric project-metric">${escapeHtml(p.metric)}</div>` : ""}
      <p class="dossier-repo-signal" data-repo-signal-full="${escapeHtml(p.slug)}" hidden></p>
      <div class="project-cta-row">
        <a class="btn-primary has-quip" href="${escapeHtml(targetUrl)}" target="_blank" rel="noopener" data-quip="${escapeHtml(p.quip || "")}">${primaryLabel}</a>
        ${secondaryLinks.length ? `<div class="inline-links">${secondaryLinks.join("")}</div>` : ""}
      </div>
    </header>

    <section class="project-schematic-frame" aria-label="${escapeHtml(p.title)} architecture schematic">
      <div class="dossier-plate-bar">
        <span class="meta-idx">${num}</span>
        <span class="dossier-plate-host">${escapeHtml(plateHost)}</span>
        <span class="project-plate-tag">${escapeHtml(p.stack.slice(0, 3).join(" · ").toLowerCase())}</span>
      </div>
      <div class="project-plate-stage">
        ${renderSchematic(p.schematic, p.title)}
      </div>
    </section>

    <div class="prose project-prose">
      <h2>Problem</h2>
      <p>${escapeHtml(p.problem)}</p>

      <h2>Key Architectural Decisions</h2>
      <ul>${decisionsHtml}</ul>

      <h2>Implementation</h2>
      <p>${escapeHtml(p.implementation)}</p>

      <h2>Results &amp; Status</h2>
      <p>${escapeHtml(p.results)}</p>

      <h2>Technical Stack</h2>
      <p class="tape">${escapeHtml(p.stack.join(" · "))}</p>
      ${p.bibtex ? `<h2>Citation (BibTeX)</h2><pre class="has-code-bar" data-lang="bibtex"><code class="language-bibtex">${escapeHtml(p.bibtex)}</code></pre>` : ""}
    </div>

    ${companionNote ? `<section class="project-companion" aria-labelledby="proj-comp-title">
      <div class="related-notes-head">
        <h2 id="proj-comp-title" class="related-notes-title">companion engineering note</h2>
        <span class="tape">${escapeHtml(companionNote.dates.full)} · ${companionNote.readMin} min read</span>
      </div>
      <a class="rn-link project-companion-card" href="/notes/${encodeURIComponent(companionNote.slug)}">
        <span class="rn-kicker">${escapeHtml(companionNote.arc)} · ${escapeHtml(companionNote.stage)}</span>
        <span class="rn-title">${escapeHtml(companionNote.title)}</span>
        <span class="rn-takeaway">${escapeHtml(companionNote.description || companionNote.takeaway)}</span>
      </a>
    </section>` : ""}

    <nav class="note-nav" aria-label="Adjacent project dossiers">
      <div class="note-nav-slot">
        <span class="note-nav-lbl">← previous build</span>
        <a data-nav-prev href="/projects/${encodeURIComponent(prevProj.slug)}">${escapeHtml(prevProj.title)}</a>
      </div>
      <div class="note-nav-slot note-nav-right">
        <span class="note-nav-lbl">next build →</span>
        <a data-nav-next href="/projects/${encodeURIComponent(nextProj.slug)}">${escapeHtml(nextProj.title)}</a>
      </div>
    </nav>
    ${p.bibtex ? `<script type="text/plain" class="bib-data" data-bib-for="${escapeHtml(p.slug)}">${escapeHtml(p.bibtex)}</script>` : ""}
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- CV Route (Recruiter-Ready & Print-Tuned PDF) ---------- */
app.get(["/cv", "/cv/"], (_req, res) => {
  const head = renderHead({
    title: "Curriculum Vitae — Huy Huỳnh",
    description: "Printable curriculum vitae of Huy Huỳnh: education across Saigon, Ostrava, and Taipei, EACL SRW research, live browser systems, and embedded C/Rust stack.",
    pathName: "/cv",
    ogImagePath: "/og/cv.svg",
    ogImageAlt: "Curriculum Vitae — Huy Huỳnh",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      name: "Curriculum Vitae — Huy Huỳnh",
      url: SITE_URL.replace(/\/$/, "") + "/cv",
      mainEntity: {
        "@type": "Person",
        name: "Huy Huỳnh",
        jobTitle: "Computer Science Student & Systems Engineer",
        sameAs: ["https://github.com/Thundercok", "https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora"],
      },
    },
  });

  setHtmlCache(res);
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("cv")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/">← home</a>
    <div class="page-nav-tools">
      <button type="button" class="ctrl-btn" data-email="cathuys69@gmail.com">copy email</button>
      <button type="button" class="ctrl-btn" data-copy-url aria-label="Copy link to CV">copy link</button>
      <button type="button" class="btn-primary cv-print-btn" onclick="window.print()">print / save pdf</button>
    </div>
  </div>
  <article class="vellum-sheet sheet cv-sheet">
    <header class="cv-head">
      <div class="cv-head-top">
        <div>
          <h1 class="note-title cv-name">huy huỳnh</h1>
          <p class="cv-role">Computer Science Student · Local Models, Deterministic Verification, Optimization &amp; Embedded Systems</p>
        </div>
        <div class="cv-loc">saigon · taipei · ostrava</div>
      </div>
      <div class="cv-contact-row">
        <a href="mailto:cathuys69@gmail.com">cathuys69@gmail.com</a>
        <span class="meta-sep" aria-hidden="true">·</span>
        <a href="https://github.com/Thundercok" target="_blank" rel="noopener">github.com/Thundercok</a>
        <span class="meta-sep" aria-hidden="true">·</span>
        <a href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">huggingface.co/thundercockk</a>
        <span class="meta-sep" aria-hidden="true">·</span>
        <a href="/notes">engineering notes (10)</a>
      </div>
    </header>

    <section class="cv-section" aria-labelledby="cv-edu">
      <h2 id="cv-edu" class="cv-sec-title">Education</h2>
      <ul class="cv-edu-list">
        <li><span><strong>Ton Duc Thang University</strong> — B.Sc. Computer Science</span><span class="cv-item-meta">Saigon, Vietnam</span></li>
        <li><span><strong>VŠB – Technical University of Ostrava</strong> — Exchange Study</span><span class="cv-item-meta">Moravia-Silesia, Czechia</span></li>
        <li><span><strong>Chinese Culture University</strong> — Exchange Study</span><span class="cv-item-meta">Taipei, Taiwan</span></li>
      </ul>
    </section>

    <section class="cv-section" aria-labelledby="cv-res">
      <h2 id="cv-res" class="cv-sec-title">Research &amp; Preprints</h2>
      <div class="cv-items">
        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">Reasoning Trace Interventions <span class="cv-item-tag">EACL 2027 SRW · submitted</span></h3>
            <span class="cv-item-meta">2026 · PyTorch · LoRA · Qwen3-8B</span>
          </div>
          <p class="cv-item-desc">Pre-registered counterfactual step edits on Qwen3-8B over 671 sealed GSM8K traces (81.1% CF vs. 76.3% SFT), paired with raw audit logs, CORRECTION.md, and transparent null replication on GSM-Plus.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/local-lm-maker/tree/main/archive/h1_h7_20261221" target="_blank" rel="noopener">code ↗</a>
            <a href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">weights ↗</a>
            <a href="/notes/sealed-gsm8k-counterfactual-traces">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">Tri-Level VRPTW Hybrid Optimizer <span class="cv-item-tag">Archived</span></h3>
            <span class="cv-item-meta">2026 · Python · Numba JIT · HiGHS MILP</span>
          </div>
          <p class="cv-item-desc">Dueling DDQN operator selector, Numba-compiled ALNS with O(1) time-window slack checks, and HiGHS set-partitioning benchmarked under equal 300s wall-clock budgets across 74 Solomon/Gehring-Homberger instances.</p>
          <div class="cv-item-links">
            <a href="https://vrptw-research-optimization.vercel.app" target="_blank" rel="noopener">live site ↗</a>
            <a href="https://github.com/Thundercok/vrptw-neural-hybrid-optimizer" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/equal-wall-clock-vrptw">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">Archetype Symbolic Kernels</h3>
            <span class="cv-item-meta">2026 · Python · MCP Server · Z₂⁶ Bitwise Algebra</span>
          </div>
          <p class="cv-item-desc">Deterministic Python kernels and Model Context Protocol oracle compiling I Ching hexagram transitions (6-bit XOR lattice, nuclear trigrams), Tarot, and Lenormand spreads out of token prediction into verified state machines.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/archetype-symbolic-reasoning" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/i-ching-z2-6-lattice-and-verified-intake">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">Verified Document Intake</h3>
            <span class="cv-item-meta">2026 · TypeScript · Deterministic Verifiers · Abstain Gates</span>
          </div>
          <p class="cv-item-desc">Separates probabilistic OCR extraction from deterministic Vietnamese administrative validators (CCCD province/century structure, MST mod-11 checksums, amount-in-words cross-checks) with explicit accept/abstain gates.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/verified-document-intake" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/verified-document-intake-abstain-gates">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">local-lm-maker <span class="cv-item-tag">In progress</span></h3>
            <span class="cv-item-meta">2026 · Python · PyTorch · MLX · LoRA</span>
          </div>
          <p class="cv-item-desc">A method for making a small, private language model for one narrow job on your own machine, tested with pre-registered criteria and frozen test sets. On 386 human-written requests, a fine-tuned 0.5B model chose the right tool or refusal 78.2% to 90.2% of the time across three seeds, against 74.6% for a 2.5M-parameter-per-model ensemble trained from scratch on the same data.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/local-lm-maker" target="_blank" rel="noopener">code ↗</a>
          </div>
        </div>
      </div>
    </section>

    <section class="cv-section" aria-labelledby="cv-sys">
      <h2 id="cv-sys" class="cv-sec-title">Selected Systems</h2>
      <div class="cv-items">
        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">Agent-P <span class="cv-item-tag">Local build</span></h3>
            <span class="cv-item-meta">2026 · TypeScript · PDF.js · potion-base-2M · IndexedDB</span>
          </div>
          <p class="cv-item-desc">Offline browser PDF reader pairing PDF.js, compact potion-base-2M (2.23 MB) semantic indexing with int8 passage vectors in IndexedDB (4× smaller than FP32 per vector), on-demand Tesseract.js OCR, optional SmolLM2-135M Highlight-to-Ask, and a public 12-PDF / 144-question retrieval ablation.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/agent-p" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/describe-to-flip-tiny-lm-in-a-browser">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">TempoTec V1 Player &amp; Firmware Tooling</h3>
            <span class="cv-item-meta">2026 · C · Q28/Q30 Fixed-Point DSP · ALSA</span>
          </div>
          <p class="cv-item-desc">Standalone zero-heap C music player with a 5-band RBJ biquad equalizer split across Q28/Q30 integer taps so +12 dB boosts never saturate int32 on a $60 pocket audio player at 48 kHz.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/tempotec-v1-multitool" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/fixed-point-eq-without-an-fpu">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">RAT — Recursive Agentic Tasking</h3>
            <span class="cv-item-meta">2026 · Python · Thompson-Sampling Bandit (shadow) · Git Worktrees</span>
          </div>
          <p class="cv-item-desc">Local-first coding-agent harness combining rule-based lane routing, a shadow-mode Thompson-sampling bandit, Token Diet context compression, and races in throwaway git worktrees judged by a rule-based verifier that checks each agent's claims against its raw logs and git diff.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/recursive-agentic-tasking-harness" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/rat-bandit-routing-and-git-worktrees">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">Discreet Messenger</h3>
            <span class="cv-item-meta">2026 · Rust · ratatui · Stdio JSON-Lines IPC</span>
          </div>
          <p class="cv-item-desc">Local-first Facebook Messenger client: a Rust TUI and a 127.0.0.1 web UI behind a spreadsheet disguise, with the connector in a separate AGPL process over JSON-lines. Encrypted chats are implemented and unit-tested; real-account verification is in progress.</p>
          <div class="cv-item-links">
            <a href="https://github.com/Thundercok/discrete-messenger" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/aio-cli-rust-ratatui-json-lines">field note →</a>
          </div>
        </div>

        <div class="cv-item">
          <div class="cv-item-head">
            <h3 class="cv-item-title">GlowUp Optical Try-On <span class="cv-item-tag">Live</span></h3>
            <span class="cv-item-meta">2026 · TypeScript · MediaPipe · Kubelka-Munk · CIELAB</span>
          </div>
          <p class="cv-item-desc">Client-side PWA combining MediaPipe 478-point face landmarks, Bradford D65 chromatic adaptation, finite-layer Kubelka-Munk pigment scattering, and CIEDE2000 matching across 457 shades.</p>
          <div class="cv-item-links">
            <a href="https://thundercok.github.io/beauty-ai-consultant/" target="_blank" rel="noopener">live site ↗</a>
            <a href="https://github.com/Thundercok/beauty-ai-consultant" target="_blank" rel="noopener">code ↗</a>
            <a href="/notes/kubelka-munk-lipstick-in-a-pwa">field note →</a>
          </div>
        </div>
      </div>
    </section>

    <section class="cv-section" aria-labelledby="cv-stack">
      <h2 id="cv-stack" class="cv-sec-title">Languages &amp; Tools</h2>
      <dl class="cv-skills-grid">
        <div><dt>Languages</dt><dd>Python, C, C++, Rust, TypeScript, Swift</dd></div>
        <div><dt>ML &amp; Optimization</dt><dd>PyTorch, LoRA, Numba JIT, HiGHS MILP, Contextual Bandits, MCP</dd></div>
        <div><dt>Systems, Audio &amp; Web</dt><dd>Fixed-Point DSP, Embedded Linux / ALSA, ratatui, WebAssembly, PDF.js, IndexedDB, WebGL2</dd></div>
      </dl>
    </section>
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- Dynamic OpenGraph Share Cards (1200×630 Archival SVG) ---------- */
function sendOgSvg(res, svg, status = 200) {
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    status === 200 ? "public, max-age=86400, stale-while-revalidate=604800" : "public, max-age=300"
  );
  res.status(status).send(svg);
}

app.get("/og/home.svg", (_req, res) => {
  const notes = loadNotes();
  sendOgSvg(
    res,
    renderOgCardSvg({
      kicker: "saigon · taipei · ostrava",
      badge: "portfolio & monograph",
      title: "huy huỳnh — local models, solvers & systems",
      subtitle: "cs student building local models, agent harnesses, routing solvers, and fixed-point pocket audio players.",
      meta: `${PROJECTS.length} builds · ${LIVE_PROJECTS.length} live sites · ${notes.length} engineering notes`,
    })
  );
});

app.get("/og/cv.svg", (_req, res) => {
  sendOgSvg(
    res,
    renderOgCardSvg({
      kicker: "curriculum vitae · printable pdf",
      badge: "saigon · ostrava · taipei",
      title: "huy huỳnh — systems & research cv",
      subtitle: "EACL 2027 SRW submission on trace interventions, Numba/HiGHS VRPTW, Agent-P browser ML, Q28/Q30 C DSP, and Rust TUIs.",
      meta: "python · c · c++ · rust · typescript · swift",
    })
  );
});

app.get("/og/notes.svg", (_req, res) => {
  const notes = loadNotes();
  const totalMin = notes.reduce((acc, n) => acc + n.readMin, 0);
  sendOgSvg(
    res,
    renderOgCardSvg({
      kicker: "developer journey · architecture deep-dives",
      badge: "engineering notes",
      title: "across nine builds: small models & hard invariants",
      subtitle: "Derivations, failure modes, honest wall-clock benchmarks, and systems learnings from every shipped repository.",
      meta: `${notes.length} long-form essays · ~${totalMin} min total reading`,
    })
  );
});

app.get("/og/about.svg", (_req, res) => {
  sendOgSvg(
    res,
    renderOgCardSvg({
      kicker: "background & study",
      badge: "about huy huỳnh",
      title: "i practice computer tomfoolery, and things.",
      subtitle: "Ton Duc Thang University (Saigon) · VŠB–TUO (Ostrava) · Chinese Culture University (Taipei).",
      meta: "local-first ai · deterministic verification · embedded audio",
    })
  );
});

app.get("/og/note/:slug.svg", (req, res) => {
  const notes = loadNotes();
  const note = notes.find((n) => n.slug === req.params.slug);
  if (!note) {
    return sendOgSvg(
      res,
      renderOgCardSvg({
        kicker: "engineering note",
        badge: "archive",
        title: "huy huỳnh — engineering notes",
        subtitle: "Architecture deep-dives across local models, optimization, and embedded systems.",
        meta: `${notes.length} essays · thundercok.github.io`,
      }),
      404
    );
  }
  sendOgSvg(
    res,
    renderOgCardSvg({
      kicker: `${note.arc} · ${note.stage}`,
      badge: `${note.dates.full} · ${note.readMin} min read`,
      title: note.title,
      subtitle: note.description || note.takeaway || "Engineering and research note by Huy Huỳnh.",
      meta: note.tags.length ? note.tags.slice(0, 4).join(" · ") : `${note.words} words`,
    })
  );
});

app.get("/og/project/:slug.svg", (req, res) => {
  const rawSlug = String(req.params.slug || "").trim().toLowerCase();
  const idx = ORDERED_PROJECTS.findIndex((p) => p.slug === rawSlug);
  const p = idx >= 0 ? ORDERED_PROJECTS[idx] : null;
  if (!p) {
    return sendOgSvg(
      res,
      renderOgCardSvg({
        kicker: "engineering dossier",
        badge: "portfolio",
        title: "huy huỳnh — systems & research builds",
        subtitle: `Architecture schematics and technical dossiers across ${ORDERED_PROJECTS.length} repositories.`,
        meta: `${ORDERED_PROJECTS.length} builds · thundercok.github.io`,
      }),
      404
    );
  }
  const num = String(idx + 1).padStart(2, "0");
  sendOgSvg(
    res,
    renderOgCardSvg({
      kicker: `build ${num} · ${p.site ? "live website" : p.status.toLowerCase()} · ${p.year}`,
      badge: `${p.category} dossier`,
      title: p.title,
      subtitle: p.subtitle,
      meta: p.metric || p.stack.slice(0, 4).join(" · ").toLowerCase(),
    })
  );
});

/* ---------- PWA Manifest, Service Worker & Robots ---------- */
app.get("/manifest.webmanifest", (_req, res) => {
  res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.sendFile(path.join(publicDir, "manifest.webmanifest"));
});

app.get("/sw.js", (_req, res) => {
  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Service-Worker-Allowed", "/");
  res.sendFile(path.join(publicDir, "sw.js"));
});

app.get("/robots.txt", (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.type("text/plain; charset=utf-8").send(
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL.replace(/\/$/, "")}/sitemap.xml\n`
  );
});

/* ---------- API, Atom RSS & Sitemap ---------- */
app.get("/api/search-index", (_req, res) => {
  const notes = loadNotes().map((n) => ({
    id: "note:" + n.slug,
    kind: "note",
    title: n.title,
    sub: `${n.dates.short} · ${n.readMin} min${n.tags.length ? " · " + n.tags.slice(0, 2).join(", ") : ""}`,
    text: `${n.description} ${n.plain.slice(0, 900)}`,
    tags: n.tags,
    href: `/notes/${encodeURIComponent(n.slug)}`,
  }));
  const projects = ORDERED_PROJECTS.map((p) => ({
    id: "proj:" + p.slug,
    kind: p.site ? "live" : p.category,
    title: p.title,
    sub: p.quip || p.subtitle,
    text: `${p.summary} ${p.problem} ${p.implementation} ${p.results}`,
    tags: p.tags,
    slug: p.slug,
    url: p.site || p.repo,
    href: `/projects/${encodeURIComponent(p.slug)}`,
  }));
  const pages = [
    { id: "page:about", kind: "page", title: "About Huy Huỳnh", sub: "Saigon · Taipei · Ostrava", text: "about bio study tdtu ostrava taipei focus", href: "/about", tags: ["page"] },
    { id: "page:notes", kind: "page", title: "Engineering Notes", sub: "All local markdown essays", text: "notes blog essays writing archive", href: "/notes", tags: ["page"] },
    { id: "page:cv", kind: "page", title: "Curriculum Vitae", sub: "Education, research, systems & print PDF", text: "cv resume education publications stack", href: "/cv", tags: ["page"] },
  ];
  res.setHeader("Cache-Control", "public, max-age=600, stale-while-revalidate=3600");
  res.json([...projects, ...notes, ...pages]);
});

app.get("/api/github-activity", async (req, res) => {
  const year = req.query && req.query.year ? String(req.query.year) : "2026";
  const data = await fetchGitHubActivity(year);
  res.setHeader("Cache-Control", "public, max-age=900, stale-while-revalidate=1800");
  res.json(data);
});

app.get("/api/dossier/:slug", (req, res) => {
  const raw = String(req.params.slug || "");
  const norm = raw === "agentp" ? "agent-p" : raw;
  const idx = ORDERED_PROJECTS.findIndex((p) => p.slug === norm);
  if (idx < 0) return res.status(404).json({ error: "not_found" });
  const p = ORDERED_PROJECTS[idx];
  const total = ORDERED_PROJECTS.length;
  const counter = `${String(idx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  res.json({
    slug: p.slug,
    idx,
    total,
    counter,
    html: renderSingleDossierSlide(p, idx),
  });
});

app.get("/api/github-repos", async (_req, res) => {
  const data = await fetchRepoSignals();
  res.setHeader("Cache-Control", "public, max-age=900, stale-while-revalidate=1800");
  res.json(data);
});

app.get("/feed.xml", (_req, res) => {
  const notes = loadNotes();
  const updated = notes.length ? notes[0].dates.iso : new Date().toISOString();
  const entries = notes
    .map(
      (n) => `  <entry>
    <title>${escapeHtml(n.title)}</title>
    <link href="${SITE_URL}/notes/${encodeURIComponent(n.slug)}" />
    <id>${SITE_URL}/notes/${encodeURIComponent(n.slug)}</id>
    <updated>${escapeHtml(n.dates.iso)}</updated>
    <summary>${escapeHtml(n.description)}</summary>
    <content type="html">${escapeHtml(n.html)}</content>
  </entry>`
    )
    .join("\n");

  res.setHeader("Cache-Control", "public, max-age=600, stale-while-revalidate=3600");
  res.type("application/atom+xml; charset=utf-8");
  res.send(`<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Huy Huỳnh</title>
  <subtitle>cs student. local models, agent harnesses, solvers and pocket audio players.</subtitle>
  <link href="${SITE_URL}/feed.xml" rel="self" />
  <link href="${SITE_URL}/" />
  <id>${SITE_URL}/</id>
  <updated>${escapeHtml(updated)}</updated>
  <author><name>Huy Huỳnh</name></author>
${entries}
</feed>`);
});

app.get("/sitemap.xml", (_req, res) => {
  const notes = loadNotes();
  const urls = [
    "/",
    "/about",
    "/notes",
    "/cv",
    ...ORDERED_PROJECTS.map((p) => `/projects/${encodeURIComponent(p.slug)}`),
    ...notes.map((n) => `/notes/${encodeURIComponent(n.slug)}`),
  ];
  const xml = urls.map((u) => `  <url><loc>${escapeHtml(SITE_URL + u)}</loc></url>`).join("\n");
  res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  res.type("application/xml; charset=utf-8");
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>`);
});

/* ---------- Smart Static Asset Caching (Immutable ?v= + Public Icons) ---------- */
app.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    if (req.query && req.query.v) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    } else if (/\.(png|svg|ico|webp|woff2?)$/i.test(req.path)) {
      res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
    } else if (/\.(css|js)$/i.test(req.path)) {
      res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    }
  }
  next();
});

app.use(
  express.static(publicDir, {
    dotfiles: "ignore",
    index: false,
    cacheControl: false,
  })
);


/* ---------- Archival 404 Catch-All ---------- */
function renderNotFoundPage(req, res, { kind = "page" } = {}) {
  const notes = loadNotes().slice(0, 3);
  const safePath = escapeHtml(req.originalUrl || req.path || "/");
  const isNote = kind === "note";
  const isProject = kind === "project";
  const titleText = isNote
    ? "Note Not Found — Huy Huỳnh"
    : isProject
    ? "Project Not Found — Huy Huỳnh"
    : "404 Page Not Found — Huy Huỳnh";
  const kickerText = isNote ? "missing entry" : isProject ? "missing build" : "unmapped route";
  const h1Text = isNote ? "note not found." : isProject ? "project not found." : "page not found.";
  const head = renderHead({
    title: titleText,
    description: "The requested page could not be found in Huy Huỳnh's portfolio archive.",
    pathName: req.path || "/404",
    ogImagePath: "/og/home.svg",
  });
  res.setHeader("Cache-Control", "no-store");
  res.status(404).type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar(isNote ? "notes" : "")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/">← home</a>
    <a href="/notes">engineering notes →</a>
  </div>
  <article class="vellum-sheet sheet not-found-sheet">
    <header>
      <p class="note-kicker">error 404 · ${kickerText}</p>
      <h1 class="note-title">${h1Text}</h1>
      <p class="note-lead">Nothing lives at <code class="nf-path">${safePath}</code> in this archive.</p>
    </header>
    <div class="nf-actions">
      <button type="button" class="btn-primary" id="open-search-404" data-open-search>search archive (/)</button>
      <div class="inline-links">
        <a class="text-link" href="/">home</a>
        <a class="text-link" href="/#live-work">live sites (${LIVE_PROJECTS.length})</a>
        <a class="text-link" href="/notes">all notes</a>
        <a class="text-link" href="/about">about</a>
        <a class="text-link" href="/cv">printable cv</a>
      </div>
    </div>
    ${notes.length ? `<section class="related-notes nf-recent" aria-labelledby="nf-recent-title">
      <div class="related-notes-head">
        <h2 id="nf-recent-title" class="related-notes-title">recent engineering notes</h2>
        <a class="related-notes-all" href="/notes">view archive →</a>
      </div>
      <ul class="related-notes-list">${notes
        .map(
          (n) => `<li>
          <a class="rn-link" href="/notes/${encodeURIComponent(n.slug)}">
            <span class="rn-kicker">${escapeHtml(n.arc)} · ${n.readMin} min</span>
            <span class="rn-title">${escapeHtml(n.title)}</span>
          </a>
        </li>`
        )
        .join("")}</ul>
    </section>` : ""}
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
}

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Not found", path: req.path });
  }
  return renderNotFoundPage(req, res);
});

/* Errors such as a malformed %-escape in a URL: Express's default error page prints the stack
   trace and the server's file paths, so answer with a short status message instead. */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const status = err && Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error(err);
  if (res.headersSent) return res.end();
  const message = status < 500 ? "Bad request" : "Server error";
  res.setHeader("Cache-Control", "no-store");
  if (req.path.startsWith("/api/")) return res.status(status).json({ error: message });
  return res.status(status).type("text/plain; charset=utf-8").send(message);
});

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

module.exports = { app, parseGitHubContributions, loadNotes, findRelatedNotes, ASSET_V, computeAssetVersion, CLIENT_ASSET_FILES };
