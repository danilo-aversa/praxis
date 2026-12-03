# Product design — integrated subsystem blueprint

Status: PD-01–15 accepted by the maintainer on 2026-12-03. The integrated functional blueprint is complete and the design gate [#10](https://github.com/danilo-aversa/praxis/issues/10) is satisfied. Accepted ADRs remain binding. Foundation #1 must be completed before #2 and later feature implementation. Implementation details and actual qualification evolve within the approved design.

## Design order

| ID | Area | Questions to settle |
| --- | --- | --- |
| PD-01 | [Product model and learning journey](../features/product-model.md) (accepted) | Audience, learning goals, meaning of course/skill/class/project, first-run to daily use, core workflows, offline boundaries, product scope |
| PD-02 | [Knowledge and curriculum](../features/knowledge-base.md) (accepted) | Official knowledge, taxonomy, concept graph, prerequisites, provenance, translations, ownership, official vs personal knowledge, curriculum construction |
| PD-03 | [Courses and authoring](../features/course-format.md) (accepted) | Course/module/lesson entities, stable IDs, semantic block catalog and schema, authoring, validation, revisions, import/export and progress compatibility |
| PD-04 | [Reader and learning experience](../features/reader.md) (accepted) | Task-based lessons, automatic completion, final assessment, optional full completion/hidden achievements, navigation, notes, tutor and review |
| PD-05 | [Assessment and mastery](../features/assessment.md) (accepted) | Question bank, quizzes, assessments, attempts, rubrics, assistance, evidence, scoring, mastery, adaptive review |
| PD-06 | [Progression and professional classes](../features/progression.md) (accepted) | Skill model and dependencies, class aggregation, XP/levels, achievements, learning paths, optional ranked progression |
| PD-07 | [Explorer](../features/explorer.md) (accepted) | Declarative interaction, supported models, inputs/outputs, state, deterministic behavior, block/lab boundaries |
| PD-08 | [Laboratory](../features/laboratory.md) (accepted) | Exercise/lab format, execution isolation, runtime provisioning, test feedback, hints, attempts, resets and results |
| PD-09 | [Workspace and Git](../features/workspace.md) (accepted) | Projects/files/editor/terminal, trusted execution, language tooling, Git education, optional GitHub, project-to-learning evidence |
| PD-10 | [AI and MCP](../features/ai-integration.md) (accepted) | Authoring and tutoring flows, tool/resource contracts, provider boundaries, draft/review/commit, provenance, cancellation, fallback |
| PD-11 | [Library, search and interoperability](../features/library.md) (accepted) | Local library, indexing, asset lifecycle, package interoperability, shared official catalogs, backups, conflict and version handling |
| PD-12 | [Application shell and UX](../features/application-shell.md) (accepted) | Information architecture, views, navigation, global controls, design system, accessible states, user-approved aesthetic language |
| PD-13 | [Settings and lifecycle](../features/application-management.md) (accepted) | Storage/Janitor, privacy, configuration, updates, recovery, offline behavior, optional account/community boundaries |
| PD-14 | [Integration and acceptance](../architecture/system-integration.md) (accepted) | Entity/relationship map, cross-subsystem contracts, lifecycle/state models, representative end-to-end flows, failure cases, QA criteria, phased release scope | 
| PD-15 | [Performance and resource efficiency](../architecture/performance.md) (accepted; initial budgets subject to qualification) | Low-end laptop, startup, caches, memory, rendering, battery, offline readiness, regression qualification |

Order is provisional and may be refined as dependencies become clear. PD-12 aesthetic direction may proceed with CHAT 02 in parallel; the information architecture must be reconciled with product decisions. PD-13 incorporates existing ADRs and storage requirements rather than redoing them.

## Specification standard

For each substantive subsystem capture purpose and explicit non-goals; user journeys and operations; entities, relationships, invariants, ownership and revision lifecycle; states and transitions; input/output contracts and dependencies; offline/error/recovery, privacy and AI boundaries; UI behavior; testable acceptance cases and representative examples. Specify precise domain rules, not every implementation function. Mark each unresolved proposal clearly, and distinguish accepted, deferred and superseded scope. Resolve cross-subsystem contradictions before acceptance. Use existing canonical feature specs where possible, and add focused documents only where useful. Do not copy ADRs or maintain competing definitions.

## Review and sequencing

Direction leads the design discussion with the maintainer, coordinates focused UI/UX, technical and QA input where necessary, and maintains the current design checkpoint. Only four role chats. Foundation implementation and its tests remain authorized; #2 and later product feature coding wait until the integrated blueprint has been reviewed and accepted by the maintainer. Proof-of-concept investigation may inform design if needed, but is not a feature implementation commitment. After design acceptance, prioritize incremental working release slices and keep specifications aligned with changes. No requirement to build all designed functionality in one release.

All fifteen chapters are accepted. Proceed functional-first with the approved vertical slices after Foundation qualification. No further general design chapter is required. Settle remaining implementation parameters when relevant and record material changes in canonical specs; official content licensing remains a separate publication prerequisite. Existing [vision](../vision.md), [course format](../features/course-format.md), [learning experience](../features/learning-experience.md), [architecture](../architecture/overview.md) and [UI baseline](ui-ux.md) are starting inputs.
