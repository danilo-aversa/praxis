---
id: PD-07
title: Explorer — interactive concept models
status: accepted
related_to: [PD-01, PD-02, PD-03, PD-04, PD-05, PD-06, ADR-006]
---

# PD-07 — Explorer

Accepted by the maintainer, 2026-12-03. Explorer is the approved name of the declarative mode in ADR-006. This chapter establishes the functional model, not implementation authorization.

## Purpose and boundaries

Explorer makes invisible computing behavior observable through native interactive models: manipulate inputs, predict an outcome, step through a process, inspect state, compare configurations and reflect. It complements Reader, Laboratory (actual restricted code execution) and Workspace (trusted native projects). An Explorer model is an explicitly simplified representation, never claimed to be a real execution trace unless the displayed data actually originates from a qualified real run and is labeled accordingly. No arbitrary imported/AI-generated code, shell, HTML/JS, host bridge or custom universal simulation VM.

The same model may appear inline in a Reader block, open in an expanded focused view, or be discovered and launched independently from a local catalog/Knowledge Base. Use one engine and renderer registry. Return to the originating lesson anchor and retain compatible session state. Explorer is usable without account, AI, network or educational runtime installation, provided its declared model and assets are available.

## Model registry and composition

Native supported model families are implemented and tested by Praxis, composed of shared React/UI primitives and specialized native visual renderers. Each model type declares versioned schema, supported parameters, initial state, valid actions, state transition/reduction, observations, deterministic evaluation hooks, reset/replay, resource bounds, accessibility representation and renderer/editor. Content author chooses a supported model type and supplies validated data/configuration; author cannot register new executable model types through a course or AI prompt. A genuinely new family is implemented in the application, catalog and tests by developers.

Proposed families, delivered progressively according to learning demand:

| Family | Representative models |
| --- | --- |
| Data structures | Arrays, linked lists, stacks, queues, trees, heaps, hash tables, graphs. |
| Algorithms | Searching, sorting, traversal, pathfinding; compare step counts and outcomes on same data. |
| Language and execution concepts | Variables, scope, call stack, recursion, references, type transformations; explicitly simplified semantics. |
| Computer architecture | Binary representation, bitwise operations, registers, memory addressing, cache concepts, bounded instruction-cycle models. |
| Operating systems | Scheduling, virtual memory, process/thread coordination, resource contention; modeled rather than actual OS behavior. |
| Networking | Packet journey, addressing, routing, request/response, latency and bandwidth examples; no actual network traffic required. |
| Databases | Table operations, join/set behavior, indexes, transactions; not a substitute for real SQL execution in Laboratory. |
| Software engineering | Git commit graphs/branches/merges, dependency graphs, component interactions and state machines; modeled rather than actual repository mutation. |
| Mathematical foundations | Logic, sets, Boolean gates, algorithmic growth and numerical relationships. |

Prefer reusable primitives for ordered sequences, nodes/edges, tables, state machines, timelines, bounded numeric values and comparison views. Model-specific transition logic remains tested native code. Avoid an over-general visual programming language, unrestricted expression evaluator, or bespoke component for every example. Introduce generic constrained declarative compositions only when multiple concrete models demonstrate need. Optional finite-state models may use a bounded explicit transition table rather than arbitrary scripting; schema and resource limits must be validated.

## Domain records and lifecycle

- ModelDefinition: scoped stable ID/revision, model type and schema version, title, explanation, learning objectives, concept/skill links, source/provenance/license, configuration, defaults, supported input ranges/actions, applicable technology/version assumptions, referenced assets and optional activity definitions.
- Scenario: versioned starting configuration, instructions, intended observation, permitted controls, optional deterministic success condition, objective/evidence context. Free exploration has no mandatory success predicate.
- ExplorerSession: local learner, definition/scenario revisions, initial values/seed, current declared state, optional bounded action history and replay cursor, status, timestamps; ephemeral UI state need not be persisted.
- Observation/Result: typed meaningful model output and scenario outcome with model/evaluator version; can become a PD-05 attempt result only when explicitly attached to a valid assessment or task definition.

Draft -> validate -> committed revision. Use the same native authoring/preview and revision rules as PD-03; AI proposes model configurations through ADR-007, never new privileged code. Import/export includes model configuration, assets and references; ordinary course export excludes private sessions/results. Validate type/version, parameter ranges, references, shape, action/predicate compatibility, finite numeric values, graph size, transition/step count, execution/time and output/history bounds. Missing or unsupported type is explicit; required activity cannot claim successful completion, existing readable material remains available where safe.

Session ready -> running/paused (where playback is relevant) -> completed observation, or reset/interrupted/unavailable/error. Step-by-step, run/pause, reset, undo/back-step or timeline seek are available where appropriate to model semantics; not all models need playback. Rewind restores prior deterministic state or recomputes from seed/actions; never changes finalized assessment attempts or duplicates credit. Replaying a model is distinct from resubmitting an assessment. Persist meaningful state/anchors with version compatibility; if incompatible, offer reset while retaining prior learner evidence. Do not retain unlimited traces; use bounded history and managed storage.

## Interaction and pedagogical design

Offer controls only when meaningful: bounded numeric/text input, predefined choices, insertion/removal/reordering, parameter changes, step forward/back, run/pause/reset and speed control for playback (not learner scoring). Display inputs, current state, output and explanation of transitions; highlight changed elements with non-color-only cues. Expose relevant metrics with units/definitions, such as comparisons, queue length or simulated elapsed time; distinguish computed model metrics from empirical performance measurements. Comparison mode uses shared inputs and clearly identified assumptions. Support accessible keyboard navigation, textual state/table alternatives, reduced motion and responsive layout; no information conveyed by animation alone. Advanced model controls can be collapsed.

Typical activity: predict -> manipulate -> observe -> explain/verify. Not compulsory for every model. Example: compare binary search with linear search on the same sorted dataset; count comparisons, show visited indices, explain why sorted input is necessary; reject unsorted input for binary search or explicitly demonstrate failure of its assumptions. Another example: enqueue/dequeue in a bounded queue and observe head/tail/size. Free exploration is useful without assessment.

Use meaningful typed scenario predicates (e.g. select a configuration that satisfies a condition or correctly predict a resulting state), not random clicks, elapsed time or mere viewing as proof of knowledge. A Core/Advanced Task can depend on successful scenario completion through PD-04/05, but mastery requires relevant qualifying evidence and declared assessment conditions. Explorer observation alone cannot establish practical code-writing skill. For a required assessment, validate that the scenario is achievable offline and has an appropriate deterministic evaluator. Rewards derive only from PD-06 central policy and unique qualifying events; reset/replay does not farm XP. AI hints are optional and recorded in assessment context.

## Discovery and authoring

Explorer models are reusable resources linked to concepts, skills, courses and tasks. A catalog of installed official/personal/imported models can be searched and filtered locally; Reader may embed a model block or reference a reusable model revision, with expansion for complex interaction. An author may create a model from a registered template, select inputs/constraints, explanatory text, scenario objectives and testable success conditions; preview the actual native renderer. AI follows the same registry/schema and cannot invent unavailable type IDs. If a desired model is unsupported, report the gap and propose a supported alternative or a developer feature request rather than emitting arbitrary executable scripts. Official model publication follows curated technical accuracy and license review per PD-02; personal and imported models keep distinct provenance.

## Acceptance examples

- Same input, version, seed and action sequence yields the same observations; reset and rewind restore expected state without rewriting finalized attempts.
- A search model handles empty input, duplicates, absent target and declared ordering preconditions; a queue handles empty/full boundaries; reject invalid sizes, NaN and malformed config.
- Compare algorithms on the same data and accurately label operation counts as model measurements, not real elapsed runtime.
- Inline and expanded views use same production model/renderer semantics; close/restart restores compatible state; incompatible model revision preserves old assessment evidence.
- Keyboard and textual alternatives convey model behavior; reduced motion, narrow widths and long labels do not hide essential controls or results.
- Missing type, unsupported predicate, invalid references, excessive resource use or attempted active code/host access is rejected or safely reported without execution or fake success.
- A qualifying scenario can satisfy an authored task and record appropriate evidence exactly once; free exploration, replay and failed/interrupted runs do not generate duplicate rewards.
- Entire supported model and deterministic evaluation work offline without AI or external runtime. QA tests native transition/evaluation logic and actual renderer/interaction/accessibility per shared design system.

## Accepted decisions and deferred detail

The maintainer accepted Explorer, reusable native model families, embedded and independent use, constrained authoring/AI configuration, deterministic step and comparison behavior, free exploration versus qualifying assessment, explicit simplified-model boundaries and progressive catalog delivery. Exact supported type IDs, payloads, limits, initial model set, session retention and visual details remain to specify/qualify; no model engine or new runtime has been implemented. PD-08 covers real executable practice.

## Iteration D implementation

Iteration D implements the native v1 registry: sorted integer linear/binary first-match comparison, bounded stack/queue, directed BFS. Versioned persisted actions and cursor, exact course/block identity or personal-demo template, pure preview, native course v2 authoring/validation and export. Explicit scenario-only task uses an actual qualifying model observation and numeric answer through Assessment/Progression, not independent code-writing mastery. See [contract](iteration-d-contract.md).
