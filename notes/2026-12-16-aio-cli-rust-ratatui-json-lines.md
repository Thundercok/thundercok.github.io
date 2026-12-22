---
title: aio messenger cli: a focused terminal client in rust
date: 2026-12-16
tags: systems, rust, terminal, ipc
demo: aio-cli
arc: local agents & tui
stage: in progress
takeaway: decouple fragile chat connectors over stdio JSON-lines so a bridge crash never kills the Rust TUI
description: designing a keyboard-first Rust ratatui client with a direct local Messenger connector, Chrome session handoff, and process-isolated IPC.
---

Living inside a terminal all day makes context-switching into browser tabs or multi-hundred-megabyte Electron chat wrappers feel jarring. **AIO Messenger CLI** grew out of wanting a fast, keyboard-first terminal interface that stays light on RAM and never drags me out of tmux just to reply to a message.

The project is currently **focused squarely on Facebook Messenger**. While the long-term dream of a unified messenger inbox inspired the repository name, the codebase does **not** currently claim Zalo or iMessage support—getting one real-world direct connector rock-solid mattered far more than shipping three fragile stubs.

## why decoupled JSON-lines beat embedded bridges

Early iterations relied on a Matrix / Synapse / mautrix bridge stack. That worked conceptually, but running an entire homeserver and bridge daemon just to read personal messages felt heavy and brittle.

Switching to a **direct local connector** over newline-delimited JSON (`JSON-lines`) gave the architecture a much cleaner fault boundary:

```
┌───────────────────────────┐    stdin / stdout (JSON-lines)    ┌──────────────────────────┐
│  Rust ratatui TUI         │ ◄───────────────────────────────► │  Direct Messenger Bridge │
│  layout · keybinds · vim  │   events: msg / edit / react      │  session · transport     │
└───────────────────────────┘                                   └──────────────────────────┘
```

- **Crash isolation:** if the upstream web protocol hiccups or the connector restarts, the Rust TUI stays alive, shows live connection diagnostics, and reconnects without corrupting terminal state.
- **No Matrix dependency:** direct mode talks to Messenger through the separate local connector with zero Synapse or mautrix setup, while keeping the older Matrix route available as a legacy path.
- **Zero password scraping:** the first direct login opens Chrome so you authenticate on Messenger's own official page. The connector persists the session strictly locally only after Messenger accepts it—no password prompts, no manual cookie pasting, and no cloud relay.

## designing a calm keyboard-driven terminal ui

Built with Rust and `ratatui`, the interface is tuned for muscle memory rather than mouse clicks:

| capability | implementation focus |
| :--- | :--- |
| layout modes | instant toggle between docked split-pane and distraction-free full-screen views |
| navigation & search | keyboard-first chat list, message history scrolling, and fast local search |
| rich thread actions | reactions, message edits, attachment handling, and connection diagnostics |
| honest test boundaries | account-dependent actions not yet verified on a live account are explicitly marked in the README |

## what building in rust taught me here

Writing the TUI in Rust alongside an isolated connector process reinforced how much calmer systems feel when **UI rendering and protocol churn live in separate OS processes**. You get crisp 60 fps terminal frames and tiny memory overhead without coupling your event loop to brittle third-party web APIs.

Inspect the [AIO Messenger CLI dossier](/#aio-cli) or check install details and command flags in [aio-messenger-cli](https://github.com/Thundercok/aio-messenger-cli).
