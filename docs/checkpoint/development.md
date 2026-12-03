# 03 — Development

Updated: 2026-12-03. Status: scaffold qualified and ready for Direction integration; storage lifecycle in progress.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1).
Scaffold: [PR #7](https://github.com/danilo-aversa/praxis/pull/7), branch `dev/foundation-scaffold`; base `db1bf841e54f`, tested candidate `0b3304d183c9`. Not merged when recorded.
Implemented: Electron/React/strict TS/Vite, pinned candidate toolchain and real pnpm lockfile, typed IPC, first-run storage selection and persisted path overrides, temporary setup session, unit and Electron restart/FTS5 smoke. [Development instructions](https://github.com/danilo-aversa/praxis/blob/dev/foundation-scaffold/docs/architecture/development.md).
Evidence: [CI run 47124305462](https://github.com/danilo-aversa/praxis/actions/runs/47124305462) Windows 2025 and Ubuntu 26.04 jobs succeeded (frozen install, typecheck, unit, build, smoke). Linux stdout confirms 4 tests and Electron 46.0.0-alpha.15 / embedded Node 26.13.1 / SQLite 3.54.1 / FTS5 hit. Windows logs omit detailed command output; rely on step metadata. Earlier missing-lock and Playwright evaluation import failures fixed.
Coordination: UI/UX [#4](https://github.com/danilo-aversa/praxis/issues/4) owns renderer; contract `src/shared/desktop.ts`. QA [#5](https://github.com/danilo-aversa/praxis/issues/5) uses `pnpm test`, `pnpm smoke` (Xvfb on Linux), disposable `PRAXIS_BOOTSTRAP_DIR` and `getStorage` readiness.
Next active work: [#9](https://github.com/danilo-aversa/praxis/issues/9) persistent SQLite, ownership/Janitor, inspection/cleanup and safe relocation; packaging and independent QA remain mandatory. No public release, no full Foundation completion.
