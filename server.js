const express = require("express");
const fs = require("fs");
const path = require("path");
const { marked } = require("marked");

const app = express();
const PORT = 3000;
const HOST = "0.0.0.0";

const rootDir = __dirname;
const notesDir = path.join(rootDir, "notes");

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function highlightCode(code) {
  const tokenRe =
    /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|fn|def|class|struct|enum|impl|pub|use|return|if|else|for|while|match|import|from|as|async|await|try|catch|true|false|null|None|True|False|void|int|int32_t|uint32_t|float|double|static|inline)\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b0x[0-9a-fA-F]+\b)/g;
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
  return {
    short: `${m} ${day}`,
    full: `${m} ${day}, ${yr}`,
    iso: d.toISOString(),
  };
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
    const dates = formatDate(dateStr);
    const words = body.trim().split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.round(words / 180));
    return {
      slug,
      title,
      description,
      dateStr,
      dates,
      readMin,
      html: marked.parse(body),
    };
  });
  notes.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
  return notes;
}

function renderChrome(active = "") {
  const knob = (href, label, key) =>
    `<a class="knob${active === key ? " on" : ""}" href="${href}"${active === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<canvas id="ink" aria-hidden="true"></canvas>

<nav class="corner" aria-label="site and settings">
  ${knob("/", "work", "work")}
  ${knob("/about", "about", "about")}
  ${knob("/notes", "notes", "notes")}
  ${knob("/cv", "cv", "cv")}
  <button type="button" class="knob" id="theme" aria-label="switch day / night">
    <span class="sun">night</span><span class="moon">day</span>
  </button>
  <button type="button" class="knob" id="sound" aria-pressed="false" aria-label="sound">sound</button>
  <a class="knob" href="https://github.com/Thundercok" target="_blank" rel="noopener">github</a>
</nav>`;
}

function renderHead({ title, description, url, type = "website" }) {
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const u = escapeHtml(url);
  return `<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${t}</title>
<meta name="description" content="${d}" />
<meta name="theme-color" content="#efece4" />
<meta name="color-scheme" content="light dark" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:type" content="${type}" />
<meta property="og:url" content="${u}" />
<link rel="canonical" href="${u}" />
<link rel="alternate" type="application/atom+xml" title="huy's notes" href="/feed.xml" />
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='12' fill='%23111110'/><circle cx='32' cy='32' r='13' fill='%23ff3d00'/></svg>" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=JetBrains+Mono:wght@400;700&display=swap" />
<link rel="stylesheet" href="/style.css?v=7" />
<script>
  /* theme before first paint: saved choice, else OS setting */
  (function () {
    var t = localStorage.getItem("theme");
    if (t !== "day" && t !== "night") t = matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "day";
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.add("js");
  })();
</script>
<script src="/ink.js?v=7" defer></script>
<script src="/main.js?v=7" defer></script>`;
}

app.get("/", (_req, res) => {
  res.sendFile(path.join(rootDir, "index.html"));
});

app.get(["/about", "/about/"], (_req, res) => {
  const head = renderHead({
    title: "about — huy huỳnh",
    description: "i practice computer tomfoolery, and things.",
    url: "https://thundercok.github.io/about",
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
${head}
</head>
<body class="note-page">
${renderChrome("about")}

<main>
  <a class="back" href="/">← projects</a>
  <article class="sheet">
    <header>
      <h1 class="note-title">about</h1>
      <p class="tape">huy huỳnh · saigon · taipei · ostrava</p>
    </header>
    <div class="prose">
      <p>i practice computer tomfoolery, and things.</p>

      <h2>currently</h2>
      <p>local models, agent harnesses, combinatorial solvers, and pocket audio players — mostly in python, c, rust, typescript, and swift.</p>

      <h2>study</h2>
      <ul>
        <li>ton duc thang university, saigon</li>
        <li>všb – technical university of ostrava, moravia-silesia</li>
        <li>chinese culture university, taipei</li>
      </ul>

      <h2>elsewhere</h2>
      <p>
        <a href="https://github.com/Thundercok" target="_blank" rel="noopener">github</a> ·
        <a href="/notes">notes</a> ·
        <a href="/cv">cv</a> ·
        <a href="/feed.xml">rss</a> ·
        <button type="button" class="inline-copy" data-email="523c0012@student.tdtu.edu.vn">523c0012@student.tdtu.edu.vn</button>
      </p>
    </div>
  </article>
</main>
</body>
</html>`);
});

app.get(["/notes", "/notes/"], (_req, res) => {
  const notes = loadNotes();
  const items = notes
    .map(
      (n) =>
        `      <li><a href="/notes/${encodeURIComponent(n.slug)}"><time datetime="${escapeHtml(n.dates.iso)}">${escapeHtml(n.dates.short)}</time><span>${escapeHtml(n.title)}</span><small class="nmeta">${n.readMin} min</small></a></li>`
    )
    .join("\n");

  const head = renderHead({
    title: "notes — huy huỳnh",
    description: "short engineering and research notes.",
    url: "https://thundercok.github.io/notes",
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
${head}
</head>
<body class="note-page">
${renderChrome("notes")}

<main>
  <div class="cv-top">
    <a class="back" href="/">← projects</a>
    <a class="back" href="/feed.xml">rss feed</a>
  </div>
  <article class="sheet">
    <header>
      <h1 class="note-title">notes</h1>
      <p class="tape">${notes.length} entries · local markdown</p>
    </header>
    <ul class="note-list">
${items}
    </ul>
  </article>
</main>
</body>
</html>`);
});

app.get(["/notes/:slug", "/notes/:slug/"], (req, res) => {
  const notes = loadNotes();
  const idx = notes.findIndex((n) => n.slug === req.params.slug);
  const note = idx >= 0 ? notes[idx] : null;
  if (!note) {
    res.status(404).type("html").send(`<!doctype html>
<html lang="en">
<head>${renderHead({ title: "404 — huy huỳnh", description: "note not found", url: `https://thundercok.github.io/notes/${req.params.slug}` })}</head>
<body class="note-page">
${renderChrome("notes")}
<main>
  <a class="back" href="/notes">← all notes</a>
  <article class="sheet">
    <header><h1 class="note-title">note not found</h1></header>
    <div class="prose"><p>that note does not exist yet. <a href="/notes">all notes</a>.</p></div>
  </article>
</main>
</body>
</html>`);
    return;
  }

  const prevNote = idx + 1 < notes.length ? notes[idx + 1] : null;
  const nextNote = idx - 1 >= 0 ? notes[idx - 1] : null;
  const navHtml =
    prevNote || nextNote
      ? `<nav class="note-nav" aria-label="note navigation">
      <div>${prevNote ? `<a href="/notes/${encodeURIComponent(prevNote.slug)}">← ${escapeHtml(prevNote.title)}</a>` : ""}</div>
      <div>${nextNote ? `<a href="/notes/${encodeURIComponent(nextNote.slug)}">${escapeHtml(nextNote.title)} →</a>` : ""}</div>
    </nav>`
      : "";

  const head = renderHead({
    title: `${note.title} — huy huỳnh`,
    description: note.description || "cs student. computer tomfoolery, local models, agent harnesses, solvers and pocket audio players.",
    url: `https://thundercok.github.io/notes/${note.slug}`,
    type: "article",
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
${head}
</head>
<body class="note-page">
${renderChrome("notes")}

<main>
  <a class="back" href="/notes">← notes</a>
  <article class="sheet">
    <header>
      <h1 class="note-title">${escapeHtml(note.title)}</h1>
      <p class="tape"><time datetime="${escapeHtml(note.dates.iso)}">${escapeHtml(note.dates.full)}</time> · ${note.readMin} min read</p>
    </header>
    <div class="prose">
${note.html}
    </div>
    ${navHtml}
  </article>
</main>
</body>
</html>`);
});

app.get(["/cv", "/cv/"], (_req, res) => {
  const head = renderHead({
    title: "cv — huy huỳnh",
    description: "curriculum vitae for huy huỳnh: computer tomfoolery, local models, agent harnesses, combinatorial solvers, and embedded audio.",
    url: "https://thundercok.github.io/cv",
  });

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
${head}
</head>
<body class="note-page">
${renderChrome("cv")}

<main>
  <div class="cv-top">
    <a class="back" href="/">← projects</a>
    <button type="button" class="pill" onclick="window.print()">print / pdf</button>
  </div>
  <article class="sheet">
    <header>
      <h1 class="note-title">huy huỳnh</h1>
      <p class="tape">saigon · taipei · ostrava · <a href="mailto:523c0012@student.tdtu.edu.vn">523c0012@student.tdtu.edu.vn</a> · <a href="https://github.com/Thundercok" target="_blank" rel="noopener">github.com/Thundercok</a></p>
    </header>
    <div class="prose">
      <h2>about</h2>
      <p>i practice computer tomfoolery, and things.</p>

      <h2>education</h2>
      <ul>
        <li>Ton Duc Thang University, Saigon</li>
        <li>VŠB – Technical University of Ostrava, Moravia-Silesia</li>
        <li>Chinese Culture University, Taipei</li>
      </ul>

      <h2>research</h2>
      <ul>
        <li><strong>Reasoning Trace Interventions (EACL 2027 SRW)</strong> — Pre-registered counterfactual step interventions on Qwen3-8B reasoning traces over sealed GSM8K and GSM-Plus splits (<a href="https://github.com/Thundercok/structured-multi-step-reasoning" target="_blank" rel="noopener">code</a>, <a href="https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora" target="_blank" rel="noopener">weights</a>).</li>
        <li><strong>Tri-Level VRPTW Hybrid Solver</strong> — Dueling DDQN + ALNS + HiGHS evaluated under equal wall-clock time across 74 instances (<a href="/papers/VRPTW-VI.pdf">paper</a>, <a href="https://github.com/Thundercok/vrptw-neural-hybrid-optimizer" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>Archetype Symbolic Reasoning</strong> — Deterministic Python kernels and MCP server for I Ching (Z₂⁶ lattice), tarot, and lenormand (<a href="https://github.com/Thundercok/archetype-symbolic-reasoning" target="_blank" rel="noopener">code</a>).</li>
        <li><strong>Verified Document Intake</strong> — Deterministic verifiers for Vietnamese administrative fields (CCCD, MST, amount-in-words) with explicit accept/abstain gates.</li>
      </ul>

      <h2>selected systems</h2>
      <ul>
        <li><strong>RAT</strong> — Local agent harness using a super small language model router, contextual bandit routing, parallel git worktree races, and deterministic verification.</li>
        <li><strong>Agent-P</strong> — Static in-browser PDF reader running SmolLM2-135M and MiniLM-L6 for ~80ms semantic page flips with zero API keys.</li>
        <li><strong>TempoTec V1 Player &amp; Firmware Tooling</strong> — Standalone C music player with fixed-point Q28/Q30 5-band EQ on a no-FPU target.</li>
        <li><strong>AIO Messenger CLI</strong> — Terminal client for Zalo, Messenger, and iMessage built with ratatui and a Rust connector.</li>
      </ul>

      <h2>languages &amp; tools</h2>
      <p>Python, C, C++, Rust, TypeScript, Swift · PyTorch, CoreML, HiGHS, WebGL, AudioContext, Linux/embedded tooling.</p>
    </div>
  </article>
</main>
</body>
</html>`);
});

app.get("/api/notes-index", (_req, res) => {
  const notes = loadNotes().map((n) => ({
    slug: n.slug,
    title: n.title,
    date: n.dates.short,
    readMin: n.readMin,
  }));
  res.json(notes);
});

app.get("/feed.xml", (_req, res) => {
  const notes = loadNotes();
  const updated = notes.length ? notes[0].dates.iso : new Date().toISOString();
  const entries = notes
    .map(
      (n) => `  <entry>
    <title>${escapeHtml(n.title)}</title>
    <link href="https://thundercok.github.io/notes/${encodeURIComponent(n.slug)}" />
    <id>https://thundercok.github.io/notes/${encodeURIComponent(n.slug)}</id>
    <updated>${escapeHtml(n.dates.iso)}</updated>
    <summary>${escapeHtml(n.description)}</summary>
    <content type="html">${escapeHtml(n.html)}</content>
  </entry>`
    )
    .join("\n");

  res.type("application/atom+xml; charset=utf-8");
  res.send(`<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>huy huỳnh</title>
  <subtitle>cs student. computer tomfoolery, local models, agent harnesses, solvers and pocket audio players.</subtitle>
  <link href="https://thundercok.github.io/feed.xml" rel="self" />
  <link href="https://thundercok.github.io/" />
  <id>https://thundercok.github.io/</id>
  <updated>${escapeHtml(updated)}</updated>
  <author>
    <name>huy huỳnh</name>
  </author>
${entries}
</feed>`);
});

app.use(
  express.static(rootDir, {
    extensions: ["html"],
    dotfiles: "ignore",
    index: false,
  })
);

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
