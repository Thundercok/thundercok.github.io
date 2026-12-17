// Generates one static page per post at essays/<slug>/index.html and rewrites sitemap.xml.
// Run: node scripts/build-essays.mjs   (rerun after posts.json changes)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://thundercok.github.io";
const AUTHOR = "Huy Huỳnh";
const posts = JSON.parse(readFileSync(join(root, "data", "posts.json"), "utf8"));

const esc = (s) =>
    String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const jsonLd = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");

const sorted = [...posts].sort((a, b) => (a.date < b.date ? 1 : -1));

const pageFor = (p) => {
    const url = `${SITE}/essays/${p.slug}/`;
    const readerUrl = `${SITE}/#post/${encodeURIComponent(p.slug)}`;
    const title = `${p.title} — huy huỳnh`;
    const ld = jsonLd({
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: p.title,
        description: p.summary,
        datePublished: p.date,
        dateModified: p.date,
        author: { "@type": "Person", name: AUTHOR, url: `${SITE}/` },
        mainEntityOfPage: url,
        articleSection: p.category,
        timeRequired: `PT${Number(p.readMinutes) || 1}M`,
    });
    return `<!doctype html>
<html lang="en">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${esc(title)}</title>
        <meta name="description" content="${esc(p.summary)}" />
        <meta name="theme-color" content="#fdf7eb" />
        <meta property="og:title" content="${esc(p.title)}" />
        <meta property="og:description" content="${esc(p.summary)}" />
        <meta property="og:type" content="article" />
        <meta property="og:url" content="${esc(url)}" />
        <meta property="article:published_time" content="${esc(p.date)}" />
        <meta property="article:section" content="${esc(p.category)}" />
        <meta property="og:image" content="https://thundercok.github.io/assets/images/card-swirl-light.jpg" />
        <meta property="og:image:width" content="1376" />
        <meta property="og:image:height" content="768" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content="https://thundercok.github.io/assets/images/card-swirl-light.jpg" />
        <link rel="canonical" href="${esc(url)}" />
        <link rel="alternate" type="application/rss+xml" title="huy huỳnh — writing &amp; field notes" href="${SITE}/feed.xml" />
        <script type="application/ld+json">${ld}</script>
        <meta http-equiv="refresh" content="0; url=${esc(readerUrl)}" />
    </head>
    <body>
        <main>
            <p><a href="${esc(readerUrl)}">Read in the site reader</a> · <a href="${SITE}/">huy huỳnh</a></p>
            <article>
                <p>${esc(p.category)} · ${esc(p.date)} · ${Number(p.readMinutes) || 1} min read</p>
                <h1>${esc(p.title)}</h1>
                <p>${esc(p.summary)}</p>
            </article>
        </main>
    </body>
</html>
`;
};

for (const p of sorted) {
    const dir = join(root, "essays", p.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), pageFor(p), "utf8");
}

const urls = [
    `  <url>\n    <loc>${SITE}/</loc>\n  </url>`,
    ...sorted.map((p) => `  <url>\n    <loc>${SITE}/essays/${p.slug}/</loc>\n    <lastmod>${p.date}</lastmod>\n  </url>`),
];
writeFileSync(
    join(root, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    "utf8",
);
console.log(`wrote ${sorted.length} essay pages and sitemap.xml`);
