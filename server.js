const express = require("express");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { marked } = require("marked");
const { PROJECTS } = require("./data/projects");
const { renderSchematic } = require("./lib/schematics");
const {
  renderMacLightsIcon,
  renderMacDiceIcon,
  renderMacFolderIcon,
  renderMacNoteIcon,
  renderMonitorStandSvg,
} = require("./lib/room-hardware");

const app = express();
const PORT = 3000;
const HOST = "0.0.0.0";
const ASSET_V = "29";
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

/* ---------- real GitHub contribution parser + 30-min cache ---------- */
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
  const totalM = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
  const total = totalM ? Number(totalM[1].replace(/,/g, "")) : null;
  return { total, days };
}

let ghCache = { t: 0, data: null };
async function fetchGitHubActivity() {
  if (ghCache.data && Date.now() - ghCache.t < 30 * 60 * 1000) return ghCache.data;
  try {
    const resp = await fetch("https://github.com/users/Thundercok/contributions", {
      headers: { "User-Agent": "huy-huynh-portfolio/3.1", Accept: "text/html" },
      signal: AbortSignal.timeout(5000),
    });
    if (resp.ok) {
      const html = await resp.text();
      const parsed = parseGitHubContributions(html);
      if (parsed.days.length >= 28) {
        ghCache = {
          t: Date.now(),
          data: { username: "Thundercok", total: parsed.total, days: parsed.days, source: "github-contributions" },
        };
        return ghCache.data;
      }
    }
  } catch (e) {}

  try {
    const evResp = await fetch("https://api.github.com/users/Thundercok/events/public?per_page=100", {
      headers: { "User-Agent": "huy-huynh-portfolio/3.1", Accept: "application/vnd.github+json" },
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
      for (let i = 181; i >= 0; i--) {
        const dt = new Date(now.getTime() - i * 86400000);
        const key = dt.toISOString().slice(0, 10);
        const c = counts[key] || 0;
        const level = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : c <= 6 ? 3 : 4;
        days.push({ date: key, level });
      }
      ghCache = { t: Date.now(), data: { username: "Thundercok", total, days, source: "github-events" } };
      return ghCache.data;
    }
  } catch (e) {}

  return { username: "Thundercok", total: null, days: [], source: "unavailable" };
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
    <a href="/#projects" data-open-drawer="projects" data-close-projects>browse all ${PROJECTS.length} →</a>
    <a href="https://github.com/Thundercok" target="_blank" rel="noopener">github ↗</a>
  </div>
</div>`;
}

function renderBotanicals() {
  return `<div class="botanical-edge botanical-left" aria-hidden="true">
  <svg viewBox="0 0 180 900" preserveAspectRatio="xMinYMin slice" fill="none">
    <path d="M26 -10 C 48 110, 18 220, 44 340 C 66 440, 20 560, 46 700 C 62 790, 28 860, 38 920" stroke="var(--vine-stem)" stroke-width="2" stroke-linecap="round"/>
    <path d="M36 92 C 74 72, 92 94, 54 114 Z" fill="var(--vine-leaf)"/>
    <path d="M28 175 C 2 162, 6 198, 30 192 Z" fill="var(--vine-leaf)"/>
    <path d="M40 286 C 84 260, 98 292, 56 306 Z" fill="var(--vine-leaf)"/>
    <path d="M44 435 C 92 414, 96 446, 54 456 Z" fill="var(--vine-leaf)"/>
    <path d="M32 586 C 72 564, 88 594, 48 608 Z" fill="var(--vine-leaf)"/>
    <path d="M42 742 C 88 718, 98 752, 52 764 Z" fill="var(--vine-leaf)"/>
    <g transform="translate(86 210)">
      <circle cx="0" cy="-9" r="7" fill="var(--vine-petal)"/>
      <circle cx="9" cy="-2" r="7" fill="var(--vine-petal)"/>
      <circle cx="5" cy="8" r="7" fill="var(--vine-petal)"/>
      <circle cx="-6" cy="8" r="7" fill="var(--vine-petal)"/>
      <circle cx="-9" cy="-2" r="7" fill="var(--vine-petal)"/>
      <circle cx="0" cy="0" r="4" fill="var(--vine-blush)"/>
    </g>
    <g transform="translate(76 520)">
      <circle cx="0" cy="-7" r="6" fill="var(--vine-blush)"/>
      <circle cx="7" cy="0" r="6" fill="var(--vine-blush)"/>
      <circle cx="0" cy="7" r="6" fill="var(--vine-blush)"/>
      <circle cx="-7" cy="0" r="6" fill="var(--vine-blush)"/>
      <circle cx="0" cy="0" r="3.5" fill="var(--vine-petal)"/>
    </g>
    <circle cx="106" cy="360" r="5" fill="var(--vine-petal)"/>
    <circle cx="94" cy="680" r="4.5" fill="var(--vine-blush)"/>
  </svg>
</div>
<div class="botanical-edge botanical-right" aria-hidden="true">
  <svg viewBox="0 0 180 900" preserveAspectRatio="xMaxYMin slice" fill="none">
    <path d="M150 -10 C 122 125, 162 245, 134 380 C 110 490, 158 615, 132 745 C 118 820, 148 870, 142 920" stroke="var(--vine-stem)" stroke-width="2" stroke-linecap="round"/>
    <path d="M138 118 C 96 96, 86 126, 126 138 Z" fill="var(--vine-leaf)"/>
    <path d="M148 242 C 112 224, 102 252, 138 262 Z" fill="var(--vine-leaf)"/>
    <path d="M132 396 C 88 378, 84 410, 124 418 Z" fill="var(--vine-leaf)"/>
    <path d="M142 544 C 100 524, 92 554, 132 566 Z" fill="var(--vine-leaf)"/>
    <path d="M134 698 C 92 678, 86 710, 126 720 Z" fill="var(--vine-leaf)"/>
    <g transform="translate(96 312)">
      <circle cx="0" cy="-8" r="6.5" fill="var(--vine-blush)"/>
      <circle cx="8" cy="-2" r="6.5" fill="var(--vine-blush)"/>
      <circle cx="5" cy="7" r="6.5" fill="var(--vine-blush)"/>
      <circle cx="-5" cy="7" r="6.5" fill="var(--vine-blush)"/>
      <circle cx="-8" cy="-2" r="6.5" fill="var(--vine-blush)"/>
      <circle cx="0" cy="0" r="3.8" fill="var(--vine-petal)"/>
    </g>
    <g transform="translate(102 628)">
      <circle cx="0" cy="-8" r="6.5" fill="var(--vine-petal)"/>
      <circle cx="8" cy="0" r="6.5" fill="var(--vine-petal)"/>
      <circle cx="0" cy="8" r="6.5" fill="var(--vine-petal)"/>
      <circle cx="-8" cy="0" r="6.5" fill="var(--vine-petal)"/>
      <circle cx="0" cy="0" r="3.5" fill="var(--vine-blush)"/>
    </g>
    <circle cx="84" cy="186" r="4.5" fill="var(--vine-petal)"/>
    <circle cx="88" cy="482" r="5" fill="var(--vine-blush)"/>
  </svg>
</div>`;
}

function renderCornerBar(active = "") {
  const isHome = active === "home";
  const link = (href, label, key, extra = "", drawer = "") =>
    `<a href="${href}" class="ck${extra ? " " + extra : ""}"${active === key ? ' aria-current="page"' : ""}${isHome && drawer ? ` data-open-drawer="${drawer}"` : ""}>${label}</a>`;

  return `<canvas id="ink-canvas" aria-hidden="true"></canvas>
${renderBotanicals()}
<a class="skip-link" href="#content">skip to content</a>
<header class="corner-wrap">
  <div class="corner">
    <a class="brand" href="/">huy</a>
    <nav class="corner-nav" aria-label="Site navigation">
      <div class="pm-anchor">
        <button type="button" class="ck ck-projects" id="projects-btn" aria-expanded="false" aria-controls="projects-menu">projects<span class="ck-caret" aria-hidden="true">▾</span></button>
        ${renderProjectsMenu()}
      </div>
      ${link("/notes", "notes", "notes", "", "notes")}
      ${link("/about", "about", "about", "", "about")}
      ${link("/cv", "cv", "cv")}
    </nav>
    <div class="corner-tools">
      <a class="btn-primary corner-cta" href="https://github.com/Thundercok" target="_blank" rel="noopener">github ↗</a>
    </div>
  </div>
</header>`;
}

/* Global detached Utility Dock — rendered on EVERY page with mood toggle, ink preset, live tabular clock, and / search */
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
      <span>↑↓ move · ↵ open</span>
    </div>
  </div>
</div>`;
}

function renderProjectCard(p, isLiveLead) {
  const decisions = p.decisions.map((d) => `<li>${escapeHtml(d)}</li>`).join("");
  const targetUrl = p.site || p.repo;
  const primaryLabel = p.site ? "live site ↗" : "open repo ↗";
  const primaryAction = `<a class="btn-primary has-quip" href="${escapeHtml(targetUrl)}" target="_blank" rel="noopener" data-quip="${escapeHtml(p.quip || "")}">${primaryLabel}</a>`;

  const secondaryLinks = [];
  if (p.site && p.repo) {
    secondaryLinks.push(`<a class="text-link" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">source</a>`);
  }
  if (p.weights) {
    secondaryLinks.push(`<a class="text-link" href="${escapeHtml(p.weights)}" target="_blank" rel="noopener">weights</a>`);
  }
  if (p.noteSlug) {
    secondaryLinks.push(`<a class="text-link" href="/notes/${encodeURIComponent(p.noteSlug)}" data-read-note="${escapeHtml(p.noteSlug)}">note</a>`);
  }
  if (p.bibtex) {
    secondaryLinks.push(`<button type="button" class="text-link" data-copy-bib="${escapeHtml(p.slug)}">bibtex</button>`);
  }

  const metaBits = [p.site ? "live website" : p.status.toLowerCase(), p.year].filter(Boolean).join(" · ");

  return `<article class="proj-card${isLiveLead ? " is-live" : ""}" id="${escapeHtml(p.slug)}" data-slug="${escapeHtml(p.slug)}" data-category="${escapeHtml(p.category)}" data-live="${p.site ? "1" : "0"}">
  <div class="card-top">
    <span class="card-meta">${escapeHtml(p.index)} · ${escapeHtml(metaBits)}</span>
    <span class="card-stack">${escapeHtml(p.stack.slice(0, 3).join(" · ").toLowerCase())}</span>
  </div>
  <h3 class="card-title">${escapeHtml(p.title)}</h3>
  <p class="card-sub">${escapeHtml(p.subtitle)}</p>
  <p class="card-summary">${escapeHtml(p.summary)}</p>
  <div class="card-actions">
    ${primaryAction}
    <div class="card-links">${secondaryLinks.join("")}</div>
  </div>
  <details class="card-more">
    <summary>architecture &amp; notes</summary>
    <div class="card-more-body">
      <div class="cm-col">
        <h4>problem</h4>
        <p>${escapeHtml(p.problem)}</p>
        <h4>key decisions</h4>
        <ul>${decisions}</ul>
        <h4>results</h4>
        <p>${escapeHtml(p.results)}</p>
      </div>
      <div class="cm-visual">
        ${renderSchematic(p.schematic, p.title)}
        <p class="cm-stack">${escapeHtml(p.stack.join(" · "))}</p>
      </div>
    </div>
  </details>
  ${p.bibtex ? `<script type="text/plain" class="bib-data" data-bib-for="${escapeHtml(p.slug)}">${escapeHtml(p.bibtex)}</script>` : ""}
</article>`;
}

/* ---------- Home Route: Handcrafted Editorial OS Over Surreal Backdrop ---------- */
app.get("/", (_req, res) => {
  const notes = loadNotes();
  const liveCount = LIVE_PROJECTS.length;

  const liveCardsHtml = LIVE_PROJECTS.map((p) => renderProjectCard(p, true)).join("\n");
  const otherCardsHtml = OTHER_PROJECTS.map((p) => renderProjectCard(p, false)).join("\n");

  /* Interactive Desk Monitor Carousel: ALL 9 Projects (Live Demo Websites FIRST) */
  const monitorProjects = ORDERED_PROJECTS;
  const monTotal = String(monitorProjects.length).padStart(2, "0");

  const monitorPipsHtml = monitorProjects
    .map(
      (p, idx) =>
        `<button type="button" class="mon-pip${idx === 0 ? " is-active" : ""}" data-monitor-tab="${escapeHtml(p.slug)}" data-monitor-idx="${idx}" aria-label="${escapeHtml(String(idx + 1).padStart(2, "0") + ": " + p.title)}" aria-pressed="${idx === 0 ? "true" : "false"}" title="${escapeHtml(p.title)}"></button>`
    )
    .join("");

  const monitorSlidesHtml = monitorProjects
    .map((p, idx) => {
      const targetUrl = p.site || p.repo;
      const primaryLabel = p.ctaLabel || (p.site ? "open live site ↗" : "open repo ↗");
      const primaryBtn = `<a class="btn-primary mon-primary has-quip" href="${escapeHtml(targetUrl)}" target="_blank" rel="noopener" data-quip="${escapeHtml(p.quip || "")}">${primaryLabel}</a>`;

      const secondaryLinks = [];
      if (p.site && p.repo) {
        secondaryLinks.push(`<a class="text-link" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">source</a>`);
      }
      if (p.weights) {
        secondaryLinks.push(`<a class="text-link" href="${escapeHtml(p.weights)}" target="_blank" rel="noopener">weights</a>`);
      }
      if (p.noteSlug) {
        secondaryLinks.push(
          `<button type="button" class="text-link" data-read-note="${escapeHtml(p.noteSlug)}">note</button>`
        );
      }
      if (p.bibtex) {
        secondaryLinks.push(`<button type="button" class="text-link" data-copy-bib="${escapeHtml(p.slug)}">bibtex</button>`);
      }

      const metaLine = p.monitorMeta || p.stack.slice(0, 3).join(" · ").toLowerCase();
      const descLine = p.monitorDesc || p.subtitle;

      return `<div class="mon-slide${idx === 0 ? " is-active" : ""}" data-monitor-slide="${escapeHtml(p.slug)}" data-monitor-idx="${idx}" data-title="${escapeHtml(p.title)}" data-url="${escapeHtml(targetUrl)}" data-quip="${escapeHtml(p.quip || "")}"${idx === 0 ? "" : " hidden"}>
      <div class="mon-copy">
        <div class="mon-kicker">${escapeHtml(metaLine)}</div>
        <h2 class="mon-title">${escapeHtml(p.title)}</h2>
        <p class="mon-desc">${escapeHtml(descLine)}</p>
        <div class="mon-actions">
          ${primaryBtn}
          <div class="mon-links">${secondaryLinks.join("")}</div>
        </div>
      </div>
      <div class="mon-visual" aria-hidden="true">
        ${renderSchematic(p.schematic, p.title)}
      </div>
    </div>`;
    })
    .join("\n");

  /* Notes Drawer filters & list (all 8 local markdown posts) */
  const tagCounts = {};
  notes.forEach((n) => n.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
  const topTags = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a] || a.localeCompare(b));
  const drawerTagButtons = [
    `<button type="button" class="filter-tab is-active" data-note-tag="all" aria-pressed="true">all (${notes.length})</button>`,
    ...topTags.map(
      (t) => `<button type="button" class="filter-tab" data-note-tag="${escapeHtml(t)}" aria-pressed="false">${escapeHtml(t)}</button>`
    ),
  ].join("");

  const drawerNotesHtml = notes
    .map(
      (n) => `<li data-tags="${escapeHtml(n.tags.join(" "))}" data-search="${escapeHtml((n.title + " " + n.description + " " + n.tags.join(" ")).toLowerCase())}">
        <a href="/notes/${encodeURIComponent(n.slug)}" data-read-note="${escapeHtml(n.slug)}">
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
    title: "huy huỳnh — systems, local models & desk",
    description: "cs student. local models, agent harnesses, solvers and pocket audio players.",
    pathName: "/",
    jsonLd,
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>${head}</head>
<body class="room-page" data-notes-count="${notes.length}">
${renderCornerBar("home")}

<main id="content" class="room-stage" data-testid="room-stage">
  <!-- Ambient warm lighting veil synchronized to Day / Dusk / Night -->
  <div class="room-lighting" aria-hidden="true"></div>

  <div class="room-scene" id="room-scene">
    <!-- SOLE HERO CENTERPIECE: Big Classic-OS Studio Monitor flanked by 4 Tiny Classic Mac Icons -->
    <section class="room-desk-zone" aria-label="Interactive studio desk">
      <div class="desk-surface" data-plane="desk" aria-hidden="true">
        <div class="desk-horizon"></div>
      </div>

      <div class="desk-baseline" data-plane="props">
        <!-- Left Wing: Tiny Classic Mac Icons (Lights + Surprise Dice) -->
        <div class="mac-wing mac-wing-left" aria-label="Desk controls">
          <div class="mac-slot">
            <div class="icon-quip" id="lights-quip" role="tooltip">blindingly productive</div>
            <button type="button" class="desk-prop mac-icon" data-prop="lights" data-theme-toggle aria-label="Switch lighting mood between day, dusk, and night">
              <span class="mac-figure">${renderMacLightsIcon()}</span>
              <span class="prop-caption">lights · <em id="prop-lamp-state">day</em></span>
            </button>
          </div>

          <div class="mac-slot" id="dice-slot">
            <div class="icon-quip dice-quip" id="dice-quip" role="status" aria-live="polite">
              <span id="dice-quip-text">feeling indecisive? roll me</span>
              <a class="quip-launch" id="dice-quip-link" href="${escapeHtml(monitorProjects[0].site || monitorProjects[0].repo)}" target="_blank" rel="noopener" hidden>beam there ↗</a>
            </div>
            <button type="button" class="desk-prop mac-icon mac-dice" id="surprise-dice" data-prop="dice" data-face="5" aria-label="Roll surprise dice to jump to a random project">
              <span class="mac-figure">${renderMacDiceIcon()}</span>
              <span class="prop-caption">roll dice</span>
            </button>
          </div>
        </div>

        <!-- BIG HERO STUDIO MONITOR (Identity + Live GitHub + All 9 Projects Showcase) -->
        <div class="desk-monitor" aria-label="Studio workstation monitor">
          <div class="monitor-bezel">
            <div class="monitor-screen" id="desk-monitor-screen">
              <!-- Classic Macintosh Pinstripe Window Bar -->
              <div class="mon-top">
                <div class="mon-nav-group">
                  <div class="mon-arrows" aria-label="Switch project">
                    <button type="button" class="mon-arrow" id="mon-prev" aria-label="Previous project (Left arrow)">←</button>
                    <span class="mon-index" id="mon-index">01 / ${monTotal}</span>
                    <button type="button" class="mon-arrow" id="mon-next" aria-label="Next project (Right arrow)">→</button>
                  </div>
                  <div class="mon-pips" role="tablist" aria-label="All ${PROJECTS.length} projects">
                    ${monitorPipsHtml}
                  </div>
                </div>
                <button type="button" class="mon-all-btn" data-open-drawer="projects">all ${PROJECTS.length} projects →</button>
              </div>

              <!-- Upper Screen Band: Compact Editorial Identity + Live GitHub Heatmap -->
              <div class="mon-identity">
                <div class="mon-bio-pane" aria-label="Introduction">
                  <div class="intro-head">
                    <h1 class="hero-title">hi, i'm huy</h1>
                    <span class="intro-loc">saigon · taipei · ostrava</span>
                  </div>
                  <p class="hero-bio">cs student building local models, routing solvers, agent harnesses, and pocket audio players.</p>
                  <div class="mon-bio-foot">
                    <div class="focus-strip" aria-label="Focus areas">
                      <button type="button" class="focus-link" data-monitor-jump="agent-p">local ai</button>
                      <span class="focus-dot" aria-hidden="true">·</span>
                      <button type="button" class="focus-link" data-monitor-jump="vrptw">routing</button>
                      <span class="focus-dot" aria-hidden="true">·</span>
                      <button type="button" class="focus-link" data-monitor-jump="reasoning">evals</button>
                    </div>
                    <div class="intro-sec-links">
                      <button type="button" class="text-link" data-open-drawer="notes">notes (${notes.length})</button>
                      <button type="button" class="text-link" data-open-drawer="about">about</button>
                    </div>
                  </div>
                </div>

                <div class="mon-gh-pane" id="gh-activity" aria-label="GitHub contribution activity">
                  <div class="gh-head">
                    <span class="gh-title">github</span>
                    <a class="gh-handle" href="https://github.com/Thundercok" target="_blank" rel="noopener">@Thundercok ↗</a>
                  </div>
                  <div class="gh-grid-wrap" id="gh-grid-wrap">
                    <div class="gh-grid" id="gh-grid" aria-label="GitHub contribution heatmap"></div>
                  </div>
                  <div class="gh-foot">
                    <span class="gh-total" id="gh-total">loading activity…</span>
                    <span class="gh-legend" aria-hidden="true"><span>less</span><span class="gh-swatches"><i class="gh-day l0"></i><i class="gh-day l1"></i><i class="gh-day l2"></i><i class="gh-day l3"></i><i class="gh-day l4"></i></span><span>more</span></span>
                  </div>
                </div>
              </div>

              <!-- Lower Hero Stage: Spacious 9-Project Showcase + Big Architectural Blueprint -->
              <div class="mon-body">
                ${monitorSlidesHtml}
              </div>
            </div>
            <div class="mon-chin" aria-hidden="true">
              <span class="mon-vents"><i></i><i></i><i></i><i></i></span>
              <span class="mon-badge">huy · studio 01</span>
            </div>
          </div>
          <div class="monitor-stand" aria-hidden="true">${renderMonitorStandSvg()}</div>
        </div>

        <!-- Right Wing: Tiny Classic Mac Icons (Projects Folder + notes.txt) -->
        <div class="mac-wing mac-wing-right" aria-label="Desk drawers">
          <div class="mac-slot">
            <div class="icon-quip" role="tooltip">9 questionable ideas, 3 live</div>
            <button type="button" class="desk-prop mac-icon" data-prop="projects" data-open-drawer="projects" aria-label="Open projects folder: browse all ${PROJECTS.length} projects">
              <span class="mac-figure">${renderMacFolderIcon()}</span>
              <span class="prop-caption">projects · ${PROJECTS.length}</span>
            </button>
          </div>

          <div class="mac-slot">
            <div class="icon-quip" role="tooltip">${notes.length} markdown ramblings</div>
            <button type="button" class="desk-prop mac-icon" data-prop="notes" data-open-drawer="notes" aria-label="Open notes.txt: browse ${notes.length} engineering notes">
              <span class="mac-figure">${renderMacNoteIcon()}</span>
              <span class="prop-caption">notes.txt</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>

  ${renderUtilityDock()}
</main>

<!-- Backdrop + Mutually-Exclusive Slide-Over Editorial Drawers -->
<div class="drawer-backdrop" id="drawer-backdrop" hidden></div>

<!-- 1. Projects Drawer (Live Demo Websites FIRST) -->
<section class="room-drawer" id="drawer-projects" data-drawer="projects" hidden role="dialog" aria-modal="true" aria-labelledby="drawer-projects-title">
  <div class="drawer-head">
    <div>
      <h2 class="drawer-title" id="drawer-projects-title">projects &amp; repos</h2>
      <p class="drawer-sub">live websites first, followed by local systems, research threads, and hardware builds.</p>
    </div>
    <button type="button" class="ctrl-btn" data-close-drawer aria-label="Close projects drawer">close · esc</button>
  </div>
  <div class="drawer-toolbar">
    <div class="filter-bar" role="toolbar" aria-label="Filter projects">
      <button type="button" class="filter-tab is-active" data-filter="all" aria-pressed="true">all (${PROJECTS.length})</button>
      <button type="button" class="filter-tab" data-filter="live" aria-pressed="false">live sites (${liveCount})</button>
      <button type="button" class="filter-tab" data-filter="systems" aria-pressed="false">systems</button>
      <button type="button" class="filter-tab" data-filter="research" aria-pressed="false">research</button>
    </div>
  </div>
  <div class="drawer-body" id="projects">
    <div class="sub-kicker" data-group-label="live">01 · live websites</div>
    <div class="card-grid drawer-grid" id="live-grid">${liveCardsHtml}</div>

    <div class="sub-kicker" data-group-label="other">02 · systems &amp; research</div>
    <div class="card-grid drawer-grid" id="other-grid">${otherCardsHtml}</div>
  </div>
</section>

<!-- 2. Field Notebook / Notes Archive & Inline Reader Drawer -->
<section class="room-drawer" id="drawer-notes" data-drawer="notes" hidden role="dialog" aria-modal="true" aria-labelledby="drawer-notes-title">
  <div class="drawer-head">
    <div>
      <h2 class="drawer-title" id="drawer-notes-title">notes.txt</h2>
      <p class="drawer-sub">${notes.length} local markdown entries · click any note to read right here</p>
    </div>
    <div class="drawer-head-actions">
      <a class="ctrl-btn" href="/notes">full archive ↗</a>
      <button type="button" class="ctrl-btn" data-close-drawer aria-label="Close notes drawer">close · esc</button>
    </div>
  </div>
  <div class="drawer-body">
    <div id="drawer-notes-index">
      <div class="notes-controls">
        <div class="notes-tags" role="toolbar" aria-label="Filter notes by topic">${drawerTagButtons}</div>
        <input type="search" class="notes-search" id="notes-filter-in" placeholder="filter titles &amp; topics…" aria-label="Filter notes" autocomplete="off" spellcheck="false" />
      </div>
      <ul class="note-ledger" id="notes-list">${drawerNotesHtml}</ul>
      <p class="notes-empty" id="notes-empty" hidden>no matching notes.</p>
    </div>
    <article id="drawer-note-reader" class="drawer-reader" hidden>
      <div class="reader-nav">
        <button type="button" class="ctrl-btn" id="reader-back-btn">← all ${notes.length} notes</button>
        <a class="ctrl-btn" id="reader-full-link" href="/notes">open page ↗</a>
      </div>
      <header class="reader-head">
        <h3 class="reader-title" id="reader-title"></h3>
        <p class="tape" id="reader-meta"></p>
      </header>
      <div id="reader-project-slot"></div>
      <div class="prose" id="reader-prose"></div>
    </article>
  </div>
</section>

<!-- 3. About & Quick CV Drawer -->
<section class="room-drawer drawer-compact" id="drawer-about" data-drawer="about" hidden role="dialog" aria-modal="true" aria-labelledby="drawer-about-title">
  <div class="drawer-head">
    <div>
      <h2 class="drawer-title" id="drawer-about-title">about huy huỳnh</h2>
      <p class="drawer-sub">saigon · taipei · ostrava</p>
    </div>
    <button type="button" class="ctrl-btn" data-close-drawer aria-label="Close about drawer">close · esc</button>
  </div>
  <div class="drawer-body prose">
    <p>I practice computer tomfoolery, and things.</p>
    <h3>Current focus</h3>
    <p>Local models that run without API keys, agent harnesses backed by deterministic test verification, combinatorial routing solvers under strict wall-clock budgets, and pocket audio players — mostly in Python, C, Rust, TypeScript, and Swift.</p>
    <h3>Study</h3>
    <ul>
      <li>Ton Duc Thang University, Saigon</li>
      <li>VŠB – Technical University of Ostrava, Moravia-Silesia</li>
      <li>Chinese Culture University, Taipei</li>
    </ul>
    <h3>Contact &amp; Elsewhere</h3>
    <div class="about-drawer-links">
      <button type="button" class="btn-primary" data-email="cathuys69@gmail.com">copy email</button>
      <a class="text-link" href="/cv">printable cv →</a>
      <a class="text-link" href="https://github.com/Thundercok" target="_blank" rel="noopener">github ↗</a>
      <a class="text-link" href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">huggingface ↗</a>
      <a class="text-link" href="/feed.xml">atom rss</a>
    </div>
  </div>
</section>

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

app.get("/api/github-activity", async (_req, res) => {
  const data = await fetchGitHubActivity();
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
