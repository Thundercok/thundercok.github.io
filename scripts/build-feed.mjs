// Generates feed.xml (RSS 2.0) from data/posts.json. Run: node scripts/build-feed.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://thundercok.github.io";
const posts = JSON.parse(readFileSync(join(root, "data", "posts.json"), "utf8"));

const esc = (s) =>
    String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

const sorted = [...posts].sort((a, b) => (a.date < b.date ? 1 : -1));
const latest = sorted[0]?.date ? new Date(`${sorted[0].date}T00:00:00Z`).toUTCString() : new Date().toUTCString();

const items = sorted
    .map((p) => {
        const link = `${SITE}/essays/${encodeURIComponent(p.slug)}/`;
        const pub = new Date(`${p.date}T00:00:00Z`).toUTCString();
        return `    <item>
      <title>${esc(p.title)}</title>
      <link>${esc(link)}</link>
      <guid isPermaLink="true">${esc(link)}</guid>
      <pubDate>${pub}</pubDate>
      <category>${esc(p.category)}</category>
      <description>${esc(p.summary)}</description>
    </item>`;
    })
    .join("\n");

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>huy huỳnh — writing &amp; field notes</title>
    <link>${SITE}/</link>
    <description>Essays and lab notes on local-first models, agent harnesses, C audio DSP, formal reasoning, and optimization.</description>
    <language>en</language>
    <lastBuildDate>${latest}</lastBuildDate>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

writeFileSync(join(root, "feed.xml"), xml, "utf8");
console.log(`wrote feed.xml with ${sorted.length} items`);
