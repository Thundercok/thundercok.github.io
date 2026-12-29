const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { exportSite, targetFor, MANIFEST } = require("../scripts/build-static");

const ROOT = path.resolve(__dirname, "..");

test("pages map to folder index files, other routes keep their path", () => {
  assert.equal(targetFor("/", "text/html"), "index.html");
  assert.equal(targetFor("/notes/abc", "text/html; charset=utf-8"), path.join("notes", "abc", "index.html"));
  assert.equal(targetFor("/notes/", "text/html"), path.join("notes", "index.html"));
  assert.equal(targetFor("/og/home.svg", "image/svg+xml"), path.join("og", "home.svg"));
  assert.equal(targetFor("/api/search-index", "application/json"), path.join("api", "search-index"));
});

test("the committed static site (what GitHub Pages serves) matches server.js; run npm run build:static", async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "site-export-"));
  try {
    const files = await exportSite({ outDir: out, quiet: true });
    assert.ok(files.includes("index.html"), "no index.html: Pages would 404 at the site root");
    assert.ok(fs.existsSync(path.join(ROOT, ".nojekyll")), ".nojekyll missing: Jekyll would re-render notes/*.md over the exported pages");
    const committed = fs.readFileSync(path.join(ROOT, MANIFEST), "utf8").split("\n").filter(Boolean);
    assert.deepEqual(committed, files, "file list changed");
    const stale = files.filter((rel) => !fs.readFileSync(path.join(out, rel)).equals(fs.readFileSync(path.join(ROOT, rel))));
    assert.deepEqual(stale, [], "out of date");
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
