/* Live GitHub repository metadata fetcher with 30-minute in-memory TTL cache
   and graceful fallback when offline or rate-limited. Zero external dependencies. */

function extractRepoName(repoUrl) {
  const m = String(repoUrl || "").match(/github\.com\/([^/]+)\/([^/?#]+)/i);
  if (!m) return null;
  return { owner: m[1], name: m[2].replace(/\.git$/i, "") };
}

function formatRelativePush(isoDate, nowMs = Date.now()) {
  if (!isoDate) return "";
  const t = Date.parse(isoDate);
  if (Number.isNaN(t)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - t) / 1000));
  const diffDays = Math.floor(diffSec / 86400);
  if (diffDays === 0) return "pushed today";
  if (diffDays === 1) return "pushed 1d ago";
  if (diffDays < 14) return `pushed ${diffDays}d ago`;
  if (diffDays < 60) return `pushed ${Math.floor(diffDays / 7)}w ago`;
  const d = new Date(t);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  return `pushed ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function mapGitHubReposToProjects(rawRepos, projects, nowMs = Date.now()) {
  const byName = new Map();
  if (Array.isArray(rawRepos)) {
    for (const r of rawRepos) {
      if (r && r.name) byName.set(String(r.name).toLowerCase(), r);
    }
  }
  const repos = {};
  let totalStars = 0;
  let matched = 0;
  let latestPushMs = 0;

  for (const p of projects || []) {
    const parsed = extractRepoName(p.repo);
    if (!parsed) continue;
    const hit = byName.get(parsed.name.toLowerCase());
    if (!hit) continue;
    const stars = Number(hit.stargazers_count || 0);
    const forks = Number(hit.forks_count || 0);
    const language = hit.language ? String(hit.language) : "";
    const pushedAt = hit.pushed_at ? String(hit.pushed_at) : "";
    const pushedMs = pushedAt ? Date.parse(pushedAt) : 0;
    if (pushedMs > latestPushMs) latestPushMs = pushedMs;
    totalStars += stars;
    matched++;
    repos[p.slug] = {
      name: hit.name,
      stars,
      forks,
      language,
      pushedAt,
      pushedLabel: formatRelativePush(pushedAt, nowMs),
    };
  }

  return {
    source: matched > 0 ? "github-api" : "unavailable",
    matched,
    totalStars,
    latestPushLabel: latestPushMs ? formatRelativePush(new Date(latestPushMs).toISOString(), nowMs) : "",
    repos,
  };
}

function createRepoSignalsFetcher({ username = "Thundercok", projects = [], ttlMs = 30 * 60 * 1000 } = {}) {
  let cache = { t: 0, data: null };

  return async function fetchRepoSignals() {
    if (cache.data && Date.now() - cache.t < ttlMs) {
      return cache.data;
    }
    try {
      const resp = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed`,
        {
          headers: {
            "User-Agent": "huy-huynh-portfolio/4.2",
            Accept: "application/vnd.github+json",
          },
          signal: AbortSignal.timeout(5500),
        }
      );
      if (resp.ok) {
        const raw = await resp.json();
        const mapped = mapGitHubReposToProjects(raw, projects);
        if (mapped.matched > 0) {
          cache = { t: Date.now(), data: mapped };
          return mapped;
        }
      }
    } catch (_e) {}

    if (cache.data) return cache.data;
    return { source: "unavailable", matched: 0, totalStars: 0, latestPushLabel: "", repos: {} };
  };
}

module.exports = {
  extractRepoName,
  formatRelativePush,
  mapGitHubReposToProjects,
  createRepoSignalsFetcher,
};
