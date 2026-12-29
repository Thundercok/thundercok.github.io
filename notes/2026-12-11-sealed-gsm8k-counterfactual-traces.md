---
title: opening the sealed gsm8k split once
date: 2026-12-11
tags: ml, research, pytorch, evals
demo: reasoning
arc: optimization & evals
stage: eacl srw submitted
takeaway: pre-registration, raw audit dumps, and a honest CORRECTION.md outlast any single p-value
description: pre-registered counterfactual step interventions on Qwen3-8B (submitted to EACL 2027 SRW), why plain SFT hurt step-following, and what failed to replicate on GSM-Plus.
---

When a reasoning model prints neat `Step 1`, `Step 2`, and `Calc` lines before writing its final answer, it is dangerously easy to assume the answer actually came from those intermediate calculations. In **structured-multi-step-reasoning** (submitted to the **EACL 2027 Student Research Workshop**), I wanted to test that assumption causally rather than staring at final-answer accuracy.

The intervention is deliberately surgical: let Qwen3-8B generate its own step-by-step arithmetic trace, mutate **one** intermediate number in the prefix, and resume generation from the edited step. If the model genuinely computes from its written trace, the downstream math must propagate the edited number. If it is running a shortcut prior in its weights, it will ignore the edit and snap back to the original answer.

## catching the model lying about its homework

One early Los Angeles population example made the failure mode unmistakable. The model wrote `6000000 / 2 = 3000000`. When we intervened and changed that single line to `3000005`, the standard fine-tuned model quietly rewrote `3,000,000` on the very next line and emitted the unedited final answer as if the edit had never happened.

That observation led to two competing hypotheses:

1. Does standard chain-of-thought supervised fine-tuning (`Plain SFT`) actually **reduce** causal trace faithfulness relative to the untouched base model?
2. Can training a LoRA adapter on counterfactual-dose traces (`CF LoRA`) recover step-following faithfulness without sacrificing clean reasoning accuracy?

## pre-registration and catching our own leak

The most valuable engineering discipline in this project happened *before* the final numbers existed. Every hypothesis, metric definition, and statistical test threshold was committed under `docs/*_prereg.md` before inspecting the sealed evaluation split.

Even better: during auditing, we caught that an earlier 300-question internal table had accidentally leaked 100 training items. Instead of quietly deleting the old logs, we wrote an explicit `CORRECTION.md`, preserved the raw `audit/` JSON dumps, and re-evaluated everything cleanly on the untouched 1,319-question GSM8K test split—opened **once** across all three Qwen3-8B variants:

| Qwen3-8B variant | clean GSM8K accuracy | step-following (671 shared) | 3-way overlap (441) |
| :--- | :--- | :--- | :--- |
| `base_prefill` (untouched) | **88.5%** | — | **85.3%** |
| `CF` (counterfactual-dose LoRA) | 79.8% | **81.1%** | 82.1% |
| `Plain` (standard LoRA SFT) | 78.8% | 76.3% | 78.5% |

## what held up—and what vanished on gsm-plus

Looking closely at both splits tells a far more interesting story than a cherry-picked victory lap:

- **On sealed GSM8K (671 shared items):** `CF` outperformed `Plain` SFT on causal step-following (`81.1%` vs `76.3%`, `p = 0.0018`). Yet **both** LoRA adapters still trailed the untouched `Base` model on clean accuracy (`88.5%`) and on the 441-item three-way step-following overlap (`85.3%`).
- **On GSM-Plus (out-of-distribution stress test):** the faithfulness drop of `Plain` SFT relative to `Base` **replicated cleanly** (`142` vs `159` out of `185`, `p = 0.0076`). Meanwhile, `CF`'s advantage over `Plain` shrank to `+1.4` points (`95% CI [-1.6, +4.5]`, `p = 0.69` / `0.51`)—not statistically distinguishable from zero.

> Keeping raw `audit/` dumps—plus a `CORRECTION.md` for an earlier 300-question table that leaked 100 training items—turned out to matter more than any single positive p-value.

## takeaways for future ml work

Fine-tuning on formatted reasoning traces can quietly train a model to *imitate* the look of step-by-step math while relying *less* on what it wrote. And when a mitigation works in-distribution (GSM8K) yet fades under perturbation (GSM-Plus), reporting the exact confidence interval is what turns a class project into real science.

Inspect the [Reasoning Trace Interventions dossier](/#reasoning), browse the code and pre-registration docs in [local-lm-maker/archive/h1_h7_20261221](https://github.com/Thundercok/local-lm-maker/tree/main/archive/h1_h7_20261221), or download the published adapter weights on [HuggingFace](https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora).
