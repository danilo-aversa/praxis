# 01 — Project Direction

Updated: 2026-12-04. Status: Iteration C implemented in draft PRs; final integration blockers remain, not accepted.
Milestone: [Progression & Review #32](https://github.com/danilo-aversa/praxis/issues/32). Foundation #1, Product Design #10, A #2, B #25 accepted/closed; PD-01–15 accepted.

## Baseline and deliveries
- B integrated 69bc3dcd, [accepted #25](https://github.com/danilo-aversa/praxis/issues/25#issuecomment-7409506850); actual combined source 47312786442 and independent packages 47311965369 PASS both OS. No public release.
- [Dev #37](https://github.com/danilo-aversa/praxis/pull/37) draft 228dbe2448781ee2e2c801956a94dd8e4dc6536dc18639b92a5df046661112ff: SQLite v5, central provisional policy, ledger/claims/deferred recovery, skill/class/evidence/achievement/review/path. Exact CI 47349255214/47349262140 and packages 47349254950 PASS both 52/52, actual IPC smoke; B renderer only. Conservative dedup may under-credit distinct tasks; no fabricated historic XP or practical mastery.
- [UI #36](https://github.com/danilo-aversa/praxis/pull/36) draft 7d1f9cce includes older Dev a1a9dcb2: actual Profile, Results receipts, skills/classes/evidence, achievements, Review and paths; shared controls/lazy routes. CI 47348510460 PASS both, native focused 47348610642 cancelled. Shared stress audit actual regression run 47348510450 job 145094752389: navigation inaccessible at bottom at high zoom. Old A/B schema assertions stale vs v5; updated #38.
- [QA #38](https://github.com/danilo-aversa/praxis/pull/38) draft 2938a609: initial 47347710985 11/11 service, 2/2 policy/clock, 4/4 oracle per OS, not final. Expanded 47348987861 IPC failed both; logs unavailable BlobNotFound, cause unresolved. 19 mandatory visual paths/OS not reviewed/approved.
- Earlier combined package 47348682203 PASS build both. Independent 47349424944 Windows job 145097645781: A14+5, B9+3, C11 service and first four C UI groups PASS; fifth learning-path scenario hangs, parent spawnSync ETIMEDOUT at 600s. Linux executing at observation. No final package acceptance; no increasing deadline to conceal hang.
- PD-15 paired actual B/C Reader-equivalent 07f8b3bd packages: Windows 47349461119 p95 nav 70.23->61.35ms, first 111.35->107.44, concurrent 66.62->49.03, startup 428.91->498.80, wake outlier 6463ms vs 117ms. Linux 47348696872 nav 65.96->65.89, first 81.40->80.89, concurrent 34.30->44.99, Reader PSS 441.38->435.58 MiB, Home PSS 371.26->370.41 MiB. No causal resolution or reference hardware qualification; #18 open, no waiver.

## Current assignments — C final integration
- 03 Development [#33 mandate](https://github.com/danilo-aversa/praxis/issues/33#issuecomment-7414315582): investigate expanded IPC failures, actual service fixes only, final compatible packages and performance evidence.
- 02 UI/UX [#34 mandate](https://github.com/danilo-aversa/praxis/issues/34#issuecomment-7414316641): exact Dev integration, fix high-zoom navigation and path hang, focused regression and visual review.
- 04 QA [#35 mandate](https://github.com/danilo-aversa/praxis/issues/35#issuecomment-7414317793): retrieve/reproduce expanded failure, bounded path diagnostics, all mandatory exact source/visual/package/offline checks.
- 01 Direction: no merge until concrete defects and independent gates corrected. #32 open; next D only after acceptance. No validation branch merge or scope expansion.

## Residuals
Provisional local policy/registry, conservative reward claims and deferred history, no official registry/corpus, AI, ranked/cloud, advanced runtime. Physical low-end/battery/FUSE, Windows OS-disconnect and physical power loss remain unqualified. See PD-05/06/14/15. No public release.
