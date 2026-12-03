# Independent QA — Foundation

Owner: CHAT 04. Scope: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1), [QA #5](https://github.com/danilo-aversa/praxis/issues/5). Requirements: [storage management](../../docs/features/storage-management.md#foundation-acceptance-tests), [hosted CI](../../docs/decisions/ADR-004-hosted-ci.md), [distribution](../../docs/decisions/ADR-008-distribution-and-updates.md).

## Run the fixture self-tests

From the repository root:

```sh
node --test tests/qa/storage-fixture.node.mjs
```

No packages, account or application data are needed. Tests create temporary directories and remove only those directories after completion. The fixture records logical file sizes and SHA-256 contents independently of production code; links are recorded without traversal. A junction is attempted on Windows; a directory symlink on Linux. An unsupported link operation is an explicit skip, not a pass. The backup sentinel is plain text, not a SQLite database. Names describing active, pinned, referenced and eligible artifacts are scenario labels, not actual production ownership metadata.

The self-tests deliberately mutate disposable data to demonstrate that the oracle catches lost and changed data and still-present cleanup candidates. They do not execute or qualify the Janitor.

## Product acceptance coverage

Use the real production services/desktop application; do not substitute a test-only implementation.

| Area | Required observation |
| --- | --- |
| Desktop startup/offline | Real Electron window opens; usable workspace without credentials or network. |
| Storage paths | Select custom root, independently override categories, restart and verify actual writes and bootstrap pointer; check OS-managed exceptions. |
| Relocation | Verify data contents after success; interrupt copy or fail destination access and verify original data/recovery on restart. |
| Janitor | Register real ownership/leases, seed eligible and protected files, assert age/size policies, preview/actual bytes, repeated and interrupted cleanup, active/reference protection and bounded accumulation. |
| Boundaries | Verify shared-parent and external sentinels, symlinks/junctions, traversal, durable files, locked files and permission errors. |
| SQLite | Use actual SQLite records and migrations/consistent backups, verify integrity and recovery; WAL/SHM are not cleanup candidates. |
| UI | Check keyboard access, loading/error/empty states, storage configuration and cleanup preview/feedback against UI/UX handoff. |
| Packaging | Launch actual packaged binaries, verify custom install/data roots, portable behavior, data retention and applicable update/uninstall scenarios. |

Run applicable acceptance tests on Windows and Linux with the exact qualified toolchain. Record commit, OS, actual command and Actions run link in PR/issue; explicitly report blocked/skipped cases. Development owns CI configuration and package scripts: coordinate fixture and future product-suite invocation with CHAT 03 in #5. Keep fixtures separate from real user data.

## Independent desktop acceptance

Build first, then run against the actual Electron app (Linux requires Xvfb):

```sh
pnpm build
node tests/qa/desktop-acceptance.mjs
# Linux: xvfb-run -a node tests/qa/desktop-acceptance.mjs
```

The test uses disposable roots and the actual preload IPC. It rejects invalid and occupied paths, checks the bootstrap pointer and four independent overrides, restarts Electron, verifies actual session/log/crash paths, exercises a real disk-backed SQLite/FTS5 probe across restarts, checks unrelated files, keyboard focus and renderer errors. This probe is not the application's production database or migration qualification. The temporary renderer's English accessible names are used until UI #4 establishes final scenarios. The shared visual harness checks horizontal overflow, unique visible accessible names and control bounds at 800x600 and 1100x760 in real Electron, with light media, reduced motion and font readiness. It captures diagnostic screenshots for both setup and configured views; failures also attempt a screenshot. CI uploads these images as seven-day artifacts. They are NOT approved baselines or visual comparisons.

## Design-system compliance

Binding requirements: [Design System](../../docs/core/design-system.md).

```sh
pnpm exec vitest run tests/qa/design-system.test.mjs
node tests/qa/design-system.mjs
```

The gate parses TS/TSX/JS/JSX with the Oxc parser exposed by the Vite-locked Rolldown dependency and fails on parse errors, raw covered controls (including representative aliased React createElement calls), private library imports, replacement UI packages and literal visual tokens. CSS scanning is deliberately scoped to common literal declarations. Layout, semantic HTML and SVG are allowed. The proposed public path is src/renderer/ui (including index); no feature-path exceptions are enabled. Coordinate exact public exports and narrow exceptions with UI #4; static analysis does not prove accessibility or catch arbitrary computed values, spread props, runtime factories, CSS-in-JS or every alias.

The existing scaffold uses raw buttons and must fail the gate until migrated by UI/UX. Positive/negative fixture tests must pass separately. The independent QA workflow separates the desktop matrix from the blocking design check, so a design failure cannot prevent actual desktop evidence. The node:test fixture file uses a non-Vitest filename; a small Vitest wrapper executes it to prevent the integrated discovery conflict. Development owns shared build/CI; the independent workflow is proposed for review and may be consolidated by agreement.

## Remaining work

Production Janitor, recovery, relocation, durable database, installer/uninstall, final library/gallery interactions and human-reviewed OS-specific screenshot baselines are pending their implementation. No automatic baseline approval. Extend the visual harness to the agreed gallery and production components, establish reviewed baselines and add actual/expected/diff comparison when the visual design is accepted. Do not treat successful fixture checks or a probe database as production acceptance.
