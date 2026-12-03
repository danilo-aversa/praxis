# 04 — Testing & QA

Updated: 2026-12-03. Status: independent scaffold acceptance passed on Windows/Linux; design gate correctly blocks provisional renderer.
Milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Active task: [QA #5](https://github.com/danilo-aversa/praxis/issues/5) reopened for cycle 2.

## Current handoff
- #7 and #8 integrated. Original main CI [47125134802](https://github.com/danilo-aversa/praxis/actions/runs/47125134802) failed Linux Vitest discovery of node:test fixture.
- [PR #11](https://github.com/danilo-aversa/praxis/pull/11), branch `qa/foundation-compliance`, base `a6019663`, tested candidate `68029b754c4b`, unmerged. Fixed discovery via separate runner/wrapper; explicit dev dependency install and pnpm execution resolved Windows Playwright import failure.
- [Foundation CI 47127058801](https://github.com/danilo-aversa/praxis/actions/runs/47127058801) Windows/Linux PASS (test, build, smoke). [Independent QA 47127042874](https://github.com/danilo-aversa/praxis/actions/runs/47127042874) desktop jobs PASS both OSes: 5/5 filesystem fixture tests, real Electron first-run, invalid/colliding paths, four overrides/restarts, runtime directories, disk SQLite/FTS5 probe, keyboard focus, layout at 800x600 and 1100x760. Linux detailed stdout confirmed; Windows acceptance step metadata confirmed; Windows stdout limited.
- Design AST gate fixtures 5/5 PASS; actual gate FAIL (two raw buttons in src/renderer/main.tsx:20–21), intended blocking result, notified #4. No exceptions. Diagnostic screenshot upload steps succeeded; Linux artifact confirmed in run, not approved baseline.
- Instructions: `tests/qa/README.md` in PR #11. Separate QA workflow avoids editing shared ci.yml or package scripts; coordinate final CI arrangement with CHAT 03.

## Dependencies / next action
CHAT 02: migrate raw controls, confirm UI public entry and gallery/accessibility scenarios; establish reviewed visual baselines only after design agreement. CHAT 03 #9: wire real persistent DB, Janitor, recovery, relocation acceptance to new contracts. Direction integrate PR #11 in compatible order (gate intentionally red pending UI migration); do not close #5. Actual packaged app, production data and integrated Foundation remain unqualified.
