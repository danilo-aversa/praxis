# 04 — Testing & QA

Updated: 2026-12-03. Status: independent fixture suite prepared; product QA pending.
Milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1). Active task: [QA #5](https://github.com/danilo-aversa/praxis/issues/5).

## Current handoff
- [PR #8](https://github.com/danilo-aversa/praxis/pull/8), branch `qa/foundation-fixtures` (base `db1bf841`, candidate `34d3c9b4`), unmerged: disposable filesystem scenarios, independent SHA-256 snapshots, preservation/removal assertions and fixture self-tests in `tests/qa/`; testing instructions in its README.
- Actual local copied-source test: Linux x86_64, Node 22.16.0, `node --test storage-fixture.test.mjs`: 5 passed, 0 failed, 0 skipped. Source commits `ee97ccd4` and `488f8d51`. Direct checkout unavailable (container DNS); no Actions or selected-toolchain result.
- Product acceptance is NOT passed. Initial baseline has no executable application. Windows junction behavior, actual storage/Janitor, SQLite, desktop and packaging remain untested.

## Dependencies / next action
CHAT 03: publish production storage/Janitor interfaces, real ownership/lease registration, isolated app root, desktop readiness and CI invocation in #5. CHAT 02: coordinate renderer scenarios through #4. Direction integrates PR #8 in dependency order.
Wire the real product acceptance tests when scaffold/contracts are available; execute Windows/Linux hosted matrix and link actual runs in #5. No unrelated changes to application or CI configuration.
