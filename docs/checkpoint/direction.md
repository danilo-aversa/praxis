# 01 — Project Direction

Updated: 2026-12-03. Status: initial coordination established; no software scaffold yet.
Reference baseline before coordination changes: `6a537032f50bdb1aae8f23a76f0241bec71a622d45234f58622d4e581e005f16`.

## Current milestone
[Issue #1 — Foundation](https://github.com/danilo-aversa/praxis/issues/1). Deliver runnable Windows/Linux app with experimental toolchain, CI, configurable storage, tested Janitor and packaged launch. [Issue #2](https://github.com/danilo-aversa/praxis/issues/2) is the next offline learning slice, not current scope. License issue #3 closed; GPL-3.0-only.

## Coordination
- Development: qualify toolchain, scaffold, establish shared interfaces and CI; implement storage/persistence/Janitor.
- UI/UX: define initial information architecture and UI baseline, then implement foundation renderer against agreed interfaces.
- QA: prepare independent acceptance tests and fixtures, wire/execute them as scaffold becomes available.
- Direction: prioritize the first runnable integrated slice, agree interface ownership and merge order; verify actual CI and integrated QA before completion.

## Open decisions / dependencies
No runnable application, workflows or passing test results yet. Experimental dependency availability remains unverified. Official content license and Explorer final name can wait. Do not provision Supabase, public MCP relay or paid signing/hosting in this milestone.

## Mandatory UI library (new requirement)
Foundation includes shared production React primitives/tokens, live component catalog, blocking reuse enforcement and visual/interaction/accessibility tests. See [design system](../core/design-system.md), UI #4 and QA #5. UI/UX owns implementation; QA independent coverage; Development CI integration. Coordinate with existing UI PR #6; do not replace its work.

## Next action
Start the three specialist roles from their checkpoints; agree initial issue scopes/paths and dependency order. Track actual tasks/PRs in GitHub, not in this file.
