# 02 — UI/UX

Updated: 2026-12-03. Status: visual direction agreed; first library/renderer slice in PR.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Owned task: [UI #4](https://github.com/danilo-aversa/praxis/issues/4). Mandatory [shared library](../core/design-system.md).

[PR #6](https://github.com/danilo-aversa/praxis/pull/6), branch `ui/foundation-baseline`, candidate `4a1d5a2c`, open/not merged. Accepted Technical Atlas: B+C, compact vertical Activity Bar, contextual horizontal navigation, five themes (Spectrum default), squared forms, rich purposeful motion, Space Grotesk/IBM Plex Sans/JetBrains Mono, Grid/Dot Matrix/Circuit. System mode is provisional UI/UX choice. Canonical baseline updated in PR.

First library slice: centralized tokens, public React primitives, DEV-only gallery, real first-run storage IPC and configured home/path settings, session theme switching. Public entry `src/renderer/ui/index.tsx`. Font assets not yet bundled; explicit fallbacks. Persistent appearance, full storage lifecycle wiring, further primitives and visual/accessibility qualification remain pending.

Verification: 140/140 static contrast pairs passed. [CI 47131415218](https://github.com/danilo-aversa/praxis/actions/runs/47131415218) at candidate: Windows typecheck/test/build/smoke steps passed; Linux typecheck passed, test suite fails on independent node:test fixture discovery. Shared fix coordinated with QA #11 / Development #12. No integrated QA or approved screenshot baselines yet.

Next: Direction review/integration with #11/#12; use actual extended storage contracts, bundle licensed offline fonts, coordinate preference persistence, expand library and gallery and complete independent visual/interaction QA on Windows/Linux.
