---
id: ADR-001
title: Desktop platform and deployment model
type: decision
status: accepted
date: 2026-12-03
related_to: [ARCH-OVERVIEW]
---

# ADR-001 — Desktop platform and deployment model

## Decision

Confirmed by the maintainer on 2026-12-03 (Infrastructure Step 01).

- Electron is the desktop application framework.
- Windows x64 is the primary target.
- Linux is supported from the first compilation and CI milestones.
- macOS support is introduced progressively; no initial release commitment.
- Praxis is local-first. Core learning requires neither an account nor a remote backend or AI provider.

## Rationale and tradeoffs

Electron provides a consistent bundled Chromium rendering engine and direct access to the Node.js ecosystem for a document-oriented learning workspace, editor, terminal and local integrations. Its larger package and runtime resource footprint are accepted in preference to the initial complexity of Tauri and platform-dependent WebViews.

Keep course schemas, domain logic and semantic rendering independent of Electron wherever practical. Isolate privileged desktop operations behind a typed IPC boundary so a future browser-based reader remains possible.

## Scope

This decision does not approve particular Electron/Node versions, language or package layout, database bindings, runtime isolation mechanisms, CI runner details, packaging/signing or licensing. These remain separate infrastructure decisions.

See [architecture overview](../architecture/overview.md) and [foundation issue #1](https://github.com/danilo-aversa/praxis/issues/1).
