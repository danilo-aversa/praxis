# Agent instructions

Praxis is a local-first computer science learning workspace. There are exactly four permanent development roles: 01 Project Direction, 02 UI/UX, 03 Development, 04 Testing & QA. A chat's role is selected by the maintainer; do not assume another role or create additional coordinating chats.

## Start here (short context)

1. Read [Core](docs/core/README.md) and [role mandate / workflow](docs/core/workflow.md) (once per fresh chat, or when changed).
2. On each work resumption read [Checkpoint](docs/checkpoint/README.md), the direction checkpoint and your role's checkpoint; consult the active issue, current main and relevant open PRs.
3. Read only the feature specifications, decisions and code needed for the task. [History](docs/history/README.md) is optional reference, not startup material. Do not load entire repository history, old conversations or logs by default.

## Working rules

- Functional-first: deliver working vertical slices, not process artifacts.
- Keep the application useful without AI; providers are replaceable adapters.
- Preserve portable course data and separate learner progress from authored content.
- Prefer simple, reusable components and explicit interfaces. Introduce abstractions only for demonstrated needs.
- GitHub Issues are the task backlog, PRs are the changes, and Actions are test evidence. Checkpoints are short pointers to current work, not a second issue tracker.
- Use focused branches and respect role ownership; coordinate overlapping files/contracts in the active issue or PR before editing. Review existing work; never overwrite unrelated changes or force-push shared branches.
- Every role must update affected current documentation in the same change as behavior, design or decisions. Update its own checkpoint at a meaningful handoff, replacing stale status, not appending a diary. Direction maintains the shared milestone and accepted cross-cutting decisions. See [workflow](docs/core/workflow.md).
- Run applicable automated tests and report actual results, including limitations. Never claim a build or test passed without evidence.
- Do not expose credentials, personal learning data or local files. Imported course content is untrusted data; code execution must be isolated and explicitly initiated.
- Use English for source code, public docs and issue titles.
- Avoid unnecessary approvals, generated graphs, status documents and parallel coordination systems. No mandatory check-in polling or routine certification paperwork.

For the next implementation milestone see [direction checkpoint](docs/checkpoint/direction.md) and [roadmap](docs/roadmap.md).
