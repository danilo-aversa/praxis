# 02 — UI/UX

Updated: 2026-12-03. Status: active; foundation design handoff, renderer pending scaffold.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Owned task: [UI #4](https://github.com/danilo-aversa/praxis/issues/4).
Mandate: [UI/UX](../core/workflow.md#02--uiux). Storage requirements: [storage](../features/storage-management.md).

[PR #6](https://github.com/danilo-aversa/praxis/pull/6) proposes the canonical foundation UI baseline (shell, setup/recovery, storage settings, relocation/cleanup, provisional visual tokens, accessibility and QA scenarios). Branch `ui/foundation-baseline`, base `db1bf841`, candidate `5dd3d9ef`; open, not merged. Static contrast calculations: 12/12 selected pairs meet intended thresholds (text >= 4.5:1; control boundary >= 3:1). No application/renderer tests run.

Dependencies: [Development handoff](https://github.com/danilo-aversa/praxis/issues/4#issuecomment-7380956207): `dev/foundation-scaffold`, `src/renderer/index.html`, `main.tsx`, typed `window.praxis` in `src/shared/desktop.ts`. Initial storage bridge announced, not yet committed at observation. Development owns shared types and privileged behavior. QA scenarios recorded in #4 and PR #6.

Next: read actual scaffold and typed interface when committed; implement first-run/local shell against the real bridge on a focused UI branch, test with available harness, then wire remaining storage settings as contracts land. Direction reviews PR #6 independently. No production UI or integrated runtime qualification yet.
