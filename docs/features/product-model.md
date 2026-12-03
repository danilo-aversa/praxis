---
id: PD-01
title: Product model and learning journey
status: accepted
---

# PD-01 — Product model and learning journey

Accepted by the maintainer, 2026-12-03. This approves the product-model principles, not feature implementation before the complete blueprint is accepted. Existing accepted infrastructure ADRs remain authoritative.

## Product identity

Praxis is a permanent personal computer-science learning environment, not merely a course player or AI conversation archive. Understand, Experiment, Build are complementary learning activities, not prescribed navigation tabs or compulsory linear steps. Users may enter from a concept, course, practice activity, project or learning goal.

## Product identity and motivation — maintainer direction

Gamification is a central functional learning and memory aid, not a fictional setting or cosmetic overlay. Praxis is a credible professional/scientific computing study environment. Use technical, scientific and institutional language; a restrained futuristic/science-fiction undertone is permitted but optional. Avoid fantasy vocabulary (quests, bosses, guilds, spells), characters/avatars as mandatory narrative devices, story campaigns, fictional roleplay and excessive game-like ornament or reward interruptions. Class, Skill, Level, XP, Achievement, medals and a personal profile are appropriate; classes represent professional roles, not fantasy characters. Keep navigation, reading and assessment clear and purposeful. Motivation should reinforce retrieval, practice, mastery, repetition and feedback, not repetitive clicks, arbitrary time spent or competitive pressure. Reward mechanics never replace evidence-based mastery. Aesthetic choices are owned by CHAT 02 in direct consultation with the maintainer; these product constraints are binding, not a prescribed color palette or final theme.

## Domain vocabulary

| Entity | Meaning |
| --- | --- |
| Concept | Stable identifiable unit of knowledge; e.g. generic type parameters. |
| Topic | Thematic grouping of concepts; not itself an assessment or competence. |
| Skill | Demonstrable capability using knowledge and practice; e.g. TypeScript programming. |
| Class | Professional role profile aggregating relevant skills; not an exclusive character class. |
| Course | Versioned structured authored learning resource. |
| Module | Ordered grouping within a course. |
| Lesson | Ordered semantic content and learning objectives within a course. |
| Learning Path | Optional plan spanning courses, individual study and practice activities toward a goal; not a duplicate course container. |
| Exercise | Bounded learning task with an objective and verification method where applicable. |
| Laboratory | Controlled practice environment/scenario that may contain exercises; distinct from an individual exercise or trusted project. |
| Project | User-owned real development activity and files in Workspace. |
| Task | Authored lesson objective/activity with a verifiable completion rule; core, advanced or hidden. See PD-04. |
| Final Assessment | Lesson-level concluding assessment required for automatic completion. |
| Achievement | Recognition derived from qualifying recorded events; separate from tasks and mastery. |
| Evidence | Recorded result relevant to a learning objective or demonstrated skill, with provenance, conditions and revision context. |

A course contains modules and lessons; lessons may reference multiple concepts and learning objectives. Concepts can be reused across courses, and may be relevant to multiple skills. Skills can contribute to multiple classes. A class is not a prerequisite for studying a subject; users may grow in several classes simultaneously. A learning path references existing resources, not copies of their contents. An exercise may be linked from a lesson, used independently, or run within a laboratory where appropriate. A project may yield evidence only through an explicit relevant assessment; presence of files or Git commits is not proof of mastery.

Concepts, topics, skills and classes may have official curated identities and distinct personal/user-defined records; reconciliation, taxonomy, prerequisite semantics and versioning are PD-02/06 decisions. Do not equate topic membership, concept exposure or course completion with skill mastery. Learning path, class aggregation, lesson format and lab definitions remain subject to later subsystem design.

## Learner model

One local learner profile by default; no login for core study. User may choose goals (e.g. learn a technology, understand a concept, improve a skill, prepare for a project or explore a professional role), or simply browse. Do not require a self-assessed level, class selection or AI connection at onboarding. Optional accounts and ranked activity are separate from personal learning and require later explicit opt-in design.

Separate authored content from learner records. Completion/read position, assessment attempts, evidence, XP/engagement and estimated mastery are distinct. Course completion never automatically establishes mastery. Reuse shared concept/skill links across courses without overwriting historical attempts or duplicating evidence. Record assistance and assessment context when available, avoid pretending uncertain estimates are precise.

## Learning loop

1. Choose a goal or resource; browse/search/import official, personal or external learning material.
2. Study a structured lesson or look up a concept; persist resume position and notes separately.
3. Explore a model, answer a question, attempt an exercise/lab or apply knowledge in a project. No mandatory transition between every mode.
4. Save actual attempts and evidence, distinguish completion from demonstrated performance; provide feedback and show relevant progress.
5. Offer next steps/review, not an AI-dependent requirement. Resume after restart.

Example: a TypeScript course teaches generic types, with a declarative Explorer and an optional lab implementing a generic function. Passing a relevant deterministic assessment yields evidence for TypeScript competence; that skill may contribute to Developer and other classes. Reading the same concept in another course does not itself produce a new demonstration of mastery. Assessment and XP rules are deferred to PD-05/06.

Core browsing, study, portable import, deterministic assessment and local records work offline when required material is present. AI may propose or adapt content or offer tutoring, but only through validated native artifacts and authorized operations per ADR-007. Missing providers, runtime or network must be explicit, not disguised as successful activity. Never auto-execute imported code. Laboratory versus trusted Workspace follows ADR-006. Shared official knowledge and private learning records follow ADR-005.

## Initial review scenarios

- A beginner studies without account, class choice or AI; resume and local records survive restart.
- An experienced learner skips courses and attempts suitable independent practice; evidence follows the same assessment rules as course-linked practice.
- Two courses reference the same concept, but their lesson completion remains independent; one assessment event is not counted twice merely due to multiple references.
- One skill may contribute to several classes without requiring exclusive selection or multiplying the underlying evidence.
- A lesson is revised or removed: old attempt history remains meaningful through stable IDs/revisions; the exact migration policy is PD-03.
- AI is unavailable or a runtime missing: reading and existing records remain available; dependent activity reports its actual limitation.

## Accepted decisions and deferred detail

The maintainer accepted the three pillars, non-exclusive professional classes, both technology-specific and transversal skills, optional customizable learning paths (including user-authored plans), goal-driven study without compulsory onboarding assessment or class selection, and gamification integrated without replacing demonstrated mastery. The maintainer subsequently required task-based lesson design and automatic completion (PD-04); the exact progression and reward mechanics, level thresholds, taxonomy, schemas, navigation, scoring and progression rules remain for PD-02 through PD-14. No implementation authorized by this chapter alone.
