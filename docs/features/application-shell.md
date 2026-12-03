---
id: PD-12
title: Application shell and information architecture
status: accepted
related_to: [PD-01, PD-02, PD-03, PD-04, PD-05, PD-06, PD-07, PD-08, PD-09, PD-10, PD-11, ADR-002, ADR-005, ADR-006]
---

# PD-12 — Application shell and UX

Accepted by the maintainer, 2026-12-03. PD-01–11 are accepted. This chapter specifies navigation and cross-feature interaction rather than visual tokens, component APIs or pixel layouts. CHAT 02 owns those decisions in the UI baseline and shared library. Respect maintainer-approved Technical Atlas direction documented in UI PR #6 (branch ui/foundation-baseline, candidate ab4afa40 as reported by UI checkpoint): compact vertical Activity Bar, contextual horizontal navigation, five theme families (Spectrum default, Blueprint, Botanical, Graphite, Aurora), separate Light/Dark/System mode (System initial mode provisional), squared geometry, Space Grotesk/IBM Plex Sans/JetBrains Mono, Grid/Dot Matrix/Circuit motifs and purposeful accessible motion. The PR is open at this review; these decisions are not evidence of integrated acceptance. Do not copy its unmerged implementation or edit its owned UI documents here. The integrated product-design gate remains binding.

## Purpose

Provide one coherent professional learning environment. Information architecture reflects learner intent rather than exposing every internal service as a navigation entry. Keep reading clear, complex tools appropriately dense, progression visible without noise, and every user action truthful. Avoid mandatory accounts, AI, onboarding quizzes, fantasy narrative and dead controls. Foundation shows only its implemented Home/Storage destinations; later destinations become available with real working features.

## Primary navigation proposal

Persistent compact Activity Bar with six operational destinations plus global Profile and Settings, and accessible global Search (shortcut/action, not a separate major application mode). Exact icons/order and placement of global commands are provisional and coordinated with CHAT 02. Use contextual horizontal navigation, optional collapsible secondary navigation and optional context panel as appropriate, not a fixed four-column arrangement.

| Area | Purpose and contextual views |
| --- | --- |
| Home | Resume most recent meaningful learning activity; due review, active learning paths and relevant next actions; recent resources/projects; concise progression summary where useful. |
| Library | My resources, courses, paths, collections, official catalog and imports; course detail/Reader and authored drafts/editor accessed in context. Library indexes models, labs and registered projects but opens their canonical environment rather than duplicating editors. |
| Knowledge Base | Topic and concept browsing, glossary/encyclopedia, concept detail and relationships; official/personal/imported sources; cross-links to resources. |
| Explorer | Browse/open supported model resources, free exploration and authored scenarios; expanded models share same engine as embedded Reader. |
| Laboratory | Browse/open lab and exercise resources, resume working sessions, run/evaluate, see actual results and history. |
| Workspace | Registered projects, open/create/import/clone, editor, actual terminal, Git and guided project tasks; native trusted execution. |
| Profile (global) | Overview, professional classes, skills/mastery, achievements/medals, assessment history and review queue; learning goals and evidence details. Local profile does not mean login. |
| Settings (global) | Appearance, storage/Janitor, runtime management, AI connection configuration, backup/recovery, updates, privacy and optional integrations as delivered. PD-13 owns behavior. |
| Search (global action) | Unified permission-aware local results with type filters and deep links; context-specific search remains available in Reader/Workspace. |

Review is an activity reachable directly from Home or Profile, not a duplicate top-level destination. Assessments appear in the relevant lesson/task/lab/skill context, with standalone practice/diagnostic access through Profile, Library or knowledge links; history is shared. Authoring is initiated from resources and Library (new/import/continue draft/edit), not a parallel course catalog. The optional AI assistant is available in context with a shared surface; no compulsory chat page. Catalog and collections are Library views; project files live in Workspace, not a generic filesystem browser. Consider a separate top-level destination only if actual usability shows need; do not hide frequently used actions behind excessive levels.

## Shell regions and routing

Persistent Activity Bar maintains selected operational area and accessible labels/tooltips. Contextual horizontal navigation identifies views within that area; contextual sidebars show curriculum, concepts, files or other meaningful local structure. Main content owns primary interaction; optional context/assistant panel opens only when relevant, collapsible or overlay on narrow windows. Page heading and breadcrumbs where useful; avoid repetitive headers. OS window frame is sufficient initially. Follow UI baseline's supported width/zoom and motion behavior. Keep the primary content usable when panels collapse; no global horizontal overflow, allow local scroll for code/tables/canvases. Navigation selection updates immediately, animation never blocks input or focus. System/Light/Dark and theme preference affects tokens, not semantics.

Proposed typed internal location: area, view, scoped resource identity, explicit revision when historically relevant, subresource/block or file anchor, optional session/attempt ID, return context. No raw arbitrary external URL or absolute path as a privilege-bearing route. Internal links resolve through application services and access checks. Back/forward history preserves meaningful anchors across Reader -> concept/Explorer/Lab/Workspace -> return; navigation does not recreate sessions or erase working files. Reopen last durable activity explicitly or via Home Resume; restore meaningful context, not force auto-run. Keep persistent dirty edits, session/attempt state and route history separate from transient panel/hover state. On navigation away from active edits/evaluation, save draft or show meaningful supported keep/leave/cancel actions; no silent abandonment or false process continuity. Historical deep links display exact available revision or explicit unavailable/fallback, never silently relink by title.

Proposed UI preference record: theme family/mode, text scale, motion preference, panel sizes/collapse, last area/locators and view-specific sort/filter preferences, local profile context. Persist via typed service; distinguish provisional session-only settings from durable support. Reuse shared service contracts with UI/UX and Development; no separate renderer-side authoritative database. No mandatory custom window chrome.

## Home and learner flow

Home is a useful action-oriented landing page, not a marketing dashboard. Fresh local profile shows clear empty state and actual supported actions (import/create/browse installed catalog where available); no fake examples in production. Returning learner sees prioritized resume, due review and active goal/path context. Show at most a concise handful of next actions rather than duplicating every area as permanent tiles. Recommendations come from actual available resources, evidence gaps, due dates and user goals per PD-02/05/06; optional AI can improve suggestions but no online requirement. Show concise current level/XP and relevant accomplishments, with link to Profile; no punitive streaks or excessive confetti. Do not require class or skill selection before study. Distinguish ordinary completion, Full Completion, XP, mastery and review recommendations.

First launch follows existing storage setup and recovery contract; no onboarding carousel/account/provider setup requirement. Unavailable configured root is a recovery state, not first launch. Optional goals or AI connection prompts can be dismissed. Contextual learning actions should preserve source location: example search -> concept -> course lesson -> embedded Explorer -> Lab -> results -> return to lesson -> assessment -> automatic completion -> relevant progress. No forced sequence beyond declared task/final-assessment eligibility; later content remains browsable.

## Canonical views and context actions

- Library resource details expose identity/origin/version/availability and relevant study/resume/edit/import/export actions. Official items read-only; permitted fork explicit. Course Reader is the primary study view with objective/task indicators, outline, contextual concept/note/tutor tools and Results, following PD-04. Editor uses same native renderer, scoped draft, validation and explicit commit; no duplicate editor for AI. Authoring session status reports actual saved units, errors and resume actions.
- Knowledge detail supports concise definition and deeper structured explanation, aliases, related/prerequisite concepts and relevant resources. Quick reference opens without losing study location; full view accessible through same identity.
- Explorer embedded/expanded/standalone uses one model renderer with relevant input/state/observations and reset/step controls. Laboratory adapts editor/fixtures/output to task complexity, distinguishes Run/Evaluate and real execution status; Workspace shares editor primitives but clearly labels native execution, project and branch. No hidden trust transition.
- Assessment views identify purpose, allowed aid, progress, actual submission status, scores and essential criteria, feedback according to rules; review queue is a shared projection. Restricted modes enforce permissions at services, including Search/AI. Profile exposes level/XP, skill/class evidence, coverage and gaps, achievements, assessment history and review details with drill-down; no implied credential.
- Contextual AI displays selected provider/scope, status, proposed actions/drafts and actual validation/commit receipts. User can collapse/disconnect; manual study remains available. Do not place AI popups over every interaction.
- Settings navigation groups meaningful user-facing concerns rather than internal services. Detailed management behavior follows PD-13 and ADRs. Search is a shared overlay/page as UI/UX determines, with keyboard focus restoration, type/source filters, clear results and scoped links.

## Shared interaction contracts

Use production UI library and semantic content registry; extend shared primitive/catalog/tests before introducing new reusable controls. Prefer direct meaningful labels and progressive disclosure over many decorative cards or implementation commentary. Context action placement consistent across views; keyboard access, accessible names, focus indicators, selection and error announcements, semantic headings/landmarks. Hover only enhances, never sole access to necessary commands. Support reduced motion, theme contrast, text scale, narrow/wide layouts, long technical identifiers, local code scroll and non-color-only data visualization. Use Technical Atlas style and motion rules; don't prescribe new tokens or animations in Direction spec. Use localized strings and support long translations; technical IDs/code remain intact. Exact default interface language/localization coverage to qualify PD-13.

Common states: initial/empty (real lack of content), loading (preserve usable content where safe), ready, busy with actual progress or honest indeterminate state, partial, unavailable with reason (offline, missing runtime, incompatibility, no permission), error with recovery, success with actual result. Don't treat unknown size/count as zero. Don't use disabled placeholders to imply future capability exists. Clear persistent status for important operations; brief non-blocking confirmation for routine success; meaningful errors stay accessible until addressed. Confirmation for destructive, external, native-trust escalation and material conflicts, not routine authorized editing or each block generation. Cancel only when real operation can be cancelled; label what is retained. Maintain focus and stable control geometry.

## Delivery boundaries and verification

Foundation currently requires first-run, home, appearance and storage management backed by real services, shared components, Component Studio (development-only), automated library enforcement and independent actual Electron QA. PR #6 reports focused validation but remains unmerged; PR #11 and #12 also open as observed, and full integrated acceptance is not established by this document. Do not expose future shell destinations until their vertical slices actually work; no new implementation assignment or merge in this design turn. Use current UI specification and real library, reconcile new feature requirements during implementation; QA owns independent verification and reviewed visual references. Exact routing libraries, component tree, shortcuts, panel choreography, labels and default preferences follow CHAT 02/03 coordination, not speculative code.

Acceptance examples:
- First launch storage choice/recovery works without network/account; Home displays real empty/available state and only supported actions.
- Returning learner resumes saved lesson/block; open concept, expand model, launch supported lab and return without losing context or duplicating results.
- Search routes to exact existing resource/anchor, handles missing/stale revision and restricted assessment context without answer leakage.
- Library catalog/model/lab/project entry points open same canonical view and session, not parallel duplicate data; navigation away from dirty draft or active run follows real safe behavior.
- Profile displays distinct experience, mastery, completion and review, with evidence links; no fake XP/competence or mandatory class.
- Provider unavailable, runtime missing, failed import/restore and stale edit show truthful recoverable states; offline core navigation works.
- All available destinations keyboard navigable, accessible names/focus/contrast, no document overflow at supported widths, stable shell/selection geometry and reduced-motion behavior across supported themes. Actual Windows/Linux UI, compliance, layout/motion and visual regression integrated per design-system.md.
- No development Component Studio or fixture data exposed in production. No placeholder links; actual operation success verified via services.

## Accepted decisions and deferred detail

The maintainer accepted six operational destinations, Profile/Settings global access, Search action, contextual authoring/assessment/review/AI placement, action-oriented Home, canonical views, persistent deep-link/return context, shared interaction states and progressive exposure of working features. Technical Atlas aesthetic direction already accepted in UI role; exact layout/labels/navigation control APIs and implementations remain coordinated with CHAT 02. No code implemented or tested here. PD-13 covers application management and PD-14 integrated acceptance.
