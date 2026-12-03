# 03 — Development

Updated: 2026-12-03. Status: initial implementation in draft PR; qualification pending.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1).
Candidate: [PR #7](https://github.com/danilo-aversa/praxis/pull/7), branch `dev/foundation-scaffold`; base `db1bf841e54f`, candidate `f8efbc5c03b6`.
Implemented on branch (not main): Electron/React/strict TS/Vite scaffold with exact candidate pins, typed main/preload IPC, first-run storage selection and persisted path overrides, temporary setup session, unit and Electron restart/FTS5 smoke tests. [Development instructions](https://github.com/danilo-aversa/praxis/blob/dev/foundation-scaffold/docs/architecture/development.md).
Coordination: UI/UX [#4](https://github.com/danilo-aversa/praxis/issues/4) owns renderer after scaffold; contract `src/shared/desktop.ts`. QA can use candidate `pnpm build`, `pnpm smoke` after dependencies resolve.
Evidence: local Node 22.16.0 diagnostic environment only; GitHub/npm DNS unavailable. [Hosted CI run](https://github.com/danilo-aversa/praxis/actions/runs/47123808178) queued on observation; no PASS. CI generates candidate lockfile, uploads it and fails final gate until tracked.
Next: retrieve genuine lockfile, commit it, remove bootstrap CI exception, qualify both OSes. Complete persistent SQLite, safe relocation, Janitor, inspection/cleanup and packaging before Foundation completion. Initial path setup is not full Storage Manager.
