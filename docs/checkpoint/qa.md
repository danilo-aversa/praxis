# 04 — Testing & QA

Updated: 2026-12-04 UTC. Iteration C #32 / QA #35 in progress; [PR #38](https://github.com/danilo-aversa/praxis/pull/38) draft. Direction owns merge and acceptance. B accepted main f65092d2 CI 47321572748 / QA 47321572736 PASS, previous B package 47311965369 PASS.

## C evidence
- Independent oracle, real service clock, native IPC, actual UI and PD-15 workload implemented on qa/iteration-c-progression. Initial exact C c82f0e47 [47347710985](https://github.com/danilo-aversa/praxis/actions/runs/47347710985): 4/4 oracle, 2/2 real policy/clock and 11/11 IPC scenarios per OS, typecheck/build pass. UI first 2 groups pass, third stopped on changed coverage label; corrected test to current observed-evidence terminology. Overall FAIL; no final acceptance.
- Full source 8fd347a4 [47348590109](https://github.com/danilo-aversa/praxis/actions/runs/47348590109) (Dev 07f8b3bd/UI 7d1f9cce/QA de694e6b), package build 6a1d7c87 [47348682203](https://github.com/danilo-aversa/praxis/actions/runs/47348682203), additional anti-farming and missing-history scenarios b6796e93 targeted e0fae0fb [47348987861](https://github.com/danilo-aversa/praxis/actions/runs/47348987861). Gates pending. Do not auto-update visual baselines.

## PD-15 — #18 open
Exact B packaged targeted [47345698295](https://github.com/danilo-aversa/praxis/actions/runs/47345698295) PASS both. Reader p95 Win/Linux nav 75.09/65.95 ms (prior 313.41/214.95); ordinary input 31.67/32.72, concurrent 53.19/47.34 (>50 Win); first-open 100.31/101.18. Windows action/post-action readiness 31.64/45.78 p95, max readiness 82.15; concurrent max 73.21 with action 70.24 + verification 2.97; no no-op samples. Linux Reader PSS 433.50 MiB, Home 370.94 (>300), startup 2395.02 extract-and-run. Hosted repeat not causal resolution; Dev handles separate worker trace. Expanded 25/500/12,500/2,000 corpus (full option 100/2,000/50,000/10,000), actual IPC and UI metrics; not yet qualified. No waiver or hardware claim. #18 comment 7413455151.

## Handoff
Require exact integrated source, actual packages/checksums and Linux namespace, manual reviewed references and exact comparison, retain A/B and AST. No validation branch merge or public release. See tests/qa/README.md and PR #38.
