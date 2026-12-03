# 02 — UI/UX

Updated: 2026-12-03. Status: first library/renderer mature slice and Component Studio; focused Electron QA PASS.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Owned task: [UI #4](https://github.com/danilo-aversa/praxis/issues/4). Mandatory [shared library](../core/design-system.md).

[PR #6](https://github.com/danilo-aversa/praxis/pull/6), branch `ui/foundation-baseline`, candidate `67223407`, open/not merged. Accepted Technical Atlas: B+C, compact vertical Activity Bar, contextual horizontal navigation, five themes (Spectrum default), squared forms, rich purposeful motion, Space Grotesk/IBM Plex Sans/JetBrains Mono, Grid/Dot Matrix/Circuit. System mode provisional.

Real setup/home/path settings, session theme switching, unboxed sections, aligned grid, reduced copy and progressive path disclosure. Shared primitives now include busy Button, TextField error/hint/read-only, LoadingState, native ConfirmDialog, dark hover tints, sizing/focus tokens. Separate Component Studio entry `src/renderer/ui/catalog` uses production primitives and stress profiles, excluded from production build. Auditor 2 adds local union occupancy/density, cross-container overlap, ancestor clipping and excessive control height. Docs in PR.

[Validation run 47142115518](https://github.com/danilo-aversa/praxis/actions/runs/47142115518) SUCCESS Windows/Linux at validation-only `bf1cebbe` (candidate + test workflow). Per OS: typecheck/build, 10/10 theme tests, 24 actual production + 37 Studio captures (122 total), 0 layout errors/warnings, defect fixtures, keyboard/modal/field/busy interactions and production exclusion PASS. Reviewed representative Linux captures and refined actual layout. No screenshot baseline approval or unattended multimodal reviewer.

Next: Direction integrates #6/#11/#12; QA #5 integrates audit/studio with existing harness (no duplicate workflow). Development #9 asked to bundle licensed pinned offline font dependencies because GitHub connector rejects binary font assets, and supply durable preference contract. Wire extended storage lifecycle; next UI cycle motion/interruption/focus QA and further visual critique. Full Foundation CI shared Linux fixture discovery and independent qualification remain outstanding.
