---
id: ADR-002
title: Languages and modular application architecture
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-001, ARCH-OVERVIEW]
---

# ADR-002 — Languages and modular application architecture

## Decision

Confirmed by the maintainer on 2026-12-03 (Infrastructure Step 02).

- TypeScript is the primary application language, with strict type checking. React and TSX implement the UI; centralized CSS implements the design system.
- SQL, JSON and YAML are used for their respective data, document and configuration roles.
- ESM is the default module standard, with tooling/runtime exceptions where required (including Electron preload compatibility).
- Begin with a single package and a modular monolith, not a monorepo or microservices. No mandatory Rust toolchain or internal HTTP server.
- Introduce Rust or other native components only where an evidenced requirement justifies their cost.
- Separate privileged Electron main/preload code from the renderer, exposing narrowly scoped, typed IPC contracts. Validate external data at runtime.
- Keep the domain and application logic independent of Electron, React and concrete persistence/provider adapters. Infrastructure implements domain/application ports; dependencies point toward the core.

## Initial source layout

```text
src/
  main/
  preload/
  renderer/
  application/
  domain/
  infrastructure/
  shared/
```

Organize feature modules as they grow. Keep shared code limited to genuine cross-cutting types and contracts; avoid turning it into a miscellaneous dependency hub. The renderer must not import privileged infrastructure or access Node APIs directly.

## Consequences

One principal language and ecosystem reduces build complexity and supports deterministic tests of the core. Electron remains the desktop host, not the domain architecture. Split packages or introduce native code only when justified by actual requirements.

Toolchain versions, build and test tooling, CI runners, database binding, practice isolation, packaging and license are separate decisions.

See [ADR-001](ADR-001-desktop-platform.md) and [architecture overview](../architecture/overview.md).
