# 03 — Development

Updated: 2026-12-03. Status: not started; role launch pending.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1).
Mandate: [Development](../core/workflow.md#03--development). Read [architecture](../architecture/overview.md), [ADR-003](../decisions/ADR-003-experimental-toolchain.md), [ADR-004](../decisions/ADR-004-hosted-ci.md), [storage](../features/storage-management.md), [ADR-008](../decisions/ADR-008-distribution-and-updates.md).

Initial scope: verify real toolchain availability/compatibility, scaffold Electron/React/TypeScript, pin dependencies and generate lockfile, set up runnable CI, define storage interfaces and implement Storage Manager, SQLite and Janitor. Do not silently downgrade experimental candidates. Agree renderer-facing contracts with UI/UX and CI/test integration with QA.

Dependencies: none for initial scaffold; renderer and runnable test harness depend on scaffold. No branch/PR/build yet.

Next: establish runnable minimal baseline and publish interface/build instructions, then implement required storage/lifecycle functionality in focused changes. Record actual runs and update specs/checkpoint.
