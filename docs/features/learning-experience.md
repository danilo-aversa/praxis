---
id: FEAT-LEARNING
title: Learning experience
type: feature
status: draft
tags: [reader, tutoring, practice, progression]
related_to: [FEAT-COURSE-FORMAT]
---

# Learning experience

## Reader and library

Courses form an ordered curriculum of modules and lessons. The reader prioritizes clear, concise explanations, diagrams, accessible interactive blocks and search. Tutor output that teaches durable concepts should become structured lesson content, not remain trapped in a chat. Existing lessons can receive explicit, versioned additions or corrections. The maintainer requires recurring task-based instructional lessons: mandatory core tasks and final examination, optional advanced tasks/full completion and hidden achievements, with automatic completion rather than manual marking. See [PD-04 Reader](reader.md) for accepted functional rules and remaining implementation details. See [PD-11 Library](library.md) for the accepted resource management, search and interoperability design. See [PD-12 Application shell and UX](application-shell.md) for the accepted navigation and cross-feature interaction model. See [PD-13 Application management](application-management.md) for accepted lifecycle behavior and [PD-14 Integration](../architecture/system-integration.md) for accepted integrated acceptance and release slices. See [PD-15 Performance](../architecture/performance.md) for the cross-cutting speed and resource-efficiency requirement.

## Tutor and practice

The AI can propose a curriculum, explain a concept, generate validated blocks, offer graduated hints and suggest review. It should guide rather than simply solve exercises. The educational IDE and terminal expose execution, errors, tests and relevant conceptual explanations. Git is learned through progressively introduced real workflows; publishing to GitHub is optional. See [PD-10 AI integration and MCP](ai-integration.md) for the accepted assistant, authoring and tool-contract design.

## Interactive exploration, laboratories and workspaces

Use complementary modes: Explorer for declarative interactive concept models; Laboratory for explicit, restricted code exercises; Workspace for trusted real projects, terminal and Git. The Runtime Manager supports pinned versions of external or managed tools and respects configurable storage and lifecycle policies. See [ADR-006](../decisions/ADR-006-educational-runtimes.md). No imported or AI-generated content executes automatically. See [PD-07 Explorer](explorer.md) for the accepted interactive-model design. See [PD-08 Laboratory](laboratory.md) for the accepted executable learning activities model. See [PD-09 Workspace and Git](workspace.md) for the accepted native project and source-control model.

See [PD-05 Assessment and mastery](assessment.md) for the accepted assessment model.

## Progression

Track individual skills (languages, tools and concepts) and professional classes (e.g. Developer, Architect, Tester). XP and mastery are distinct: mastery is estimated from quiz attempts, executable tests and independent problem-solving, including the extent of assistance. Reading alone does not establish mastery. Show evidence and uncertainty rather than inventing precise competence scores. See [PD-06 Progression](progression.md) for the accepted model of XP, levels, professional classes and achievements.

## Official knowledge and community progression

The curated Praxis Knowledge Base provides versioned glossary definitions, standardized questions and skill/class identifiers. Official content remains distinct from AI-generated explanations and personal annotations, and is usable offline after distribution. Personal progression is separate from future ranked progression based on comparable official assessments and server-authoritative scoring. Community participation is optional. See [ADR-005](../decisions/ADR-005-local-first-cloud-optional-persistence.md) for data ownership and distribution policy.

## First slice

Offline Reader with semantic text/code/diagram/quiz, meaningful Core Tasks and deterministic Final Assessment, automatic Completed and Full Completion, persisted attempts/task results/evidence and navigation anchors. No AI, full skill/class progression, terminal or Git dependency is required to prove the core model (PD-14).

## Iteration C implementation

Iteration C local learning paths are optional ordered references to exact installed course/lesson revisions or personal concepts. Prerequisite references validate acyclic graphs but never lock browsing; missing targets explicit, optional steps may be skipped, actual lesson/course progress determines completion, concepts remain study suggestions. Goal and order editable with version conflict protection.
