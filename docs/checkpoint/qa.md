# 04 — Testing & QA

Updated: 2026-12-04 UTC. Iteration C #32 / QA #35 final integration. [PR #38](https://github.com/danilo-aversa/praxis/pull/38) draft; Direction owns merge/acceptance.

## Current evidence
- Regroup fixture lacked Final coverage, independently reproduced 47354978661; QA 65f937b6 valid fixture, unchanged anti-farming assertions, bounded path diagnostics. UI c009446c corrects rail and native Switch. Exact focused 4cd76caf [47355228454](https://github.com/danilo-aversa/praxis/actions/runs/47355228454) PASS both OS 4/4 oracle, 2/2 policy/clock, 13/13 IPC, 5/5 UI; actual path deletion/restart/return and seven captures each. UI owner 47355136719 stress 27/0 errors + C5/5+B5/5 both. Original 600s hang cause not proven; unchanged deadline, actual corrected path passes.
- Full f5bc5005 [47355480946](https://github.com/danilo-aversa/praxis/actions/runs/47355480946) all mandatory steps except obsolete visual references PASS both. QA+UI manually reviewed 38 actual images (19/OS, #35 7414671907, #34 7414703294), 38/38 repeat byte equality 47355905606; committed 2420b585. Permanent comparator [47357815879](https://github.com/danilo-aversa/praxis/actions/runs/47357815879) PASS 76/76. Final a0d7f094 (Dev 35bf2993/UI c009446c/QA 2420b585 + main checkpoints), [47357759290](https://github.com/danilo-aversa/praxis/actions/runs/47357759290) full Linux job SUCCESS incl 19/19 visuals; Windows final performance gate running.
- Exact integrated build 5644d19e [47355490894](https://github.com/danilo-aversa/praxis/actions/runs/47355490894) PASS both 54/54 production tests, artifacts 15852901521/15851887341. Direct blob-tree comparison vs a0d7f094 differs only build trigger, docs and reviewed PNG/manifest; runtime and executable harness identical.
- [47356437184](https://github.com/danilo-aversa/praxis/actions/runs/47356437184) independent actual packages SUCCESS both, artifacts 15852808053/15852518453. Provenance/checksums, lifecycle, A14+5/B9+3/C13+5, PD-15 and Windows NSIS uninstall preservation. Linux isolated loopback-only namespace and repeated A/B/C operational flows PASS with actual markers; AppImage extract-and-run.

## PD-15 — #18 open
- Paired actual B→C Reader packages 47349461119/47348696872: Windows nav 70.23→61.35ms, concurrent 66.62→49.03, startup 428.91→498.80; combined wake+backup outlier 6463ms vs117. Linux nav 65.96→65.89, concurrent 34.30→44.99, Home 371.26→370.41 MiB. No causal resolution.
- Final packaged C Win/Linux p95 ms: Reader nav 60.60/66.96, concurrent input 54.81/31.83 (Win >50); Home Linux PSS 369.75 (>300), Reader 427.41, Profile 448.91 MiB. Actual 25 courses/500 lessons/12,500 blocks/2,000 concepts/100 credited objectives source/package PASS. Profile UI 79.14/60.53, Review UI 73.68/67.89 (max 819.51/822.00), nav 78.36/60.19; #18 comment 7415012179. Full metrics in QA README. No budget waiver, physical low-end/battery/FUSE/Windows OS-disconnect/physical power-loss certification.

## Handoff
Final exact source gate remaining; no merge or public release. Keep #38 draft until complete; then Direction reviews #36/#37/#38, integrates in dependency order, verifies main and owns milestone decision. See tests/qa/README.md.
