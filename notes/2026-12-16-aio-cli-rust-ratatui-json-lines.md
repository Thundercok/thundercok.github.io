---
title: multiplexing zalo, messenger, and imessage in one rust tui
date: 2026-12-16
tags: systems, rust, tui
description: decoupling flaky chat connectors from a 60fps ratatui terminal frontend over newline-delimited local json-lines.
---

Keeping three Electron chat tabs open just to answer plain-text messages eats gigabytes of RAM and fractures keyboard focus. **aio cli** (`aio-messenger-cli`) pulls Zalo, Messenger, and local macOS iMessage threads into a single `ratatui` terminal UI.

The hardest part is not drawing panes—it is preventing one flaky connector or stalled SQLite read from freezing keyboard input across every other chat.

## newline-delimited local json-lines

Instead of baking every protocol's session cookies, browser automation, or macOS `chat.db` polling into the UI process, each bridge speaks a flat `jsonl` stream over stdio or a local Unix socket:

```rust
#[derive(serde::Serialize, serde::Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum WireEvent {
    Message { platform: String, thread_id: String, sender: String, body: String, ts: i64 },
    Typing  { platform: String, thread_id: String, active: bool },
    Status  { platform: String, connected: bool, detail: String },
}
```

The TUI runs an event loop with bounded channels:

1. **Connector workers** parse incoming JSON lines, normalize timestamps and thread IDs, and push `WireEvent` frames into an `mpsc` channel.
2. **State store** keeps a deduplicated ring buffer per thread so reconnect bursts never duplicate messages or stall redraws.
3. **Render tick** only repaints when a key event or channel frame arrives, keeping idle CPU near zero.

Separating the protocol glue from `ratatui` also makes debugging painless: replaying a captured `.jsonl` transcript reproduces any layout or scrolling bug deterministically without touching a live account.
