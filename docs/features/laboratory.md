---
id: PD-08
title: Laboratory — executable learning activities
status: accepted
related_to: [PD-01, PD-03, PD-04, PD-05, PD-06, PD-07, ADR-005, ADR-006, ADR-007]
---

# PD-08 — Laboratory

Accepted by the maintainer, 2026-12-03. PD-01–07 and ADR-006 are accepted prerequisites. No runtime, sandbox, editor, assessment engine or laboratory has been implemented or qualified by this proposal. The integrated product-design gate remains binding.

## Purpose and distinction

Laboratory is a structured, restricted environment for actual execution, experiments and practical assessment. Explorer uses native declarative models; Workspace uses trusted native projects and user-authorized real shells. Laboratory is not a full general-purpose IDE or a means to run arbitrary imported setup commands with host privileges. Never silently fall back from restricted Laboratory execution to native Workspace execution.

An Exercise is a bounded activity with instructions, objectives and a verification method where applicable. A Laboratory groups one or more exercises in a compatible environment, optionally with shared fixtures and explicit dependencies. An exercise can be embedded/referenced in a lesson or launched standalone. Laboratory can also support free practice without an assessment or automatic competence claim. Proposed exercise families: implementation, debugging, testing, refactoring, investigation, configuration, optimization and free practice. Categories describe learning intent, not different execution engines. Configuration, multi-process, service and native-tool scenarios are available only when the required isolation capabilities are qualified; otherwise offer a clearly separate trusted Workspace activity where appropriate.

## Domain records

| Record | Purpose |
| --- | --- |
| LabDefinition | Scoped stable ID/revision, title, objectives, concept/skill links, ordered exercise references, environment requirements, permitted capabilities, starter assets, provenance/license and visibility. |
| ExerciseDefinition | Stable ID/revision, instructions, task type, objectives, initial files/fixtures, entry points, editable/read-only regions, evaluator/rubric reference, allowed assistance, optional limits and explicit dependency rules. |
| EnvironmentRequirement | Runtime family and compatible/exact version, adapter/capabilities, declared dependencies, approved resource/network policy and versioned fixtures. Not a shell installation script. |
| LabSession | Learner-owned working copy, selected exercise/revision, resolved environment identity, files, inputs and meaningful resumable state; not the authored template. |
| ExecutionRun | Immutable run identity, session, source snapshot or hash, runtime/version/config, purpose (practice or evaluate), actual status, stdout/stderr and bounded diagnostic/result artifacts, timing/limits. |
| EvaluatorDefinition | Versioned typed behavioral test specification or supported test harness, expected results, criteria, weights, critical tests and permitted feedback. |
| Attempt | PD-05 assessment instance and finalized outcome referencing exact submitted source, evaluator and run(s). Evidence and reward projection remain PD-05/06 responsibilities. |

A course package may embed or reference an exercise/lab revision with declared resources. Reuse existing definitions instead of copying identities. Distinct exercise tasks may share a learner workspace only when explicitly declared; otherwise isolate working copies. Keep authored templates, learner edits, ephemeral run artifacts, durable attempts and grading data separate. A regular Run is not automatically a submitted assessment. A finalized attempt never changes when the learner edits the solution or resets the workspace.

## Learner workflow

1. Open a lab from Reader, Knowledge Base, review queue, learning path or standalone catalog. Show instructions, target objective, environment availability, allowed tools/assistance, expected result and declared assessment criteria. Return to originating anchor when done.
2. Resolve local runtime and capabilities through Runtime Manager. If absent or incompatible, display precise cause and offer user-authorized supported installation or compatible selection. No hidden downloads or global PATH changes. Required core learning must have an offline-capable route once resources are present; missing dependencies are explicitly blocked.
3. Create isolated learner working copy from versioned starter files and fixtures. Preserve prior resumable edits, distinguish new attempt from continuing session. Opening a lab never executes imported code.
4. Edit files using a native integrated editor; run code explicitly with supplied/default input. Display real stdout/stderr, diagnostics, exit status, runtime and execution limits. Stop cancels actual execution; retain meaningful feedback.
5. Inspect result and use optional progressive hints (conceptual direction, relevant reference, targeted hint, partial example, full solution only if appropriate). Record known assistance/solution reveal per PD-05. Allow practice runs and retries.
6. Submit explicitly for evaluation (or complete a narrowly defined deterministic interaction automatically where authored). Freeze source and evaluator revision, execute qualified tests, return criterion results. Finalize only valid results. Success automatically satisfies relevant PD-04 task predicate and may create qualifying evidence and XP under PD-05/06.
7. Save learner files, show next actions and allow return, replay, reset, or export/fork to Workspace with deliberate trust transition. Reset never deletes finalized attempt history or grants duplicate XP.

Do not force a learner to use a large IDE for a two-line exercise. Layout should adapt to simple single-file code, SQL table/query activities and multi-file exercises. Reuse editor components across Laboratory and Workspace where feasible, but not execution permissions. Support syntax highlighting, completion and diagnostics only when actually provided; do not fake a real language server. Monaco is the accepted candidate under ADR-006. Display editor, exercise description, relevant fixtures/files, output and tests; optional contextual tutor and collapsible panels. Actual visual language belongs to CHAT 02 and PD-12.

## Execution and Runtime Manager

Follow ADR-006 and storage management. The broker exposes typed operations for prepare, run, cancel, evaluate, inspect status and dispose, with exact resolved runtime/adapter version, restricted filesystem, working copy, controlled environment variables, explicit input/output, bounded time/memory/output and cleanup. Default deny host/private data, credentials, application IPC and network; no child-process spawning or native host execution unless a later qualified adapter explicitly supports the necessary restricted capability. All imported/AI-generated starter code and test artifacts are untrusted, even if they look benign. No auto-run on import, opening a file, or tutor response. Separate privileged broker from renderer; treat process output as text, not markup or commands.

Runtime Manager detects compatible installed tools and supports optional managed versions, exact resolution and coexistence where relevant. It declares actual installation source, download/size when known, version and capabilities before user authorization; verify source integrity/license and compatibility. Do not equate an installed runtime with a qualified restricted backend. Host Node/Python/Git availability does not authorize arbitrary untrusted laboratory execution. Candidate restricted backends under ADR-006: browser/WASM-based JavaScript execution with qualified isolation, isolated disposable SQL databases, Pyodide for Python, optional WASI/Wasmtime for appropriate compiled languages. A worker, child process, Node vm or mere process-level cwd separation is not a hostile-code sandbox. Verify host bridges, filesystem/credential exclusion, actual network restrictions, limits, cancellation and process cleanup on target systems before enabling execution. SQL exercises never access the application SQLite database. Do not require Docker/WSL/admin setup for ordinary learning. No unsupported backend automatically launches native code.

Proposed delivery order: JavaScript and SQL, then TypeScript/Python, then qualified compiled-language or restricted terminal/Git/system scenarios as capabilities permit. Native real terminal/Git belongs to PD-09 Workspace unless a restricted lab adapter is actually qualified. No arbitrary package installation hooks in restricted labs. Use approved local fixtures/dependency bundles or explicit supported provisioning; dependency availability and lock/version resolution must be reproducible. Do not require installing all toolchains during initial setup. Do not promise universal language support.

All managed runtimes, downloads, caches, sessions, staging directories and temporary run artifacts follow configurable storage paths and ownership/retention. Protect learner source, active runs, evidence and pinned runtime versions. Janitor may remove only eligible owned disposable artifacts. On interruption preserve durable learner edits/attempt status, release resources, allow retry/recovery; avoid leaking processes, temp files or unbounded output. No automatic deletion of external runtimes or projects.

## Evaluation and practical evidence

Use one assessment engine (PD-05) and versioned evaluator registry. For executable exercises prefer behavior-based testing rather than comparing source text to a model answer. Tests specify observable input/output, state invariants, error cases, expected exit/diagnostics or test assertions. Support ordinary cases, edge cases, invalid input when in scope, partial credit and critical criteria. For refactoring use behavioral regression tests and only supported objective structural checks; for optimization use deterministic operation counts or appropriately controlled measured benchmarks, disclose hardware/noise and conditions. For user-authored tests evaluate against qualified fixtures or mutation/known-fault scenarios when supported. Subjective style or architecture feedback may be formative; AI judgment alone cannot gate mandatory offline completion or establish independent mastery.

Provide visible sample tests and optionally hidden verification cases; hidden here means not shown by ordinary UI, not secret from an inspecting local user. Feedback policy differs by practice/assisted/independent modes. Tests and expected outputs stay outside the normal learner editing surface; execute untrusted tests in qualified restricted environment, not privileged app process. Do not expose hidden expected answers to integrated tutor during restricted assessment. For reproducible assessment freeze runtime, evaluator, fixture/seed, source snapshot and aid policy. Grade on an isolated fresh run when declared, independent of mutable practice state. Treat learner-code syntax/runtime failures as criterion failure when the qualified evaluator establishes that attribution; missing backend, harness fault, interruption or non-evaluable run are errors/unavailable, not learner failures. Resource-limit breach is a failure only where a declared learner-code criterion and valid backend establish it; otherwise distinguish infrastructure error. Retain actual result and explanation. No XP for run count or retries alone.

## Authoring and AI

Human and AI use same versioned schemas, editor/preview and validation path. AI can create lab instructions, objectives, starter files, code examples and supported test specifications; cannot install arbitrary runtimes, approve trust escalation, execute imported code automatically, grant XP or directly mark outcomes successful. Validate asset paths, declared runtime/capability compatibility, test definitions, references, weights, resource bounds, accessibility and offline feasibility before commit. Draft incomplete/unqualified material can be previewed as such but must not be presented as a runnable qualified lab or mandatory completion route. Official exercises need technical review and positive/negative fixtures: correct alternatives pass, intentionally incorrect examples fail, edge cases are appropriate, task is solvable, tests are deterministic where claimed. A generated test suite is not proof of quality. AI tutor can inspect explicitly authorized learner code/results and propose hints or changes under PD-05/10 assistance boundaries; user chooses whether to apply changes. No full private workspace disclosure by default.

## Session lifecycle and portability

Definition draft -> validated -> committed. Learner session ready -> editing -> running/evaluating -> completed run or failed/cancelled/unavailable/error -> editing; separate finalized assessment records passed/failed/incomplete. A saved session survives restart with compatible environment and content revision. No silent loss of learner work on runtime change or new exercise revision; retain old state and offer migration/clone where appropriate. Reset starter files is explicit and scoped; preserve learner snapshot or warn/confirm before destructive reset. Attempts remain associated with exact historical revision and source reference. Bound retained run output, preserve evidence and relevant learner work according to PD-13 privacy/retention.

Portable lab package working extension .praxis-lab, or included within .praxis-course; versioned manifest, definitions, allowed starter assets, evaluator/fixture resources, declared environment requirements and provenance/license. Same safe archive validation, staging, atomic import and conflict rules as PD-03/11. Normal lab export does not include credentials, absolute host paths, private results or unrelated learner files. Export solution/project intentionally as a separate user action. Copy/fork to Workspace preserves attribution, user code and relevant files; clearly communicate native trust boundary and require explicit consent before executing native commands. No implicit package install or execution after export.

## Acceptance examples

- Install no runtimes on first launch; a declared lab with missing backend shows unavailable and can be studied without executing anything. An installed host runtime does not make an unqualified lab runnable.
- Launch a qualified JS/SQL lab explicitly, edit/run/stop, view real output and resume edits after restart. A loop or excessive output terminates within enforced bounds; host data/credentials/app DB/network remain inaccessible as specified.
- Two different correct implementations pass the same behavioral criteria, incorrect/edge-case solutions fail. Distinguish learner error from evaluator fault and cancellation; no false pass.
- Freeze source/runtime/test revision for a submitted attempt, then edit/reset/reimport; old result/evidence remains explainable, and retry does not duplicate reward. Automatic Core Task completion occurs only on qualifying success.
- A hidden case is not shown to learner/tutor in restricted mode; local inspection remains possible, so no anti-cheat claim. Revealed solution is recorded as assistance.
- Untrusted starter/test code never executes on import or editor opening, invalid archive or unsupported capabilities rejected without harming existing data. Verify actual isolation on Windows/Linux for each enabled backend.
- Custom paths, runtime cleanup, abandoned sessions and repeated runs respect Storage Manager/Janitor and retain protected source, evidence, external tools and active versions.
- Export/import a valid lab offline, preserve references and rights, omit private learner data; trusted Workspace transfer requires deliberate action and never auto-runs.
- QA exercises actual editor, runtime and broker, test reliability, cancellation, permissions, output bounds, recovery, accessible layout and evidence/XP integration. No PASS claimed for unexecuted or simulated execution checks.

## Accepted decisions and deferred detail

The maintainer accepted lab/exercise separation, activity types, integrated adaptive editor, explicit Run vs Evaluate, behavioral tests/hidden cases and progressive hints, runtime resolution and restricted execution, offline operation, resumable working copies, portability and explicit transition to trusted Workspace. Initial backend choices remain candidates under ADR-006 and require real qualification; exact adapter APIs, schema limits, evaluator support, dependency rules, first lab catalog and layout are not yet finalized. No feature implementation or new specialist assignment in this turn. PD-09 covers native Workspace and Git.
