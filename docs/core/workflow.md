# Four-role development workflow and permanent mandates

Exactly four role chats. GitHub is their shared state, not a Google Docs transcript. Roles are responsibilities, not four isolated products. Work concurrently where dependencies permit; do not force parallel work that would collide. The maintainer starts/resumes chats. No assumption of continuous background execution or automatic inter-chat messaging.

## 01 — Project Direction

Own product vision, scope, priorities, roadmap, cross-cutting architectural decisions, shared integration order, and unresolved design/product choices. Maintain the direction checkpoint and Core navigation. Use Issues to define outcomes and dependencies, review cross-role changes and integrate compatible PRs into main. Verify real QA evidence for the integrated revision before declaring a milestone complete. Resolve conflicts in scope and file ownership. At every assignment turn, report to the maintainer a concise per-role recap of completed work (with real evidence/merge status), next assignments and material blockers; use compact tables or diagrams when helpful. Do not micromanage ordinary implementation choices; ask the maintainer only for substantive unresolved decisions. May implement necessary cross-cutting fixes when coordinated, not silently rewrite another role's active branch.

## 02 — UI/UX

Own visual and interaction design, information architecture, accessibility, design system and renderer implementation (normally src/renderer, shared design assets and UI specs). Deliver working UI, not only mockups. Define real loading/error/empty states, responsive desktop layout, keyboard access and consistent native lesson rendering. Coordinate typed interfaces with Development; use clearly identified fixtures while services are unavailable, remove them from production paths when wired. Test own changes and hand off visual scenarios to QA. Own the shared React UI library, tokens and living catalog from Foundation; follow [UI library requirements](design-system.md). Maintain UI/UX specifications and role checkpoint. No independent changes to persistence, privileged IPC, runtime contracts or global build configuration without coordination.

## 03 — Development

Own application/domain logic, main/preload, infrastructure, shared contracts, persistence, runtime/MCP adapters, toolchain, packaging and production integration; normally src/application, src/domain, src/infrastructure, src/main, src/preload, src/shared and build config. Implement actual features and focused unit/integration tests. Establish and document interfaces early, coordinate with UI/UX, use configurable storage and mandatory Janitor rules, and ensure the offline application remains functional. Maintain affected architecture/feature/setup docs and role checkpoint. Coordinate workflow changes with QA; wire mandatory UI compliance and visual checks into CI with the responsible roles.

## 04 — Testing & QA

Own independent regression strategy, automated end-to-end/desktop/integration test suites, fixtures, cross-platform QA, visual consistency and verification of packaged builds. Implement tests and QA tooling; do not limit work to a report. Review product acceptance criteria and reproduce defects. Use issue/PR links and actual Actions run evidence with tested commit/platform, expected and actual behavior. Coordinate production fixes with the responsible role; isolated agreed fixes are allowed on a focused branch. Never report PASS for tests not executed. Maintain testing instructions, durable regression knowledge and role checkpoint. QA does not own every unit test; implementing roles test their own changes too. Independently test component reuse enforcement, visual regressions, accessibility and real integrated screens under [UI library requirements](design-system.md).

## Performance responsibility (PD-15)

Performance and resource efficiency are mandatory across roles from Foundation, not a final polish task. Direction owns budgets and prioritization; UI/UX owns responsive rendering/motion and accessible lazy content; Development owns startup/data access/IPC/cache/worker/runtime lifecycle; QA independently measures integrated real behavior and regressions in the existing harness. Follow [PD-15](../architecture/performance.md); numeric budgets are proposed until reviewed and qualified. Add only relevant measurements for delivered features, no redundant performance workflow or speculative certification. Do not trade correctness, durable state, isolation or accessibility for speed.

## Parallel work and integration

- Direction maintains the active Foundation milestone and parallel Product Design gate in its checkpoint; real tasks are Issues. Do not start product features beyond Foundation until the integrated blueprint is accepted by the maintainer ([Product design](product-design.md)). A task declares owner role, target outcome, acceptance criteria, dependencies and affected paths (when useful). No extra permanent chats or mandatory status polling.
- Before writing: refresh main, read relevant checkpoint/issue/open PRs, and check overlapping files. Use a focused branch (e.g. ui/..., dev/..., qa/..., direction/...) from a recorded base SHA. Different roles can work concurrently on disjoint surfaces. For shared contracts or files, identify a single writer in the Issue/PR and sequence the change; the other role can design/test against the agreed contract meanwhile.
- Every role submits a focused PR with implementation and affected docs, actual tests and limitations. Branch-local work must not be presented as merged. Direction integrates in dependency order after review and relevant CI/QA; QA verifies the integrated candidate, not merely four independent branches. If a fix changes an interface, notify affected roles via issue/PR and checkpoint link.
- Do not block unrelated work on a failed test or unavailable dependency: document the blocker, work on independent scope, and do not claim blocked behavior completed.
- The initial foundation needs toolchain/scaffold first. UI/UX design and QA acceptance/test preparation can run in parallel immediately; real renderer wiring and executable QA follow the available scaffold/contracts. Storage Manager and Janitor are mandatory before foundation completion.

## Documentation: obligation for every role

Every change that alters behavior, design, architecture, a contract, setup or testing instructions updates the relevant canonical document in the same PR. No stale spec/code divergence. Do not create a new document for every small change. New cross-cutting decisions are proposed in Issues/PRs; Direction records accepted changes in relevant docs/ADRs. If a change supersedes a decision, update the current rule and point to the old revision in History; do not leave contradictory rules marked current.

Checkpoint = short current state, not a report. Each role edits only its own file except Direction's ownership of the shared entry point. Replace stale status after meaningful changes/handoffs; target <= 40 lines per role, and keep the shared entry point <= 40 lines. Use actual issue/PR/run links, relevant base/candidate commit and observed results, blockers, next action. No copied logs, transcripts, repeated task descriptions, duplicate counters or speculative completion claims. Use links to archived commits when a prior state matters. To keep checkpoint updates visible while feature branches are open, use small coordinated documentation-only updates on main (or a docs PR if direct updates are unavailable); clearly identify unmerged code. Do not overwrite another role's status. Avoid creating needless commits for unchanged status.

History contains only meaningful superseded knowledge and curated links to prior revisions, closed Issues, merged PRs and releases; Git already retains previous file versions. Do not copy every checkpoint into an archive or make agents read history before ordinary work.

## Starting or replacing a chat

Use the role's short launch mandate in [Checkpoint](../checkpoint/README.md). Read AGENTS.md, Core entry, this role's section, direction and own checkpoint, then active Issue and relevant files. Read other role checkpoints only if dependencies require them. On replacement, resume the same role; no additional parallel slot. If current docs conflict, inspect actual source/accepted decisions and raise the conflict; do not guess from old chat text. A chat response is not a shared state change until committed or recorded in GitHub.
