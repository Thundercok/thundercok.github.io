/* pure client-side Int8 quantized semantic retriever + grounded span lens
   modeled on agent-p's MiniLM-L6 (Int8 IndexedDB cache) + SmolLM2-135M loop.
   exports to window.TinyLM in the browser and module.exports under Node. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TinyLM = factory();
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  var DIM = 128;

  var STOP = {
    the: 1, a: 1, an: 1, and: 1, or: 1, of: 1, to: 1, in: 1, on: 1, for: 1,
    with: 1, by: 1, at: 1, is: 1, are: 1, be: 1, as: 1, it: 1, that: 1, this: 1,
    from: 1, into: 1, over: 1, under: 1, how: 1, what: 1, when: 1, where: 1
  };

  /* lightweight domain synonym clusters so vague natural-language queries
     ("describe to flip") match exact technical pages without a 30MB weight download */
  var SYNONYMS = {
    lipstick: ["kubelka", "munk", "pigment", "makeup", "lip", "optics", "ciede2000", "scattering", "reflectance"],
    makeup: ["kubelka", "munk", "lipstick", "pigment", "skin", "ciede2000", "blush"],
    scattering: ["kubelka", "munk", "optics", "pigment", "reflectance", "lipstick"],
    audio: ["eq", "biquad", "alsa", "dac", "tempotec", "q28", "q30", "fixed", "fpu"],
    music: ["eq", "biquad", "alsa", "tempotec", "flac", "player", "fixed"],
    overflow: ["q28", "q30", "fixed", "int32", "headroom", "biquad", "eq", "saturate"],
    fixed: ["q28", "q30", "int32", "fpu", "biquad", "eq", "quantize"],
    routing: ["vrptw", "alns", "ddqn", "highs", "truck", "fleet", "window", "slack"],
    trucks: ["vrptw", "fleet", "alns", "window", "routing", "capacity"],
    window: ["vrptw", "slack", "arrival", "feasibility", "numba", "routing"],
    sft: ["qwen", "gsm8k", "counterfactual", "lora", "trace", "faithfulness", "edit"],
    faithfulness: ["counterfactual", "gsm8k", "qwen", "trace", "sft", "edit", "step"],
    reasoning: ["counterfactual", "gsm8k", "qwen", "trace", "sft", "step"],
    hexagram: ["iching", "boolean", "lattice", "nuclear", "xor", "trigram", "bit"],
    tarot: ["iching", "symbolic", "oracle", "mcp", "lattice", "hexagram"],
    pdf: ["agent", "smollm", "minilm", "int8", "indexeddb", "flip", "browser", "vector"],
    browser: ["agent", "smollm", "minilm", "int8", "static", "offline", "pdf"],
    quantized: ["int8", "vector", "scale", "minilm", "indexeddb", "memory", "fp32"],
    bandit: ["rat", "linucb", "worktree", "cli", "router", "verify", "agent"],
    worktree: ["rat", "git", "bandit", "branch", "race", "parallel", "agent"],
    tui: ["aio", "rust", "ratatui", "terminal", "zalo", "messenger", "imessage", "jsonl"],
    chat: ["aio", "zalo", "messenger", "imessage", "tui", "rust", "ratatui"],
    rust: ["aio", "ratatui", "tui", "jsonl", "messenger", "zalo", "imessage"],
    checksum: ["intake", "cccd", "mst", "vietnamese", "abstain", "verifier", "admin"],
    vietnamese: ["intake", "cccd", "mst", "admin", "verifier", "abstain"]
  };

  function hash32(str, seed) {
    var h = (2166136261 ^ (seed || 0)) >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function tokenize(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9₂⁶]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(function (w) { return w.length > 1 && !STOP[w]; });
  }

  function embedFp32(text, dim) {
    var d = dim || DIM;
    var vec = new Float32Array(d);
    var tokens = tokenize(text);
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      addFeature(vec, "w:" + tok, 2.2);
      var stem = tok.length > 4 ? tok.slice(0, 4) : tok;
      addFeature(vec, "s:" + stem, 1.1);
      if (tok.length >= 4) {
        for (var j = 0; j <= tok.length - 3; j++) {
          addFeature(vec, "g:" + tok.slice(j, j + 3), 0.45);
        }
      }
      var syns = SYNONYMS[tok];
      if (syns) {
        for (var k = 0; k < syns.length; k++) {
          addFeature(vec, "w:" + syns[k], 1.35);
        }
      }
      if (i + 1 < tokens.length) {
        addFeature(vec, "b:" + tok + "_" + tokens[i + 1], 1.4);
      }
    }
    /* L2 normalize */
    var norm = 0;
    for (var m = 0; m < d; m++) norm += vec[m] * vec[m];
    norm = Math.sqrt(norm);
    if (norm > 1e-8) {
      for (var n = 0; n < d; n++) vec[n] /= norm;
    }
    return vec;
  }

  function addFeature(vec, key, weight) {
    var d = vec.length;
    var h1 = hash32(key, 17);
    var h2 = hash32(key, 97);
    vec[h1 % d] += (h1 & 1 ? 1 : -1) * weight;
    vec[h2 % d] += (h2 & 1 ? 1 : -1) * (weight * 0.6);
  }

  /* Symmetric per-vector Int8 quantization: matches agent-p's IndexedDB vector cache */
  function quantizeInt8(fp32) {
    var n = fp32.length;
    var maxAbs = 0;
    for (var i = 0; i < n; i++) {
      var a = Math.abs(fp32[i]);
      if (a > maxAbs) maxAbs = a;
    }
    var scale = maxAbs > 1e-9 ? maxAbs / 127 : 1;
    var q = new Int8Array(n);
    var normSq = 0;
    for (var j = 0; j < n; j++) {
      var v = Math.max(-127, Math.min(127, Math.round(fp32[j] / scale)));
      q[j] = v;
      normSq += v * v;
    }
    return {
      q: q,
      scale: scale,
      norm: Math.sqrt(normSq),
      bytesInt8: n,
      bytesFp32: n * 4
    };
  }

  function int8Cosine(qa, qb) {
    if (!qa || !qb || !qa.q || !qb.q || qa.q.length !== qb.q.length) return 0;
    if (qa.norm < 1e-8 || qb.norm < 1e-8) return 0;
    var dot = 0;
    var a = qa.q, b = qb.q;
    for (var i = 0; i < a.length; i++) dot += a[i] * b[i];
    return dot / (qa.norm * qb.norm);
  }

  function buildTinyIndex(pages, dim) {
    var d = dim || DIM;
    var entries = (pages || []).map(function (p) {
      var fullText = [p.title, p.kicker, p.text, (p.keywords || []).join(" ")].join(" ");
      var fp = embedFp32(fullText, d);
      var qv = quantizeInt8(fp);
      var sentenceVecs = (p.sentences || [p.text]).map(function (s) {
        return { text: s, qv: quantizeInt8(embedFp32(s + " " + p.title, d)) };
      });
      return {
        page: p.page,
        id: p.id,
        title: p.title,
        kicker: p.kicker,
        text: p.text,
        terms: p.terms || [],
        lensNote: p.lensNote || "",
        qv: qv,
        sentenceVecs: sentenceVecs
      };
    });
    var totalInt8 = entries.reduce(function (s, e) { return s + e.qv.bytesInt8; }, 0);
    var totalFp32 = entries.reduce(function (s, e) { return s + e.qv.bytesFp32; }, 0);
    return {
      dim: d,
      entries: entries,
      totalInt8Bytes: totalInt8,
      totalFp32Bytes: totalFp32,
      ratio: totalInt8 > 0 ? +(totalFp32 / totalInt8).toFixed(1) : 1
    };
  }

  function queryTinyIndex(index, query, topK) {
    var qStr = String(query || "").trim();
    if (!index || !index.entries || !index.entries.length) {
      return { query: qStr, hits: [], queryQv: null };
    }
    var qFp = embedFp32(qStr, index.dim);
    var qQv = quantizeInt8(qFp);
    var scored = index.entries.map(function (entry) {
      var score = qStr ? int8Cosine(qQv, entry.qv) : 0;
      /* find highest-scoring grounded anchor sentence on this page */
      var bestSentence = entry.sentenceVecs[0] ? entry.sentenceVecs[0].text : entry.text;
      var bestS = -2;
      for (var i = 0; i < entry.sentenceVecs.length; i++) {
        var sc = qStr ? int8Cosine(qQv, entry.sentenceVecs[i].qv) : 0;
        if (sc > bestS) {
          bestS = sc;
          bestSentence = entry.sentenceVecs[i].text;
        }
      }
      return {
        page: entry.page,
        id: entry.id,
        title: entry.title,
        kicker: entry.kicker,
        score: +(score * 100).toFixed(1),
        rawCosine: score,
        anchor: bestSentence,
        lensNote: entry.lensNote,
        entry: entry
      };
    });
    scored.sort(function (a, b) { return b.rawCosine - a.rawCosine; });
    var k = Math.max(1, topK || 3);
    return {
      query: qStr,
      queryQv: qQv,
      hits: scored.slice(0, k)
    };
  }

  /* 6-page mini handbook from Huy's actual repos for the live agent-p demo */
  var AGENT_P_CORPUS = [
    {
      page: 1,
      id: "int8-flip",
      kicker: "agent-p · static pdf reader",
      title: "Int8 vector caching & Describe to Flip",
      keywords: ["smollm2", "potion", "int8", "indexeddb", "browser", "pdf", "static", "quantization"],
      sentences: [
        "Agent-P embeds PDF page chunks with the 2.23 MB potion-base-2M static model and stores each unit vector as signed Int8 in IndexedDB.",
        "A fixed 1/127 scale makes each 64-dimension vector 64 bytes, 4x smaller than FP32, though passage text keeps the whole cache only about 1.1x smaller.",
        "SmolLM2-135M-Instruct never sees the whole book—it only summarizes the grounded anchor span highlighted on the active page."
      ],
      text: "Agent-P embeds PDF page chunks with the 2.23 MB potion-base-2M static model and stores each unit vector as signed Int8 in IndexedDB. A fixed 1/127 scale makes each 64-dimension vector 64 bytes, 4x smaller than FP32, though passage text keeps the whole cache only about 1.1x smaller. SmolLM2-135M-Instruct never sees the whole book—it only summarizes the grounded anchor span highlighted on the active page.",
      terms: [
        { term: "Int8", explain: "Signed 8-bit integers ([-127, 127]): a unit vector is stored as round(v × 127), 4x smaller than FP32.", defPage: 1 },
        { term: "Q28/Q30", explain: "Fixed-point binary scaling used in the TempoTec V1 audio EQ to avoid floating-point math.", defPage: 2 }
      ],
      lensNote: "SmolLM2-135M lens: Retrieval isolates 1 anchor span via Int8 cosine dot products (~4x smaller than FP32), keeping generation tiny and strictly grounded to p.1."
    },
    {
      page: 2,
      id: "fixed-point-eq",
      kicker: "tempotec v1 · player/src/eq.c",
      title: "5-band RBJ biquad EQ in Q28/Q30 fixed point",
      keywords: ["tempotec", "eq", "biquad", "q28", "q30", "fpu", "overflow", "int32", "alsa", "bypass", "audio"],
      sentences: [
        "Without a hardware FPU on the audio path, RBJ biquad coefficients are normalized by a0 and quantized into signed 32-bit integers.",
        "b0 uses Q28 so +12 dB shelf boosts never saturate int32_t, while b1/b0, b2/b0, -a1, and -a2 stay inside [-2, 2) in Q30.",
        "Any 0 dB band skips the Direct Form I loop completely for bit-exact bypass and zero heap allocation."
      ],
      text: "Without a hardware FPU on the audio path, RBJ biquad coefficients are normalized by a0 and quantized into signed 32-bit integers. b0 uses Q28 so +12 dB shelf boosts never saturate int32_t, while b1/b0, b2/b0, -a1, and -a2 stay inside [-2, 2) in Q30. Any 0 dB band skips the Direct Form I loop completely for bit-exact bypass and zero heap allocation.",
      terms: [
        { term: "Q28", explain: "Fixed-point format multiplying a float by 2^28 so values up to +/-8.0 fit safely in signed int32_t without overflow.", defPage: 2 },
        { term: "Int8", explain: "8-bit symmetric vector quantization used for fast client-side semantic indexing in Agent-P.", defPage: 1 }
      ],
      lensNote: "SmolLM2-135M lens: Packing b0 in Q28 and feedback taps in Q30 prevents int32 overflow at +12 dB while keeping 0 dB bands bit-exact on p.2."
    },
    {
      page: 3,
      id: "vrptw-slack",
      kicker: "vrptw-neural-hybrid-optimizer",
      title: "O(1) forward time-slack feasibility & equal wall-clock eval",
      keywords: ["vrptw", "alns", "ddqn", "highs", "numba", "routing", "trucks", "fleet", "window", "slack", "74"],
      sentences: [
        "Precomputed earliest arrival, latest arrival, and cumulative load let Numba JIT kernels check VRPTW insertion feasibility in O(1) time.",
        "Under strict 10s, 60s, and 300s wall-clock timers across 74 Solomon and Homberger instances, neural operator overhead competes directly with classical ALNS speed.",
        "At 300s, every 98.33% confidence interval against ALNS-Base, PyVRP-ILS, and NeuroLKH contained zero."
      ],
      text: "Precomputed earliest arrival, latest arrival, and cumulative load let Numba JIT kernels check VRPTW insertion feasibility in O(1) time. Under strict 10s, 60s, and 300s wall-clock timers across 74 Solomon and Homberger instances, neural operator overhead competes directly with classical ALNS speed. At 300s, every 98.33% confidence interval against ALNS-Base, PyVRP-ILS, and NeuroLKH contained zero.",
      terms: [
        { term: "O(1) time-slack", explain: "Constant-time insertion check comparing earliest arrival e_tilde_u <= l[u] and downstream latest arrival L[j].", defPage: 3 },
        { term: "counterfactual", explain: "Pre-registered intermediate trace edit test used to measure Qwen3-8B faithfulness.", defPage: 4 }
      ],
      lensNote: "SmolLM2-135M lens: Fast O(1) Numba slack checks make classical ALNS hard to beat under equal wall-clock time; neural selection must pay for its inference latency (p.3)."
    },
    {
      page: 4,
      id: "gsm8k-cf",
      kicker: "structured-multi-step-reasoning · eacl 2027 srw (submitted)",
      title: "Counterfactual step edits on Qwen3-8B traces",
      keywords: ["qwen", "gsm8k", "gsm-plus", "sft", "lora", "counterfactual", "faithfulness", "trace", "reasoning"],
      sentences: [
        "Editing one intermediate calculation inside Qwen3-8B's trace tests whether the final answer actually depends on prior steps.",
        "On sealed GSM8K (671 shared items), CF LoRA followed edited steps 81.1% vs 76.3% for Plain SFT (p = 0.0018), though Base still led overall accuracy at 88.5%.",
        "On GSM-Plus, Plain SFT's faithfulness drop replicated (p = 0.0076) while CF's gain over Plain shrank to +1.4 points (95% CI [-1.6, +4.5])."
      ],
      text: "Editing one intermediate calculation inside Qwen3-8B's trace tests whether the final answer actually depends on prior steps. On sealed GSM8K (671 shared items), CF LoRA followed edited steps 81.1% vs 76.3% for Plain SFT (p = 0.0018), though Base still led overall accuracy at 88.5%. On GSM-Plus, Plain SFT's faithfulness drop replicated (p = 0.0076) while CF's gain over Plain shrank to +1.4 points (95% CI [-1.6, +4.5]).",
      terms: [
        { term: "counterfactual", explain: "Mutating a single intermediate Calc line in a reasoning trace and checking whether the continuation propagates or reverts it.", defPage: 4 },
        { term: "Int8", explain: "Signed 8-bit vector quantization used in Agent-P's client-side retriever.", defPage: 1 }
      ],
      lensNote: "SmolLM2-135M lens: Plain SFT measurably reduces step-following relative to Base on both GSM8K and GSM-Plus, while CF LoRA's recovery did not generalize across splits (p.4)."
    },
    {
      page: 5,
      id: "kubelka-munk",
      kicker: "beauty-ai-consultant · browser optics",
      title: "Finite-layer Kubelka-Munk lipstick scattering & CIEDE2000",
      keywords: ["kubelka", "munk", "lipstick", "makeup", "optics", "ciede2000", "cielab", "scattering", "mediapipe", "bradford"],
      sentences: [
        "RGB alpha blending over a selfie looks flat because cosmetic pigments absorb and scatter light subtractively over underlying lip chromophores.",
        "The PWA runs MediaPipe 478-point Face Landmarker in WebAssembly, normalizes lighting with Planckian Grey-Edge + Bradford chromatic adaptation, and samples CIELAB patches.",
        "Finite-layer Kubelka-Munk physics composites lipstick reflectance locally while ranking 465 catalog shades by CIEDE2000 perceptual distance."
      ],
      text: "RGB alpha blending over a selfie looks flat because cosmetic pigments absorb and scatter light subtractively over underlying lip chromophores. The PWA runs MediaPipe 478-point Face Landmarker in WebAssembly, normalizes lighting with Planckian Grey-Edge + Bradford chromatic adaptation, and samples CIELAB patches. Finite-layer Kubelka-Munk physics composites lipstick reflectance locally while ranking 465 catalog shades by CIEDE2000 perceptual distance.",
      terms: [
        { term: "Kubelka-Munk", explain: "Two-flux optical reflectance model computing absorption K and scattering S through a translucent pigment layer over skin/lips.", defPage: 5 },
        { term: "Z₂⁶", explain: "6-bit Boolean hypercube used to encode I Ching hexagrams deterministically.", defPage: 6 }
      ],
      lensNote: "SmolLM2-135M lens: Subtractive Kubelka-Munk reflectance + Bradford white balance replaces naive alpha tinting completely in-browser with zero photo uploads (p.5)."
    },
    {
      page: 6,
      id: "iching-lattice",
      kicker: "archetype-symbolic-reasoning · mcp oracle",
      title: "I Ching hexagrams as a deterministic Z₂⁶ Boolean lattice",
      keywords: ["iching", "hexagram", "boolean", "lattice", "nuclear", "xor", "mcp", "symbolic", "tarot", "bits"],
      sentences: [
        "Ungrounded LLMs routinely hallucinate hexagram transitions that contradict their own six binary lines.",
        "Encoding each hexagram as a 6-bit state in Z₂⁶ makes changing-line transitions a pure XOR mask and extracts the nuclear hexagram via bit slicing (bits 1-3 lower, 2-4 upper).",
        "Exposing deterministic kernels over MCP lets agents query exact state transitions and verify canonical citation precision."
      ],
      text: "Ungrounded LLMs routinely hallucinate hexagram transitions that contradict their own six binary lines. Encoding each hexagram as a 6-bit state in Z₂⁶ makes changing-line transitions a pure XOR mask and extracts the nuclear hexagram via bit slicing (bits 1-3 lower, 2-4 upper). Exposing deterministic kernels over MCP lets agents query exact state transitions and verify canonical citation precision.",
      terms: [
        { term: "Z₂⁶", explain: "The 64-element Boolean hypercube of 6-bit vectors where moving lines act as bitwise XOR masks.", defPage: 6 },
        { term: "O(1) time-slack", explain: "Constant-time feasibility evaluation for vehicle routing time windows.", defPage: 3 }
      ],
      lensNote: "SmolLM2-135M lens: Offloading hexagram bit-flips and nuclear extraction to a deterministic Z₂⁶ MCP oracle eliminates symbolic arithmetic hallucinations (p.6)."
    }
  ];

  function splitSentences(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .split(/(?<=[.!?])\s+/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 18; })
      .slice(0, 8);
  }

  function buildSiteIndex(items, dim) {
    var d = dim || DIM;
    var entries = (items || []).map(function (it) {
      var tagStr = (it.tags || []).join(" ");
      var blob = [it.title, it.title, it.sub, tagStr, tagStr, it.text || ""].join(" ");
      var qv = quantizeInt8(embedFp32(blob, d));
      var sents = splitSentences(it.text || it.sub || it.title);
      var sentVecs = sents.map(function (s) {
        return { text: s, qv: quantizeInt8(embedFp32(s + " " + it.title, d)) };
      });
      return {
        item: it,
        haystack: blob.toLowerCase(),
        titleLow: String(it.title || "").toLowerCase(),
        tagLow: tagStr.toLowerCase(),
        qv: qv,
        sentVecs: sentVecs
      };
    });
    var totalInt8 = entries.reduce(function (s, e) { return s + e.qv.bytesInt8; }, 0);
    return { dim: d, entries: entries, totalInt8Bytes: totalInt8 };
  }

  function searchSiteIndex(index, query, limit) {
    var qRaw = String(query || "").trim();
    var qLow = qRaw.toLowerCase();
    if (!index || !index.entries) return [];
    if (!qRaw) {
      return index.entries.slice(0, limit || 12).map(function (e) {
        return { item: e.item, score: 0, semantic: false, snippet: "" };
      });
    }
    var qTokens = tokenize(qRaw);
    var qQv = quantizeInt8(embedFp32(qRaw, index.dim));
    var scored = [];
    var maxCos = 0;
    for (var i = 0; i < index.entries.length; i++) {
      var e = index.entries[i];
      var cos = int8Cosine(qQv, e.qv);
      if (cos > maxCos) maxCos = cos;
      var titleHit = e.titleLow.indexOf(qLow) >= 0;
      var subHit = e.haystack.indexOf(qLow) >= 0;
      var tokBoost = 0;
      for (var t = 0; t < qTokens.length; t++) {
        var qt = qTokens[t];
        if (e.titleLow.indexOf(qt) >= 0) tokBoost += 0.24;
        else if (e.tagLow && e.tagLow.indexOf(qt) >= 0) tokBoost += 0.14;
      }
      if (tokBoost > 0.65) tokBoost = 0.65;
      var combined = cos + tokBoost + (titleHit ? 0.85 : subHit ? 0.42 : 0);
      if (titleHit || subHit || tokBoost > 0 || cos >= 0.22) {
        var snippet = "";
        if (!titleHit && e.sentVecs.length) {
          var bestS = -2;
          for (var j = 0; j < e.sentVecs.length; j++) {
            var sc = int8Cosine(qQv, e.sentVecs[j].qv);
            if (sc > bestS) { bestS = sc; snippet = e.sentVecs[j].text; }
          }
        }
        scored.push({
          item: e.item,
          score: +(Math.max(0, cos) * 100).toFixed(0),
          cos: cos,
          lexical: titleHit || subHit || tokBoost > 0,
          combined: combined,
          semantic: !titleHit && !subHit && tokBoost === 0 && cos >= 0.22,
          snippet: snippet
        });
      }
    }
    var minSemantic = Math.max(0.24, maxCos * 0.72);
    scored = scored.filter(function (s) { return s.lexical || s.cos >= minSemantic; });
    scored.sort(function (a, b) { return b.combined - a.combined; });
    return scored.slice(0, limit || 10);
  }

  return {
    DIM: DIM,
    AGENT_P_CORPUS: AGENT_P_CORPUS,
    tokenize: tokenize,
    embedFp32: embedFp32,
    quantizeInt8: quantizeInt8,
    int8Cosine: int8Cosine,
    buildTinyIndex: buildTinyIndex,
    queryTinyIndex: queryTinyIndex,
    buildSiteIndex: buildSiteIndex,
    searchSiteIndex: searchSiteIndex
  };
});
