/* Zero-dependency static asset minifier + in-memory Brotli/Gzip pre-compressor.
   Keeps source files human-readable on disk while serving ultra-light bytes over the wire. */

const fs = require("fs");
const zlib = require("zlib");

function negotiateEncoding(acceptHeader) {
  const accept = String(acceptHeader || "").toLowerCase();
  if (accept.includes("br") && typeof zlib.brotliCompressSync === "function") return "br";
  if (accept.includes("gzip")) return "gzip";
  return "";
}

function minifyCss(css) {
  const src = String(css || "");
  let out = "";
  let i = 0;
  let quote = "";

  while (i < src.length) {
    const ch = src[i];
    if (quote) {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) {
        out += src[++i];
      } else if (ch === quote) {
        quote = "";
      }
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }

  return out
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>~])\s*/g, "$1")
    .replace(/;}/g, "}")
    /* Restore mandatory spacing around CSS math operators & media/supports keywords */
    .replace(/\band\(/g, "and (")
    .replace(/\bnot\(/g, "not (")
    .replace(/\bor\(/g, "or (")
    .replace(/(\bcalc|\bmin|\bmax|\bclamp)\(([^)]+)\)/g, (m) => m)
    .trim();
}

function minifyJs(js) {
  const src = String(js || "");
  let out = "";
  let i = 0;
  const len = src.length;

  while (i < len) {
    const ch = src[i];
    const next = src[i + 1];

    /* Preserve string & template literals verbatim (including GLSL shader newlines) */
    if (ch === '"' || ch === "'" || ch === "`") {
      const q = ch;
      out += ch;
      i++;
      while (i < len) {
        const c = src[i];
        out += c;
        if (c === "\\" && i + 1 < len) {
          out += src[++i];
        } else if (c === q) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    /* Strip block comments outside literals */
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < len && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      out += " ";
      continue;
    }

    out += ch;
    i++;
  }

  /* Trim leading/trailing indentation per line, drop full-line // comments & blank lines */
  let inTemplate = false;
  const lines = out.split("\n");
  const kept = [];
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const rawLine = lines[lineIdx];
    const wasInTemplate = inTemplate;
    let esc = false;
    let q = "";
    for (let k = 0; k < rawLine.length; k++) {
      const c = rawLine[k];
      if (esc) { esc = false; continue; }
      if (c === "\\") { esc = true; continue; }
      if (inTemplate) {
        if (c === "`") inTemplate = false;
      } else if (q) {
        if (c === q) q = "";
      } else if (c === '"' || c === "'") {
        q = c;
      } else if (c === "`") {
        inTemplate = true;
      }
    }
    if (wasInTemplate) {
      /* Inside template literal (e.g. GLSL): preserve required newline structure, trim indent */
      const trimmedGlsl = rawLine.trim();
      if (trimmedGlsl) kept.push(trimmedGlsl);
      continue;
    }
    const t = rawLine.trim();
    if (!t || t.startsWith("//")) continue;
    kept.push(t);
  }
  return kept.join("\n");
}

function createAssetPack(entries) {
  const map = new Map();
  for (const item of entries) {
    map.set(item.route, {
      filePath: item.filePath,
      contentType: item.contentType,
      kind: item.kind || "raw",
      cacheControl: item.cacheControl || null,
      cache: null,
    });
  }

  function loadEntry(entry) {
    const stat = fs.statSync(entry.filePath);
    if (entry.cache && entry.cache.mtimeMs === stat.mtimeMs) {
      return entry.cache;
    }
    let text = fs.readFileSync(entry.filePath, "utf8");
    if (entry.kind === "css") text = minifyCss(text);
    else if (entry.kind === "js") text = minifyJs(text);

    const raw = Buffer.from(text, "utf8");
    const gz = zlib.gzipSync(raw, { level: 9 });
    const br = typeof zlib.brotliCompressSync === "function"
      ? zlib.brotliCompressSync(raw, {
          params: {
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
            [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
          },
        })
      : null;

    entry.cache = {
      mtimeMs: stat.mtimeMs,
      etag: `W/"${raw.length.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`,
      raw,
      gz,
      br,
    };
    return entry.cache;
  }

  return function assetPackMiddleware(req, res, next) {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const entry = map.get(req.path);
    if (!entry) return next();

    let packed;
    try {
      packed = loadEntry(entry);
    } catch (_e) {
      return next();
    }

    res.setHeader("Content-Type", entry.contentType);
    res.setHeader("ETag", packed.etag);
    res.setHeader("Vary", "Accept-Encoding");
    if (entry.cacheControl) {
      res.setHeader("Cache-Control", entry.cacheControl);
    } else if (req.query && req.query.v) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    } else {
      res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    }

    if (req.headers["if-none-match"] === packed.etag) {
      return res.status(304).end();
    }

    const enc = negotiateEncoding(req.headers["accept-encoding"]);
    let payload = packed.raw;
    if (enc === "br" && packed.br) {
      res.setHeader("Content-Encoding", "br");
      payload = packed.br;
    } else if (enc === "gzip") {
      res.setHeader("Content-Encoding", "gzip");
      payload = packed.gz;
    }
    res.setHeader("Content-Length", payload.length);
    if (req.method === "HEAD") return res.status(200).end();
    return res.status(200).end(payload);
  };
}

module.exports = {
  negotiateEncoding,
  minifyCss,
  minifyJs,
  createAssetPack,
};
