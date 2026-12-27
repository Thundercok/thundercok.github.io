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
