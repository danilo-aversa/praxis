# 04 — Testing & QA

Updated: 2026-12-03. Status: not started; role launch pending.
Active milestone: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1).
Mandate: [Testing & QA](../core/workflow.md#04--testing--qa). Read [storage acceptance tests](../features/storage-management.md#foundation-acceptance-tests), [ADR-004](../decisions/ADR-004-hosted-ci.md) and [ADR-008](../decisions/ADR-008-distribution-and-updates.md).

Initial scope: prepare independent Windows/Linux acceptance coverage for actual app launch, custom directories, restart/relocation, Janitor ownership/limits/interruption, SQLite integrity and packaged behavior. Prepare fixtures/test design before scaffold; implement automated tests and run them when executable environment exists. Coordinate shared test/CI configuration with Development and visual tests with UI/UX.

Dependencies: scaffold, test harness and typed interfaces for real execution. No branch/PR, tests executed or results yet.

Next: turn acceptance criteria into focused test implementation; record tested commit, platform and actual CI evidence. Raise reproducible defects in Issues/PRs and verify integrated candidate.
