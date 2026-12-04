# 04 — Testing & QA

Updated: 2026-12-04 UTC. Iteration C accepted; D Interactive Learning #39 / QA #42 active. Direction owns merge/acceptance.

## Baseline
- C exact merge 4d315099 QA 47363041411 cancelled by newer main; [47363600738](https://github.com/danilo-aversa/praxis/actions/runs/47363600738) main 58277d16 SUCCESS all mandatory Windows/Linux design and desktop. CI 47363600787 SUCCESS. Prior actual C packages 47356437184 SUCCESS incl Linux namespace and Windows uninstall retention; C #38 merged.
- PD-15 #18 open: prior C Windows concurrent Reader 54.81ms >50; Linux Home PSS 369.75MiB >300, Reader 427.41, Profile 448.91. No waiver.

## D current work
- [PR #45](https://github.com/danilo-aversa/praxis/pull/45) draft; independent real native oracle 561 sorted search cases plus stack/queue/BFS and rejection, [47367154689](https://github.com/danilo-aversa/praxis/actions/runs/47367154689) PASS both OS. QA source/package/namespace gate extensions, 27 mandatory visual paths per OS, existing A–C checks retained. No PNG approval.
- Targeted exact a3ab0f83 (Dev 3e38ed55, UI c63ff9d3, QA 26d48698) [47370032100](https://github.com/danilo-aversa/praxis/actions/runs/47370032100) SUCCESS both: 12 actual IPC groups, 5 UI groups, eight captures per OS, workload executed with observed import overlap 20/20. Migration v5→v6, invalid import receipts, scenario evidence, repeat/replay/copied-course anti-duplication, authoring/roundtrip and missing archive recovery verified on that pin. Earlier 47368368829/47369045936 failures diagnosed and corrected in harness; no false PASS.
- Latest extended QA e1e4cd19 adds compatible/changed authored revision history and independent graph/queue scenario grading with last-action validation and repeat reward assertions. Latest UI c12a7bbd, Dev 3e38ed55, exact validation 064e2907 [47370664864](https://github.com/danilo-aversa/praxis/actions/runs/47370664864) running. Not yet PASS. Prior full 541f9a6c / 47369266631 uses superseded failing harness; not final.
- PD-15 hosted source p95 Win/Linux ms: 47369045936 step IPC 7.53/6.21, UI step 71.34/69.51, open 68.54/64.35, concurrent import step 1358.09/1314.63; 20/20 actual overlap. Successful repeat 47370032100 IPC step 8.18/4.88, UI step 64.15/67.92, open 69.54/71.53, nav 82.41/86.62, concurrent step 1857.36/224.43. Linux idle PSS 331.95 MiB >300; Win private commit separate metric. No causal resolution, threshold waiver or hardware qualification. #18 comment 7416611156, #40/#41/#42 coordinated.

## Handoff
Finish exact latest D full source, actual packages incl Linux namespace, manual review/repeat of 27 references per OS with UI owner; retain visual gate until approved. Dev #40 investigates concurrent work latency. PR #45 remains draft; no validation branch merge or public release. See tests/qa/README.md.
