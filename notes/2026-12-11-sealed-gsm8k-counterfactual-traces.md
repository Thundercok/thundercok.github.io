---
title: opening the sealed gsm8k split once
date: 2026-12-11
tags: ml, research
demo: reasoning
description: pre-registered counterfactual step edits on qwen3-8b, why plain sft hurt step-following, and what failed to replicate on gsm-plus.
---

When a model writes `Step` and `Calc` lines before giving an answer, does the final answer actually depend on those intermediate values? In **structured-multi-step-reasoning**, we tested that by editing one intermediate number in a model's own trace and letting it continue.

On one Los Angeles population question, changing `6000000/2` from `3,000,000` to `3,000,005` caused the fine-tuned model to quietly rewrite `3,000,000` on the next line and output the unedited answer anyway.

## pre-registered evaluation

Every hypothesis, metric, and threshold was committed under `docs/*_prereg.md` before running. The 1,319-question GSM8K test split stayed sealed during development and was run once across three Qwen3-8B variants:

| variant | gsm8k accuracy | step-following (671 shared) | 3-way overlap (441) |
| :--- | :--- | :--- | :--- |
| `base_prefill` | 88.5% | — | 85.3% |
| `CF` (counterfactual LoRA) | 79.8% | 81.1% | 82.1% |
| `Plain` (standard LoRA SFT) | 78.8% | 76.3% | 78.5% |

## what held up—and what vanished

- On sealed GSM8K, `CF` beat `Plain` on step-following (`81.1%` vs `76.3%`, `p = 0.0018`), yet both adapters dropped below untouched `Base` on both raw accuracy and the three-way step-following overlap.
- On **GSM-Plus**, the degradation from `Plain` SFT vs `Base` replicated (`142` vs `159` out of `185`, `p = 0.0076`), while `CF` vs `Plain` shrank to `+1.4` points (`95% CI [-1.6, +4.5]`, `p = 0.69` / `0.51`).

> Keeping raw `audit/` dumps—plus a `CORRECTION.md` for an earlier 300-question table that leaked 100 training items—turned out to matter more than any single positive p-value.

Open the **reasoning** card (`/#reasoning:demo`) to toggle step edits interactively and inspect trace propagation.
