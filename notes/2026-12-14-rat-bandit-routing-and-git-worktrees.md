---
title: rat: recursive tasking, token diet, and context control
date: 2026-12-14
tags: systems, agents, token-efficiency
description: a local-first agent harness with bounded recursive decomposition, learned lane routing, and cache-aware context management.
---

**RAT** is a local-first coding-agent harness. It routes work to installed agent CLIs, runs tasks through isolated Git worktrees where appropriate, verifies outcomes, and keeps project chats and run records.

## Routing is a bandit, not a tiny local LLM

RAT has a tier-aware routing policy and a contextual Thompson-sampling bandit that learns from turn outcomes and token cost. The default shadow mode records what the bandit would choose without overriding the normal route; learned mode is opt-in and only takes over after its warm-up observations. Ollama is one available local lane, not the router itself.

## Recursive task decomposition

The recursive solver treats a task as either a leaf to execute or a set of subtasks to split and solve recursively. It bounds depth, total nodes, and replans, and can pass earlier sibling results into later tasks. Nested-split tests have been added, but the real task-tree evaluation has not yet been rerun; this is implemented work, not a benchmark-validated claim.

## Token and context controls

- **Token Diet:** deduplication, multilingual slicing, repository radar, log compression, lean-skill stripping, local intercepts, and handoff compaction.
- **Context lifecycle:** a cost model chooses whether to keep a stateful thread, cold-reset it, surgically reset it, or isolate a subchat, using cache warmth, expected call fanout, topic overlap, and chat health.
- **Run ledger:** per-call records capture route reason, task tier, quota trust, token usage where available, and completion state.

The resource-policy benchmark uses stubbed routes. Provider token/cost savings and routine-task answer quality have not yet been measured in live comparative runs. Cache reads are not counted as saved tokens in the Token Diet ledger.

## Worktree boundary

rat run and parallel races use throwaway Git worktrees when run inside a Git repository. Interactive shell turns normally edit the project folder directly; a build turn moves to a worktree only while another build turn is running in the same repository.
