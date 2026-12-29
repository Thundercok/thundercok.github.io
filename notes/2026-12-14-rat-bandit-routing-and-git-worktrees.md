---
title: rat: recursive tasking, token diet, and context control
date: 2026-12-14
tags: systems, agents, token-efficiency, python
demo: rat
arc: local agents & tui
stage: in progress
takeaway: isolate candidate patches in throwaway git worktrees and let shadow-mode bandits earn routing trust
description: building a local-first coding-agent harness with contextual bandit lane routing, bounded recursive decomposition, Token Diet, and Git worktree races.
---

Using coding agents every day quickly exposes two annoying failure modes. First, routine edits burn expensive frontier tokens because every prompt gets routed to the heaviest lane by default. Second, speculative edits leave your main checkout dirty whenever an attempt breaks tests halfway through a refactor.

**RAT** (*Recursive Agentic Tasking*) is my local-first coding-agent harness built to tackle both problems directly. It routes tasks across installed agent CLIs, isolates build attempts inside throwaway Git worktrees when appropriate, verifies outcomes deterministically, and records project chats and run ledgers locally.

## routing is a bandit, not a tiny local llm

An early misconception I had to correct in my own design notes was treating the router itself as a tiny local language model. In practice, **RAT** uses a tier-aware routing policy paired with a contextual **Thompson-sampling bandit** that learns from observed turn outcomes and token cost.

- **Shadow mode is the default.** Out of the box, the bandit observes task features and records what lane it *would* have picked without overriding the normal deterministic policy.
- **Opt-in learned routing.** Learned selection only takes over after explicit warm-up observations accumulate in the run ledger.
- **Local lanes sit alongside CLI lanes.** Ollama is one available local execution lane in the pool—not the routing brain itself.

## bounded recursive task decomposition

Rather than dumping a sprawling feature request into one monolithic turn, RAT's recursive solver treats each task as either a **leaf** to execute directly or a parent node to split into bounded subtasks. Earlier sibling outputs can be forwarded cleanly into later subtasks.

To prevent runaway loops, the solver enforces hard caps on:

| guard rail | why it exists |
| :--- | :--- |
| maximum recursion depth | prevents infinite decomposition on ambiguous prompts |
| total node budget | caps total agent invocations per top-level task |
| replan limit | stops retry thrashing when a test suite persistently fails |

Nested-split unit tests are already in place, while the full real-world task-tree evaluation has not yet been rerun—so I treat recursive decomposition as **implemented engineering work, not a benchmark-validated claim.**

## token diet & context lifecycle controls

A huge fraction of agent spend comes from re-sending bloated context windows long after a thread has drifted. RAT separates prompt hygiene from session hygiene:

- **Token Diet:** deduplication, multilingual slicing, repository radar summaries, test/build log compression, lean-skill stripping, local command intercepts, and handoff compaction. Importantly, **cache reads are never counted as saved tokens** in the Token Diet ledger.
- **Context lifecycle cost model:** decides whether to keep a stateful thread warm, cold-reset it, surgically reset stale turns, or isolate a subchat—weighing prompt-cache warmth, expected call fanout, topic overlap, and chat health.
- **Per-call run ledger:** logs route reason, task tier, quota trust, token usage (where reported), and completion state so every decision can be audited later.

## git worktree boundaries & honest benchmark status

When running `rat run` or parallel candidate races inside a Git repository, candidate patches execute inside **throwaway Git worktrees** so competing attempts never corrupt the main working tree and losing branches clean up automatically. Interactive shell turns normally edit the project folder directly, shifting into a worktree only when another build turn is already active in the same repository.

Right now, the resource-policy benchmark still runs against stubbed routes; live comparative token/cost savings and routine-task answer quality have not yet been measured end-to-end. Keeping that boundary explicit in both the docs and the run ledger keeps the harness honest while it matures.

Inspect the [RAT architecture dossier](/#rat) or follow ongoing commits in [recursive-agentic-tasking-harness](https://github.com/Thundercok/recursive-agentic-tasking-harness).
