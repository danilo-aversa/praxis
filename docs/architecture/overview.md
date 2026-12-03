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

## Preliminary stack (not yet approved)

React, TypeScript, Vite, pnpm, SQLite, Monaco Editor and xterm.js are candidates. Vitest and Playwright for tests; GitHub Actions for builds and releases. Choose concrete compatible versions and commit a lockfile during scaffold implementation. Language and package architecture, SQLite binding, sandbox mechanism and packaging tooling remain open decisions.

## Storage separation

Portable course packages contain authored content and assets. Learner progress is local and references course/lesson/block identifiers and versions. Updating a course must not silently erase progress or alter historical attempts. Provider credentials and conversations are separate from exported courses.

See [course format](../features/course-format.md) and [learning experience](../features/learning-experience.md).
