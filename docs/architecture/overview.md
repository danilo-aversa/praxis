---
id: ARCH-OVERVIEW
title: Architecture overview
type: architecture
status: draft
tags: [desktop, persistence, ai]
related_to: [FEAT-COURSE-FORMAT, FEAT-LEARNING]
---

# Architecture overview

## Boundaries

- **Course domain:** versioned schemas, validation, import/export, content identity, migrations.
- **Learning domain:** course navigation, attempt history, evidence, progress and review scheduling.
- **Presentation:** deterministic native rendering of semantic blocks, accessible components and educational editor.
- **Persistence:** local course assets, library metadata, learner records and search index; derived indexes can be rebuilt.
- **AI adapters:** explicitly authorized context and typed requests to generate or revise validated documents, provide explanations and hints. No direct unrestricted write access to persistence.
- **Practice runtime:** isolated execution of untrusted examples and exercise code; no automatic execution on import.
- **Git integration:** local Git independent of optional GitHub authentication.

The renderer requests privileged desktop operations through a narrow typed IPC boundary. Secrets stay outside course files and renderer state. Network operations are opt-in. Imported HTML/scripts are not trusted executable UI.

## Accepted platform baseline

Electron desktop; Windows x64 primary, Linux supported from the first compilation milestones, macOS introduced progressively. Local-first core learning without a mandatory account, AI provider or remote backend. See [ADR-001](../decisions/ADR-001-desktop-platform.md).

## Accepted language and architecture baseline

Strict TypeScript, React/TSX, centralized CSS, ESM by default and a single-package modular monolith. Domain and application logic remain independent of framework and infrastructure; typed IPC separates renderer and privileged desktop services. No mandatory Rust or internal HTTP server. See [ADR-002](../decisions/ADR-002-language-and-architecture.md) for the initial source layout and dependency rules.

## Accepted experimental-first toolchain

Node 27 Alpha, Electron 46 Alpha and TypeScript 7 are the approved starting candidates, with exact versions and reproducibility policy recorded in [ADR-003](../decisions/ADR-003-experimental-toolchain.md). The remaining build/test candidates are listed there. Compatibility remains unverified until real installation, build, launch and test results are available. SQLite binding, practice isolation and packaging tooling remain open decisions. Monaco Editor and xterm.js are deferred feature dependencies.

## Accepted build and CI infrastructure

Use standard GitHub-hosted Windows and Linux x64 runners for the primary experimental toolchain, with no persistent local runner. Node 26 LTS is diagnostic only. CI verifies the actual Electron application; development packaging is a separate workflow with short-lived artifacts. See [ADR-004](../decisions/ADR-004-hosted-ci.md). Workflow implementation and operational qualification are pending.

## Storage separation

Portable course packages contain authored content and assets. Learner progress is local and references course/lesson/block identifiers and versions. Updating a course must not silently erase progress or alter historical attempts. Provider credentials and conversations are separate from exported courses.

See [course format](../features/course-format.md) and [learning experience](../features/learning-experience.md).
