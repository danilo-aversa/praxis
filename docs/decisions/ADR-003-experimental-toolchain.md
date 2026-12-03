---
id: ADR-003
title: Experimental-first development toolchain
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-001, ADR-002, ARCH-OVERVIEW]
---

# ADR-003 — Experimental-first development toolchain

## Decision

Confirmed by the maintainer on 2026-12-03 (Infrastructure Step 03).

Praxis adopts an experimental-first, reproducible toolchain. It is also a technology laboratory from which useful findings may inform Workbench and Conflux. Early adoption of prerelease runtimes and new compiler technology is intentional; stability remains a measurable engineering property rather than a prerequisite for experimentation.

### Initial baseline

These are approved starting candidates, not an installed or validated toolchain:

| Component | Initial candidate | Role |
| --- | --- | --- |
| Node.js | 27.0.0-alpha.0.2.0 | Primary development and build runtime |
| Electron | 46.0.0-alpha.15 | Experimental desktop runtime |
| TypeScript | 7.0.2 | Primary native compiler and type checker |
| pnpm | 12.26.0 | Package manager |
| React / React DOM | 19.3.1 | UI and rendering |
| Vite | 8.4.1 | Development and build |
| Vitest | 5.1.2 | Unit and integration tests |
| Playwright | 1.65.x | Desktop/end-to-end tests; exact patch to resolve and pin during setup |

Check the official distribution and package metadata during implementation. If a candidate is unavailable or incompatible, record the evidence and choose an explicit compatible replacement consistent with the experimental-first policy. Do not silently substitute an LTS runtime or TypeScript 6 as the primary toolchain. Evaluate newer signed prereleases deliberately; do not follow a floating nightly channel.

Node 26 LTS is a proposed comparison runtime for diagnosing regressions with the same source and dependency graph, not a second application or a replacement for Node 27. Electron 45 stable is a diagnostic fallback only. The final CI matrix is a separate Step 04 decision.

## Reproducibility and compatibility

- Pin the exact development Node release, package-manager version and direct dependency versions; generate and commit the real pnpm lockfile.
- Install official prerelease artifacts, verify their integrity using publisher-provided checksums/signatures where available, and do not invent unavailable packages or lockfiles.
- Build-time Node is independent of Electron's embedded Node runtime. Target the actual Electron runtime in main/preload code and API type definitions; verify embedded versions at runtime. Do not assume Node 27 APIs are available inside packaged Praxis.
- TypeScript 7 is the primary compiler. If a tool needs legacy compiler APIs, isolate its compatibility dependency or choose an alternative rather than silently reverting the primary compiler.
- Validate dependency installation, type checking, tests, desktop launch and packaging on Windows and Linux. Record actual results and relevant compatibility findings in foundation issue #1.
- Upgrade exact versions deliberately, through focused changes with a real test result; retain the ability to reproduce or revert a known baseline.
- Add feature dependencies only when required. Configure simple formatting/lint tooling compatible with the new compiler.

## Consequences

The project accepts greater exposure to upstream defects and compatibility gaps in exchange for earlier learning. Experimental adoption does not justify untested claims or unnecessary complexity. Document transferable findings before applying them to other projects; no changes to Workbench or Conflux are authorized by this decision.

This ADR approves the policy and initial candidates, not the technical qualification of the toolchain. CI runner selection, persistence, practice isolation, packaging/distribution and licensing remain separate decisions.

See [architecture overview](../architecture/overview.md), [foundation issue #1](https://github.com/danilo-aversa/praxis/issues/1) and the [revised proposal](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7378885420).
