# 04 — Testing & QA

Updated: 2026-12-04 UTC. Iteration C accepted; D Interactive Learning #39 / QA #42 active. Direction owns merge/acceptance.

## Baseline
- C exact merge 4d315099 QA 47363041411 cancelled by newer main; [47363600738](https://github.com/danilo-aversa/praxis/actions/runs/47363600738) main 58277d16 SUCCESS all mandatory Windows/Linux design and desktop. CI 47363600787 SUCCESS. Prior actual C packages 47356437184 SUCCESS incl Linux namespace and Windows uninstall retention; C #38 merged.
- PD-15 #18 open: prior C Windows concurrent Reader 54.81ms >50; Linux Home PSS 369.75MiB >300, Reader 427.41, Profile 448.91. No waiver.

## D current work
- Contract fc7d6bb5, directed BFS with search first-match and LIFO/FIFO. Independent native reducer 44d0eec3 differential 07b656e6 [47367154689](https://github.com/danilo-aversa/praxis/actions/runs/47367154689) PASS both OS, 561 sorted search cases plus sequence/graph/validation. Coord #40/#41/#42.
- QA bb83093b: independent real service/authoring/session/reward/migration, native UI, PD-15, 27 mandatory visual paths per OS, existing A–C workflow/package/namespace preserved. Explicit v6 downgrade fixture. No new PNG refs approved. Initial Dev 17cbeab9 typecheck failure 47367033489 reported, later Dev 445f04b1/UI d58f0871.
- Exact targeted validation composition 04285de3 (Dev/UI/QA pins above); actual service/UI/workload run pending. Full exact source, reviewed PNGs and real packages with Linux namespace remain mandatory.

## Handoff
Finish targeted failure diagnosis, exact full integration, inspect/repeat 27 refs/OS with UI owner, verify provenance and actual packages, record #18 measurements. No validation branch merge or public release. See tests/qa/README.md.
