---
id: ROADMAP
title: Development roadmap
type: roadmap
status: draft
---

# Roadmap

Milestones express product outcomes, not schedules. The implementation backlog lives in GitHub Issues.

| Milestone | Outcome |
| --- | --- |
| Foundation | Implement accepted toolchain, runnable scaffold, configurable Storage Manager, Janitor, shared React UI library and visual/reuse checks in CI; qualify on Windows/Linux |
| Product design (parallel to Foundation) | Complete and review the integrated subsystem blueprint with the maintainer before starting feature implementation ([#10](https://github.com/danilo-aversa/praxis/issues/10)) |
| A — Offline Learning (#2) | Import a valid two-lesson native course, render text/code/diagram/quiz, complete Core Tasks and Final Assessment automatically, persist attempts/evidence and anchors offline |
| B — Content & Knowledge | Native authoring/revisions, Knowledge Base, library/search, export and permitted catalog snapshots |
| C — Progression & Review | XP, skills/classes, mastery, achievements, review and learning paths |
| D — Interactive Learning | Reusable native Explorer models and expanded semantic registry |
| E — Executable Laboratory | Qualified restricted runtime adapters, real exercises and evaluation |
| F — Workspace & Git | Standard projects, real terminal and Git, guided project assessments; optional GitHub |
| G — AI Integration | Shared MCP authoring/tutoring and portable file fallback; may begin after B contracts, parallel to later slices |

The software license and infrastructure decisions are recorded in [decision records](decisions/README.md). The implementation backlog remains in Issues.

Foundation and Product Design are parallel prerequisites to the offline learning slice and all later product implementation. See [Product design](core/product-design.md).

## First acceptance milestone

A fresh installation can import/open a valid two-lesson course without credentials or network access. The learner can read text, code and a simple diagram, complete meaningful Core Tasks, fail/retry/pass the mandatory Final Assessment, complete an optional Advanced Task to prove Full Completion, and restart without losing anchors, attempts, task results and evidence. Invalid course content is rejected without damaging the library. Automated unit and desktop smoke tests exercise these paths.

Defer advanced Explorer, full skill/class progression projections, AI, cloud accounts, marketplace and full IDE until their slices. Do not defer automatic instructional lesson completion. See [PD-14](architecture/system-integration.md) for accepted integrated delivery model and [PD-15](architecture/performance.md) for binding performance requirement and proposed qualification budgets. Each phase delivers a usable tested vertical slice; no dates or public release commitment. Product Design #10 stays open pending PD-15.
