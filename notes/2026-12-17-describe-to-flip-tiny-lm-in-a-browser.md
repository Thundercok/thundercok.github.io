---
title: describe-to-flip: local retrieval in a browser PDF reader
date: 2026-12-17
tags: browser, retrieval, local-first
demo: agent-p
description: a completed browser-first PDF reader with local lexical and semantic retrieval, grounded explanations, and optional generation.
---

**Agent-P** is a completed browser-first PDF reader. Its normal reading and retrieval path is local: documents are rendered with PDF.js, lexical search is combined with a compact semantic index, and document state is persisted in IndexedDB.

The repository's current retrieval model is **potion-base-2M** (2.23 MB), not MiniLM-L6. Search results jump to relevant pages and anchor passages. Highlight-to-Ask keeps explanations tied to selected document text, while Tesseract.js OCR is available on demand for pages without enough selectable text.

Generation is separate from retrieval. SmolLM2-135M is an optional, explicitly invoked browser-side feature; it is not required to open, read, or search PDFs. No API key or cloud inference is required for the core workflow.

## What the benchmark actually says

The isolated retrieval suite covers 12 open-access PDFs (556 pages) and 144 verified questions. The report records both useful cases and regressions: the full hybrid pipeline does **not consistently outperform lexical-only retrieval**. The project therefore makes no blanket claim of higher retrieval accuracy or a general latency advantage.

See the repository's [retrieval ablation report](https://github.com/Thundercok/agent-p/blob/main/benchmarks/reports/RETRIEVAL_ABLATION.md) and [README](https://github.com/Thundercok/agent-p#research--benchmarks) for the current scope and reproduction commands.

## Portfolio demo boundary

The interactive demo on this portfolio is a small bundled corpus that demonstrates the Describe-to-Flip interaction. It is not the full PDF reader, and it should not be confused with a published Agent-P GitHub Pages deployment. The repository's Pages workflow builds the static bundle, but Pages is not currently enabled for that repository.

Open the Agent-P card and run its local demo to try the interaction without uploading a document.
