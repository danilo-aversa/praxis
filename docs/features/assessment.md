---
id: PD-05
title: Assessment and mastery
status: accepted
related_to: [PD-01, PD-02, PD-03, PD-04, PD-06, ADR-005, ADR-006, ADR-007]
---

# PD-05 — Assessment and mastery

Accepted by the maintainer, 2026-12-03. PD-01–04 establish evidence-based progression and automatic lesson completion. This chapter defines assessment semantics, not XP/level formulas (PD-06), runtime implementation (PD-08/09) or a final storage schema. The integrated blueprint gate remains binding.

## Purpose

Assessments support retrieval, correction, application, retention and transparent evidence, rather than only testing course completion. Distinguish theoretical understanding, demonstrated practical application and delayed retention. A successful assessment demonstrates specified objectives under stated conditions, not universal expertise or a professional credential. Course/task completion, scores, XP, achievements and mastery are distinct projections.

## Shared assessment engine and scopes

| Type | Purpose |
| --- | --- |
| Self-check | Immediate formative feedback; practice by default, not independent mastery evidence. |
| Task Assessment | Validate an authored Core/Advanced Task through an objective predicate and recorded outcome. |
| Final Assessment | Mandatory summative assessment of instructional lesson objectives after Core Tasks succeed. |
| Module Assessment | Optional authored cross-lesson evaluation. |
| Course Assessment | Optional authored cumulative evaluation; separate from lesson completion. |
| Skill Assessment | Direct diagnostic or qualifying assessment targeting demonstrable skill objectives; no compulsory course prerequisite. |
| Review Assessment | Retrieval on previously studied material, with delay and fresh variants where possible. |
| Diagnostic Assessment | Identify existing competence/gaps; credit only qualifying evidence under explicit policy. |

Use one engine with versioned configurations rather than separate scoring implementations. Scope/type is separate from delivery format and assistance mode. Core Task predicates may include engagement or interaction and must not automatically become mastery evidence. PD-04 defines Completed (core tasks + passing final assessment) and Full Completion (plus Advanced Tasks); hidden recognitions never block either by Direction's provisional default. Additional module/course assessments are optional unless an explicitly declared authored milestone requires them; do not silently change lesson completion counts. Learners can browse or take standalone suitable assessments without compulsory curriculum.

## Domain records

- Question/Activity Definition: scoped ID, immutable revision, type, stem/instructions, structured payload, answer/evaluator specification, feedback/explanation, objective/concept/skill references, difficulty estimate, language, version applicability, provenance/license and publication status. A question may have variants, not independent duplicates. For executable tasks reference qualified runtime and versioned tests/rubric, not arbitrary execution.
- Assessment Definition: identity/revision, purpose, objective blueprint (coverage, difficulty, cognitive/practical demand), explicit item references or pool selection rules, item weights/critical criteria, pass rule, allowed aids/feedback/retry policy, optional timer/accommodation and deterministic evaluator versions.
- Assessment Instance: immutable resolved item revisions, order, variant parameters/seed and applicable rules; freeze at start even if catalog updates. Record unavailable/insufficient pool, never silently change standards.
- Attempt: stable ID, learner, instance, started/submitted/finalized times, lifecycle, answers/artifact references, actual assistance and conditions, raw criterion results, score/pass or incomplete/error, evaluator version and applicable revisions.
- Evidence: reference to qualifying finalized attempt/criterion, objective, relevant concept/skill links, evidence kind (theory/application/retention), independence/assistance classification, provenance and date. One result may inform multiple skills/classes without cloning the underlying event or awarding repeated credit.
- ReviewState: objective/concept reference, last qualifying retrieval, next suggested review, outcome history, scheduler version and relevant variant exposure; local, rebuildable where possible from durable attempts.

Definitions are authored, learner records private and separate. Store history append-only in normal use; explicit learner deletion/privacy policy belongs to PD-13. Preserve sufficient revision snapshots for explaining outcomes even if the course/catalog changes. Never recompute historical grades silently from new answers/evaluators.

## Question bank and generation

One reusable bank/index across installed materials with distinct official reviewed questions, user/AI-generated personal/course questions and imported third-party records per PD-02. Courses may embed portable question snapshots or reference available versioned records; no mandatory shared server. Official publication requires curated verification of technical correctness, answer uniqueness/accepted alternatives, objective coverage, difficulty suitability, source/license and accessibility; AI generation and structural checks are insufficient on their own. Personal generated questions can be used after validation, but remain clearly non-official and not ranked. Allow authoring/editing via draft and revision flow. No silently overwritten official question or answer.

Use stable identities, alias/variant relationships, exact normalized duplicate detection and optional candidate semantic similarity; do not silently merge by text. Within an attempt avoid same question ID, equivalent variant family and near-duplicates when confidently identified; maintain coverage balance. Across review sessions permit deliberate re-exposure while preferring fresh variants to avoid memorizing answers alone. Build assessment instances with constraints and reproducible seeded randomization where meaningful. Do not shuffle intrinsically ordered choices or alter semantics. If insufficient compatible questions, show shortage and permit a different clearly identified practice assessment, never silently lower a qualifying standard.

## Item types and evaluators

Use declarative typed evaluators and registered UI/assessment components. Initial supported slice: single-choice and deterministic feedback. Intended catalog: multiple choice, true/false where meaningful, matching, ordering, constrained short answer, numeric with defined tolerance/units, code comprehension/output prediction, debugging, code tasks with executable tests, SQL query/behavior, terminal/Git state checks, declarative Explorer observations, project rubric/checks. Free-form reasoning or architecture tradeoffs can receive rubric-guided AI or human formative feedback; subjective AI scores alone must not serve as mandatory offline pass or independent mastery. A deterministic criterion must be valid for the objective; avoid rigid string comparison where multiple correct solutions exist. Explicitly support valid alternative code implementations by behavioral tests. Runtime execution follows ADR-006 and PD-08/09; no auto-execution on import/read, no access to learner DB or arbitrary host environment. Distinguish unavailable backend, harness fault or non-evaluable interruption from genuine learner failure. A learner-code error or resource-limit breach may fail a declared criterion only where correctly attributed by a qualified evaluator (PD-08).

## Scoring and pass rules

Each versioned item/rubric has nonnegative weight and explicit criterion scoring, with bounded partial credit where meaningful. Normalize objective score as earned/max available points under the resolved blueprint; show both raw and normalized results. Invalid definitions, zero total weight, missing required evaluator or interrupted execution cannot yield a passing grade. No hidden negative marking by default. Display pass threshold, required critical criteria, allowed assistance, time policy and attempt/feedback rules before start. Proposed default final-assessment threshold 80% plus all explicit essential criteria; authors may define a justified alternative within validated policy. A critical objective cannot be compensated by unrelated easy points. Exact thresholds may be tuned after pilot; no universal percentage proves skill mastery. Non-evaluable attempt remains incomplete/error, distinct from a genuine failed attempt.

Keep score distinct from pass, evidence strength and rewards. Retain all finalized attempts, show latest and best comparable result with conditions, and remember prior passing completion across ordinary retries. No permanent penalty for failure. Permit reasonable retries, recommend reviewing weak objectives and prefer equivalent fresh items; a retry after feedback remains useful learning but not automatically independent evidence. Prevent repeat-submission or replay from duplicating one-time XP/completion; repeated genuinely new evidence may inform retention or progress under PD-06.

## Assistance and integrity

Proposed assessment modes: Practice (hints/explanations permitted), Assisted (declared allowed references/tools with assistance recorded), Independent (explicit aid restrictions, no integrated answer reveal; standard qualifying mode when required). Open-book or tool-assisted assessment can demonstrate real professional capability; independence and correct outcome are separate evidence attributes. Record actual known hints, solution reveal, retries, allowed tools/AI, evaluator and context. If a practice answer is revealed, it does not count as an independent correct answer on that item; a fresh qualifying attempt may demonstrate learning later. Do not pretend to detect off-app assistance or guarantee cheating resistance in a modifiable local client. Clearly distinguish local personal evidence from future server-authoritative ranked assessments (ADR-005). No surveillance or mandatory AI. During restricted assessments integrated AI cannot access hidden answer keys or bypass rules; allow exit to study and later retry. Accessibility accommodations do not imply dishonesty. Timing optional, only for meaningful speed-related criteria or additional challenges; do not use speed as general mastery proxy or block ordinary completion with hidden timers.

## Lifecycle and durability

Draft definition -> validated -> committed revision. Ready instance -> in progress -> submitted -> evaluating -> finalized passed/failed, or interrupted/abandoned/unavailable/error (recoverable where safe). Save progress for resumable modes; freeze instance and evaluator revisions; distinguish active time from idle/pause, respect declared conditions and accommodations. A timed attempt interruption follows declared policy, not silently counted as success. Evaluation records raw results before transactional finalization. Idempotently derive task result, lesson status, evidence and reward eligibility from finalized outcomes; no direct AI writes to learner score, completion or XP. Re-evaluation under changed rules creates a new explicit outcome, not retroactive mutation. No automatic network dependency for required course completion; missing local resources produce explicit blocked state.

## Mastery evidence and adaptive review

Proposed objective-level evidence dimensions: knowledge (understand/explain), application (implement/debug/design under relevant conditions), retention (successful retrieval after meaningful elapsed interval). Do not average unrelated quiz results into a fake precise competence number; distinguish no evidence from unsuccessful performance. Use recent, relevant, sufficiently diverse qualifying results, difficulty/coverage, independence and recency; PD-06 specifies aggregation and levels. Suggested interpretable states: unverified, developing, demonstrated, consolidated, review recommended (not necessarily mutually exclusive; review is an overlay). Evidence is not erased when review is due; confidence/recency can change. One success on an easy familiar item cannot establish mastery of an entire technology.

Provide a Review Queue derived from objectives, last successful retrieval, previous errors and due dates. Begin with a transparent configurable deterministic spaced-repetition schedule (illustrative successful intervals 1, 3, 7, 14, 30 days; reset/shorten on difficulty or incorrect recall; tune from real use). Mix concept retrieval, application and transfer, not only identical multiple-choice questions. Offer short daily review sessions, optional reminders, voluntary skip/reschedule, no punitive streak loss. Correct feedback after response with explanation and links to relevant lesson/concepts. Offline scheduling works from local data; AI can propose fresh practice but never silently award mastery. Retention evidence requires actual delayed retrieval, not merely elapsed time. No automatic XP for idle time; PD-06 defines reward policy.

## User experience and acceptance

Present objective, conditions, question/task and relevant resources clearly; show actual progress and actionable feedback, score/pass, weak objectives and subsequent review suggestions. Distinguish practice feedback shown during activity versus restricted assessment feedback after submission. Preserve readable UI and accessible keyboard interaction. No distracting reward animation mid-assessment. Ensure language and technology version fit the assessment.

Acceptance cases:
- A learner completes all core tasks but fails final assessment: lesson remains incomplete; retry passes and completion derives once; advanced tasks update Full Completion without hidden achievements.
- A single lesson item reused in another course yields separate genuine attempts but not duplicated evidence/rewards for the same attempt. Course progress and mastery remain distinct.
- Correct alternative code passes behavior-based tests; evaluator/infrastructure fault is reported as error, not learner failure; required runtime missing blocks with clear reason.
- Practice reveal does not create independent evidence; allowed assisted work is recorded; fresh independent attempt may qualify. Local app does not claim anti-cheat guarantees.
- Freeze question revision, choices, parameters and scoring rules through update/restart; old attempts retain original feedback. Repeated submission creates no duplicate events.
- Insufficient pool and duplicate variant constraints show explicit limitation; malformed schema or invalid/zero-weight evaluator cannot pass.
- A delayed correct retrieval produces retention evidence; mere time elapsed does not. Review queue reschedules on missed or failed review, with no punishment or forced access lock.
- Fully offline core lesson completion, deterministic feedback and durable attempt/review history work without AI. QA tests scoring boundaries, partial credit, critical criteria, retries, revision compatibility, timing/assistance and accessibility.

## Accepted decisions and deferred detail

The maintainer accepted the unified assessment engine, official/personal/imported question bank, scope types, default pass criteria (80% plus explicit critical criteria), practice/assisted/independent evidence distinctions, retry and feedback behavior, evidence dimensions and adaptive spaced review. The default threshold may be adjusted by validated author policy. Numerical intervals, detailed mastery aggregation and other implementation parameters remain provisional pending qualification; PD-06 defines skill/class/XP mechanics, PD-08/09 execution and PD-10 AI support. No assessment engine, data corpus, scoring implementation or tests have been created by this decision.

## Iteration A implementation note

Iteration A implements v1 weighted deterministic single-choice evaluator: score >= configured percentage plus all critical criteria, immutable attempts, idempotent submission UUID with conflict detection, first qualifying criterion evidence scoped by revision/activity, practice excluded. Feedback returned only for submitted questions; local assistance unverified, no mastery/XP projection. See [v1 contract](iteration-a-format.md).

## Iteration C implementation

Iteration C adds delayed review from actual weak or studied objectives, frozen native single-choice variant and deterministic grading, due intervals 1/3/7/14/30 days, failure reset, postpone without penalty, five lifetime reward slots per objective. Fresh distinct prompt when unused, explicit reused variant otherwise, assistance remains unverified. Correct and incorrect retrieval observations retained independently from XP, no practical certification. See [contract](iteration-c-contract.md).

## Iteration D implementation

Iteration D supports scenario-only Core/Advanced tasks (no questions, 100% threshold, explicit model block/objective/metric predicate) with native verified observation, exact source/session/version and numeric answer. A real failure/attempt uses the existing transaction; ordinary submitActivity cannot bypass a scenario. Final remains authored MCQ covering all objectives. Evidence is theory/unverified with modelObservation, not practical or unaided mastery. See [contract](iteration-d-contract.md).
