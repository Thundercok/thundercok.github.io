---
title: compiling i ching hexagrams into a z2^6 mcp oracle
date: 2026-12-08
tags: symbolic, mcp, python, verification
demo: archetype
arc: symbolic & verification
stage: research
takeaway: move discrete state transitions out of token prediction into verified 6-bit bitwise kernels
description: how Archetype models I Ching hexagrams, nuclear trigrams, and Tarot decks as deterministic Python state machines exposed over Model Context Protocol.
---

Language models are remarkably fluent at interpreting classical commentary, and remarkably bad at six-bit binary arithmetic. Ask a frontier model to cast an I Ching hexagram with two moving lines, compute the resulting changed hexagram, extract its nuclear hexagram (*hỗ quái*), and cite the corresponding King Wen number—and half the time it will flip the wrong line index, invert top-to-bottom bit order, or hallucinate a King Wen number that belongs to a completely different trigram pair.

**Archetype** (`archetype-symbolic-reasoning`) started as an experiment in a clean separation of concerns: let the language model handle synthesis and prose, while a tiny deterministic Python kernel owns every single bit flip, permutation lookup, and deck state machine over **Model Context Protocol (MCP)**.

## hexagrams as a boolean hypercube

An I Ching hexagram is literally an element of the 6-dimensional Boolean hypercube **Z₂⁶**—six ordered lines from bottom (bit 0) to top (bit 5), where `0` is yin (broken) and `1` is yang (solid).

Once you commit to a canonical bit-order convention and verify it once against the 64-entry King Wen permutation table, every traditional transformation collapses into exact bitwise algebra:

- **Primary hexagram:** a 6-bit integer `state ∈ [0, 63]`.
- **Changed hexagram (biến quái):** bitwise XOR against the 6-bit moving-line mask, `changed = (state ^ moving_mask) & 0b111111`.
- **Opposite / complement (bàng thông):** bitwise NOT masked to 6 bits, `(~state) & 0b111111`.
- **Nuclear hexagram (hỗ quái):** deterministic bit slicing—lines 2, 3, 4 form the lower trigram (`bits 1..3`) and lines 3, 4, 5 form the upper trigram (`bits 2..4`).

```python
def transition(state: int, moving_mask: int) -> dict:
    """Exact Z2^6 hexagram transitions with zero probabilistic guesswork."""
    primary = state & 0b111111
    changed = (primary ^ moving_mask) & 0b111111
    bit = lambda i: (primary >> i) & 1
    nuclear = (
        bit(1)
        | (bit(2) << 1)
        | (bit(3) << 2)
        | (bit(2) << 3)
        | (bit(3) << 4)
        | (bit(4) << 5)
    )
    return {
        "primary": primary,
        "changed": changed,
        "nuclear": nuclear,
        "opposite": (~primary) & 0b111111,
    }
```

## deterministic deck state machines & mcp contracts

The same symbolic-kernel pattern generalized cleanly beyond **Z₂⁶**. Tarot and Lenormand spreads have their own discrete invariants: sampling without replacement from a fixed 78-card or 36-card deck, orientation flags, spread slot semantics, and canonical correspondence tables.

Rather than letting an agent invent card combinations mid-response, the MCP server exposes typed tools that return:

| tool output field | guarantee |
| :--- | :--- |
| `bitstring` & `king_wen_id` | verified bijective lookup between `Z₂⁶` and canonical index `1..64` |
| `moving_lines` & `changed_id` | computed exclusively by XOR; impossible to contradict primary lines |
| `nuclear_id` | bit-sliced directly from primary bits `1..4` |
| `canonical_refs` | exact citation keys the downstream LLM is allowed to reference |

## why this mattered for the rest of my work

Building a symbolic kernel for something as ancient as I Ching sounded playful at first, yet it crystallized an engineering pattern I kept reusing in far more practical domains: **never ask a probabilistic model to simulate a 10-line pure function.** If an invariant can be expressed as bitwise algebra, a permutation table, or a finite-state machine, compile it into a tool with unit tests and force the model to call it.

See the [Archetype architecture dossier](/#archetype), read the companion note on [Vietnamese administrative document verifiers](/notes/verified-document-intake-abstain-gates), or inspect the kernel source in [archetype-symbolic-reasoning](https://github.com/Thundercok/archetype-symbolic-reasoning).
