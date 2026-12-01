const express = require('express');
const path = require('path');
const {
  parseContributionsHtml,
  computeContributionMetrics,
  summarizeRepositories,
} = require('./lib/github-stats');

const GITHUB_USERNAME = 'Thundercok';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const FETCH_TIMEOUT_MS = 8000;

const BLOCKED_ROOT_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
]);

async function fetchWithTimeout(url, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'huy-huynh-portfolio/1.0',
        ...headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveGitHubStats(username = GITHUB_USERNAME) {
  const authHeader = process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {};

  const [contribResult, userResult, reposResult] = await Promise.allSettled([
    fetchWithTimeout(`https://github.com/users/${encodeURIComponent(username)}/contributions`, {
      Accept: 'text/html',
    }).then((r) => r.text()),
    fetchWithTimeout(`https://api.github.com/users/${encodeURIComponent(username)}`, {
      Accept: 'application/vnd.github+json',
      ...authHeader,
    }).then((r) => r.json()),
    fetchWithTimeout(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed`,
      {
        Accept: 'application/vnd.github+json',
        ...authHeader,
      }
    ).then((r) => r.json()),
  ]);

  if (contribResult.status !== 'fulfilled') {
    throw new Error(`Failed to fetch GitHub contributions: ${contribResult.reason?.message || 'unknown error'}`);
  }

  const { days, totalFromHeader } = parseContributionsHtml(contribResult.value);
  const contributions = computeContributionMetrics(days, totalFromHeader);

  const userProfile = userResult.status === 'fulfilled' ? userResult.value : null;
  const reposList = reposResult.status === 'fulfilled' && Array.isArray(reposResult.value)
    ? reposResult.value
    : [];
  const repositories = summarizeRepositories(reposList, userProfile);

  return {
    username,
    profileUrl: `https://github.com/${username}`,
    fetchedAt: new Date().toISOString(),
    contributions,
    repositories,
  };
}

function createApp(rootDir = __dirname) {
  const app = express();
  let statsCache = null;

  app.disable('x-powered-by');

  app.use((req, res, next) => {
    const normalizedPath = req.path.toLowerCase();
    if (
      BLOCKED_ROOT_FILES.has(normalizedPath) ||
      normalizedPath.startsWith('/node_modules') ||
      normalizedPath.startsWith('/lib') ||
      normalizedPath.includes('/.')
    ) {
      return res.status(404).send('Not found');
    }
    return next();
  });

  app.get('/api/github-stats', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const now = Date.now();

    if (!forceRefresh && statsCache && now - statsCache.timestamp < CACHE_TTL_MS) {
      return res.json({ ...statsCache.data, cached: true });
    }

    try {
      const data = await fetchLiveGitHubStats(GITHUB_USERNAME);
      statsCache = { timestamp: now, data };
      res.set('Cache-Control', 'public, max-age=300');
      return res.json({ ...data, cached: false });
    } catch (err) {
      if (statsCache) {
        return res.json({ ...statsCache.data, cached: true, stale: true });
      }
      console.error('[api/github-stats]', err.message);
      return res.status(502).json({
        error: 'Unable to fetch live GitHub contribution statistics right now.',
      });
    }
  });

  app.use(
    express.static(rootDir, {
      dotfiles: 'ignore',
      index: 'index.html',
      extensions: ['html'],
    })
  );

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use((_req, res) => {
    res.status(404).sendFile(path.join(rootDir, 'index.html'));
  });

  return app;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';
  const app = createApp();

  app.listen(PORT, HOST, () => {
    console.log(`Static portfolio server listening on http://${HOST}:${PORT}`);
  });
}

module.exports = { createApp, fetchLiveGitHubStats };
