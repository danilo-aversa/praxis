# 01 — Project Direction

Updated: 2026-12-03. Status: Foundation cycle 2; initial scaffold and independent fixture suite integrated.
Milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). [Product Design #10](https://github.com/danilo-aversa/praxis/issues/10) accepted (PD-01–15). Offline learning #2 waits on Foundation #1 only.

## Integrated baseline
- [PR #7](https://github.com/danilo-aversa/praxis/pull/7) merged: initial Electron/React scaffold, pinned experimental toolchain, typed IPC, directory configuration and restart/FTS5 smoke. Branch CI [47124305462](https://github.com/danilo-aversa/praxis/actions/runs/47124305462) succeeded on Windows/Linux (frozen install, typecheck, unit, build, smoke).
- [PR #8](https://github.com/danilo-aversa/praxis/pull/8) merged: independent storage fixture/oracle, 5 local Linux self-tests passed on Node 22.16.0 before merge; not real product QA.
- Integrated code base `e52a21a8271577fb87422b7ec3b7cd7ff517bd3bbff272e6d6043ec3630b9d77`; [main CI 47125134802](https://github.com/danilo-aversa/praxis/actions/runs/47125134802) failed Linux fixture discovery per QA checkpoint. Integrated acceptance not established.
- [UI PR #6](https://github.com/danilo-aversa/praxis/pull/6), [QA PR #11](https://github.com/danilo-aversa/praxis/pull/11), [Development PR #12](https://github.com/danilo-aversa/praxis/pull/12) open at review. Technical Atlas accepted; candidate-level test evidence does not establish integrated qualification.

## Current assignments
- 02 UI/UX: [#4 handoff](https://github.com/danilo-aversa/praxis/issues/4#issuecomment-7381247589). Direct conversation with maintainer to establish visual language first; then shared UI library, tokens, gallery and actual renderer using agreed services. No final aesthetic approval assumed.
- 03 Development: [#9 handoff](https://github.com/danilo-aversa/praxis/issues/9#issuecomment-7381248515). Real storage lifecycle, SQLite, Janitor, recovery, relocation and typed contracts; coordinate CI with QA. Use fresh main.
- 04 QA: [#5 handoff](https://github.com/danilo-aversa/praxis/issues/5#issuecomment-7381249383). Test current product independently on both OSes; compliance gate, visual/accessibility harness; qualify #9 when implemented. No final screenshot baselines before design agreement.
- 01 Direction: review and integrate next compatible PRs, check actual main CI and independent QA, manage dependency order. Provide a concise per-role completed/next recap every assignment turn.

## Product Design
All PD-01–15 accepted by maintainer 2026-12-03: [canonical index](../core/product-design.md), [integration and delivery](../architecture/system-integration.md), [performance](../architecture/performance.md). Design gate satisfied; proceed with actual Foundation integration, then #2 Offline Learning. No more general design chapters planned. Resolve concrete schemas, balancing and qualification as part of implementation. Hidden achievements do not gate Full Completion. Official educational content license pending before publishing corpus; not a blocker for development fixtures. No new specialist assignment or merge in this decision turn.

## Completion gates
Production storage/Janitor and relocation, shared UI and blocking compliance/visual tests, actual integrated Windows/Linux QA, packaged launch remain outstanding. No public release, paid hosting, Supabase or public MCP relay in this milestone. Official content license and implementation qualification remain unresolved; PD-15 initial targets accepted, benchmarks pending; Technical Atlas aesthetic direction accepted per UI checkpoint, integrated qualification pending.
