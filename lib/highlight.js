/* Zero-dependency server-side syntax highlighter using Huy's existing CSS tokens:
   .tok-kw (keywords), .tok-str (strings), .tok-num (numbers), .tok-com (comments).
   Operates safely on decoded plain text and always HTML-escapes every token. */

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function unescapeHtml(str) {
  return String(str || "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

const KEYWORD_SETS = {
  c: new Set([
    "int", "int8_t", "int16_t", "int32_t", "int64_t", "uint8_t", "uint16_t", "uint32_t", "uint64_t",
    "size_t", "ssize_t", "void", "char", "short", "long", "float", "double", "bool", "const", "static",
    "inline", "struct", "typedef", "enum", "union", "extern", "volatile", "return", "if", "else", "for",
    "while", "do", "switch", "case", "default", "break", "continue", "sizeof", "NULL", "true", "false",
    "include", "define",
  ]),
  python: new Set([
    "def", "class", "return", "if", "elif", "else", "for", "while", "in", "not", "and", "or", "is",
    "import", "from", "as", "with", "try", "except", "finally", "raise", "yield", "lambda", "pass",
    "break", "continue", "assert", "async", "await", "None", "True", "False", "self", "int", "float",
    "str", "bool", "list", "dict", "tuple", "set", "Optional", "dataclass",
  ]),
  rust: new Set([
    "fn", "let", "mut", "pub", "struct", "enum", "impl", "trait", "for", "in", "while", "loop", "if",
    "else", "match", "return", "use", "mod", "crate", "self", "Self", "const", "static", "type",
    "where", "async", "await", "move", "ref", "true", "false", "Some", "None", "Ok", "Err", "Result",
    "Option", "Vec", "String", "u8", "u16", "u32", "u64", "usize", "i32", "i64", "f32", "f64", "bool",
  ]),
  ts: new Set([
    "export", "import", "from", "function", "const", "let", "var", "return", "if", "else", "for",
    "while", "switch", "case", "default", "break", "continue", "new", "try", "catch", "finally",
    "throw", "async", "await", "class", "extends", "implements", "interface", "type", "enum",
    "public", "private", "readonly", "typeof", "instanceof", "true", "false", "null", "undefined",
    "number", "string", "boolean", "void", "Float32Array", "Int8Array", "Uint8Array", "Promise",
  ]),
  bash: new Set([
    "if", "then", "else", "elif", "fi", "for", "do", "done", "while", "case", "esac", "in", "export",
    "local", "return", "exit", "set", "git", "cargo", "python", "python3", "node", "npm", "curl",
  ]),
};

function normalizeLang(raw) {
  const l = String(raw || "").trim().toLowerCase();
  if (l === "c" || l === "h" || l === "cpp" || l === "cc" || l === "cxx") return "c";
  if (l === "py" || l === "python") return "python";
  if (l === "rs" || l === "rust") return "rust";
  if (l === "ts" || l === "tsx" || l === "typescript" || l === "js" || l === "jsx" || l === "javascript") return "ts";
  if (l === "sh" || l === "bash" || l === "zsh" || l === "shell") return "bash";
  if (l === "json") return "json";
  return "";
}

function highlightCode(rawCode, rawLang) {
  const code = String(rawCode || "");
  const lang = normalizeLang(rawLang);
  if (!lang) return escapeHtml(code);

  const kwSet = KEYWORD_SETS[lang] || null;
  const usesHashComments = lang === "python" || lang === "bash";
  const usesSlashComments = lang === "c" || lang === "rust" || lang === "ts";

  // Single-pass tokenizer regex
  const parts = [];
  if (usesSlashComments) parts.push("(?<scom>//[^\\n]*|/\\*[\\s\\S]*?\\*/)");
  if (usesHashComments) parts.push("(?<hcom>#[^\\n]*)");
  parts.push('(?<str>"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)');
  parts.push("(?<num>\\b(?:0x[0-9a-fA-F_]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?(?:u|i|f|ll|ul|ULL|LL)?\\b))");
  parts.push("(?<id>\\b[A-Za-z_][A-Za-z0-9_]*\\b)");

  const re = new RegExp(parts.join("|"), "g");
  let out = "";
  let last = 0;
  let m;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) out += escapeHtml(code.slice(last, m.index));
    const tok = m[0];
    const g = m.groups || {};
    if (g.scom || g.hcom) {
      out += `<span class="tok-com">${escapeHtml(tok)}</span>`;
    } else if (g.str) {
      out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
    } else if (g.num) {
      out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
    } else if (g.id) {
      if (lang === "json" && (tok === "true" || tok === "false" || tok === "null")) {
        out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
      } else if (kwSet && kwSet.has(tok)) {
        out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
      } else {
        out += escapeHtml(tok);
      }
    } else {
      out += escapeHtml(tok);
    }
    last = re.lastIndex;
  }
  if (last < code.length) out += escapeHtml(code.slice(last));
  return out;
}

function highlightCodeBlocksInHtml(html) {
  return String(html || "").replace(
    /<pre><code(?:\s+class="language-([a-zA-Z0-9_+-]+)")?>([\s\S]*?)<\/code><\/pre>/g,
    (_full, rawLang, encodedBody) => {
      const lang = (rawLang || "").trim().toLowerCase();
      const plain = unescapeHtml(encodedBody);
      const highlighted = highlightCode(plain, lang);
      const langAttr = lang ? ` data-lang="${escapeHtml(lang)}"` : "";
      const clsAttr = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      return `<pre class="has-code-bar"${langAttr}><code${clsAttr}>${highlighted}</code></pre>`;
    }
  );
}

module.exports = { highlightCode, highlightCodeBlocksInHtml, normalizeLang };
