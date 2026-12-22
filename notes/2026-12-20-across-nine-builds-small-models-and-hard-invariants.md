---
title: across nine builds: small models, hard invariants, and three cities
date: 2026-12-20
tags: journey, systems, research, local-first
arc: retrospective
stage: essay
takeaway: push exact invariants into deterministic code, measure honestly under real clocks, and keep compute local
description: looking back across nine builds—from embedded C audio players and VRPTW solvers to EACL causal evals, Rust TUIs, and browser optics—and the four principles connecting them.
---

Looking at my GitHub repositories from a distance, the list can look almost comically scattered: a fixed-point C equalizer for a $60 pocket MP3 player, a tri-level vehicle routing optimizer, an I Ching Boolean hypercube MCP server, a Vietnamese tax-ID verifier, a counterfactual Qwen3-8B reasoning study for EACL 2027 SRW, a local coding-agent harness, a Rust terminal client for Messenger, an offline PDF reader, and a Kubelka-Munk lipstick physics PWA.

Built across student chapters in **Saigon** (Ton Duc Thang University), **Ostrava** (VŠB–TUO), and **Taipei** (Chinese Culture University), those nine projects were never planned as a single master roadmap. Yet looking back over the commits—and the yearly GitHub commit art stitched across those same 53 weeks—the exact same four engineering convictions keep showing up in every single repo.

## 1. push exact invariants out of probabilistic weights

Whenever a problem has a crisp mathematical invariant, asking a neural network or a prompt to approximate it is asking for silent bugs. Across these builds, the biggest leaps in reliability came from drawing a hard wall between *proposal* and *verification*:

| project | probabilistic or heuristic layer | deterministic invariant wall |
| :--- | :--- | :--- |
| **TempoTec V1** | user EQ boost sliders up to `+12 dB` | `Q28`/`Q30` fixed-point scaling + auto preamp headroom + zero-heap audio loop |
| **VRPTW Optimizer** | Dueling DDQN operator selection | `O(1)` Numba forward time-slack checks + HiGHS exact set partitioning |
| **Archetype** | LLM prose & classical commentary | 6-bit `Z₂⁶` XOR transitions & bit-sliced nuclear hexagrams over MCP |
| **Doc Intake** | OCR / VLM administrative extraction | CCCD prefix grammar + weighted MST mod-11 check + explicit `ABSTAIN` gate |
| **RAT** | contextual bandit lane selection | isolated throwaway Git worktrees + deterministic build/test gates |

Every time I moved an invariant out of weights and into 20 lines of tested Python, C, or Rust, the whole system got smaller, faster, and dramatically easier to debug.

## 2. measure under honest clocks and sealed splits

It is astonishingly easy to fool yourself in ML and optimization research if you pick flattering metrics. Three humbling results across these projects permanently changed how I run experiments:

- **VRPTW at 300 seconds:** once PyTorch inference overhead is billed against the exact same wall-clock timer as compiled Numba ALNS, every `98.33%` confidence interval at `300s` contained zero.
- **Qwen3-8B on GSM-Plus:** after pre-registering splits and publishing a `CORRECTION.md` for an earlier 100-item leak, `Plain` SFT's faithfulness drop replicated cleanly (`p = 0.0076`), while `CF` LoRA's in-distribution gain over `Plain` faded to `+1.4` points (`95% CI [-1.6, +4.5]`).
- **Agent-P retrieval ablation:** across 12 PDFs (556 pages, 144 verified questions), the full hybrid semantic pipeline did not uniformly beat lexical-only retrieval.

Writing down where a method stops working—and preserving raw audit logs alongside the code—feels far more durable than polishing a fragile benchmark claim.

## 3. keep compute local-first and close to the metal

Cloud APIs are convenient until your textbooks are private, your hardware has no FPU, your laptop fans spin up from three Electron chat apps, or your selfie shouldn't leave the browser. Almost everything I enjoy building shares a bias toward **local-first execution**:

- **No-FPU embedded C** (`tempotec-v1-multitool`) with bit-exact `0 dB` passthrough.
- **Native Rust `ratatui` + stdio JSON-lines IPC** (`aio-messenger-cli`) keeping UI frames snappy and connector crashes isolated.
- **Static WebAssembly + IndexedDB** (`agent-p` with `potion-base-2M` + optional `SmolLM2-135M`; `glowup` with MediaPipe 478-point mesh + Kubelka-Munk + CIEDE2000).

Constraints are a gift. A 2.23 MB embedding model or a 32-bit integer register forces you to actually understand the math instead of renting a bigger GPU.

## 4. build instruments you can inspect

Whether it is an interactive route visualizer for VRPTW, handcrafted SVG schematics inside every dossier on this site, a local `Int8` semantic search palette wired to `/`, or 53-week GitHub commit art rendered straight from live contribution data, I like tools that expose their mechanics cleanly.

If you want to trace the full arc chronologically, start at the hardware floor with [fixed-point 5-band EQ without an FPU](/notes/fixed-point-eq-without-an-fpu), move through [equal wall-clock VRPTW](/notes/equal-wall-clock-vrptw) and [opening the sealed GSM8K split once](/notes/sealed-gsm8k-counterfactual-traces), and finish in the browser with [Describe-to-Flip](/notes/describe-to-flip-tiny-lm-in-a-browser) and [Kubelka-Munk lipstick optics](/notes/kubelka-munk-lipstick-in-a-pwa).
