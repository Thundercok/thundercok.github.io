/* Dynamic 1200x630 archival editorial OpenGraph SVG card generator.
   Zero external dependencies — safe XML escaping, word-wrapped display typography,
   and crisp geometric framing aligned with Huy Huỳnh's portfolio aesthetic. */

function escXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = "";
  let truncated = false;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = cur ? cur + " " + w : w;
    if (next.length <= maxChars) {
      cur = next;
    } else if (lines.length < maxLines - 1) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      truncated = true;
      break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (truncated && lines.length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.length > maxChars - 1 ? last.slice(0, maxChars - 1).trimEnd() + "…" : last + "…";
  }
  return lines;
}

function renderOgCardSvg({
  kicker = "saigon · taipei · ostrava",
  title = "huy huỳnh",
  subtitle = "cs student building local models, agent harnesses, routing solvers, and pocket audio players.",
  meta = "9 builds · 10 engineering notes · zero api keys",
  badge = "portfolio",
} = {}) {
  const titleLines = wrapLines(title, 28, 3);
  const subLines = wrapLines(subtitle, 62, 2);
  const titleFontSize = titleLines.length >= 3 ? 52 : titleLines.length === 2 ? 60 : 68;
  const titleLineHeight = Math.round(titleFontSize * 1.12);
  const titleStartY = 230;
  const subStartY = titleStartY + titleLines.length * titleLineHeight + 24;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="96" y="${titleStartY + idx * titleLineHeight}" font-family="Georgia, 'Times New Roman', serif" font-size="${titleFontSize}" font-weight="700" letter-spacing="-1.2" fill="#141413">${escXml(line)}</text>`
    )
    .join("\n  ");

  const subSvg = subLines
    .map(
      (line, idx) =>
        `<text x="96" y="${subStartY + idx * 34}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="24" font-weight="400" fill="#4b4a46">${escXml(line)}</text>`
    )
    .join("\n  ");

  // Subtle background drafting grid
  const vLines = [];
  for (let x = 120; x < 1140; x += 60) {
    vLines.push(`<line x1="${x}" y1="48" x2="${x}" y2="582" stroke="#141413" stroke-opacity="0.045" stroke-width="1"/>`);
  }
  const hLines = [];
  for (let y = 108; y < 582; y += 60) {
    hLines.push(`<line x1="48" y1="${y}" x2="1152" y2="${y}" stroke="#141413" stroke-opacity="0.045" stroke-width="1"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escXml(title)}">
  <defs>
    <linearGradient id="wash" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f1ebfb"/>
      <stop offset="50%" stop-color="#f8f5ef"/>
      <stop offset="100%" stop-color="#e8eefb"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#wash)"/>
  <!-- Offset editorial card shadow -->
  <rect x="55" y="55" width="1104" height="534" rx="14" fill="#141413" fill-opacity="0.12"/>
  <!-- Archival paper sheet -->
  <rect x="48" y="48" width="1104" height="534" rx="14" fill="#fbf9f5" stroke="#141413" stroke-width="2.5"/>
  ${vLines.join("")}
  ${hLines.join("")}
  <!-- Decorative geometric emblem on top-right -->
  <g transform="translate(1056, 128)" fill="none">
    <rect x="-32" y="-32" width="64" height="64" rx="10" fill="#f3f0e8" stroke="#141413" stroke-width="2"/>
    <circle cx="0" cy="0" r="16" stroke="#141413" stroke-width="2"/>
    <circle cx="0" cy="0" r="5.5" fill="#1d4ed8"/>
  </g>
  <!-- Top kicker & badge -->
  <text x="96" y="132" font-family="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace" font-size="20" font-weight="600" fill="#1d4ed8">${escXml(kicker)}</text>
  <text x="96" y="164" font-family="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="500" fill="#6b6962">${escXml(badge.toUpperCase())}</text>
  <!-- Display Title -->
  ${titleSvg}
  <!-- Subtitle -->
  ${subSvg}
  <!-- Bottom ledger rule & metadata -->
  <line x1="96" y1="504" x2="1104" y2="504" stroke="#141413" stroke-opacity="0.18" stroke-width="1.5"/>
  <text x="96" y="544" font-family="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace" font-size="19" font-weight="500" fill="#141413">${escXml(meta)}</text>
  <text x="1104" y="544" text-anchor="end" font-family="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace" font-size="19" font-weight="600" fill="#1d4ed8">huy huỳnh · thundercok.github.io</text>
</svg>`;
}

module.exports = { renderOgCardSvg, wrapLines, escXml };
