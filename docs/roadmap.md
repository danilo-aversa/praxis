---
id: ROADMAP
title: Development roadmap
type: roadmap
status: accepted
---

# Roadmap

Milestones express product outcomes, not schedules. The implementation backlog lives in GitHub Issues.

| Milestone | Outcome |
| --- | --- |
| Foundation (accepted, #1) | Implement accepted toolchain, runnable scaffold, configurable Storage Manager, Janitor, shared React UI library and visual/reuse checks in CI; qualify on Windows/Linux |
| Product design | Complete: PD-01–15 accepted, [#10](https://github.com/danilo-aversa/praxis/issues/10) |
| A — Offline Learning (#2, accepted) | Import a valid two-lesson native course, render text/code/diagram/quiz, complete Core Tasks and Final Assessment automatically, persist attempts/evidence and anchors offline |
| B — Content & Knowledge ([#25](https://github.com/danilo-aversa/praxis/issues/25), accepted) | Native authoring/revisions, personal Knowledge Base, library/search, export; optional official catalog deferred |
| C — Progression & Review ([#32](https://github.com/danilo-aversa/praxis/issues/32), accepted) | XP, skills/classes, evidence, achievements, review and learning paths |
| D — Interactive Learning ([#39](https://github.com/danilo-aversa/praxis/issues/39), active) | Native Explorer registry, interactive models, authoring and scenario evaluation |
| E — Executable Laboratory | Qualified restricted runtime adapters, real exercises and evaluation |
| F — Workspace & Git | Standard projects, real terminal and Git, guided project assessments; optional GitHub |
| G — AI Integration | Shared MCP authoring/tutoring and portable file fallback; may begin after B contracts, parallel to later slices |

The software license and infrastructure decisions are recorded in [decision records](decisions/README.md). The implementation backlog remains in Issues.

Product Design, Foundation, Offline Learning, Content & Knowledge and Progression & Review are accepted. Iteration D is active; see Direction checkpoint and linked issues. PD-15 reference-device qualification remains open in #18. See [Product design](core/product-design.md).

## First acceptance milestone

A fresh installation can import/open a valid two-lesson course without credentials or network access. The learner can read text, code and a simple diagram, complete meaningful Core Tasks, fail/retry/pass the mandatory Final Assessment, complete an optional Advanced Task to prove Full Completion, and restart without losing anchors, attempts, task results and evidence. Invalid course content is rejected without damaging the library. Automated unit and desktop smoke tests exercise these paths.

Defer advanced Explorer, full skill/class progression projections, AI, cloud accounts, marketplace and full IDE until their slices. Do not defer automatic instructional lesson completion. See [PD-14](architecture/system-integration.md) for accepted integrated delivery model and [PD-15](architecture/performance.md) for binding performance requirement and accepted initial qualification budgets. Each phase delivers a usable tested vertical slice; no dates or public release commitment. Product Design #10, Foundation #1 and Offline Learning #2 are accepted; B #25 and C #32 are accepted; proceed with D #39.
