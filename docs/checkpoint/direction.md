# 01 — Project Direction

Updated: 2026-12-03. Status: Iteration A implementation delivered in three open PRs; final integration cycle required, not yet accepted.
Milestone: [Offline Learning #2](https://github.com/danilo-aversa/praxis/issues/2). Foundation #1 and #4/#5/#9 closed; Product Design #10 closed; PD-01–15 accepted.

## Baseline and deliveries
- Foundation integrated 15ff1139, acceptance [#1](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7392094326). Exact CI 47200083182, QA 47200083090, build 47200237525 PASS; production-input-equivalent independent package QA 47198301787 accepted. No public release.
- [Dev PR #23](https://github.com/danilo-aversa/praxis/pull/23) head 123afa50925a117fab0489f2ea5a1363076b9e9092f7532709db2844093cfa15: v1 bounded ZIP, SQLite v3, typed learning service, revision-scoped durable attempts/evidence/tasks/anchor; original linear/binary search fixture and long variant. CI 47204477376 and packages 47204466015 PASS Win/Linux, 36/36 tests each; Dev package not final Reader.
- [UI PR #24](https://github.com/danilo-aversa/praxis/pull/24) draft head 3a8d13757e9275f24af72f2906676c9adec20de1a664e7f2a6d57c919ef31ecb includes exact Dev #23; real Library, Home resume, native Reader, diagram/code/quiz, core/advanced/final and history; on-demand module.
- [QA PR #22](https://github.com/danilo-aversa/praxis/pull/22) head a935a435e55681d2b52d776e09c234da96d859bc03e3be99e2930b22478d2a7a: independent fixtures/real service and Reader flows, migration, recovery, offline packages and performance.
- Latest validation-only cee85063 [47207239122](https://github.com/danilo-aversa/praxis/actions/runs/47207239122): actual service 14 scenarios and UI 5 groups PASS each OS, shared audits/AST/PD-15 execution PASS; reviewed baseline FAIL on changed Home light/dark both OS, Studio identical. UI [CI 47207170230](https://github.com/danilo-aversa/praxis/actions/runs/47207170230) Windows PASS, Linux smoke storage inspect after relocation busy error (job 144614444897). Prior combined package source fdebe2f4 and [independent acceptance 47205581732](https://github.com/danilo-aversa/praxis/actions/runs/47205581732) PASS both including Linux namespace; not exact latest.
- Latest actual PD-15 log p95 Win/Linux ms: first lesson 87.1/86.8, cached navigation 63.9/66.7, input 32.3/34.1, long 80.3/82.5, concurrent input 46.7/34.2. Linux Reader PSS p50/p95 323.6/440.4 MiB (<450 study p95); Home idle 311.8/377.3 MiB (>300 objective). Hosted diagnostic, not reference laptop qualification; #18 remains open. No target relaxation.

## Current assignments — Iteration A final integration
- 03 Development [#19 mandate](https://github.com/danilo-aversa/praxis/issues/19#issuecomment-7393076879): fix actual Linux busy race or legitimate service/test synchronization after relocation, deterministic regression, update #23 and deliver final packages.
- 02 UI/UX [#20 mandate](https://github.com/danilo-aversa/praxis/issues/20#issuecomment-7393077736): refresh #24 to exact Dev fix, manual visual review with QA, focused defect fixes only, mark ready when qualified.
- 04 QA [#21 mandate](https://github.com/danilo-aversa/praxis/issues/21#issuecomment-7393078544): reviewed Home and Reader references, preserve blocking gate, verify exact combined source/packages/offline and PD-15, update #22.
- 01 Direction: no merge this turn because draft #24 and actual smoke/visual failures remain. Integrate compatible corrected PRs, never validation branches; verify combined final evidence and accept #2. No further general design or scope expansion.

## Residuals
Strict v1 ZIP subset, exact-byte revision identity, conservative revision-scoped progress, no official corpus/AI/XP/full authoring/search/full-content backup in A. Original fixtures only; official content license pending before publishing corpus. Physical low-end/battery/FUSE, native picker appearance and Windows OS-level disconnect not certified. No public release. See [PD-14](../architecture/system-integration.md), [PD-15](../architecture/performance.md).
