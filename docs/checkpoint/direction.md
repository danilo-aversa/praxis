# 01 — Project Direction

Updated: 2026-12-03. Status: Foundation cycle 3 — integrated storage, final UI wiring, responsive services and package/QA qualification.
Milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). [Product Design #10](https://github.com/danilo-aversa/praxis/issues/10) closed/completed; [PD-01–15](../core/product-design.md) accepted. #2 Offline Learning waits only on Foundation.

## Integrated baseline
- #7 desktop scaffold and #8 independent fixture suite previously merged. Initial main Linux fixture discovery failure is addressed by #12's Vitest configuration.
- [Development PR #12](https://github.com/danilo-aversa/praxis/pull/12) merged into main, merge commit `9614280df7b3e3ab1f81a7a9eb1ae0c1487853dde31e5a9194395f2da62dda32`. Candidate `0a3c9671` [CI 47127854740](https://github.com/danilo-aversa/praxis/actions/runs/47127854740) PASS Windows/Linux. Storage/SQLite/Janitor/relocation services and typed API integrated; no integrated main CI run available at first inspection.
- [UI PR #6](https://github.com/danilo-aversa/praxis/pull/6) open, head `64e436ab`; [focused validation 47164894368](https://github.com/danilo-aversa/praxis/actions/runs/47164894368) passed both OSes on validation-only candidate, but [Foundation CI 47164864187](https://github.com/danilo-aversa/praxis/actions/runs/47164864187) failed Linux pnpm test. Requires refresh and real service wiring.
- [QA PR #11](https://github.com/danilo-aversa/praxis/pull/11) open, head `68029b75`; [CI 47127058801](https://github.com/danilo-aversa/praxis/actions/runs/47127058801) passed both OSes, [QA 47127059196](https://github.com/danilo-aversa/praxis/actions/runs/47127059196) desktop passed, design-system gate failed against previous raw controls. Requires updated combined candidate.

## Current assignments — cycle 3
- 02 UI/UX: [#4 mandate](https://github.com/danilo-aversa/praxis/issues/4#issuecomment-7387057062). Refresh #6 from main; finish real storage/recovery, durable appearance, Technical Atlas and PD-15 renderer performance; coordinate #9/#5; updated PR.
- 03 Development: [#9 mandate](https://github.com/danilo-aversa/praxis/issues/9#issuecomment-7387058047). New focused follow-up branch from current main; publish typed preferences/contracts, local fonts coordination, responsive storage/background work, actual Windows NSIS/Linux AppImage packaging, CI evidence; new PR.
- 04 QA: [#5 mandate](https://github.com/danilo-aversa/praxis/issues/5#issuecomment-7387058922). Refresh #11, integrate audit/studio/motion/stress in existing harness, actual independent storage/UI/package checks and PD-15 baseline. Use identified combined validation candidate as needed, no duplicated production changes.
- 01 Direction: review and integrate compatible candidates after evidence, resolve contract overlap, verify exact integrated revision and package acceptance. Next role recap and #2 assignment only after #1 completion. No separate role or asynchronous chat activation.

## Completion gates
Real UI wiring, durable preferences/fonts, responsive storage, actual integrated Windows/Linux QA and blocking design/visual checks, initial PD-15 measurements, packaged launch outstanding. No claim of low-end hardware certification from CI. No public release, paid hosting, Supabase or public MCP relay. Official educational content license pending before publishing corpus; not a blocker for development fixtures. [Integrated delivery](../architecture/system-integration.md); [performance](../architecture/performance.md). Keep #4/#5/#9 open until integrated acceptance.
