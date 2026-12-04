# 04 — Testing & QA

Updated: 2026-12-04 UTC. Iteration C accepted; D Interactive Learning #39 / QA #42 active. Direction owns merge/acceptance.

## Baseline
- C exact main [47363600738](https://github.com/danilo-aversa/praxis/actions/runs/47363600738) PASS both OS; C actual package/namespace/uninstall acceptance 47356437184 SUCCESS. #38 merged.
- PD-15 #18 open: C concurrent Reader Windows 54.81ms >50; Linux Home PSS 369.75MiB >300, Reader 427.41, Profile 448.91. No waiver.

## D current work
- [PR #45](https://github.com/danilo-aversa/praxis/pull/45) draft, inherited branch qa/iteration-d-interactive. Independent native oracle 561 sorted search cases + stack/queue/BFS and rejection [47367154689](https://github.com/danilo-aversa/praxis/actions/runs/47367154689) PASS both OS. Earlier exact a3ab0f83 [47370032100](https://github.com/danilo-aversa/praxis/actions/runs/47370032100) PASS both OS 12 service + 5 UI groups each.
- Extended QA e1e4cd19, Dev 3e38ed55, UI c12a7bbd, exact 064e2907 [47370664864](https://github.com/danilo-aversa/praxis/actions/runs/47370664864) SUCCESS both OS 13 service + 5 UI groups each, including graph/queue grading, compatible/changed revisions and anti-duplication. UI latest b563e489 focused 47370699459 SUCCESS both OS separately.
- Diagnosed UI-only 47370648335: A/B/C outdated schema v5 expectations; existing QA fixtures explicitly drop owned v6 tables and verify migrated state. Linux 17/19 references changed, review required. QA-only 47370904736 lacks D native registry; missing build causes cascades. Foundation 47370904752 Windows 52/54: two 5s timeout tests content.test.ts:71 and learning.test.ts:66, Linux PASS; no assertion defect proved. Exact integrated rerun required, no timeout increase.
- QA 21dd2dbb instruments actual click→pending DOM, prior confirmed history, click→durable history separately; preserves existing readiness and import overlap. No paint-time claim. Exact integrated source [1696ab50](https://github.com/danilo-aversa/praxis/commit/1696ab506f407902bd25f950a0a9d6bd3f21c64a9c238726c89ae5cb1fc0208f) = Dev 3e38ed55 + UI b563e489 + QA 21dd2dbb, 250 verified tree blobs, only validation branch qa/validation-d-combined. [47376342926](https://github.com/danilo-aversa/praxis/actions/runs/47376342926) design-system PASS; Windows/Linux desktop running at last read. Dev #40 requested exact integrated Foundation/packages; UI #41 requested review/repeat. No approval of PNG references.
- PD-15 extended 47370664864 Win/Linux p95 ms: step IPC 14.31/5.18, UI step 70.71/77.14, open 69.02/64.77, navigation 81.50/90.35, concurrent durable readiness 1842.72/223.51 (max 1843.12/224.42), overlap 20/20 both. Prior concurrent p95 1358.09/1314.63 and 1857.36/224.43. Linux idle PSS 330.07 MiB >300; Win private commit separate metric. No waiver or hardware qualification. Pending feedback is not a durable-latency fix.

## Handoff
Complete exact integrated full-source and actual package/namespace/restart/uninstall gates; manually inspect and independently repeat 27 visual paths per OS with UI owner. Review actual pending samples and queue/import timings with Dev, keep #18 open. PR #45 draft; no validation branch merge or scope E. See tests/qa/README.md.
