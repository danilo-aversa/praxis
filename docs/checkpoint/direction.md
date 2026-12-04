# 01 — Project Direction

Updated: 2026-12-04. Status: Iteration B implemented; final integration blockers remain, not accepted.
Milestone: [Content & Knowledge #25](https://github.com/danilo-aversa/praxis/issues/25). Foundation #1, Product Design #10 and Offline Learning #2/#19/#20/#21 closed; PD-01–15 accepted.

## Baseline and deliveries
- A integrated 9a3a28af, exact A main 026444ba CI 47216233868 and QA 47216233795 PASS; independent packaged acceptance 47210234426 PASS. No public release.
- [Dev #30](https://github.com/danilo-aversa/praxis/pull/30) aacefd055: SQLite v4, draft/commit/export, compatible revision mappings, personal graph/FTS5/index recovery/collections. 44/44 tests each OS and Dev packages 47220516748 PASS (A renderer, B backend). Original CC0 sample in artifacts. Optional official catalog not delivered.
- [UI #29](https://github.com/danilo-aversa/praxis/pull/29) draft 80801b83 includes exact Dev: native Editor, same Reader preview, durable draft saves/conflicts, KB/search/collections, shared controls. Exact CI 47222562577 and targeted combined 47222684917 PASS both OS. No duplicate renderer or AI scope.
- [QA #31](https://github.com/danilo-aversa/praxis/pull/31) draft 6e30b7e6: real authoring/recovery/migration/export/fork/knowledge/search, performance, actual source/package QA. Final combined f1a55cdb [47223151405](https://github.com/danilo-aversa/praxis/actions/runs/47223151405): B 9 service + 3 UI groups each OS, A 14 service + 5 UI groups, AST/lifecycle/PD-15 executed PASS; reviewed baseline FAIL both. Repeat extraction [47223757140](https://github.com/danilo-aversa/praxis/actions/runs/47223757140) 20/20 byte-identical across Home/Library/Reader/B captures, not Studio. Changed Studio dialog and 200% text-scale references require explicit review too. No automatic baseline updates.
- Previous integrated packages 47221932043 and independent acceptance 47222078301 PASS both OS. Exact final build [47223449180](https://github.com/danilo-aversa/praxis/actions/runs/47223449180) Linux PASS, Windows FAIL 43/44, content.test.ts:33 5000ms timeout, job 144671429219. Exact independent acceptance 47223572614 provenance FAIL due to failed build. Direction retriggered failed jobs successfully, outcome pending; not final qualification.
- Latest full source p95 Win/Linux ms: typing 9.96/7.91, search UI 68.24/62.96, navigation 45.05/35.24, lesson open 85.31/84.67, concurrent input 10.60/9.87, durable save 817.67/781.85 incl debounce. Linux populated Editor PSS p95 334.8 MiB, Reader 438.0 MiB, Home idle 378.8 MiB. Windows Reader concurrent input p95 52.61 ms. Corpus 21 courses/42 lessons/500 concepts, below PD-15 full target; #18 remains open, no waiver, physical hardware not qualified.

## Current assignments — B final integration
- 03 Development [#26 mandate](https://github.com/danilo-aversa/praxis/issues/26#issuecomment-7407402611): diagnose exact Windows integration-test timeout, verify rerun, fix actual regression or narrowly justified test deadline; exact combined packages, sample artifact.
- 02 UI/UX [#27 mandate](https://github.com/danilo-aversa/praxis/issues/27#issuecomment-7407403288): manual review all changed refs including Studio, focused defects only, update Dev dependency, complete #29.
- 04 QA [#28 mandate](https://github.com/danilo-aversa/praxis/issues/28#issuecomment-7407404047): reviewed B and changed prior refs, retain blocking gate, exact source and actual package/namespace verification, complete #31.
- 01 Direction: no merges due to draft PRs and failed final visual/package checks. Integrate exact compatible final PRs after correction; #25 stays open. Do not merge validation branches. Next C only after acceptance, no new feature scope.

## Residuals
Strict v1 blocks and native archive format, personal KB only; no official catalog/corpus, AI, XP, rich assets, cloud or semantic search. Official content license pending before publishing corpus. Physical low-end/battery/FUSE, native picker appearance, Windows OS-disconnect and physical power loss remain unqualified. No public release. See PD-14/15.
