# Independent QA — Foundation

Owner CHAT 04; #5 / #1. See [storage acceptance](../../docs/features/storage-management.md), [Design System](../../docs/core/design-system.md), [PD-15](../../docs/architecture/performance.md). Foundation CI owns ordinary install/typecheck/unit/build/smoke; QA owns independent acceptance, design gate and measurements.

## Run

```sh
node --test tests/qa/storage-fixture.test.mjs
node --test tests/qa/design-system.node.mjs
node tests/qa/design-system.mjs
pnpm build
pnpm exec node tests/qa/desktop-acceptance.mjs
pnpm exec node tests/qa/performance.mjs
```

Prefix desktop commands with `xvfb-run -a` on Linux. Use disposable roots only; no learner data. The merged Vitest config excludes native Node tests, so there is no second wrapper or renamed fixture. The AST gate uses the Vite-locked Rolldown parser; it checks raw interactive elements, private imports, replacement libraries, common literal visual tokens. UI library internals are allowed, no feature exceptions. Static coverage is representative, not proof of all computed styles or accessibility.

The independent lifecycle test uses actual Electron IPC and actual migrated SQLite schema. Test-only SQL seeds owned, active, pinned, referenced and durable fixtures; production preview/cleanup/retention/backup/relocation performs operations. It verifies logical removed bytes via the existing independent snapshot oracle, unrelated data, invalid/colliding paths, size pressure, five cleanup cycles, backup contents, canceled and collision-blocked relocation, one- or two-restart relocation/source retention, missing-database recovery and durable appearance preferences when supported. A junction or directory symlink fixture is attempted; unsupported link creation is explicitly skipped. Physical-volume interruption/power loss and locked-file qualification remain separate. Existing Development tests cover injected interruption; no duplicate implementation.

## UI checks

The permanent QA workflow invokes the UI-owned layout, Component Studio, motion, stress and storage-flow runners after build when the renderer is integrated; no duplicate screenshot runner or copied production UI. Geometry errors block, heuristic warnings are reviewed. Captures/JSON are diagnostic, no automatically approved baselines. Final screenshot diffs require reviewed baselines. If UI runners are absent, log pending integration, never claim UI qualification.

## Performance (PD-15)

`performance.mjs` measures actual configured Home readiness, one first configured process launch + 20 warm process relaunches, 50 route cycles (2 warmup), 20 input samples if available, 20 inspections with 2,000 disposable unregistered files and renderer timer responsiveness and concurrent Settings input and lightweight preference IPC/operation status where available, 60s idle sampled every 5s, process metrics/growth at 4 checkpoints, and renderer offline context. JSON includes individual samples and nearest-rank p50/p95/max, OS/CPU/RAM/profile and tested SHA. Record unavailable features; do not compare Windows private commit, Linux PSS and RSS/working set as equivalent. Electron CPU percentages are raw sums, not certified machine-normalized idle CPU. Process-cold starts do not flush OS cache. Timer heartbeat is a diagnostic proxy, not real input under workload. No numerical blocking budgets until comparable runs are calibrated. No low-end, battery, true OS-offline or production package claims from hosted source tests.

## Package acceptance

Set `PRAXIS_QA_EXECUTABLE` to the actual packaged executable path; the same session helper launches it with no source-app arguments and an isolated bootstrap root. Run the lifecycle and performance commands against that path. AppImage extraction or installer execution is supplied by packaging owner; record actual artifact, candidate SHA, installation path and launch method. Use the existing Independent QA workflow_dispatch with package_run_id and package_sha to consume the exact Development package artifacts. The package runner verifies SHA256SUMS, installs NSIS to a disposable runner path or runs the AppImage with extract-and-run, then executes the same lifecycle and PD-15 scripts, not a duplicate build or profiler. Actual package run evidence is required; do not infer packaged PASS from source launch. Durable preferences, actual noncritical background work and gallery screenshot baselines require the corresponding integrated contract.
