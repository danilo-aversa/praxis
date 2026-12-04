# 04 — Testing & QA

Updated: 2026-12-04 UTC. Iteration C #32 / QA #35 final integration; [PR #38](https://github.com/danilo-aversa/praxis/pull/38) draft. Direction owns merge/acceptance.

## Current evidence
- Regroup fixture lacked Final coverage, independently reproduced 47354978661; QA 65f937b6 valid fixture, unchanged anti-farming assertions, bounded path diagnostics. UI c009446c corrects rail and native Switch. Exact focused 4cd76caf [47355228454](https://github.com/danilo-aversa/praxis/actions/runs/47355228454) PASS both OS 4/4 oracle, 2/2 policy/clock, 13/13 IPC, 5/5 UI; actual path deletion/restart/return and seven captures each. UI owner 47355136719 stress 27/0 errors + C5/5+B5/5 both.
- Full source f5bc5005 [47355480946](https://github.com/danilo-aversa/praxis/actions/runs/47355480946) Dev 228dbe24/UI c009446c/QA 65f937b6 + main docs. Visual repeat 3beadf14 [47355653004](https://github.com/danilo-aversa/praxis/actions/runs/47355653004) PASS both. QA manually reviewed all 38 images via 47356008403; 10 changed prior + 2 unchanged Studio + 7 C per OS; QA approval #35 7414671907, UI review requested #34 7414670941; byte equality 47355905606 pending. No unapproved refs committed.
- Exact integrated build 5644d19e [47355490894](https://github.com/danilo-aversa/praxis/actions/runs/47355490894) PASS both, artifacts 15852901521/15851887341. Direct tree differs from full source only build trigger and other role checkpoints. Independent package gate e0919c71 initiated; final namespace and acceptance still pending.

## PD-15 — #18 open
Paired actual B→C Reader-equivalent packages: Windows 47349461119 p95 nav 70.23→61.35ms, first 111.35→107.44, concurrent 66.62→49.03, startup 428.91→498.80, combined wake+backup outlier 6463 vs 117ms. Linux 47348696872 nav 65.96→65.89, first 81.40→80.89, concurrent 34.30→44.99, Reader PSS 441.38→435.58, Home 371.26→370.41 MiB (>300), startup 1826→1824 extract-and-run. Larger C workload pending. No budget waiver, causal resolution or low-end hardware claim.

## Handoff
Complete exact integrated source, reviewed 19 refs/OS and repeated equality, independent actual package and Linux namespace, PD-15 reports. No validation branch merge or public release. See tests/qa/README.md.
