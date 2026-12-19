---
title: deterministic symbolic kernels and accept/abstain gates
date: 2026-12-08
tags: symbolic, ml, verification
demo: archetype
description: why offloading z2^6 hexagram bit-flips and vietnamese admin checksums to tiny deterministic kernels beats prompting harder.
---

Language models are great at prose and terrible at silent invariants. Two very different projects—**archetype** (`archetype-symbolic-reasoning`) and **doc intake** (`verified-document-intake`)—hit the exact same failure mode: an LLM confidently outputs fluent text whose underlying state is mathematically invalid.

## hexagrams as a z₂⁶ boolean lattice

In I Ching readings, a hexagram is six binary lines (`0` yin, `1` yang), moving lines flip a subset of bits, and the nuclear hexagram (*hỗ quái*) extracts overlapping trigrams from lines 2–4 and 3–5. Asked directly, frontier models regularly flip the wrong line or cite the wrong King Wen number.

Representing the state as a 6-bit integer turns every transition into exact bitwise math exposed over an MCP server:

```python
def transition(state: int, moving_mask: int) -> dict:
    changed = (state ^ moving_mask) & 0b111111
    b = lambda i: (state >> i) & 1
    nuclear = b(1) | (b(2) << 1) | (b(3) << 2) | (b(2) << 3) | (b(3) << 4) | (b(4) << 5)
    return {"primary": state, "changed": changed, "nuclear": nuclear}
```

The model never computes transitions in its weights; it calls the deterministic kernel and cites the verified output.

## explicit accept / abstain gates for admin fields

The same discipline applies to Vietnamese administrative document extraction: CCCD 12-digit IDs encode province, century/gender, and birth year; tax IDs (`MST`) carry a weighted mod-11 check digit; and Vietnamese amount-in-words must match the numeric invoice total.

Rather than tuning prompts until OCR errors look plausible, **doc intake** runs a deterministic verifier on every extracted field and emits one of two explicit states: `ACCEPT` with proof, or `ABSTAIN` for human review. Guessing silently is always worse than abstaining loudly.
