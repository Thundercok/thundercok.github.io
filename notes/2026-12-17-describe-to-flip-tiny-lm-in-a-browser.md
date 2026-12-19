---
title: describe-to-flip: tiny lms in a static pdf tab
date: 2026-12-17
tags: ml, browser, local-lm
demo: agent-p
description: pairing int8-quantized minilm-l6 vectors with smollm2-135m inside a zero-backend browser pdf reader.
---

Uploading an 800-page textbook to a cloud wrapper just to find one half-remembered theorem wastes tokens and breaks the moment you go offline. In **agent-p**, the whole pipeline runs statically on GitHub Pages with zero backend and zero API keys.

The trick is refusing to ask a tiny 135M-parameter model to read the whole document. Instead, retrieval does the heavy lifting and the tiny generator only summarizes the exact chunk you landed on:

1. **MiniLM-L6** embeds page chunks in the browser and quantizes each 384-dim FP32 vector to signed `Int8` (`scale = max(|v|) / 127`), cutting IndexedDB storage by ~4× with negligible ranking drift.
2. **Describe to Flip (`⌘K` or `/`)** embeds your query, runs a tight `Int8` dot product over cached page vectors (~80ms end-to-end including query encode), jumps PDF.js straight to the best page, and highlights the anchor span.
3. **SmolLM2-135M-Instruct** streams a short explanation constrained strictly to that highlighted passage inside a floating reader lens.

```js
// Symmetric per-vector Int8 quantization used for IndexedDB caching
function quantizeInt8(vec) {
  let maxAbs = 0;
  for (let i = 0; i < vec.length; i++) maxAbs = Math.max(maxAbs, Math.abs(vec[i]));
  const scale = maxAbs > 0 ? maxAbs / 127 : 1;
  const q = new Int8Array(vec.length);
  for (let i = 0; i < vec.length; i++) q[i] = Math.round(vec[i] / scale);
  return { q, scale };
}
```

Highlighting any term directly on the PDF text layer runs a local **Where is this defined?** jump and leaves a one-click **back to p.X** breadcrumb so chasing a cross-reference never drops your reading position.

Open the **agent-p** card (`/#agent-p:demo`) to try a live client-side `Int8` Describe-to-Flip index and grounded reader lens right in this tab.
