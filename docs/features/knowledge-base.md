---
id: PD-02
title: Knowledge Base and curriculum
status: accepted
---

# PD-02 — Knowledge Base and curriculum

Accepted by the maintainer, 2026-12-03. Builds on accepted PD-01 and ADR-005/007/009. The entire integrated blueprint must be accepted before feature implementation. Examples, record fields and relation names below are proposed domain semantics, not an implemented schema or a final content catalog.

## Purpose and boundaries

The Knowledge Base is a reusable reference for computing knowledge, not a second course library or the learner's competence score. The encyclopedia and glossary are two views of the same concept records: a concise definition for quick lookup and an expanded explanation for deeper study. Courses teach concepts in context; they do not have to duplicate the canonical reference or adopt its order. Topics organize browsing, skills describe demonstrable capabilities, classes aggregate skills (PD-06). Questions and assessment rules are defined in PD-05. A complete computing ontology is not a prerequisite to the first release.

## Logical records

| Record | Purpose and proposed fields |
| --- | --- |
| Concept | Stable scoped ID, revision, canonical label, aliases, concise definition, optional expanded structured explanation and examples, topic memberships, applicable technology/version context, sources, provenance, author/license, status and translations. |
| Topic | Stable ID, revision, label, description, optional parent/topic links, sources/license as appropriate. Broad disciplines and subtopics; membership is many-to-many. |
| Relation | Stable source/target references, typed semantic meaning, optional scope/version condition, rationale/source and revision. |
| Learning objective | Observable expected outcome (explain, compare, implement, diagnose, etc.), relevant concept references, optional skill references; used by lessons and assessments. Not every concept must have a dedicated objective record. |
| Personal note | Learner-owned annotation, optional concept or revision reference, timestamps and content. Not a modification of official records. |

A concept is a coherent, independently explainable idea, not each individual word or arbitrary paragraph. General concepts and technology-specific realizations can be linked; do not merge merely because their names coincide. E.g. generic programming and TypeScript generic types are related but not identical. Separate versions of a technology only when differences change the meaning; otherwise qualify examples or relations by applicable version. Skill and class definitions are linked registries, not concept synonyms. Use stable IDs independent of name, language and file path. Provisional identifiers may use an opaque namespace plus stable local identifier; do not require a central ID service for user content.

## Knowledge graph

Prefer a simple typed directed graph represented by ordinary records and relations, indexed locally in SQLite; no graph database or vector service required. Topics provide a browsable taxonomy; concepts may belong to multiple topics. Topic hierarchy must not contain parent cycles. Candidate semantic relation types:

- requires: a genuinely necessary conceptual prerequisite in the stated context. Direction A requires B means B precedes A in prerequisite ordering; reject cycles among applicable hard-prerequisite edges or flag them for review before publication.
- recommended-before: a pedagogical recommendation, not an access lock.
- specializes: a narrower realization of a general concept.
- part-of: a constituent of a broader concept or system.
- related-to: non-hierarchical association (symmetric in presentation).
- contrasts-with: useful contrast, not an assertion that concepts are mutually exclusive.

Use a small controlled vocabulary; no arbitrary AI-invented relation types. Only hard prerequisites constrain suggested ordering; association and soft recommendations may contain cycles. Prerequisites inform navigation and planning, never prevent a learner from opening content. Missing or unknown links are surfaced, not guessed. Version-dependent or contested relationships can have explicit scope. A learner can inspect the reason for recommendations. Detailed semantic graph QA should include cycle detection, references, duplicate IDs and invalid relation types.

## Ownership, contribution and identity

Three distinct layers:
1. Official: curated, reviewed, versioned published concepts/topics and shared registries; locally cached snapshot is read-only to ordinary authors/AI. Initial distribution is repo/bundled/Release packages per ADR-005, with optional later remote provider; no account or Supabase requirement.
2. Personal: user-authored concepts/topics, local amendments and notes, with their own stable namespaces. They are editable and portable when explicitly exported. User may choose preferred view, but official record stays distinguishable.
3. Imported/course-supplied: retain origin namespace, source identity/revision and license. References to official concepts resolve against local snapshots where compatible; portable material includes required explanations or referenced content snapshots where redistribution is permitted. Course remains readable if the optional official link is missing; show unresolved/stale link instead of silently relinking by title.

AI can suggest a match or generate a personal draft, including rationale/source and uncertainty, but cannot silently publish official definitions or merge ambiguous concept IDs. Support manual linking, candidate duplicates by normalized title/aliases/topic and optional semantic matching later. Do not require manual concept tagging for every paragraph; use explicit links when useful and assisted suggestions where available. Imported concepts are not automatically official. Provide an optional contribution/correction workflow through repository submissions and curator review initially. No public writing service authorized; moderation and shared service governance deferred until needed. Official content license CC BY-SA 4.0 remains a proposal pending explicit confirmation; software GPL does not automatically license educational content. Preserve third-party rights.

## Versioning, localization and offline distribution

Use one identity across language variants; translations carry their own revision and source-revision reference. Mark outdated/missing translation honestly and allow fallback to another available language, clearly labeled. Corrections normally keep the identity and increment revision; incompatible meaning changes create new ID and a documented supersedes/replaced-by relationship (migration metadata, not necessarily a pedagogical relation). Deprecated entries remain resolvable for historical references; do not rewrite old evidence or silently treat changed definitions as equivalent.

Package a versioned manifest, records/relations, source/license metadata and integrity information. Validate schema, IDs, internal references, relation constraints and compatible version before atomically switching active snapshot. A failed/interrupted update leaves last valid snapshot available. Retain historical revision information needed by existing references/attempts; avoid retaining every entire obsolete package indefinitely. Follow Storage Manager/Janitor and backup policy. Use FTS5 and normalized exact label/alias match for initial search; filters by topic/language/technology, local links to lessons, related concepts and relevant learning opportunities. Rebuildable indexes, not authoritative knowledge. No mandatory external semantic search. External sync, ranking and network publishing are optional separate decisions.

## Curriculum construction and user experience

A curriculum is an ordered selection of objectives/resources; Learning Path is the optional learner-facing plan across existing courses/lessons, individual concepts, exercises, labs and projects. Avoid duplicating course contents. Learner selects goals (concept, skill, technology, class, project) or browses freely. Construct a candidate outline from selected goal, available resources, relevant prerequisites and existing evidence. Distinguish prerequisites already evidenced from unverified or unavailable material. Do not infer mastery from exposure; allow skipping, reordering and adding resources. Hard prerequisites inform suggested topological ordering (not compulsory access); soft recommendations and author order refine presentation. If the catalog is incomplete, show gaps and allow manual selection or AI-assisted drafting; no invented resources. AI optional: deterministic browsing/lookup and simple ordering work offline; advanced recommendations may be introduced incrementally. Path authoring/progression details refined in PD-03/06/10/11.

Example: goal TypeScript generic programming. General functions/types and TypeScript type parameters are related; prerequisite graph suggests relevant basics if unverified. A course teaches a generics lesson referencing official concepts; a lab implements a generic function and yields an assessment attempt. The concept can appear in another course with independent lesson progress; skill evidence is evaluated according to PD-05/06, not awarded by graph traversal. A user note or AI explanation can supplement the canonical definition without replacing it. The user may study any entry directly without an account.

## Acceptance scenarios

- Browse concept through two topics and aliases; same ID resolves once, not duplicate definitions or mastery records.
- Resolve two similarly named concepts from distinct scopes without false merge; a missing reference remains explicitly unresolved.
- Load an offline snapshot; search and open concept, course link and personal annotation with network/AI disabled.
- A personal correction/draft cannot overwrite official records; import preserves namespace, provenance, version and license.
- Validate missing references and a hard prerequisite cycle; allow normal related-to cycles. A prerequisite never blocks opening a lesson.
- Activate a valid update; malformed/interrupted update preserves old snapshot. Historical attempts keep referenced identity/revision; translation mismatch is visible.
- Generate or manually curate a learning path using existing resources; unavailable resources and unverified prerequisites are shown, never invented as available. Multiple lesson references do not duplicate assessment evidence.

## Accepted decisions and deferred detail

The maintainer accepted unified glossary/encyclopedia, topic and typed-graph model, official/personal/imported knowledge layers, recommendation-only prerequisites, adaptive optional curricula and curated community contributions. Use AI extensively to draft the initial official knowledge corpus, with a clear separation between generated candidates, reviewed content and officially published snapshots. Validate structural integrity, source support, technical accuracy and license/provenance before publication; automated checks or AI review alone do not guarantee correctness. Curators control promotion; generation does not directly write official records. Official content licensing remains pending; exact schema, taxonomy, objective granularity, publication policies, assessment and progression formulas, UI presentation and release coverage will be refined in subsequent chapters. No provider, database schema, content corpus or code has been implemented by this decision.

## Iteration B implementation note

Iteration B implements personal topics/concepts with stable service IDs, version-checked edits, multiple memberships, aliases and concise/expanded literal text, typed directed relations, acyclic hard prerequisites/topic parents, links to exact committed lesson/objective. Deleting a concept preserves unresolved references; deleting referenced topic rejects. No official snapshot loader/corpus or automatic semantic match in this slice. See [contract](iteration-b-contract.md).
