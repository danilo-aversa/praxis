# 01 — Project Direction

Updated: 2026-12-03. Status: Foundation cycle 2; initial scaffold and independent fixture suite integrated.
Milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Parallel gate: [Product Design #10](https://github.com/danilo-aversa/praxis/issues/10). Offline learning #2 and later features blocked until both are complete.

## Integrated baseline
- [PR #7](https://github.com/danilo-aversa/praxis/pull/7) merged: initial Electron/React scaffold, pinned experimental toolchain, typed IPC, directory configuration and restart/FTS5 smoke. Branch CI [47124305462](https://github.com/danilo-aversa/praxis/actions/runs/47124305462) succeeded on Windows/Linux (frozen install, typecheck, unit, build, smoke).
- [PR #8](https://github.com/danilo-aversa/praxis/pull/8) merged: independent storage fixture/oracle, 5 local Linux self-tests passed on Node 22.16.0 before merge; not real product QA.
- Integrated code base `e52a21a8271577fb87422b7ec3b7cd7ff517bd3bbff272e6d6043ec3630b9d77`; [main CI 47125134802](https://github.com/danilo-aversa/praxis/actions/runs/47125134802) pending at first observation. Integrated acceptance not established.
- [UI PR #6](https://github.com/danilo-aversa/praxis/pull/6) open; functional planning useful, aesthetic decisions provisional pending maintainer discussion.

## Current assignments
- 02 UI/UX: [#4 handoff](https://github.com/danilo-aversa/praxis/issues/4#issuecomment-7381247589). Direct conversation with maintainer to establish visual language first; then shared UI library, tokens, gallery and actual renderer using agreed services. No final aesthetic approval assumed.
- 03 Development: [#9 handoff](https://github.com/danilo-aversa/praxis/issues/9#issuecomment-7381248515). Real storage lifecycle, SQLite, Janitor, recovery, relocation and typed contracts; coordinate CI with QA. Use fresh main.
- 04 QA: [#5 handoff](https://github.com/danilo-aversa/praxis/issues/5#issuecomment-7381249383). Test current product independently on both OSes; compliance gate, visual/accessibility harness; qualify #9 when implemented. No final screenshot baselines before design agreement.
- 01 Direction: review and integrate next compatible PRs, check actual main CI and independent QA, manage dependency order. Provide a concise per-role completed/next recap every assignment turn.

## Product Design
Direction and maintainer will define the complete product behavior and subsystems before feature implementation. [Design index](../core/product-design.md), [PD-01](../features/product-model.md) and [PD-02](../features/knowledge-base.md) accepted by maintainer; [PD-03](../features/course-format.md) also accepted; [PD-04](../features/reader.md) accepted: technical task-based lessons, automatic completion and professional gamification; Direction default excludes hidden achievements from Full Completion, subject to maintainer correction. [PD-05](../features/assessment.md) accepted; [PD-06](../features/progression.md) accepted (numeric balancing provisional); [PD-07](../features/explorer.md) accepted, including Explorer name; [PD-08](../features/laboratory.md) accepted; [PD-09](../features/workspace.md) accepted; [PD-10](../features/ai-integration.md) accepted; [PD-11](../features/library.md) accepted; [PD-12](../features/application-shell.md) accepted; [PD-13](../features/application-management.md) accepted; [PD-14 integrated blueprint draft](../architecture/system-integration.md) under final maintainer review: contracts, identity/state, E2E acceptance, proposed delivery slices and open qualification ledger. No merge or integrated qualification in this turn. Specialist Foundation mandates stay in force; 02 discusses aesthetics directly with maintainer, following the accepted product identity/motivation principles in PD-01. Focused specialist design input as needed; no extra role.

## Completion gates
Production storage/Janitor and relocation, shared UI and blocking compliance/visual tests, actual integrated Windows/Linux QA, packaged launch remain outstanding. No public release, paid hosting, Supabase or public MCP relay in this milestone. Official content license and implementation qualification remain unresolved; Technical Atlas aesthetic direction accepted per UI checkpoint, integrated qualification pending.
