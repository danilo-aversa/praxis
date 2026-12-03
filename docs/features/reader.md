---
id: PD-04
title: Reader and learning experience
status: draft
related_to: [PD-01, PD-02, FEAT-COURSE-FORMAT, FEAT-LEARNING]
---

# PD-04 — Reader and learning experience

Draft for maintainer review, 2026-12-03. Accepted PD-01–03 and infrastructure ADRs govern this proposal. Layout examples are functional, not approval of aesthetic choices; coordinate visual identity with CHAT 02. No reader implementation is authorized until the complete product blueprint is accepted.

## Purpose

Reader is the shared native study environment for committed lessons and referenced learning documents. It combines book-like reading, semantic interactive content, optional context and direct access to practice. It is not a chat transcript, course editor, arbitrary web browser or execution runtime. Use the same semantic rendering registry and React UI primitives specified in PD-03 and Core design-system.md. Reading must work without login, AI or network when required content is local.

## Navigation and presentation

Functional areas: curriculum/navigation, primary document, optional contextual tools (outline, concept references, notes, bookmarks, tutor, linked activities). Let the learner collapse secondary areas, retain position and use keyboard commands; adapt to window size and user-selected text scale. No mandatory three-column layout at small widths. Do not prescribe final aesthetic tokens, panel placements or animations here.

Support ordinary Reading, distraction-reduced Focus, Review (selected previously studied material/annotations and suggested review), and Reference (quick concept or source consultation without losing the lesson position) as contexts of the same renderer, not four separate document implementations or mandatory navigation tabs. Exact user-facing labels are provisional. Review scheduling belongs to PD-05. Previous/next follows the active revision's authored ordering; allow direct module/lesson/heading navigation, in-document search and meaningful deep links. No enforced prerequisite locks. Back/return restores the originating lesson/block anchor after opening a reference, exercise, lab or project. Support search results that navigate to the correct document and block. No accidental external network navigation.

Present content at a readable measure and scale; semantic headings, code syntax, tables, diagrams, accessible interactive models, formulas and assessments are rendered by registered production components. Provide alternate textual descriptions for visual models and keyboard access. Wide code/table content may scroll locally or expand without making the whole window overflow. Long documents may render incrementally while preserving find/navigation, focus and anchors. Use stable IDs rather than raw pixel coordinates alone. User preferences for scale, theme and motion are separate from authored content and never change its semantic meaning.

## Learner state and interactions

Proposed local learner records:
- ReadingPosition: learner, course identity and revision, lesson ID, block/heading anchor, optional intra-block offset, timestamp.
- LessonStudyState: learner, course/lesson/revision, not-started/in-progress/completed, timestamps and explicit completion origin. Review-required is an additional current-revision indicator, not deletion of prior completion. State is derived or updated transactionally.
- Bookmark: learner-owned stable target reference, optional label, creation/update timestamps.
- Annotation: learner-owned text/note, optional selected-text anchor, block ID, source revision and excerpt/context; editable and searchable separately from authored content. Highlight may be a lightweight annotation. Preserve orphaned notes with original context.
- BlockInteractionState: only where the registry declares meaningful resumable local state; keyed by learner, block/revision and state-schema version. Transient hover/animation state need not be persisted. Assessments have independent attempts; do not put answers or scoring in generic reader state.
- Study session: optional local engagement record, distinguish foreground active engagement from idle time; no automatic mastery, no invasive tracking. Exact XP and duration use belongs to PD-06.

Open a lesson at its saved anchor when appropriate; allow restart from top. Persist meaningful reading position and study state during use with bounded writes and flush on navigation/exit where possible; interrupted sessions restore last durable state, not promised exact last pixel. Opening a lesson changes its study state to in-progress on actual engagement. Mark as complete explicitly (or through a deliberate complete-and-continue command); reaching end of scroll, elapsed time or viewing an interactive block never demonstrates mastery. Allow learner to undo a completion marker without deleting attempts/evidence. No mandatory quiz to mark reading complete; distinguish any separately required assessment/path milestone criteria. Calculate course/module reading progress from current applicable lesson completions, not scroll percentages or XP. Empty or unavailable content is not falsely complete. PD-05/06 owns assessment achievement, XP and mastery.

Inline concept references display a concise definition and an action to open the full encyclopedia entry; optional links resolve locally and degrade gracefully when absent. Annotations attach to stable content anchors, not mutable layout coordinates; allow create/edit/delete and jump back, with explicit confirmation where necessary. Notes/bookmarks/highlights remain private by default and are excluded from ordinary course export. Reference consultation or leaving a lesson for practice must preserve its position. Code examples may be copied, but executing a command or launching practice requires explicit intent through the qualified mode in ADR-006/PD-08/09. Reader never executes arbitrary imported code.

## Contextual AI

AI is optional. User may select a block, passage or concept and request an explanation, example, clarification, translation, hint or practice suggestion. Send only authorized context needed for that request (course/lesson revision, selection, relevant objectives and optionally relevant notes/attempts if explicitly allowed). Do not transmit whole private libraries or hidden assessment solutions. Provider errors, cancellation, offline and unconfigured states must be explicit. The reader remains usable while a request runs or fails. Tutor output is transient assistance unless the user deliberately saves a note, personal concept, draft amendment or new lesson; no automatic rewrite of the committed course or official KB. Any durable lesson change uses PD-03 draft/validation/revision flow. Tutor answer reveal and assistance evidence are governed by PD-05/10. No AI requirement for deterministic self-check or navigation.

## Revision compatibility

Keep reader and annotation records scoped to actual source identities and revisions. Use explicit compatible mappings to carry anchors and lesson completion forward on reorder/rename or non-substantive edits. If an anchor vanishes, restore the nearest valid mapped lesson/heading or show a recoverable unresolved target, retaining original note/excerpt and allowing manual reattachment. Do not guess equivalence by title or apply old interaction state to incompatible payloads. Material objective/content changes can mark current lesson review-required; new lessons are not automatically complete. Preserve prior completion and attempt history. PD-03 revision contract and PD-05 evaluator compatibility determine exact mapping; no silent reassignment or duplicate evidence. If active revision becomes unavailable/corrupt, surface error and offer valid retained revision or recovery where available; do not delete private records.

## Acceptance examples

- Read a bundled/imported committed lesson offline without AI; navigate from outline and search, hide secondary panels, zoom and use keyboard without losing anchors.
- Navigate to a linked concept and back, launch a supported explicit practice activity and return to the same block; missing optional reference/runtime is shown truthfully.
- Close/restart after study, bookmark and note creation; restore durable state. Mark complete and undo; merely scrolling to the end or completing a self-check does not award mastery.
- Course/module counts reflect current applicable completed lessons, including newly added lessons and compatible reorder. A material revision flags review as appropriate and preserves historical attempts.
- A removed anchor leaves a recoverable annotation; incompatible block state resets only that block's interaction state, not assessment history or notes.
- Renderer and editor preview use the same semantic components, accessible alternatives, no global overflow at supported widths; no unsupported block or external link silently executes.
- Tutor selection uses bounded authorized context, cancel/disconnect keeps study functioning, and saving an explanation follows explicit note/draft flow. No tutor can silently alter canonical course or official records.
- QA exercises actual integrated application with positive/negative data fixtures, interaction, accessibility, layout and human-reviewed visual baselines per Design System; no fake PASS for unexecuted tests.

## Decisions for review

Approve or refine collapsible functional areas, same-renderer study contexts, explicit lesson completion separate from mastery, persistent positions/annotations/bookmarks, context-linked practice and optional AI tutor. Exact UI layout and labels, shortcut set, highlight representation, retention, review algorithms, progress/evidence rules, migration contract and accessibility test matrix remain to refine in PD-05/06/10/11/12/14. No implementation or new specialist assignment in this turn.
