---
id: FEAT-COURSE-FORMAT
design: PD-03
title: Native course format and authoring
type: feature
status: accepted
tags: [courses, interoperability, rendering, authoring]
related_to: [ARCH-OVERVIEW, FEAT-LEARNING, PD-01, PD-02]
---

# PD-03 — Courses and authoring

Accepted by the maintainer, 2026-12-03. Expands the previous course-format draft; approved PD-01/02 and infrastructure ADRs remain authoritative. The integrated blueprint gate remains in effect. No course engine, authoring interface, final schema or implementation exists by virtue of this document.

## Purpose

A Course is a durable AI-independent authored learning artifact, not a chat transcript, rendered HTML page, collection of prompts or exclusive training path. Human and AI authors use the same domain model, semantic block registry, validation and revision services. Praxis controls visual rendering, interactions, data, accessibility and deterministic assessment. Learning Paths reference courses and other resources without owning their contents.

## Domain structure and identities

| Entity | Logical fields and relationships |
| --- | --- |
| Course | Stable scoped ID, immutable revision ID, content version, title, summary, objectives, intended audience, suggested difficulty/prerequisites, primary language, authors/provenance, license, ordered module references, relevant concepts/skills, applicable technologies/versions. Optional estimated effort is a labeled estimate. |
| Module | Stable ID within course, title, optional description/objectives, ordered lessons. |
| Lesson | Stable ID within course, title, objectives, ordered semantic blocks, optional concept/skill links and practice references. |
| Block | Stable ID within lesson/course scope, type, supported type/schema version, validated typed payload; optional accessibility description, source/asset references and objective links as appropriate. |
| Asset | Stable reference within package, relative safe path, media type, size/hash, attribution/license and accessibility metadata when needed. |
| Resource reference | Scoped identity, relevant revision or explicit compatibility range, required/optional status and fallback where applicable. |
| Draft | Local working copy linked to course identity and base revision; not a new published version on each edit. |

Course > Module > Lesson > ordered Block is the containment hierarchy. Sections/headings organize a lesson; no mandatory extra layer. Blocks can refer to reusable exercises, laboratories, Explorer models, glossary concepts or assessments; these have separate domain lifecycles defined in their own chapters. Do not equate references to assessment evidence. Course identities and block IDs are independent of titles, ordering, language and filesystem paths. Moving a block within its identity scope retains identity; copying independent content creates distinct identities. Explicit mapping is needed when moving across scopes. Reordering does not recreate records. Official and imported origins retain provenance. A course can teach a concept without a canonical KB match; use local text and optional links.

## Instructional lesson template — PD-04 amendment

The maintainer requires instructional lessons to use a recurrent task-based template (Overview, required Core Tasks, optional Advanced Tasks, optional hidden challenges/achievements, Final Assessment, Results) with automatic completion. Lesson records include stable task definitions/references, objectives, dependencies, supported completion predicates and final assessment reference. These are domain metadata, not visual block types; activities can link to registered blocks or independent resources. Human and AI authors follow the same template and structural validation. Do not require reference-only KB entries to have tasks. No arbitrary scripts or direct progress/XP writes. See [PD-04](reader.md) for accepted completion and full-completion rules (hidden achievements are extra recognitions under the current Direction default); PD-05/06 define assessment and rewards. Update the original initial-slice test lesson to include a minimal valid task/final-assessment template when the blueprint is accepted; no feature implementation authorized yet.

## Semantic content engine

Create a versioned registry of block types with one contract per type: payload schema and constraints, production renderer, editing controls, plain-text/search representation, accessibility behavior, asset/reference requirements, supported migrations and interaction/state rules. A shared document renderer may serve lessons, encyclopedia explanations and authoring preview, subject to context-specific allowed types. The Content Engine composes the existing shared React UI library and design tokens, not arbitrary AI-generated React/HTML/CSS/JS. Do not let content author arbitrary visual styles, coordinates for page layout or event handlers. Domain-specific diagrams may have bounded declarative geometry/layout settings. Inline content uses typed text runs or a restricted safe rich-text representation (exact grammar to specify), including emphasis, code, math, links and concept references. No embedded active markup. Author, renderer, validator and AI tool schemas share the same registry; unsupported content is handled explicitly, not silently discarded.

Candidate catalog (full intended families, not a commitment to implement all in first release):

| Family | Proposed types / capabilities |
| --- | --- |
| Text and structure | Heading/section, paragraph, ordered/unordered list, quote, semantic callout (definition, note, warning, example, takeaway), divider where useful. |
| Technical content | Inline code, syntax-highlighted code listing, terminal/output transcript, file tree, command with explanatory context, code comparison/diff. Displayed commands are not executed. |
| Visual and data | Image with caption/alt, table, structured comparison, chart with real data, timeline, steps/process, declarative node/edge diagram, formula, hierarchy, annotated image. |
| Interactive explanation | Reveal/tabs when semantically useful, controlled parameters, step-through model and Explorer reference; bounded declared controls/state with deterministic outputs, no arbitrary scripts. |
| Assessment | Single/multiple choice, matching, ordering, short answer with appropriate evaluator, question/exercise references, feedback and explanation. PD-05 defines scoring/attempts; distinguish self-check from evidence-bearing assessments. |
| Practice | Exercise/lab/project activity references, starter materials, expected objectives and runtime requirements; explicit launch into appropriate mode, never automatic execution from reader. |
| Reference | Concept reference/definition, sources, further reading, external links, related lesson/resources. |

Initial offline slice requires text, code example, declarative diagram and single-choice quiz plus the minimal instructional lesson task structure defined in PD-04; extend incrementally based on validated use cases. A block is a semantic unit, not a UI widget invented per lesson. Examples, tables, diagrams and interactive content must support keyboard/screen-reader alternatives, long text and scaling. Content can include locally available licensed assets; external links/network media remain opt-in with unavailable state. Rich media and additional block families are subject to later design and qualification.

## Authoring workflow

Human authors can create/import a course, define or revise outline/objectives, edit modules/lessons, compose blocks through a visual native editor and preview using actual Reader components. Use shared renderers and editing adapters; avoid divergent WYSIWYG approximations. Reorder modules/lessons/blocks, duplicate with new IDs, edit metadata, inspect linked concepts, attach licensed assets, undo/redo within editing session, autosave recoverable local drafts. Editor does not expose raw JSON as the normal interface; optional advanced structured import/export is useful. Allow authoring without AI.

AI authoring can be requested for a goal, subject, desired depth, audience, language, scope, known prerequisites, applicable versions or existing material. It proposes a curriculum/outline for user adjustment, then creates native lessons incrementally in a draft using ADR-007 scoped tools or validated portable files. User can ask to generate whole courses, individual modules/lessons, add examples, translate, correct or expand existing content. Support automatic generation after outline/goal approval or a user-authorized one-step generation request; avoid approval dialogs for every block. Preserve progress on cancel/disconnect; mark incomplete work honestly and allow resume, retry and selective regeneration. A revision request only changes its intended scope and must not overwrite unrelated work. AI gets bounded context (objectives, nearby content, concept references, existing block registry), not full private library by default. AI does not execute code, invent official IDs, set learner XP/mastery, silently replace published content or publish externally. For unknown concepts, include self-contained explanations and optional candidate links/personal drafts; official KB promotion is separate.

A draft may be previewed even if incomplete (visible draft diagnostics), but cannot be committed as a valid study revision until required validation succeeds. User can edit drafts and accept a complete generated version without mandatory block-by-block manual review. Local study availability/commit is distinct from official or external publication. Explicit user intent and separate licensing/provenance checks are required for external sharing; official catalog publication follows curator review. Generated content may be inaccurate even if structurally valid; record provenance, allow corrections and show warnings for unresolved sources. Distinguish schema validation from factual or pedagogical review.

## Revision and progress lifecycle

Suggested states: Draft (working/possibly incomplete) -> Validated (checks for current draft hash) -> Committed local revision (immutable study artifact) -> optional Exported/Shared (event, not a prerequisite for use). Editing a committed revision creates a new draft based on it; validation becomes stale when modified. Atomic local commit changes active revision only after assets, schema and references are validated. Abandon/delete draft only with appropriate confirmation; retain prior active revision after failed/interrupted commit. Use base-revision checks for concurrent human/AI edits, conflict preview or separate draft, no silent last-writer-wins. Course deletion/removal must distinguish content from learner records and avoid breaking other references; exact retention/backup policy in PD-11/13.

Learner state is separate: active revision, lesson/block reading position, completion and attempt/evidence records (PD-04/05). Attempts retain assessed content identity/revision and evaluator version; never overwrite historical results when a lesson or answer changes. Stable IDs preserve compatible progress across title/reorder and non-substantive edits. Material changes to objectives/assessment invalidate only affected current completion/equivalence according to explicit change mapping or conservative re-review; old evidence remains historical. New lessons are not automatically complete. Removed items retain historical references as needed. Do not infer identity or equivalence from matching title or text. Define granular migration rules in PD-04/05/14. Language variants may share course/lesson identities if equivalent, with separate revision/source links and explicit translation compatibility; content divergence creates a distinct revision or fork, not silently shared progress.

## Portable document package

Propose `.praxis-course` ZIP with a versioned JSON manifest, lesson documents, optional assets/, exercises/ and references/ or equivalent structured paths. Manifest records format/schema version separately from course content revision/version; relative references, integrity metadata, provenance and license. JSON Schema and shared registry validation; authoring draft format may be separate and is not ordinary exchange. Required learning material is self-contained where rights permit, or has explicit unavailable/dependency status. Optional official links never prevent reading self-contained lessons offline. External runtime/project dependencies are declared, not silently fetched or executed. Do not bundle learner records, AI conversation history, tokens, private notes, unrelated files or local absolute paths. Separate backup/project/lab interchange follows ADR-005.

Import into staging: validate archive limits (size, count, expansion), paths and links, safe media, JSON schema, supported block types/version, ID uniqueness, required assets, references, provenance/license metadata and integrity. Reject traversal, symlinks, active markup and unsupported mandatory types; distinguish corrupt content from incompatible future format; never partially activate a broken import. Unknown optional metadata may be preserved if safe, not executed. Import is atomic and recoverable, with Janitor-managed staging. Identical identity/revision/hash is idempotent; known newer revision is a proposed update, older revision can be retained/opened without silent downgrade, same ID/revision with different payload is a conflict, distinct identity remains separate even if title matches. Offer explicit copy/fork when rights allow with new identity and retained attribution. No arbitrary merge on title. Export uses selected committed revision, referenced safe assets and license/attribution, then validates output. Sharing rights and official content license remain separate decisions.

## Acceptance examples

- Human and AI create the same valid lesson structure; Reader and editor preview render equivalent native elements and respect UI tokens.
- AI generates a multi-module course in stages; cancel/restart preserves completed draft content, not fake successful completion. Retry is idempotent or conflict-aware.
- Missing required asset, invalid block payload or unsupported mandatory type prevents local commit/activation; an existing valid revision remains available.
- Reorder a module/lesson/block without resetting compatible progress; change an assessment answer and preserve the original attempt and revision.
- Import the same package twice without duplicate records; reject a same-revision content conflict, unsafe ZIP or unsupported schema without damaging library.
- Export/import with no AI/account/network; verify content, metadata, assets and references; learner data and secrets absent. Missing optional official concept shows a clear unresolved link; self-contained content still works.
- No code, external link or runtime automatically executes on preview, import or reading. Practice opens only through explicit user action and qualified execution mode.
- Block registry coverage includes schema-positive/negative fixtures, renderer/editor consistency, accessibility, long/empty/error cases, deterministic interaction and future compatibility; QA verifies actual integrated application.

## Accepted decisions and deferred detail

The maintainer accepted the course/module/lesson/block hierarchy, semantic block registry and native rendering, shared editor/Reader renderer, human and automated resumable AI authoring, stable identities and revision lifecycle, and portable ZIP-based native course format, with .praxis-course as the working extension. The catalog defines intended families rather than a promise to ship every block in the initial slice. Exact package extension, manifest field names, rich-text grammar, schema versions, limits, block APIs and detailed migration/evaluation policies remain to specify/qualify. PD-04 Reader, PD-05 Assessment, PD-07 Explorer, PD-08 Laboratory, PD-10 AI and PD-11 Library will refine their contracts. No official content license is applied here. No feature implementation authorized yet.

## Iteration A implementation note

Iteration A v1 implementation: see [native package contract](iteration-a-format.md). Strict runtime registry, immutable ZIP revisions, original two-lesson fixtures and validated local import now exist in Development; full authoring, assets, migration mappings and general catalog remain out of scope.

## Iteration B implementation note

Iteration B implements native personal authoring via src/shared/content.ts and the existing registry. Draft outline/lesson saves are durable SQLite v4, optimistic token checked; invalid drafts can be previewed, not committed. Commit reuses the A journal and atomically activates immutable revision plus removes draft. Explicit compatibility is limited to identical lesson payload except title/block order; imported changes conservatively require review. Export copies exact verified archive bytes via native save picker, preserving immutable identity; no private records. Fork explicit, known adaptable license, original attribution retained. See [contract](iteration-b-contract.md).

## Iteration D implementation

Iteration D adds course manifest schemaVersion 2 for Explorer blocks and scenario-only Core/Advanced tasks. V1 remains unchanged, rejects Explorer content; unsupported versions rejected. Model configuration is inert, bounded validated data; native draft save/preview/validate/commit and exact archive export retain only authored content. Existing compatible lesson equivalence includes model and scenario payload, title/order only may preserve prior progress. See [contract](iteration-d-contract.md).
