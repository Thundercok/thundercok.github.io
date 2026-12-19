---
title: aio messenger cli: a focused terminal client for facebook messenger
date: 2026-12-16
tags: systems, rust, terminal
description: a keyboard-driven Rust terminal client with a separate direct Messenger connector and a legacy Matrix path.
---

**AIO Messenger CLI** is currently focused on Facebook Messenger. Its direct mode connects to Messenger through a separate local JSON-lines connector and does not depend on Matrix, Synapse, or mautrix. The older Matrix route remains available as a separate legacy path.

## Sign-in and session handling

The first direct login opens Chrome so the user can sign in on Messenger's own site. The connector saves the session only after Messenger accepts it; it does not ask for a password or pasted cookies. The saved session stays local and should be treated as a secret.

## Terminal workflow

The Rust terminal interface is keyboard-driven, with docked and full-screen modes, chat navigation, message history, reactions, edits, attachment handling, search, and connection diagnostics. Some account-dependent actions in the README are explicitly marked as not yet tested on a real account.

This repository does **not** currently claim Zalo or iMessage support. See the [current README](https://github.com/Thundercok/aio-messenger-cli) for install requirements and command details.
