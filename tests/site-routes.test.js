const test = require("node:test");
const assert = require("node:assert/strict");
const { app, loadNotes } = require("../server");
const { PROJECTS } = require("../data/projects");

let base = "";
let server;
test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const get = (path) => fetch(base + path, { redirect: "manual" });

test("a malformed %-escape in a URL answers 400 without a stack trace or server paths", async () => {
  for (const path of ["/notes/%", "/projects/%E0%A4%A", "/api/dossier/%"]) {
    const res = await get(path);
    assert.equal(res.status, 400, path);
    const body = await res.text();
    assert.doesNotMatch(body, /URIError|node_modules|at decode|\/home\//, `${path} leaks internals: ${body.slice(0, 200)}`);
  }
});

test("every internal link and asset on the crawled pages resolves, and every <img> has alt text", async () => {
  const seen = new Map();
  const queue = ["/", "/notes", "/cv", "/about", "/feed.xml", "/sitemap.xml"];
  const problems = [];
  while (queue.length) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    const res = await get(path);
    seen.set(path, res.status);
    if (res.status >= 400) {
      problems.push(`${res.status} ${path}`);
      continue;
    }
    if (res.status >= 300) {
      const loc = res.headers.get("location");
      if (loc && loc.startsWith("/")) queue.push(loc);
      continue;
    }
    const type = res.headers.get("content-type") || "";
    if (!/html|xml/.test(type)) continue;
    const body = await res.text();
    for (const m of body.matchAll(/(?:href|src)=["']([^"'#]+)(?:#[^"']*)?["']/g)) {
      const raw = m[1].replace(/&amp;/g, "&");
      if (raw.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(raw)) continue;
      const next = new URL(raw, base + path).pathname;
      if (!seen.has(next)) queue.push(next);
    }
    for (const m of body.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const next = new URL(m[1]).pathname;
      if (!seen.has(next)) queue.push(next);
    }
    if (/html/.test(type)) {
      for (const m of body.matchAll(/<img\b[^>]*>/g)) {
        if (!/\balt=/.test(m[0])) problems.push(`img without alt on ${path}: ${m[0].slice(0, 100)}`);
      }
    }
  }
  assert.ok(seen.size > 20, `crawled only ${seen.size} paths`);
  assert.deepEqual(problems, []);
});

const norm = (s) => String(s).toLowerCase().replace(/[^a-z]/g, "");

test("each project's field note gives the same stage as the project catalog", () => {
  const notes = new Map(loadNotes().map((n) => [n.slug, n]));
  for (const p of PROJECTS) {
    if (!p.noteSlug) continue;
    const note = notes.get(p.noteSlug);
    assert.ok(note, `${p.slug}: note ${p.noteSlug} exists`);
    assert.equal(norm(note.stage), norm(p.status), `${p.slug}: note stage "${note.stage}" vs catalog status "${p.status}"`);
  }
});

test("the CV tags a project with the catalog's status", async () => {
  const html = await (await get("/cv")).text();
  const items = html.split('<div class="cv-item">').slice(1);
  let checked = 0;
  for (const p of PROJECTS) {
    if (!p.repo) continue;
    const item = items.find((it) => it.includes(`href="${p.repo}"`));
    const tag = item && /class="cv-item-tag">([^<]+)</.exec(item);
    if (!tag) continue;
    checked++;
    assert.equal(norm(tag[1]), norm(p.status), `${p.slug}: CV tag "${tag[1]}" vs catalog status "${p.status}"`);
  }
  assert.ok(checked >= 3, `checked ${checked} tagged CV items`);
});

test("asset ?v= version is a hash of the client files, so a changed file gets a new URL", async () => {
  const fs = require("fs");
  const os = require("os");
  const path = require("path");
  const { ASSET_V, computeAssetVersion, CLIENT_ASSET_FILES } = require("../server");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-assets-"));
  try {
    for (const rel of CLIENT_ASSET_FILES) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.copyFileSync(path.join(__dirname, "..", rel), path.join(dir, rel));
    }
    assert.equal(computeAssetVersion(CLIENT_ASSET_FILES, dir), ASSET_V);
    fs.appendFileSync(path.join(dir, "tiny-lm.js"), "\n// edited\n");
    assert.notEqual(computeAssetVersion(CLIENT_ASSET_FILES, dir), ASSET_V);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const html = await (await get("/")).text();
  assert.match(html, new RegExp(`<meta name="asset-version" content="${ASSET_V}" />`));
  for (const asset of ["/style.css", "/main.js", "/ink.js", "/lib/studio-math.js"]) {
    assert.ok(html.includes(`${asset}?v=${ASSET_V}`), `${asset} carries the content version`);
  }
  // the service worker script itself is never cached long, whatever its ?v=
  const sw = await get(`/sw.js?v=${ASSET_V}`);
  assert.equal(sw.status, 200);
  assert.equal(sw.headers.get("cache-control"), "no-cache");
  const swText = await sw.text();
  assert.doesNotMatch(swText, /v=42|v42/, "no hand-maintained version left in sw.js");
  const mainJs = await (await get(`/main.js?v=${ASSET_V}`)).text();
  assert.doesNotMatch(mainJs, /ASSET_V\s*=\s*"42"/, "main.js reads the version from the page");
});

test("share cards: every linked /og/ card is 200, an unknown note or project card is 404", async () => {
  const linked = new Set();
  for (const page of ["/", "/notes", "/cv", "/about"]) {
    const html = await (await get(page)).text();
    for (const m of html.matchAll(/href="(\/(?:notes|projects)\/[^"#?]+)"/g)) linked.add(m[1]);
  }
  const ogUrls = new Set();
  for (const page of ["/", "/notes", "/cv", "/about", ...linked]) {
    const html = await (await get(page)).text();
    for (const m of html.matchAll(/<meta property="og:image" content="https?:\/\/[^/"]+(\/og\/[^"]+)"/g)) ogUrls.add(m[1]);
  }
  assert.ok(ogUrls.size > 5, `found ${ogUrls.size} og cards`);
  for (const u of ogUrls) {
    const res = await get(u);
    assert.equal(res.status, 200, u);
    assert.match(res.headers.get("content-type") || "", /image\/svg\+xml/);
  }
  for (const u of ["/og/note/no-such-note.svg", "/og/project/no-such-build.svg"]) {
    const res = await get(u);
    assert.equal(res.status, 404, u);
  }
});

test("the repository root is not served: no server source, lockfile, tests or node_modules", async () => {
  for (const path of [
    "/server.js",
    "/package.json",
    "/bun.lock",
    "/tests/site-routes.test.js",
    "/data/projects.js",
    "/node_modules/express/package.json",
  ]) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
  }
  // the client files keep working
  for (const path of ["/main.js", "/ink.js", "/tiny-lm.js", "/lib/studio-math.js", "/style.css", "/robots.txt", "/icon.svg"]) {
    assert.equal((await get(path)).status, 200, path);
  }
});
