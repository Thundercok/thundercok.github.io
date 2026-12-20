const express = require("express");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { marked } = require("marked");
const { PROJECTS } = require("./data/projects");
const { renderSchematic } = require("./lib/schematics");

const app = express();
const PORT = 3000;
const HOST = "0.0.0.0";
const ASSET_V = "32";
const SITE_URL = process.env.APP_URL || "https://thundercok.github.io";

const rootDir = __dirname;
const notesDir = path.join(rootDir, "notes");

/* ---------- lightweight built-in gzip compression + security headers ---------- */
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  const accept = String(req.headers["accept-encoding"] || "");
  if (!accept.includes("gzip")) return next();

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
    if (buf.length < 1024) return origSend(body);
    const gz = zlib.gzipSync(buf, { level: 6 });
    res.setHeader("Content-Encoding", "gzip");
    res.setHeader("Vary", "Accept-Encoding");
    res.setHeader("Content-Length", gz.length);
    return origSend(gz);
  };
  next();
});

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

function highlightCode(code) {
  const tokenRe =
    /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|fn|def|class|struct|enum|impl|pub|use|return|if|else|for|while|match|import|from|as|async|await|try|catch|true|false|null|None|True|False|void|int|int32_t|uint32_t|float|double|static|inline|export|function)\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b0x[0-9a-fA-F]+\b)/g;
  let out = "";
  let last = 0;
  let m;
  while ((m = tokenRe.exec(code)) !== null) {
    if (m.index > last) out += escapeHtml(code.slice(last, m.index));
    const tok = m[0];
    let cls = "tok-kw";
    if (tok.startsWith("//") || tok.startsWith("#") || tok.startsWith("/*")) cls = "tok-com";
    else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) cls = "tok-str";
    else if (/^(?:\d|0x)/.test(tok)) cls = "tok-num";
    out += `<span class="${cls}">${escapeHtml(tok)}</span>`;
    last = tokenRe.lastIndex;
  }
  if (last < code.length) out += escapeHtml(code.slice(last));
  return out;
}

const renderer = new marked.Renderer();
renderer.code = function (token) {
  const raw = typeof token === "string" ? token : token.text || "";
  const lang = typeof token === "string" ? arguments[1] : token.lang || "";
  const safeLang = escapeHtml(String(lang).trim().split(/\s+/)[0] || "text");
  return `<pre data-lang="${safeLang}"><code class="language-${safeLang}">${highlightCode(raw)}</code></pre>\n`;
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

function loadNotes() {
  if (!fs.existsSync(notesDir)) return [];
  const files = fs.readdirSync(notesDir).filter((f) => f.endsWith(".md"));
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
    const tags = (meta.tags || "")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const dates = formatDate(dateStr);
    const plain = stripMarkdown(body);
    const words = plain.split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.round(words / 180));
    return {
      slug,
      title,
      description,
      projectRef,
      tags,
      dateStr,
      dates,
      readMin,
      plain,
      html: marked.parse(body),
    };
  });
  notes.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
  return notes;
}

function findCompanionProject(note) {
  if (!note) return null;
  if (note.projectRef) {
    const byRef = PROJECTS.find((p) => p.slug === note.projectRef);
    if (byRef) return byRef;
  }
  return PROJECTS.find((p) => p.noteSlug === note.slug) || null;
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

/* ---------- shared HTML helpers ---------- */
function renderHead({ title, description, pathName = "/", type = "website", jsonLd = null }) {
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const url = escapeHtml(SITE_URL.replace(/\/$/, "") + pathName);
  const ldScript = jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : "";

  return `<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${t}</title>
<meta name="description" content="${d}" />
<meta name="theme-color" content="#fbf9f5" />
<meta name="color-scheme" content="light dark" />
<meta property="og:site_name" content="huy huỳnh" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:type" content="${type}" />
<meta property="og:url" content="${url}" />
<meta name="twitter:card" content="summary" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<link rel="canonical" href="${url}" />
<link rel="alternate" type="application/atom+xml" title="huy huỳnh — notes" href="/feed.xml" />
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='4' y='4' width='56' height='56' rx='10' fill='%23fbf9f5' stroke='%23141413' stroke-width='4'/><circle cx='32' cy='32' r='14' fill='none' stroke='%23141413' stroke-width='3.5'/><circle cx='32' cy='32' r='5' fill='%231d4ed8'/></svg>" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:opsz,SOFT,wght@9..144,45..50,400;9..144,45..50,600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" />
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
  <span class="dock-date" id="desk-clock-date">sun dec 20</span>
  <span class="dock-div" aria-hidden="true"></span>
  <span class="dock-clock" id="desk-clock-full">00:00:00</span>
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
    <button type="button" id="open-shortcuts" aria-label="Keyboard shortcuts guide">keys (?)</button>
    <button type="button" data-email="cathuys69@gmail.com">copy email</button>
  </div>
</footer>`;
}

function renderPaletteHtml() {
  return `<div class="palette" id="palette" hidden role="dialog" aria-modal="true" aria-label="Search projects and notes">
  <div class="palette-box">
    <div class="palette-head">
      <span class="palette-prompt" aria-hidden="true">/</span>
      <input type="text" id="palette-in" placeholder="describe a project, repo, or note…" autocomplete="off" spellcheck="false" aria-label="Search query" />
      <button type="button" class="ctrl-btn" id="palette-close" aria-label="Close search">esc</button>
    </div>
    <ul class="palette-list" id="palette-list"></ul>
    <div class="palette-foot">
      <span id="palette-lm-stat">local int8 semantic index · zero api keys</span>
      <span>↑↓ move · ↵ open · ? keys</span>
    </div>
  </div>
</div>
<div class="shortcuts-modal" id="shortcuts-modal" hidden role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
  <div class="shortcuts-box">
    <div class="shortcuts-head">
      <span class="gh-title">keyboard shortcuts</span>
      <button type="button" class="ctrl-btn" id="shortcuts-close" aria-label="Close keyboard shortcuts">esc</button>
    </div>
    <dl class="shortcuts-list">
      <div><dt><kbd>/</kbd> <kbd>⌘K</kbd></dt><dd>open local int8 semantic search</dd></div>
      <div><dt><kbd>l</kbd></dt><dd>cycle day / dusk / night lighting</dd></div>
      <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>step project dossier or notes</dd></div>
      <div><dt><kbd>?</kbd></dt><dd>toggle this shortcuts guide</dd></div>
      <div><dt><kbd>esc</kbd></dt><dd>close active dialog or menu</dd></div>
    </dl>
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
    ${renderSchematic(p.schematic, p.title)}
  </button>
  <div class="live-card-body">
    <div class="card-meta-line">
      <span class="meta-idx">${num}</span>
      <span class="meta-sep" aria-hidden="true">·</span>
      <span>${escapeHtml(p.monitorMeta || p.stack.slice(0, 3).join(" · ").toLowerCase())}</span>
    </div>
    <h3 class="live-title">${escapeHtml(p.title)}</h3>
    <p class="live-summary">${escapeHtml(p.monitorDesc || p.subtitle)}</p>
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

  return `<li class="archive-row" id="${escapeHtml(p.slug)}" data-slug="${escapeHtml(p.slug)}" data-category="${escapeHtml(p.category)}" data-live="${p.site ? "1" : "0"}">
  <span class="ar-idx">${num}</span>
  <div class="ar-main">
    <button type="button" class="ar-title-btn" data-open-dossier="${escapeHtml(p.slug)}">${escapeHtml(p.title)}</button>
    <p class="ar-sub">${escapeHtml(p.subtitle)}</p>
    <span class="ar-stack">${escapeHtml(stackLine)}</span>
  </div>
  <div class="ar-status">
    <span class="${p.site ? "ar-live-text" : ""}">${escapeHtml(statusText)}</span>
    <span class="meta-sep" aria-hidden="true">·</span>
    <span>${escapeHtml(p.year)}</span>
  </div>
  <div class="ar-actions">
    <button type="button" class="ctrl-btn" data-open-dossier="${escapeHtml(p.slug)}" aria-label="Inspect ${escapeHtml(p.title)} architecture dossier">dossier</button>
    <a class="ar-ext has-quip" href="${escapeHtml(targetUrl)}" target="_blank" rel="noopener" data-quip="${escapeHtml(p.quip || "")}">${actionLabel}</a>
  </div>
</li>`;
}

function renderDossierSlides() {
  const total = String(ORDERED_PROJECTS.length).padStart(2, "0");
  return ORDERED_PROJECTS.map((p, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    const targetUrl = p.site || p.repo;
    const primaryLabel = p.site ? "open live site ↗" : "open repo ↗";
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

    return `<div class="dossier-pane" data-dossier-pane="${escapeHtml(p.slug)}" data-dossier-idx="${idx}" data-dossier-counter="${num} / ${total}" hidden>
  <div class="dossier-grid">
    <div class="dossier-copy">
      <div class="dossier-kicker">${escapeHtml(p.site ? "live website" : p.status.toLowerCase())} · ${escapeHtml(p.category)} · ${escapeHtml(p.year)}</div>
      <h2 class="dossier-title">${escapeHtml(p.title)}</h2>
      <p class="dossier-sub">${escapeHtml(p.subtitle)}</p>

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
        ${renderSchematic(p.schematic, p.title)}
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
  }).join("\n");
}

/* ---------- Home Route: Flowing Editorial Monograph Over Watercolor Backdrop ---------- */
app.get("/", (_req, res) => {
  const notes = loadNotes();
  const newestNote = notes[0] || null;
  const liveCount = LIVE_PROJECTS.length;
  const systemsCount = ORDERED_PROJECTS.filter((p) => p.category === "systems").length;
  const researchCount = ORDERED_PROJECTS.filter((p) => p.category === "research").length;

  const liveCardsHtml = LIVE_PROJECTS.map((p) => renderLiveCard(p, ORDERED_PROJECTS.indexOf(p))).join("\n");
  const archiveRowsHtml = ORDERED_PROJECTS.map((p, idx) => renderArchiveRow(p, idx)).join("\n");

  const tagCounts = {};
  notes.forEach((n) => n.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
  const topTags = Object.keys(tagCounts)
    .sort((a, b) => tagCounts[b] - tagCounts[a] || a.localeCompare(b))
    .slice(0, 6);
  const noteTagButtons = [
    `<button type="button" class="filter-tab is-active" data-note-tag="all" aria-pressed="true">all (${notes.length})</button>`,
    ...topTags.map(
      (t) => `<button type="button" class="filter-tab" data-note-tag="${escapeHtml(t)}" aria-pressed="false">${escapeHtml(t)}</button>`
    ),
  ].join("");

  const noteRowsHtml = notes
    .map(
      (n) => `<li data-tags="${escapeHtml(n.tags.join(" "))}" data-search="${escapeHtml((n.title + " " + n.description + " " + n.tags.join(" ")).toLowerCase())}">
        <a href="/notes/${encodeURIComponent(n.slug)}">
          <time class="nl-date" datetime="${escapeHtml(n.dates.iso)}">${escapeHtml(n.dates.short)}</time>
          <span class="nl-title">${escapeHtml(n.title)}</span>
          <span class="nl-meta">${escapeHtml(n.tags.slice(0, 2).join(" · "))}${n.tags.length ? " · " : ""}${n.readMin} min</span>
        </a>
      </li>`
    )
    .join("\n");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Huy Huỳnh",
    url: SITE_URL,
    sameAs: ["https://github.com/Thundercok", "https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora"],
    jobTitle: "Computer Science Student & Systems Engineer",
  };

  const head = renderHead({
    title: "huy huỳnh — local models, solvers & systems",
    description: "cs student. local models, agent harnesses, solvers and pocket audio players.",
    pathName: "/",
    jsonLd,
  });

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

    <div class="paper-sheet commit-art-sheet is-art-contrast" id="commit-art" aria-label="Yearly GitHub commit art calendar">
      <div class="commit-art-head">
        <div class="commit-art-title-wrap">
          <span class="gh-title">github commit art</span>
          <span class="commit-art-sub" id="gh-art-caption">53 weeks · sunday-aligned</span>
        </div>
        <div class="commit-art-controls">
          <div class="gh-year-tabs" role="toolbar" aria-label="Select GitHub commit art year">
            <button type="button" class="filter-tab is-active" data-gh-year="2026" aria-pressed="true">2026</button>
            <button type="button" class="filter-tab" data-gh-year="2025" aria-pressed="false">2025</button>
            <button type="button" class="filter-tab" data-gh-year="rolling" aria-pressed="false">last 12m</button>
          </div>
          <button type="button" class="filter-tab is-active" id="gh-contrast-btn" aria-pressed="true" title="Toggle high-contrast pixel art legibility">art contrast</button>
          <a class="gh-handle" href="https://github.com/Thundercok" target="_blank" rel="noopener">@Thundercok ↗</a>
        </div>
      </div>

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
        <span class="gh-total" id="gh-total">loading 2026 commit art…</span>
        <span class="gh-legend" aria-hidden="true"><span>quiet</span><span class="gh-swatches"><i class="gh-day l0"></i><i class="gh-day l1"></i><i class="gh-day l2"></i><i class="gh-day l3"></i><i class="gh-day l4"></i></span><span>art stroke</span></span>
      </div>
    </div>
  </section>

  <!-- Section 01: Live Websites Showcase -->
  <section class="home-section" id="live-work" aria-labelledby="live-work-title">
    <div class="section-head">
      <div>
        <h2 class="section-title" id="live-work-title">01. Live Websites</h2>
        <p class="section-sub">Three static and interactive tools you can open in a browser tab right now.</p>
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

  <!-- Section 03: Engineering Notes -->
  <section class="home-section" id="notes" aria-labelledby="notes-title">
    <div class="section-head section-head-wrap">
      <div>
        <h2 class="section-title" id="notes-title">03. Engineering Notes</h2>
        <p class="section-sub">Short write-ups on fixed-point DSP, equal wall-clock VRPTW, trace interventions, and browser ML.</p>
      </div>
      <a class="section-link" href="/notes">all ${notes.length} notes →</a>
    </div>

    <div class="paper-sheet notes-sheet">
      <div class="notes-controls">
        <div class="notes-tags" role="toolbar" aria-label="Filter notes by topic">${noteTagButtons}</div>
        <input type="search" class="notes-search" id="notes-filter-in" placeholder="filter titles &amp; topics…" aria-label="Filter notes" autocomplete="off" spellcheck="false" />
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
        <p class="about-body">Most of my work lives where small local models meet deterministic verification — quantized in-browser retrieval, fixed-point C audio loops without an FPU, Rust terminal clients, and pre-registered causal evaluations.</p>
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
      </div>
      <button type="button" class="ctrl-btn" id="dossier-close" aria-label="Close project dossier">close · esc</button>
    </div>
    <div class="dossier-body">
      ${renderDossierSlides()}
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
    title: "about — huy huỳnh",
    description: "Background, university study across Saigon, Ostrava, and Taipei, and engineering focus of Huy Huỳnh.",
    pathName: "/about",
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("about")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/">← home</a>
    <a href="/cv">curriculum vitae →</a>
  </div>
  <article class="vellum-sheet sheet">
    <header>
      <h1 class="note-title">about</h1>
      <p class="tape">huy huỳnh · saigon · taipei · ostrava</p>
    </header>
    <div class="prose">
      <p>I practice computer tomfoolery, and things.</p>
      <h2>Current focus</h2>
      <p>Local models that run without API keys, agent harnesses backed by deterministic test verification, combinatorial routing solvers under strict wall-clock budgets, and pocket audio players — mostly in Python, C, Rust, TypeScript, and Swift.</p>
      <h2>Study</h2>
      <ul>
        <li>Ton Duc Thang University, Saigon</li>
        <li>VŠB – Technical University of Ostrava, Moravia-Silesia</li>
        <li>Chinese Culture University, Taipei</li>
      </ul>
      <h2>Contact &amp; Elsewhere</h2>
      <p>
        <a href="https://github.com/Thundercok" target="_blank" rel="noopener">GitHub</a> ·
        <a href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">HuggingFace</a> ·
        <a href="/notes">Notes</a> ·
        <a href="/cv">CV</a> ·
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

/* ---------- Notes Index Route ---------- */
app.get(["/notes", "/notes/"], (_req, res) => {
  const notes = loadNotes();
  const tagCounts = {};
  notes.forEach((n) => n.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
  const topTags = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a] || a.localeCompare(b));
  const tagButtons = [
    `<button type="button" class="filter-tab is-active" data-note-tag="all" aria-pressed="true">all (${notes.length})</button>`,
    ...topTags.map(
      (t) => `<button type="button" class="filter-tab" data-note-tag="${escapeHtml(t)}" aria-pressed="false">${escapeHtml(t)}</button>`
    ),
  ].join("");

  const items = notes
    .map(
      (n) => `<li data-tags="${escapeHtml(n.tags.join(" "))}" data-search="${escapeHtml((n.title + " " + n.description + " " + n.tags.join(" ")).toLowerCase())}">
        <a href="/notes/${encodeURIComponent(n.slug)}">
          <time class="nl-date" datetime="${escapeHtml(n.dates.iso)}">${escapeHtml(n.dates.short)}</time>
          <span class="nl-title">${escapeHtml(n.title)}</span>
          <span class="nl-meta">${escapeHtml(n.tags.slice(0, 2).join(" · "))}${n.tags.length ? " · " : ""}${n.readMin} min</span>
        </a>
      </li>`
    )
    .join("\n");

  const head = renderHead({
    title: "notes — huy huỳnh",
    description: "Short technical and research notes on fixed-point DSP, equal-time VRPTW, counterfactual traces, optical try-on, and local browser models.",
    pathName: "/notes",
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("notes")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/">← home</a>
    <a href="/feed.xml">atom feed</a>
  </div>
  <article class="vellum-sheet sheet">
    <header class="sheet-head-row">
      <div>
        <h1 class="note-title">notes</h1>
        <p class="tape">${notes.length} entries · local markdown · ← → switches topic · / searches everything</p>
      </div>
      <input type="search" class="notes-search" id="notes-filter-in" placeholder="filter titles &amp; topics…" aria-label="Filter notes" autocomplete="off" spellcheck="false" />
    </header>
    <div class="notes-controls">
      <div class="notes-tags" role="toolbar" aria-label="Filter notes by topic">${tagButtons}</div>
    </div>
    <ul class="note-ledger" id="notes-list">${items}</ul>
    <p class="notes-empty" id="notes-empty" hidden>no matching notes.</p>
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- Single Note Route ---------- */
app.get(["/notes/:slug", "/notes/:slug/"], (req, res) => {
  const notes = loadNotes();
  const idx = notes.findIndex((n) => n.slug === req.params.slug);
  const note = idx >= 0 ? notes[idx] : null;
  if (!note) {
    res.status(404).type("html").send(`<!doctype html>
<html lang="en">
<head>${renderHead({ title: "not found — huy huỳnh", description: "The requested note could not be found.", pathName: `/notes/${req.params.slug}` })}</head>
<body>
${renderCornerBar("notes")}
<main id="content" class="page-shell">
  <div class="page-nav-row"><a href="/notes">← all notes</a></div>
  <article class="vellum-sheet sheet">
    <header><h1 class="note-title">note not found</h1></header>
    <div class="prose"><p>That entry does not exist. Return to <a href="/notes">all notes</a>.</p></div>
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
    return;
  }

  const prevNote = idx + 1 < notes.length ? notes[idx + 1] : null;
  const nextNote = idx - 1 >= 0 ? notes[idx - 1] : null;
  const navHtml =
    prevNote || nextNote
      ? `<nav class="note-nav" aria-label="Adjacent notes">
      <div>${prevNote ? `<a data-nav-prev href="/notes/${encodeURIComponent(prevNote.slug)}">← ${escapeHtml(prevNote.title)}</a>` : ""}</div>
      <div>${nextNote ? `<a data-nav-next href="/notes/${encodeURIComponent(nextNote.slug)}">${escapeHtml(nextNote.title)} →</a>` : ""}</div>
    </nav>`
      : "";

  const companion = findCompanionProject(note);
  const projectCallout = companion
    ? `<div class="note-demo-bar">
      <span>companion project · ${escapeHtml(companion.title.toLowerCase())}</span>
      <a class="btn-primary has-quip" href="${escapeHtml(companion.site || companion.repo)}" target="_blank" rel="noopener" data-quip="${escapeHtml(companion.quip || "")}">${companion.site ? "open live site ↗" : "open repo ↗"}</a>
    </div>`
    : "";

  const tagTape = note.tags.length ? ` · ${note.tags.map(escapeHtml).join(" · ")}` : "";

  const head = renderHead({
    title: `${note.title} — huy huỳnh`,
    description: note.description || "Engineering and research note by Huy Huỳnh.",
    pathName: `/notes/${note.slug}`,
    type: "article",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: note.title,
      datePublished: note.dates.iso,
      description: note.description,
      author: { "@type": "Person", name: "Huy Huỳnh" },
    },
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("notes")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/notes">← all notes</a>
    <a href="/">home</a>
  </div>
  <article class="vellum-sheet sheet">
    <header>
      <h1 class="note-title">${escapeHtml(note.title)}</h1>
      <p class="tape"><time datetime="${escapeHtml(note.dates.iso)}">${escapeHtml(note.dates.full)}</time> · ${note.readMin} min read${tagTape}</p>
    </header>
    ${projectCallout}
    <div class="prose">${note.html}</div>
    ${navHtml}
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- CV Route ---------- */
app.get(["/cv", "/cv/"], (_req, res) => {
  const head = renderHead({
    title: "cv — huy huỳnh",
    description: "Curriculum vitae of Huy Huỳnh: education, research publications, selected engineering systems, and technical stack.",
    pathName: "/cv",
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body>
${renderCornerBar("cv")}
<main id="content" class="page-shell">
  <div class="page-nav-row">
    <a href="/">← home</a>
    <button type="button" class="ctrl-btn" onclick="window.print()">print / save pdf</button>
  </div>
  <article class="vellum-sheet sheet">
    <header>
      <h1 class="note-title">huy huỳnh</h1>
      <p class="tape">saigon · taipei · ostrava · <a href="mailto:cathuys69@gmail.com">cathuys69@gmail.com</a> · <a href="https://github.com/Thundercok" target="_blank" rel="noopener">github.com/Thundercok</a></p>
    </header>
    <div class="prose">
      <h2>Education</h2>
      <ul>
        <li>Ton Duc Thang University, Saigon</li>
        <li>VŠB – Technical University of Ostrava, Moravia-Silesia</li>
        <li>Chinese Culture University, Taipei</li>
      </ul>
      <h2>Research</h2>
      <ul>
        <li><strong>Reasoning Trace Interventions (EACL 2027 SRW)</strong> — Pre-registered counterfactual step interventions on Qwen3-8B reasoning traces over sealed GSM8K and GSM-Plus splits (<a href="https://github.com/Thundercok/structured-multi-step-reasoning" target="_blank" rel="noopener">code</a>, <a href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">weights</a>).</li>
        <li><strong>Tri-Level VRPTW Hybrid Optimizer</strong> — Dueling DDQN + ALNS + HiGHS evaluated under equal wall-clock time across 74 instances (<a href="https://vrptw-research-optimization.vercel.app" target="_blank" rel="noopener">site</a>, <a href="https://github.com/Thundercok/vrptw-neural-hybrid-optimizer" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>Archetype Symbolic Kernels</strong> — Deterministic Python kernels and MCP server for I Ching (Z₂⁶ lattice), tarot, and lenormand (<a href="https://github.com/Thundercok/archetype-symbolic-reasoning" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>Verified Document Intake</strong> — Deterministic verifiers for Vietnamese administrative fields (CCCD, MST, amount-in-words) with explicit accept/abstain gates (<a href="https://github.com/Thundercok/verified-document-intake" target="_blank" rel="noopener">code</a>).</li>
      </ul>
      <h2>Selected Systems</h2>
      <ul>
        <li><strong>Agent-P</strong> — Static in-browser PDF reader running SmolLM2-135M and Int8 MiniLM-L6 vectors in IndexedDB for ~80ms semantic page flips with zero API keys (<a href="https://thundercok.github.io/agent-p/" target="_blank" rel="noopener">site</a>, <a href="https://github.com/Thundercok/agent-p" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>TempoTec V1 Player &amp; Firmware Tooling</strong> — Standalone C music player with fixed-point Q28/Q30 5-band RBJ biquad EQ on a no-FPU target (<a href="https://github.com/Thundercok/tempotec-v1-multitool" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>RAT (Recursive Agentic Tasking)</strong> — Local agent harness using a sub-1B router, LinUCB bandit allocation, parallel git worktree races, and deterministic verification (<a href="https://github.com/Thundercok/recursive-agentic-tasking" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>AIO Messenger CLI</strong> — Terminal client for Zalo, Messenger, and iMessage built with Rust ratatui and decoupled JSON-lines connectors (<a href="https://github.com/Thundercok/aio-messenger-cli" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>GlowUp Optical Try-On</strong> — Static PWA combining MediaPipe 478-point mesh, Bradford chromatic adaptation, Kubelka-Munk pigment optics, and CIEDE2000 shade matching (<a href="https://thundercok.github.io/beauty-ai-consultant/" target="_blank" rel="noopener">site</a>, <a href="https://github.com/Thundercok/beauty-ai-consultant" target="_blank" rel="noopener">code</a>).</li>
      </ul>
      <h2>Languages &amp; Tools</h2>
      <p>Python, C, C++, Rust, TypeScript, Swift · PyTorch, Numba, HiGHS, WebGL2, WebAudio, Embedded Linux / ALSA.</p>
    </div>
  </article>
</main>
${renderFooter()}
${renderUtilityDock()}
${renderPaletteHtml()}
</body>
</html>`);
});

/* ---------- API, Atom RSS & Sitemap ---------- */
app.get("/api/notes-index", (_req, res) => {
  const notes = loadNotes().map((n) => ({
    slug: n.slug,
    title: n.title,
    date: n.dates.short,
    readMin: n.readMin,
    tags: n.tags,
  }));
  res.json(notes);
});

app.get("/api/notes/:slug", (req, res) => {
  const notes = loadNotes();
  const note = notes.find((n) => n.slug === req.params.slug);
  if (!note) return res.status(404).json({ error: "not_found" });
  const companion = findCompanionProject(note);
  res.json({
    slug: note.slug,
    title: note.title,
    description: note.description,
    dateFull: note.dates.full,
    readMin: note.readMin,
    tags: note.tags,
    project: companion
      ? {
          title: companion.title,
          url: companion.site || companion.repo,
          label: companion.site ? "open live site ↗" : "open repo ↗",
          quip: companion.quip || "",
        }
      : null,
    html: note.html,
  });
});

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
    href: `/#${p.slug}`,
  }));
  const pages = [
    { id: "page:about", kind: "page", title: "About Huy Huỳnh", sub: "Saigon · Taipei · Ostrava", text: "about bio study tdtu ostrava taipei focus", href: "/about", tags: ["page"] },
    { id: "page:notes", kind: "page", title: "Engineering Notes", sub: "All local markdown essays", text: "notes blog essays writing archive", href: "/notes", tags: ["page"] },
    { id: "page:cv", kind: "page", title: "Curriculum Vitae", sub: "Education, research, systems & print PDF", text: "cv resume education publications stack", href: "/cv", tags: ["page"] },
  ];
  res.json([...projects, ...notes, ...pages]);
});

app.get("/api/github-activity", async (req, res) => {
  const year = req.query && req.query.year ? String(req.query.year) : "2026";
  const data = await fetchGitHubActivity(year);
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
  const urls = ["/", "/about", "/notes", "/cv", ...notes.map((n) => `/notes/${encodeURIComponent(n.slug)}`)];
  const xml = urls.map((u) => `  <url><loc>${escapeHtml(SITE_URL + u)}</loc></url>`).join("\n");
  res.type("application/xml; charset=utf-8");
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>`);
});

app.use(
  express.static(rootDir, {
    extensions: ["html"],
    dotfiles: "ignore",
    index: false,
    maxAge: "1h",
  })
);

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

module.exports = { app, parseGitHubContributions, loadNotes };
