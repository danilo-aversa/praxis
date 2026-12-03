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

Node 27 Alpha, Electron 46 Alpha and TypeScript 7 are the approved starting candidates, with exact versions and reproducibility policy recorded in [ADR-003](../decisions/ADR-003-experimental-toolchain.md). The remaining build/test candidates are listed there. Compatibility remains unverified until real installation, build, launch and test results are available. Specific practice isolation backends remain subject to qualification under ADR-006; packaging candidates are defined in ADR-008. The local SQLite candidate is defined in ADR-005. Monaco Editor and xterm.js are deferred feature dependencies.

## Accepted build and CI infrastructure

Use standard GitHub-hosted Windows and Linux x64 runners for the primary experimental toolchain, with no persistent local runner. Node 26 LTS is diagnostic only. CI verifies the actual Electron application; development packaging is a separate workflow with short-lived artifacts. See [ADR-004](../decisions/ADR-004-hosted-ci.md). Workflow implementation and operational qualification are pending.

## Accepted distribution and update architecture

Electron-builder and electron-updater are selected candidates, with Windows NSIS/portable packages, Linux AppImage and progressive macOS support. Distribute through GitHub Releases, with Stable and opt-in Preview channels, separate development artifacts, customizable installation/data locations and mandatory Janitor integration. Unsigned builds require explicit manual installation until publisher verification is qualified; no paid services or public releases before the relevant approvals. See [ADR-008](../decisions/ADR-008-distribution-and-updates.md). Packaging and update qualification remain pending.

## Accepted provider-independent AI integration

One local-first MCP server exposes shared, scoped application use cases to compatible external clients. Direct desktop/local connections are preferred; private tunnels are for eligible testing, while public relay hosting is deferred. Optional provider API and local-model adapters remain independent of MCP. Structured native documents, validation and deterministic assessment belong to Praxis. See [ADR-007](../decisions/ADR-007-provider-independent-ai.md). Client eligibility, protocol compatibility and actual integration remain to be qualified.

## Accepted educational runtime architecture

Three complementary modes: Explorer (declarative interactive concept exploration), Laboratory (qualified restricted executable exercises), and Workspace (explicitly trusted real development). Central Runtime Manager supports existing and managed toolchains, exact versions and per-process environments; execution integrates with Storage Manager and Janitor. Monaco Editor and xterm.js are implementation candidates, with LSP/DAP added incrementally. See [ADR-006](../decisions/ADR-006-educational-runtimes.md). Explorer terminology was accepted in PD-07; concrete isolation backend qualification is pending.

## Accepted local-first, cloud-optional persistence

Filesystem course documents and assets remain authoritative for authored content; local SQLite holds learner records and rebuildable library/search indexes. The first persistence candidate is node:sqlite, pending qualification inside packaged Electron. Credentials use OS-backed protected storage. See [ADR-005](../decisions/ADR-005-local-first-cloud-optional-persistence.md).

A central Storage Manager resolves user-configurable storage roots and per-category overrides; a Janitor with explicit ownership and retention policies is mandatory in the initial foundation. All managed writers must use these services. See [storage management and janitor](../features/storage-management.md).

Official glossary, standardized assessments and skill/class registries are curated, versioned content with offline copies. Future Supabase/PostgreSQL services may distribute official content and support optional community accounts and server-authoritative ranked results. Personal progression remains local by default, separate from competitive scores. No remote integration is required for core learning or for the initial implementation.

Portable course packages contain authored content and assets. Learner progress references stable course/lesson/block identifiers and revisions. Updating a course must not silently erase progress or alter historical attempts. Provider credentials and conversations are separate from exported courses.

See [course format](../features/course-format.md) and [learning experience](../features/learning-experience.md).

See [PD-14 integrated subsystem contracts and acceptance](system-integration.md) (accepted) for the cross-feature ownership, identity, state and proposed delivery map.

Performance and resource efficiency are mandatory from Foundation; see [PD-15](performance.md) for proposed budgets, bounded cache, lazy loading, offline mobility and independent regression qualification.
