# 02 — UI/UX

Updated: 2026-12-03. Status: Foundation cycle 3 renderer mandate delivered, original PR #6 consolidated; integrated acceptance pending.
Milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Owned task: [UI #4](https://github.com/danilo-aversa/praxis/issues/4). [Mandate](https://github.com/danilo-aversa/praxis/issues/4#issuecomment-7387057062).

[PR #6](https://github.com/danilo-aversa/praxis/pull/6), branch `ui/foundation-baseline`, head `46d719e2` (tested code `baf58656`, subsequent docs-only change). Fast-forwarded to consolidated candidate; dependent draft #13 closed unmerged as superseded. Pinned Development #14 `b5478b5e`, main baseline `763e236d`. Direction integrates, no independent main merge.

Approved Technical Atlas, shared library/Studio, five families, local fonts, durable appearance/text scale/Resource Saver, actual storage/recovery/setup/usage/maintenance/backup/relocation, supported cancellation. PD-15: lazy Settings route, bounded serialized foreground status reads, compact cleanup totals, no initial renderer storage scan or perpetual idle animation. Layout/motion/stress/flow audits and offline Visual Critic; local model protocol fixtures only, no real inference qualification. Current UI spec reconciled.

[Validation 47182471385](https://github.com/danilo-aversa/praxis/actions/runs/47182471385) SUCCESS Windows/Linux at validation-only `e320d048` (tested code + exact QA scripts + temporary workflow). Per OS: typecheck/build, 26/26 unit tests, zero AST findings, 102 paired actual captures, zero layout findings, motion, 14/14 flows, independent lifecycle and critic protocol PASS. Native picker response only isolated test seam.

PD-15 hosted unpackaged Windows/Linux p95 ms: usable Home 375.7/294.4 (20), cached navigation 44.6/35.8 (96), input 7.6/7.3 (20), concurrent scan dispatch input 9.3/12.0 (20). Normalized idle CPU 0.0193%/0.0416% over ~60s. Linux PSS p50 316.9 MiB/p95 380.7 MiB exceeds 300 MiB idle objective; raised with #9/#5. Windows private resident footprint unavailable. No reference hardware or package qualification.

Next: Direction integrates #14, #6 and #11 in compatible order; QA reruns exact integrated source and packaged acceptance, includes critic preparation in existing workflow, reviews baselines (never auto-approve). Development investigates idle footprint. Independent native picker visual/accessibility testing, physical low-end/battery, actual optional vision model and approved baselines remain unqualified. No Foundation sign-off or #2 implementation yet.
