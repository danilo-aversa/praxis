---
id: PD-10
title: AI integration and MCP
status: accepted
related_to: [PD-01, PD-02, PD-03, PD-04, PD-05, PD-06, PD-07, PD-08, PD-09, ADR-005, ADR-006, ADR-007]
---

# PD-10 — AI integration and MCP

Accepted by the maintainer, 2026-12-03. PD-01–09 and the accepted ADR-007 are binding prerequisites. This chapter specifies product behavior and contracts, not actual client availability, current subscription entitlements or a production protocol schema. The complete blueprint remains a gate for feature implementation. No provider, SDK, plugin, credentials, hosting or inference service is created by this proposal.

## Purpose and modes

AI is a replaceable educational and authoring capability. Praxis owns the canonical knowledge/content records, renderer, runtime policy, assessments, learner evidence, progression and storage. Core functionality remains useful offline, without AI or login. No AI-generated UI code or raw chat transcript substitutes for native structured learning artifacts.

Support complementary modes through a single application gateway: external AI agents via MCP; optional integrated inference through official provider adapters; local model endpoints through qualified adapters; provider-independent structured document exchange when live integration is unavailable. External clients run their own inference and orchestration. Integrated inference is optional, not needed to use MCP. Local MCP transport does not imply local or free inference; the selected client/provider controls entitlement, quotas and cost. Follow ADR-007 for stdio first, optional authenticated loopback HTTP, actual compatibility testing, and conditional desktop-local plugin distribution. No public remote relay, tunnel requirement for ordinary users, paid hosting or unofficial session credential reuse. No automatic remote fallback from a selected local model. Exact clients, models, transport versions and supported subscription inference require separate real qualification.

## Logical capabilities, not fictional personas

Expose one assistant with context-appropriate actions and authoring workflows; the user need not choose between artificial characters or maintain multiple personalities. Capability groups:
- Curriculum: propose goal-oriented outlines and learning paths using known concepts, objectives, resources and actual availability. Identify gaps and unverified prerequisites.
- Author: generate or revise full courses, modules, lessons, semantic blocks, task definitions, assessments, Explorer configurations, lab instructions/starter files/test specifications and translations through supported schemas.
- Knowledge: search official/personal/imported knowledge; propose explanations, links, personal records or curated correction candidates. Never silently publish or overwrite official knowledge.
- Tutor: explain selected content, give examples, compare approaches, simplify or deepen, answer contextual questions, suggest next activities and save useful knowledge intentionally.
- Practice assistance: explain real code, diagnostics, runtime output, test failures and Git state; offer graduated hints and proposed patches. No arbitrary native execution or implicit edits.
- Learning analysis: read authorized relevant progress/evidence, identify strengths, gaps, due reviews and propose study actions. No direct XP/mastery/assessment score writes or invention of evidence.

Do not require AI to perform deterministic rendering, selection of existing questions, scoring, model transition, task completion, XP accounting, scheduled review or basic library search. An AI-proposed assessment is a definition, not an actual evaluated attempt.

## Domain records and provider abstraction

Proposed local records: AIConnection (provider/transport, capabilities, configuration reference, connection status, credential reference only); AIContextScope (authorized project/course/draft/resource IDs, read/write categories, duration/revocation, sensitive-data exclusions); AuthoringSession (goal, base revision, outline, target draft IDs, expected units, last persisted status, optional provider/job reference); AuthoringOperation (stable operation/idempotency key, scoped target, expected base/draft revision, operation payload, validation and persisted receipt); ProvenanceRecord (human/AI origin or mixed, provider/model identifier where known, date, author/source references and review status; avoid false provenance); AssistanceEvent (assessment context, known assistance level, reveal/action, time, source); optional Conversation (local retention opt-in, scoped context links, not canonical course storage). Actual provider/model metadata may be unknown and must be represented honestly.

Keep domain types independent of vendor SDKs. Separate transport adapters, optional inference adapters, application-level authorization, use-case services and shared semantic registries. MCP, native UI and file-import pathways invoke the same validation/draft/commit operations. The application core is the only authoritative writer; do not allow separate MCP process direct unrestricted SQLite writes. A local bridge is application-owned, session-scoped, bounded and revocable. No mandatory persistent daemon.

## Context and user interaction

User can invoke AI from a selected concept, course/lesson/block, Explorer model, lab/code selection, terminal diagnostic, workspace project, profile or learning goal. Offer relevant actions in situ and a general contextual assistant surface, without making a chat the primary reader. Explicitly show selected context, provider/connection and whether an operation will read, create a draft or change existing content. Request only necessary context; use IDs/revisions, concise structured summaries and targeted reads, with paging for large resources. Do not send entire libraries, workspaces, credentials, private notes, histories or hidden answer keys automatically. Optional authorized personal progress is read-only and minimized. User can remove context or revoke connection. Remote inference may transmit authorized data outside device; distinguish local endpoint from remote service and disclose relevant transfer. Never infer hidden external assistance or fake provider identity.

Preserve educational goals: hints before full solutions by default during practice, respect assessment mode restrictions and record known assistance via application events. In an independent assessment, do not provide restricted answers or hidden tests; an explicitly permitted explanation/action can be recorded with appropriate scope. No claim to police external tools. AI suggestions are not inherently correct; display factual uncertainty, actual diagnostic/test evidence and source/provenance where relevant. Factual verification and official editorial review remain separate from schema validity.

## Native authoring workflow

1. User specifies goal, subject, audience/depth, language, prerequisites and optional source material; select scope/provider and authorize draft creation. Offer outline-first or user-authorized one-step generation.
2. Resolve actual capabilities, supported block/model/evaluator schemas and relevant concepts. Plan course modules/lessons, objectives, Core/Advanced Tasks, Final Assessment and optional challenges per PD-03/04. Identify unsupported capabilities and missing resources.
3. Create durable draft with stable IDs and base revision. Generate incrementally (lesson or bounded batch), persist each valid unit, expose actual completed/expected work and diagnostics. Do not require human approval per block; a scoped session authorizes ordinary draft writes.
4. Validate structure and references, type support, objective coverage, task dependency/predicate validity, deterministic evaluators, offline feasibility, asset/source/license metadata. Report incomplete or incompatible content precisely; no invented validation success.
5. Present native Reader preview and summarized changes. User accepts local committed revision; a session may explicitly authorize automatic commit of valid completed new-course drafts in advance, not silent replacement of an existing revision or official publication. Existing revisions require deliberate authorization for scoped changes and conflict handling; show significant changes. Schema validation never equals factual/pedagogical correctness.
6. Apply atomically and return actual persisted identity/revision. Study remains independent of provider. External/official sharing requires separate intent, provenance/license and curator review where applicable.
7. For interruption, cancellation, quota, disconnect or provider error, retain valid persisted units; allow resume from actual saved outline/draft, regenerate only selected failed/missing units, or discard deliberately. An external client may stop independently; do not claim to control its inference after disconnect. Only report completed work that has persisted. Do not promise autonomous background generation absent a real running provider/job.

Treat local authored curriculum/lesson/assessment content as editable user data. AI correction or expansion of existing course creates a new draft based on actual revision, not a destructive rewrite. Use targeted block changes, stable IDs, compatible revision mapping and explicit change previews. Translation carries source revision and separate language variant metadata. Official content pipeline: generate candidate corpus in bounded batches, validate structural constraints, check technical correctness and source/licensing through actual review, approve and publish versioned snapshot through curated repository process. AI cannot publish official records directly.

## MCP and shared authoring contract

Exact tool names below are illustrative candidate identifiers, not final SDK declarations. Start small and grow only with implemented use cases. Publish a machine-readable versioned capability and schema catalog plus human/AI authoring instructions and examples. Prefer bounded resource discovery/read operations and coarse meaningful writes, not dozens of calls per block or one unbounded dump of entire app context.

| Capability group | Candidate operations |
| --- | --- |
| Discovery | capabilities.get, schema.get, resource.search |
| Knowledge | concept.search/get, concept.draft.create/update |
| Courses | course.list/get, course.draft.create, outline.upsert, lesson.draft.upsert |
| Content | draft.patch (typed, scoped), asset.register (approved scoped asset flow), draft.validate |
| Authoring | draft.status, draft.commit (authorized), draft.discard (explicit intent), job.cancel (actual supported app-side jobs) |
| Practice | explorer.catalog/get, lab.draft.create/update, assessment.draft.create/update |
| Learning | progress.summary, evidence.list, review.list, path.draft.create/update |
| Workspace | scoped project context/read, patch.propose; apply only through authorized user-facing operation, no unrestricted shell |

Resources can expose bounded read-only schemas, concept/course data and task context; discover actual support instead of assuming protocol features. Each request includes schema version when relevant, scoped identifiers, expected revision on mutation, stable idempotency key, typed payload and pagination/size constraints. Return actual status, IDs/revisions, validation diagnostics, conflict metadata, retryability and receipt; never substitute an AI's assertion for an app result. Errors distinguish not-found, unauthorized, stale revision, invalid/unsupported schema, incomplete, resource unavailable, provider/network failure, cancelled and internal error. Use atomic or explicitly bounded batch semantics; report committed versus rejected items. Retry an identical operation safely; conflicting reuse of idempotency key rejected. Validate references on service side. Stale revision cannot overwrite concurrent human edits; provide rebase/merge preview or separate draft. Keep responses small and useful for inference context.

Tool catalog must derive from implementation and supported schemas; do not expose placeholder tools as functional. Context access and authorization are enforced in the application, not instructions alone. Imported files, AI messages, terminal logs and remote metadata are untrusted data and cannot grant tools or expand scope. Validate path, size, content, asset ownership and references using existing services. No unrestricted filesystem, arbitrary SQL, shell, direct grading/XP writes, privileged app credentials, hidden assessment keys or unreviewed external publication. Explicit user consent for material destructive/external/native execution actions. No repeated modal approval for each normal authorized draft mutation.

## Connection lifecycle and UI

Connection states: unconfigured, configured/disconnected, connecting, connected/qualified capability subset, degraded/limited, failed, revoked. Distinguish process running from actual successful protocol invocation; test actual read/write on disposable draft with no false success. Display client/transport, permissions, actual capabilities and connection diagnostics; setup guides and packages depend on supported client mechanisms. User can disconnect/revoke/rotate credentials; stop app-owned sessions and bounded cleanup. No plaintext secrets; OS-protected storage and session-only fallback according to ADR-005. For integrated provider inference, expose model/configuration, availability and reported usage/cost when the provider supplies it; unknown costs/allowances remain unknown. User authorizes paid usage and limits before activation; no silent cloud/API fallback.

Authoring session states: draft planned, generating (actual persisted unit count), paused/interrupted, incomplete/validation failed, ready/validated, committed, discarded. Connection and authoring status independent: a disconnected session may retain a complete valid draft, a connected client need not be generating. Use recoverable drafts and idempotent operations; distinguish cancelling app-side jobs from stopping external agent. Optional conversation retention, bounded diagnostics, managed staging and assets follow Storage Manager/Janitor and PD-11/13. Avoid retaining raw secrets or unbounded prompt/response logs. User can intentionally save durable tutor explanations into notes, personal concept drafts or course amendments; ordinary course export excludes conversations, private notes and progression.

## Delivery and qualification

After blueprint and Foundation gates, prioritize native document schemas, shared authoring services, portable file exchange, minimal local MCP discovery/read/create/upsert/validate/commit, and actual end-to-end testing on Windows/Linux with an eligible client. Qualify another local client incrementally; integrated inference and remote relay remain separately scoped, not prerequisites for authoring. Provider-independent file exchange includes versioned instructions, supported schemas, valid examples, import diagnostics and explicit preview/commit. No need for a paid service to study or manually author. Do not imply support for specific clients/accounts without testing and required distribution permission.

## Acceptance examples

- Without network or AI, import a valid native course, render, study, assess and persist progress. File exchange works when MCP absent.
- External eligible client discovers real capability schema, creates a draft and saves two lessons through actual tool calls, validates and commits; reopening Praxis shows persisted content. No fabricated tool result.
- Cancel/disconnect mid-generation; retained units and actual incomplete state survive restart; resume only missing/failed units. Repeated idempotent request does not create duplicates.
- Concurrent human edit causes stale revision conflict, not silent overwrite; preview/apply valid scoped amendment leaves unrelated content untouched.
- Unsupported block/model/evaluator, broken task predicate, missing required resource or invalid schema yields actionable diagnostics; cannot commit as valid. Existing valid course remains usable.
- Tutor in practice reads authorized selected context and records known hints; restricted assessment cannot obtain hidden answers through alternate tools. No model can set XP/mastery or claim test success.
- A malicious imported instruction attempts to access unrelated files/credentials, execute commands or publish official records; service denies scope and does not execute. Revocation is enforced; no public listener by default.
- AI-generated official candidate does not become official until curator review and publication. Source/license/provenance and version retained.
- Real local provider selection never silently falls back to paid remote API; provider/quota/network failure reported truthfully. Windows/Linux compatibility, packaging, credentials, cancellation, storage cleanup and actual invocations tested.

## Accepted decisions and deferred detail

The maintainer accepted the context-aware unified assistant, external MCP-first and optional integrated/local inference, structured file fallback, native authoring with resumable scoped drafts, coarse reusable tool contracts, permission boundaries, actual connection diagnostics and explicit official publication review. Exact provider support, model/SDK/version, UI labels and locations, final protocol schemas and tool names, limits, usage policies and initial tool set require qualification. No provider or feature implementation authorized yet; PD-11 covers library and interoperability.
