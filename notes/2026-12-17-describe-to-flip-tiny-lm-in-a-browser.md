---
title: describe-to-flip: local retrieval in a browser pdf reader
date: 2026-12-17
tags: browser, retrieval, local-first, wasm
demo: agent-p
arc: browser ml & optics
stage: local build
takeaway: keep retrieval tiny, local, and separate from optional generation—and report when lexical search holds its own
description: building Agent-P, an offline browser PDF reader with PDF.js, potion-base-2M semantic indexing, IndexedDB persistence, on-demand OCR, and honest retrieval ablations.
---

Reading dense 300-page CS textbooks and research papers in a browser has an oddly specific pain point: you remember *what a page was about* ("the part where they prove backward time slack in O(1)"), not the exact keyword that appears on it. Standard `Ctrl+F` misses conceptual descriptions completely, while cloud "chat with your PDF" tools ask you to upload private textbooks and pay per-query API latency.

**Agent-P** is my browser-first PDF reader built to solve **Describe-to-Flip** strictly on the user's machine—with zero API keys and zero document uploads.

## splitting retrieval from generation

The single most important architectural decision in Agent-P was **decoupling page retrieval from language generation**:

- **Normal reading & retrieval stay fast and local.** Documents render via **PDF.js**, lexical search combines with a compact semantic index powered by **potion-base-2M** (`2.23 MB`—much leaner than my early MiniLM-L6 prototype), and document state persists locally in **IndexedDB** so reopening a textbook is instant.
- **Compact Int8 vector storage.** Passage embeddings are unit vectors, so each one is stored as signed `Int8` with a fixed scale of `1/127`: 64 bytes instead of 256 for `FP32`, `4×` smaller per vector. Each cached record also keeps its passage text, which dominates, so the whole cache is only about `1.1×` smaller (measured over the benchmark's 2,272 passages).
- **On-demand OCR.** When a scanned PDF lacks selectable text, **Tesseract.js** runs client-side only for pages that actually need it instead of stalling initial document load.
- **Optional browser-side generation.** **SmolLM2-135M** is completely optional and explicitly invoked—scoped to the highlighted anchor passage (*Highlight-to-Ask*) rather than trying to stuff an entire book into a tiny context window. You never need generation loaded just to open, read, or flip pages.

```ts
// src/lib/staticEmbedder.ts: same int8 form the app stores for page vectors (values in [-127, 127])
export function toInt8(vec: Float32Array): Int8Array {
  const out = new Int8Array(vec.length);
  for (let i = 0; i < vec.length; i++) out[i] = Math.round(Math.max(-1, Math.min(1, vec[i])) * 127);
  return out;
}
```

## what the retrieval ablation actually says

Before claiming that hybrid semantic search magically beat classic keyword search, I built an isolated retrieval benchmark covering **12 open-access PDFs (556 pages)** and **144 verified questions**.

The result was humbling and genuinely useful: **the full hybrid pipeline does not consistently outperform lexical-only retrieval across the entire suite.** Semantic embeddings shine when the reader paraphrases a concept using words absent from the page, yet strong lexical signals still win on exact symbols, formulas, and proper nouns—and occasionally hybrid reranking introduces regressions.

Because of that ablation, Agent-P makes **no blanket claim** of universal retrieval superiority or an across-the-board latency win. Every finding—both wins and regressions—is documented transparently in the repository's [retrieval ablation report](https://github.com/Thundercok/agent-p/blob/main/benchmarks/reports/RETRIEVAL_ABLATION.md) and [README](https://github.com/Thundercok/agent-p#research--benchmarks).

## lessons from shipping browser-first ml

Shipping ML in a static browser tab forces ruthless honesty about bundle size, cold-start memory, and storage quotas. Dropping from heavier transformer embeddings to `potion-base-2M`, keeping `SmolLM2-135M` opt-in, and caching quantized page vectors in IndexedDB turned a sluggish demo into an actual everyday reading tool.

Inspect the [Agent-P architecture dossier](/#agent-p), build it locally (the GitHub Pages deploy is not enabled yet), or explore the benchmark scripts in [Thundercok/agent-p](https://github.com/Thundercok/agent-p).
