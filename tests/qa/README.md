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

`performance.mjs` measures actual configured Home readiness, one first configured process launch + 20 warm process relaunches, 50 route cycles (2 warmup), 20 input samples if available, 20 inspections with 2,000 disposable unregistered files and renderer timer responsiveness and concurrent Settings input and lightweight preference IPC/operation status where available, 60s idle sampled every 5s, process metrics/growth at 4 checkpoints, and renderer offline context. JSON includes individual samples and nearest-rank p50/p95/max/mean, OS/CPU/RAM/profile and tested SHA. Record unavailable features; do not compare Windows private commit, Linux PSS and RSS/working set as equivalent. Electron CPU percentages are raw sums, not certified machine-normalized idle CPU. Process-cold starts do not flush OS cache. Timer heartbeat is a diagnostic proxy, not real input under workload. No numerical blocking budgets until comparable runs are calibrated. No low-end, battery, true OS-offline or production package claims from hosted source tests.

## Package acceptance

Set `PRAXIS_QA_EXECUTABLE` to the actual packaged executable path; the same session helper launches it with no source-app arguments and an isolated bootstrap root. Run the lifecycle and performance commands against that path. AppImage extraction or installer execution is supplied by packaging owner; record actual artifact, candidate SHA, installation path and launch method. Use the existing Independent QA workflow_dispatch with package_run_id and package_sha to consume the exact Development package artifacts. The package runner verifies SHA256SUMS, installs NSIS to a disposable runner path or runs the AppImage with extract-and-run, then executes the same lifecycle and PD-15 scripts, not a duplicate build or profiler. On Windows, reuse the Development uninstall-preservation scripts when present; test the actual uninstaller and verify the persisted SQLite files and appearance after uninstall. Record package source SHA separately from harness SHA. Actual package run evidence is required; do not infer packaged PASS from source launch. Durable preferences, actual noncritical background work and gallery screenshot baselines require the corresponding integrated contract.


## Cycle 3 observed baseline (2026-12-03)

- [Foundation CI 47167660837](https://github.com/danilo-aversa/praxis/actions/runs/47167660837), QA branch 30a0c2e1: both OSes pass. The earlier integrated fixture-discovery conflict is resolved.
- [Independent QA 47167459018](https://github.com/danilo-aversa/praxis/actions/runs/47167459018), d50258a4: both OSes lifecycle and 20-sample scaffold performance pass, actual link boundary exercised. Process-cold relaunch p95 Windows 407.1 ms, Linux 460.1 ms; 2,000-file inspect p95 Windows 48.6 ms, Linux 12.0 ms. No Settings routes in scaffold.
- [Combined run 47168522499](https://github.com/danilo-aversa/praxis/actions/runs/47168522499), c52af915 (main 262c4bf0, QA 03974ac8, UI 7ab1b5af, Development 1a21ec3a), validation-only: independent lifecycle and PD-15 PASS both OSes including actual worker/preferences/two restart. Shared layout 24, Studio 37, stress 27 captures per OS, no geometry errors or heuristic warnings; motion PASS. UI storage flow 11 scenarios pass before old one-restart assertion times out; QA's actual two-restart test passes. Design gate 5/5 self-tests PASS, two raw option nodes block renderer. Coordinate both issues with CHAT 02; no blanket exemption.
- Combined latency p95 (Windows / Linux, ms): configured warm-process launch 369.3 / 319.5 (n=20), route navigation 45.5 / 36.4 (n=96), input 9.7 / 8.7 (n=20), inspect 41.8 / 10.4 (n=20), concurrent UI input 11.5 / 9.2 (n=20), concurrent preference IPC 0.5 / 0.4 (n=20). Idle Linux PSS p50 318.2 MiB / p95 373.0 MiB; Windows private commit p50 136.2 MiB, not private resident. Report artifact IDs 15755729797 (Linux), 15755544901 (Windows). Initial Linux PSS exceeds 300 MiB idle objective on this candidate; investigate in matched profile, do not claim a calibrated failure or hardware certification.
- [Package build 47168378057](https://github.com/danilo-aversa/praxis/actions/runs/47168378057), Dev 1a21ec3a: Windows NSIS and Linux AppImage built and Development smoke/profile PASS, Windows uninstall preservation PASS. Independent package acceptance [47169207312](https://github.com/danilo-aversa/praxis/actions/runs/47169207312) consumes those exact artifacts on validation branch 04989a84 (not rebuilt); record final independent result in #5 and checkpoint. Packages are Development's scaffold renderer, not the combined Technical Atlas UI. No automatic release, visual baseline approval or 4 GiB claim.
