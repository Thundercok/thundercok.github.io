const express = require('express');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const {
  parseContributionsHtml,
  filterDaysByYear,
  computeContributionMetrics,
  summarizeRepositories,
} = require('./lib/github-stats');
const { createBlogStore } = require('./lib/blog-store');

const GITHUB_USERNAME = 'Thundercok';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const FETCH_TIMEOUT_MS = 8000;
const DOOM_BUNDLE_URL = 'https://cdn.dos.zone/custom/dos/doom.jsdos?anonymous=1';
const DOOM_FETCH_TIMEOUT_MS = 25000;

const BLOCKED_ROOT_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
]);

const COMPRESSIBLE_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function sendCompressedJson(req, res, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  const ae = String(req.headers['accept-encoding'] || '');
  res.set('Vary', 'Accept-Encoding');
  res.type('application/json; charset=utf-8');
  if (ae.includes('br')) {
    res.set('Content-Encoding', 'br');
    return res.send(zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }));
  }
  if (ae.includes('gzip')) {
    res.set('Content-Encoding', 'gzip');
    return res.send(zlib.gzipSync(body, { level: 6 }));
  }
  return res.send(body);
}

async function fetchWithTimeout(url, headers = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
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

  const { days } = parseContributionsHtml(contribResult.value);
  const currentYearDays = filterDaysByYear(days);
  const contributions = computeContributionMetrics(currentYearDays, null);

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
  const blogStore = createBlogStore(path.join(rootDir, 'data', 'posts.json'));
  let statsCache = null;
  let doomBundleCache = null;
  let doomBundleInFlight = null;
  const compressedAssetCache = new Map();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((req, res, next) => {
    const normalizedPath = req.path.toLowerCase();
    if (
      BLOCKED_ROOT_FILES.has(normalizedPath) ||
      normalizedPath.startsWith('/node_modules') ||
      normalizedPath.startsWith('/lib') ||
      normalizedPath.startsWith('/data') ||
      normalizedPath.includes('/.')
    ) {
      return res.status(404).send('Not found');
    }
    return next();
  });

  // Zero-dependency Brotli / Gzip compression for static HTML/CSS/JS/SVG assets
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const relPath = req.path === '/' ? '/index.html' : req.path;
    const ext = path.extname(relPath).toLowerCase();
    const contentType = COMPRESSIBLE_TYPES[ext];
    if (!contentType) return next();

    const absPath = path.resolve(rootDir, '.' + relPath);
    if (!absPath.startsWith(path.resolve(rootDir) + path.sep)) return next();

    const ae = String(req.headers['accept-encoding'] || '');
    const enc = ae.includes('br') ? 'br' : ae.includes('gzip') ? 'gzip' : null;
    if (!enc) return next();

    fs.stat(absPath, (statErr, stat) => {
      if (statErr || !stat.isFile()) return next();

      const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
      res.set('ETag', etag);
      res.set('Vary', 'Accept-Encoding');
      res.set('Cache-Control', ext === '.html' || ext === '.css' || ext === '.js' ? 'no-cache' : 'public, max-age=3600');

      if (req.headers['if-none-match'] === etag) {
        return res.status(304).end();
      }

      const cacheKey = `${absPath}:${enc}:${stat.mtimeMs}`;
      const cached = compressedAssetCache.get(cacheKey);
      if (cached) {
        res.type(contentType);
        res.set('Content-Encoding', enc);
        return req.method === 'HEAD' ? res.status(200).end() : res.send(cached);
      }

      fs.readFile(absPath, (readErr, raw) => {
        if (readErr) return next();
        const compressed =
          enc === 'br'
            ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
            : zlib.gzipSync(raw, { level: 6 });

        if (compressedAssetCache.size > 64) {
          compressedAssetCache.clear();
        }
        compressedAssetCache.set(cacheKey, compressed);

        res.type(contentType);
        res.set('Content-Encoding', enc);
        return req.method === 'HEAD' ? res.status(200).end() : res.send(compressed);
      });
    });
  });

  app.get('/api/posts', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    return sendCompressedJson(req, res, { posts: blogStore.listPosts() });
  });

  app.post('/api/posts', (req, res) => {
    const result = blogStore.addPost(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    return res.status(201).json({ post: result.post });
  });

  app.delete('/api/posts/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!slug) {
      return res.status(400).json({ error: 'Missing post slug.' });
    }
    const result = blogStore.deletePost(slug);
    if (result.error) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.status(200).json({ removed: result.removed.slug });
  });

  app.get('/api/doom-bundle', async (req, res) => {
    try {
      if (!doomBundleCache) {
        if (!doomBundleInFlight) {
          doomBundleInFlight = fetchWithTimeout(DOOM_BUNDLE_URL, {}, DOOM_FETCH_TIMEOUT_MS)
            .then((r) => r.arrayBuffer())
            .then((buf) => Buffer.from(buf))
            .finally(() => {
              doomBundleInFlight = null;
            });
        }
        doomBundleCache = await doomBundleInFlight;
      }

      const total = doomBundleCache.length;
      res.set('Content-Type', 'application/zip');
      res.set('Accept-Ranges', 'bytes');
      res.set('Cache-Control', 'public, max-age=86400');

      const rangeHeader = req.headers.range;
      if (rangeHeader && typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
        const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
        const start = Math.max(0, parseInt(startStr, 10) || 0);
        const end = endStr ? Math.min(total - 1, parseInt(endStr, 10)) : total - 1;
        if (start > end || start >= total) {
          res.status(416).set('Content-Range', `bytes */${total}`);
          return res.end();
        }
        const chunk = doomBundleCache.subarray(start, end + 1);
        res.status(206);
        res.set('Content-Range', `bytes ${start}-${end}/${total}`);
        res.set('Content-Length', String(chunk.length));
        return res.send(chunk);
      }

      res.set('Content-Length', String(total));
      return res.send(doomBundleCache);
    } catch (err) {
      console.error('[api/doom-bundle]', err.message);
      return res.status(502).json({
        error: 'Unable to load the DOOM Shareware bundle right now.',
      });
    }
  });

  app.get('/api/github-stats', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const now = Date.now();

    if (!forceRefresh && statsCache && now - statsCache.timestamp < CACHE_TTL_MS) {
      return sendCompressedJson(req, res, { ...statsCache.data, cached: true });
    }

    try {
      const data = await fetchLiveGitHubStats(GITHUB_USERNAME);
      statsCache = { timestamp: now, data };
      res.set('Cache-Control', 'public, max-age=300');
      return sendCompressedJson(req, res, { ...data, cached: false });
    } catch (err) {
      if (statsCache) {
        return sendCompressedJson(req, res, { ...statsCache.data, cached: true, stale: true });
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
      maxAge: '1h',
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
