# 02 — UI/UX

Updated: 2026-12-03. Status: initial renderer visually hardened; focused Electron audit PASS.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Owned task: [UI #4](https://github.com/danilo-aversa/praxis/issues/4). Mandatory [shared library](../core/design-system.md).

[PR #6](https://github.com/danilo-aversa/praxis/pull/6), branch `ui/foundation-baseline`, candidate `8c11f00f`, open/not merged. Accepted Technical Atlas: B+C, compact vertical Activity Bar, contextual horizontal navigation, five themes (Spectrum default), squared forms, rich purposeful motion, Space Grotesk/IBM Plex Sans/JetBrains Mono, Grid/Dot Matrix/Circuit. System mode provisional.

First library slice: centralized tokens, public React primitives, DEV-only gallery, real first-run storage IPC and configured home/path settings, session theme switching. Hardening: unboxed sections, aligned heading/content grid, focused form width, reduced duplicate copy and separators, native category-path disclosure, accessible selector names, balanced rhythm. Full resolved paths retained. Font assets not bundled; persistence and storage lifecycle still pending.

Visual-quality workflow in PR: `tests/ui/layout-audit.mjs`, standalone Electron runner, actual screenshot/JSON artifacts, defective/clean DOM fixtures, `docs/core/visual-quality.md`. [Validation run 47138546303](https://github.com/danilo-aversa/praxis/actions/runs/47138546303) at validation-only `8ec26fbb` (candidate + branch workflow): Windows/Linux typecheck/build and audit PASS, 24 captures per OS, 0 errors/0 warnings; positive and negative fixtures PASS. Reviewed actual Linux screenshots; fixed heading alignment and technical path clutter. Earlier 140/140 contrast pairs and 10/10 theme tests passed. No approved screenshot baselines or unattended multimodal reviewer.

Next: QA #5 integrates audit into existing harness (no duplicate workflow); Direction integrates #6/#11/#12, then wire real extended storage contracts, bundle licensed offline fonts, persist appearance and complete independent accessibility/visual QA. Shared Foundation CI fixture discovery issue remains coordinated separately; no full Foundation qualification.
