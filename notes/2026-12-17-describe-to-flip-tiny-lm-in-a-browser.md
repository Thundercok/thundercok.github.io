---
title: describe-to-flip: local retrieval in a browser pdf reader
date: 2026-12-17
tags: browser, retrieval, local-first, wasm
demo: agent-p
arc: browser ml & optics
stage: live
takeaway: keep retrieval tiny, local, and separate from optional generation—and report when lexical search holds its own
description: building Agent-P, an offline browser PDF reader with PDF.js, potion-base-2M semantic indexing, IndexedDB persistence, on-demand OCR, and honest retrieval ablations.
---

Reading dense 300-page CS textbooks and research papers in a browser has an oddly specific pain point: you remember *what a page was about* ("the part where they prove backward time slack in O(1)"), not the exact keyword that appears on it. Standard `Ctrl+F` misses conceptual descriptions completely, while cloud "chat with your PDF" tools ask you to upload private textbooks and pay per-query API latency.

**Agent-P** is my completed browser-first PDF reader built to solve **Describe-to-Flip** strictly on the user's machine—with zero API keys and zero document uploads.

## splitting retrieval from generation

The single most important architectural decision in Agent-P was **decoupling page retrieval from language generation**:

- **Normal reading & retrieval stay fast and local.** Documents render via **PDF.js**, lexical search combines with a compact semantic index powered by **potion-base-2M** (`2.23 MB`—much leaner than my early MiniLM-L6 prototype), and document state persists locally in **IndexedDB** so reopening a textbook is instant.
- **Compact Int8 vector storage.** Quantizing embedding vectors symmetrically into signed `Int8` (`scale = max(|v|) / 127`) shrinks cached vectors by `4×` compared to `FP32`, keeping IndexedDB footprint lightweight even across multi-hundred-page PDFs.
- **On-demand OCR.** When a scanned PDF lacks selectable text, **Tesseract.js** runs client-side only for pages that actually need it instead of stalling initial document load.
- **Optional browser-side generation.** **SmolLM2-135M** is completely optional and explicitly invoked—scoped to the highlighted anchor passage (*Highlight-to-Ask*) rather than trying to stuff an entire book into a tiny context window. You never need generation loaded just to open, read, or flip pages.

```ts
// Symmetric Int8 vector quantization for compact IndexedDB persistence
export function quantizeInt8(vec: Float32Array): { q: Int8Array; scale: number } {
  let maxAbs = 0;
  for (let i = 0; i < vec.length; i++) {
    const a = Math.abs(vec[i]);
    if (a > maxAbs) maxAbs = a;
  }
  const scale = maxAbs > 0 ? maxAbs / 127 : 1;
  const q = new Int8Array(vec.length);
  for (let i = 0; i < vec.length; i++) {
    q[i] = Math.max(-127, Math.min(127, Math.round(vec[i] / scale)));
  }
  return { q, scale };
}
```

## what the retrieval ablation actually says

Before claiming that hybrid semantic search magically beat classic keyword search, I built an isolated retrieval benchmark covering **12 open-access PDFs (556 pages)** and **144 verified questions**.

The result was humbling and genuinely useful: **the full hybrid pipeline does not consistently outperform lexical-only retrieval across the entire suite.** Semantic embeddings shine when the reader paraphrases a concept using words absent from the page, yet strong lexical signals still win on exact symbols, formulas, and proper nouns—and occasionally hybrid reranking introduces regressions.

Because of that ablation, Agent-P makes **no blanket claim** of universal retrieval superiority or an across-the-board latency win. Every finding—both wins and regressions—is documented transparently in the repository's [retrieval ablation report](https://github.com/Thundercok/agent-p/blob/main/benchmarks/reports/RETRIEVAL_ABLATION.md) and [README](https://github.com/Thundercok/agent-p#research--benchmarks).

## lessons from shipping browser-first ml

Shipping ML in a static browser tab forces ruthless honesty about bundle size, cold-start memory, and storage quotas. Dropping from heavier transformer embeddings to `potion-base-2M`, keeping `SmolLM2-135M` opt-in, and caching quantized page vectors in IndexedDB turned a sluggish demo into an actual everyday reading tool.

Inspect the [Agent-P architecture dossier](/#agent-p), open the [live static build](https://thundercok.github.io/agent-p/), or explore the benchmark scripts in [Thundercok/agent-p](https://github.com/Thundercok/agent-p).
