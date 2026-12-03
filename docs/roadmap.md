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
| Offline learning slice | Import a sample course, navigate, render structured blocks, answer a quiz and persist progress |
| AI-assisted learning | Provider adapters, validated content creation and contextual tutoring |
| Coding workspace | Educational editor, explicit isolated execution, terminal and automated exercise feedback |
| Learning analytics | Evidence-based mastery, role classes, skill progression and targeted review |
| Git workflows | Local repositories, guided commits and branches, optional GitHub collaboration |
| Course ecosystem | Human authoring, export, versioning and community distribution |

The software license and infrastructure decisions are recorded in [decision records](decisions/README.md). The implementation backlog remains in Issues.

Foundation and Product Design are parallel prerequisites to the offline learning slice and all later product implementation. See [Product design](core/product-design.md).

## First acceptance milestone

A fresh installation can open a bundled course without credentials or network access. The learner can read two lessons, see code and a simple diagram, answer a question with feedback, and restart without losing progress. Invalid course content is rejected without damaging the library. Automated unit and desktop smoke tests exercise these paths.

Defer rich simulation engines, multiple providers, cloud accounts, marketplace, full IDE capabilities and complex gamification until this slice works.
