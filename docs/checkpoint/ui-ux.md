# 02 — UI/UX

Updated: 2026-12-03. Status: library/renderer, Component Studio, layout and motion audit; focused Electron QA PASS.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Owned task: [UI #4](https://github.com/danilo-aversa/praxis/issues/4). Mandatory [shared library](../core/design-system.md).

[PR #6](https://github.com/danilo-aversa/praxis/pull/6), branch `ui/foundation-baseline`, candidate `ab4afa40`, open/not merged. Accepted Technical Atlas: B+C, compact vertical Activity Bar, contextual horizontal navigation, five themes (Spectrum default), squared forms, rich purposeful motion, Space Grotesk/IBM Plex Sans/JetBrains Mono, Grid/Dot Matrix/Circuit. System mode provisional.

Real setup/home/path settings, session theme switching, unboxed sections, aligned grid and progressive path disclosure. Shared primitives and separate development-only Component Studio use production controls; Layout Auditor 2 measures density, cross-container overlap, clipping, alignment and excess spacing. Motion cycle adds moving selection indicator, actual route entrance, stable busy spinner slot, immediate modal/disclosure actions and runtime reduced motion.

[Validation run 47158159054](https://github.com/danilo-aversa/praxis/actions/runs/47158159054) SUCCESS Windows/Linux at validation-only `384747b7` (candidate + test workflow). Per OS: typecheck/build, 10/10 theme tests, 24 actual production + 37 Studio captures (122 total), 0 layout findings, defect fixtures and interactions PASS, catalog excluded. Motion audit PASS: intermediate indicator positions, rapid reversals, stable shell/busy geometry, focus, five modal open/cancel cycles, disclosure interruption and reduced motion. Windows 38 route frames median 15.6ms; Linux 37 median 16.7ms; diagnostic only. Artifacts include motion report and captures. No baseline approval or unattended multimodal reviewer.

Next: Direction integrates #6/#11/#12; QA #5 integrates audit/studio/motion into existing harness (no duplicate workflow). Development #9 to bundle licensed pinned offline font dependencies and durable preference contract. Extended storage lifecycle UI, additional stress/UX flow checks and independent visual/accessibility QA pending. Shared Linux fixture discovery in full Foundation CI remains separate; no full Foundation qualification.
