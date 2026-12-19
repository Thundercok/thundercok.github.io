---
title: rat: bandit routing and parallel git worktrees
date: 2026-12-14
tags: systems, ml, local-lm
description: wrapping multiple coding agent clis behind a tiny local router, throwaway worktrees, and a deterministic test gate.
---

Having Claude Code, Gemini CLI, Antigravity lanes, and local Ollama models all installed on one machine turns simple tasks into manual dispatch—and letting an agent edit your live branch directly is asking for mangled diffs.

**RAT** (`recursive-agentic-tasking`) treats existing CLIs as interchangeable workers behind four strict steps: route, run, verify, track.

## how a run executes

- **tiny local router + LinUCB bandit:** extracts prompt features (diff size, file types, test failure trace) and picks a lane across cloud CLIs and zero-quota local `ollama` (`qwen3:4b-instruct`), with `--agent <name>` available whenever you want to pin a lane manually.
- **throwaway `.rat_worktrees/`:** `rat run` never touches your main checkout. Parallel lanes can race on the same prompt inside isolated git worktrees; the verifier grades each patch and prints exact apply/cleanup commands.
- **`/check <cmd>` retry loop:** runs your test command after a turn and hands the failing stderr back to the worker for one bounded fix pass.

```sh
rat -p myproject "add edge-case tests for the parser"
git diff | rat run "audit this diff for off-by-one bugs"
rat status
rat history
```

Quota readings, run transcripts, and bandit weights stay under `~/.local/state/rat` with project-scoped histories so separate repos never pollute each other.
