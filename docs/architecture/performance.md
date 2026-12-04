---
id: PD-15
title: Performance and resource efficiency
status: accepted
related_to: [PD-03, PD-04, PD-05, PD-07, PD-08, PD-09, PD-10, PD-11, PD-12, PD-13, PD-14, ADR-002, ADR-005, ADR-006, FEAT-STORAGE-MANAGEMENT]
---

# PD-15 — Performance and resource efficiency

Maintainer requirement, 2026-12-03: Praxis must be fast, responsive and practical on modest laptops while traveling, including intermittent/no connectivity and battery operation. This qualitative requirement is binding across Foundation and every vertical slice. The maintainer accepted the proposed numerical budgets, hardware profiles and measurement policy on 2026-12-03. They remain initial objectives subject to actual qualification and transparent adjustment. No performance benchmark, low-end hardware certification or optimization implementation has been performed by this document. Keep accepted Electron modular-monolith architecture; measure and optimize before considering disruptive alternatives.

## Scope and priorities

Optimize time to usable content, interactive latency, smoothness, bounded memory/storage, power use and predictable behavior under load. Reading, local search, ordinary navigation, native semantic blocks, deterministic assessment, review and basic progress are the low-resource core. Compilers, native projects, advanced simulations, AI inference and large imports have distinct resource needs and must not silently make the core unusable. Do not equate time to show a blank shell or skeleton with usable startup. Avoid "fast" false success, stale grades, lost edits, removed accessibility, disabled sandboxing or degraded correctness. Prefer evidence-led profiling over blanket optimization or a new framework. Do not introduce paid profiling services, mandatory persistent agents or custom generic caching framework before concrete need.

## Reference profiles and measurable budgets (initial proposals)

Qualify Windows x64 and Linux x64; macOS later under ADR-001/008. Reference: older low-power laptop, 8 GiB installed RAM, approximately 2–4 physical CPU cores with integrated graphics and local SSD, on battery/balanced settings as available. Low-end compatibility target: 4 GiB installed RAM, 2 physical cores/4 threads, integrated GPU and SSD; test actual offline ordinary study without sustained paging or crashes. Do not assert current OS support, minimum CPU model or 4 GiB compatibility until actual hardware/representative constrained test evidence exists. Document exact CPU, RAM, GPU, OS/version, storage, power mode, display refresh/resolution, background load and application revision; separate hardware measurements from emulated/throttled tests. GitHub-hosted CI is a repeatable regression signal, not certification for old laptops; use constrained representative environment where feasible and real reference device validation for release claims.

Candidate reference budgets for packaged release build, ordinary local offline content, no optional runtime/editor/AI session active:

| Metric | Proposed objective |
| --- | --- |
| Cold launch to usable Home (existing healthy configured root) | p95 <= 3 s; record OS cache/process state; first setup, recovery and migration separate |
| Warm relaunch to usable Home | p95 <= 1.5 s |
| Cached ordinary route navigation | p95 <= 150 ms to usable view |
| Uncached ordinary local lesson open | p95 <= 500 ms to usable first viewport with correct core actions |
| Local indexed search | p95 <= 250 ms from query dispatch to usable first page; report debounce separately |
| Local immediate input feedback | p95 <= 50 ms; no waiting on unrelated IPC/index/cleanup |
| Scroll and UI animation | target display refresh, nominal 60 FPS/16.7 ms at 60 Hz; track frame intervals, p95 and jank; no sustained stutter, no universal FPS claim |
| Main/renderer responsiveness | track long tasks > 50 ms; no avoidable long tasks during ordinary interactions, bounded background chunks |
| Ordinary study app memory | initial target <= 450 MiB total app-process private resident footprint or PSS as appropriate; measure actual platform-specific metric, no cross-platform arithmetic equivalence; report RSS/private commit separately, exclude external runtime processes only when explicitly reported separately |
| Empty Home/idle | initial memory target <= 300 MiB same metric; settled idle CPU average <= 1% of total machine CPU over 60 s excluding explicit jobs; record normalization and sample intervals |
| Repeated operations | no sustained unbounded growth after warmup; compare process footprint, caches, descriptors/handles, worker/child count and disk artifacts after repeated cycles and settling |
| Battery/network | no continuous animation/polling while idle, no automatic large prefetch/download, no repeated offline reconnect loop; compare energy/CPU wakeups on actual hardware where supported |

Budgets are proposed performance objectives, not measured current results or universal hard deadlines. p95 from enough samples (initial 20+ measured per ordinary latency scenario where practical, larger samples for tail analysis; separate warmups; report count, p50/p95/max and individual outliers). Record cold launch definition: process closed, first start with documented OS disk cache state; distinguish truly OS-cold reboot samples from process-cold starts; never clear production learner cache solely to simulate a benchmark. Warm/cold cache state, dataset and viewport fixed per scenario. Metrics include actual readiness/content/interaction and correct result, not just promise resolution or animation start. UI intentionally chosen decorative motion cannot delay access/input. Separate lengthy explicit jobs, setup, migration, import, full backup, index build and runtime provisioning from ordinary latency budgets; measure time, resource use, cancellation and responsiveness during them. Low-end test may have longer latency; candidate targets <= 5 s launch, <= 1 s ordinary local lesson, <= 400 ms indexed first page, smooth usable reading with optional reduced-motion/effects, no sustained paging. Validate attainable budget on actual hardware before final release commitment; adjust transparently with evidence and maintainer review, not silently relax every failure.

## Startup and module loading

Keep bootstrap minimal: resolve configured data root, essential recovery/schema checks, start core service and shell, load required Home/resume data only. Do not eagerly import Monaco, xterm, language servers, provider SDKs, Lab runtimes, every lesson, all official knowledge, Component Studio, whole catalog or dormant features. Use route-/capability-level dynamic imports and measured bundler chunks; load expensive adapters when needed, unload/dispose on close where practical. Do not create a new renderer/browser process per ordinary view. Avoid duplicate singleton services and unnecessary IPC round trips; batch meaningful reads/writes. Do not compromise Electron security settings, context isolation or typed IPC for speed. Defer noncritical index refresh, storage scan, Janitor sweep and update check until after usable view, respecting required recovery and ownership checks. Avoid blank startup or flash of wrong theme; show real recoverable states. Bundle fonts and required resources locally; no CDN gate.

## Data access and persistence

SQLite queries scoped by stable IDs/revisions, prepared statements, suitable indexes and FTS5, paginated results, avoid N+1 query/IPC patterns, full-table scans and huge JSON payloads in hot UI paths. Measure query plans/timing on representative datasets. Use a single logical writer and short coherent transactions for assessment and rewards; keep slow synchronous database, filesystem traversal, hashing, archive extraction, backup, migrations and indexing away from critical renderer/main event loops when warranted. Bounded worker/job queue, cancel/coalesce obsolete work, backpressure and limited concurrency based on resources; no worker per block. Large operations use chunks/yield, actual progress or honest busy state and safe recovery. No database integrity shortcuts, premature acknowledgement, or unsafe write buffering. Debounce/coalesce noncritical reading position/preferences; durable edits and submitted outcomes use actual persistence receipts and safe flush. Do not cache credentials, raw private prompts or hidden assessment keys in unscoped shared caches.

## Multi-tier cache policy

Use cache where measured cost warrants it, not to cache everything indefinitely. (1) Small in-memory weighted/LRU or equivalent bounded cache for hot metadata, parsed/validated current/recent document revisions, relevant indexes/query pages and computed model/derived projections. (2) Persistent regenerable cache for expensive deterministic derived representations, thumbnails, search artifacts and safe prepared resource results where beneficial. (3) Durable offline installed content, authoritative records and pinned assets are NOT disposable cache. Source documents/learner data remain authoritative under PD-11/13. OS page cache is beneficial; do not fight it by unnecessarily loading entire library into JS memory.

Keys include scoped identity, revision/digest, applicable schema/renderer/evaluator/registry/policy version, language and permission/assessment context where relevant. Include dependency revisions for computed projections, theme/scale only for outputs actually affected. On valid mutation/import/commit/catalog update or permission change, invalidate affected entries or use new immutable version key; no cross-user or hidden-answer leakage. Cache miss recomputes from authoritative sources; corruption or mismatch discards only positively owned derived entry. Never use stale attempt/XP/completion state as authoritative; historical grades retain original versions. Cache writes must not duplicate durable content or cause unbounded IO. Register disk caches with Storage Manager/Janitor and follow existing provisional 30 days or 1 GiB disposable cache policy, configurable and per-category; pinned offline content never swept. Propose initial memory cache budget 32–64 MiB total explicitly managed derived cache, tune based on actual measured retained heap and footprint; not total application memory. Respect active leases and pressure; eviction must not lose edits/evidence or destroy offline content. Test cold/warm, stale invalidation, corrupted cache, eviction, repeated navigation and restart. Expose actual cache usage and safe clear via Maintenance; avoid user micromanagement of every cache.

## Reader, rendering and interaction

Load first useful viewport and nearby semantic blocks preferentially; lazily mount expensive diagrams, media, code highlighting and interactive models when near viewport/activated. Use intrinsic dimensions/placeholders to avoid layout shift; maintain stable anchors, search/deep links, keyboard/accessibility order, selection/notes and actual interaction state. For long lists/tree/table consider windowing/virtualization with accessible navigation; for Reader prefer measured incremental sections and lightweight native text rather than indiscriminate virtualization that breaks selection/scroll/print/accessibility. Memoize measured expensive pure transformations, use stable identities and narrow subscriptions; avoid whole-document rerender on timer, pointer move or XP update. Batch layout reads/writes, use compositor-friendly transform/opacity for shell transitions, cancel offscreen animations and animation loops on hide/unmount; use shared design-system motion tokens. Heavy model calculation/diagram layout off critical UI thread where useful, bounded steps/graph sizes, downsample only clearly labeled visual data, never change actual assessment result. Editors/terminal load on demand, limit scrollback/output, dispose sessions/language services/observers/timers/listeners when inactive, preserve durable edits. Avoid embedding multiple heavyweight editor instances for code snippets. Reuse shared renderer/components, no parallel lightweight renderer that changes semantics. Respect reduced motion and accessibility always.

## Offline and travel-friendly behavior

All installed required core lesson content and assets, local search, assessment and review/progression available offline as specified by prior chapters. Make resource readiness/dependencies visible: a cached index alone is not an offline copy. Allow deliberate download of a course/bundle and its permitted required assets before travel; check actual completeness and explain unavailable external/runtime dependencies. Do not imply external AI, GitHub or missing runtime works offline. Optional local prefetch of next likely lesson from installed resources only, low priority, bounded (one or two next relevant lessons as a candidate), cancellable on route change, memory pressure or battery/resource mode; never prefetch entire catalog or make network requests by default. Offline connection failures fast and explicit, with bounded backoff on retry; no repetitive blocking requests or constant poll. Optional network download/update checks use user policy, defer on offline/metered connection when reliable OS signal or explicit setting available. Do not assume battery/metered telemetry is always available.

Propose automatic conservative behavior and optional Resource Saver preference: reduce nonessential decorative motion/animation, disable speculative prefetch, limit background concurrency, defer nonurgent scans/index refresh/update checks and keep inactive tools unloaded. Preserve real task/evaluation correctness, accessibility, durable writes and necessary operation cleanup/recovery; user can still explicitly run required activity. Use actual supported power/memory/visibility signals and manual preference; do not claim adaptive OS capabilities until tested. No background service just for notifications or maintenance. Target no meaningful resource consumption when idle beyond core app overhead, no excessive battery drain from perpetual loops. Local AI/runtimes may be resource intensive; display actual relevant job state, limits and stop, do not auto-start.

## QA, observability and regression gates

Direction owns cross-cutting budgets and prioritization. UI/UX owns renderer load/re-render, route and animation responsiveness, accessible lazy rendering and visual quality. Development owns startup, module splitting, query/IPC/worker/storage/cache/runtime lifecycle and profiling instrumentation. QA independently measures actual integrated packaged app on Windows/Linux, adds repeatable performance scenarios to existing harness (not new permanent chat or redundant CI system). All roles must check relevant performance changes from first Foundation onward. Add lightweight baseline now for existing real startup, route transition, idle and repeated storage/UI operations; track metrics unavailable honestly, no requirement to build future-feature benchmarks now. Record CPU/RAM metric, app process tree, cold/warm data, sample count, dataset and tested revision. Use monotonic timing and actual readiness markers; keep diagnostic logging opt-in/bounded and no telemetry upload. Profile measured hotspots with appropriate Chromium/Electron/OS tools as compatible, not speculative instrumentation overhead in normal use.

Representative fixtures: small Foundation baseline; A/B ordinary two-lesson course and synthetic larger library (candidate 100 courses, 2,000 lessons, 10,000 concepts, 50,000 searchable blocks, realistic text/code/diagrams; stress larger as needed without shipping dummy content). Include long lesson (candidate 100+ mixed blocks), cold/warm and cache eviction, rapid route/search input, actual search first page, repeated open/close at least 50 cycles after warmup, index/import/backup/Janitor during active reading, resource saver and no network, sleep/resume, slow disk/low free space and missing root recovery. Tests grow with delivered features; no irrelevant future scope in Foundation.

CI first establishes actual repeatable baselines and reports comparable measurements, hard failure on correctness, leaked unbounded work, responsiveness functional failures and known deterministic bounds; numerical gates only after calibrated variance/repeatability and relevant runner profile established. Candidate relative regression alert > 20% p95 and meaningful absolute delta versus same-OS/profile baseline across repeated comparable runs; investigate/retest noisy shared-host measurements, never silently change baselines to mask regression. Block material confirmed regression or breached agreed budget until corrected or explicit scoped maintainer exception. Performance is not judged by one fast run, mean FPS or a single Lighthouse-style score. Validate actual reference/low-end experience separately before making claims; CI throttling is diagnostic not physical battery certification. Balance speed against correctness, visual clarity, isolation and accessibility. No additional heavy bureaucracy: targeted tests in existing QA workflows, meaningful receipts and docs with change.

## Acceptance examples

- Packaged app cold/warm launch and actual Home readiness measured on Windows/Linux, baseline resource usage recorded; no optional runtime/editor/AI loads before needed.
- Offline installed course opens and navigates; local search and meaningful assessment work; no network stall. Resource Saver maintains results and reading/edit state.
- Long lesson, complex supported model and large library remain responsive; scrolling, keyboard, focus, note anchors and search work with lazy rendering; no hidden answer disclosure.
- Repeated navigation/import/run/close and cache pressure do not cause uncontrolled process/heap/disk growth; active/durable data protected; stale revision cache invalidated, corrupt cache regenerates.
- Large scan/index/import/backup operation does not block unrelated reading/input; actual cancellation/recovery and committed data preserved; no false progress/receipt.
- Actual idle CPU and app memory measured with transparent metric; compare after inactive tool disposal. On battery or manual saver unnecessary work reduced without correctness compromise.
- Real low-end laptop or documented constrained profile tested; physical hardware and battery results separately labeled. No guarantee of 4 GiB support or FPS until verified.

## Accepted decisions and deferred detail

The maintainer accepted the initial numerical objectives, 8 GiB reference / 4 GiB low-end compatibility target, bounded multi-tier cache, lazy startup/rendering, worker and query strategy, optional resource saver, offline readiness and regression policy. The complete PD-01–15 blueprint is accepted. Concrete measurements, calibrated thresholds, selected cache implementation, supported OS signals and hardware qualification remain implementation work. No benchmark or actual performance test was executed in this design turn. Foundation #1 remains the implementation prerequisite for #2.

## Foundation cycle 3 implementation and initial measurements

A single storage worker owns SQLite and serializes inspection, cleanup, backup and relocation. Deferred startup cleanup begins after the renderer has loaded (30 seconds), periodic cleanup is hourly and capped at 128 deletions (32 in Resource Saver). Durable recovery is not skipped. Preferences are small versioned local JSON; no mandatory network. The package profiling script records actual process-cold configured Home/empty-state readiness, 20 launch samples in CI, storage inspection over 2,000 synthetic 1 KiB files, concurrent preference IPC with operation-overlap observation, and 12 app-process samples at 5 s intervals. Reports include individual observations, p50/p95/max, runner OS/CPU/RAM, process counts/raw memory/CPU and Linux PSS where available. Linux AppImage extract-and-run includes extraction overhead; OS cache is not cleared. Windows working set and Linux PSS are not equivalent metrics. Development package artifacts include profile.json and checksums; independent QA must measure the integrated Technical Atlas Home/navigation and reference-device behavior. No calibrated regression threshold or physical low-end/battery certification is implied.

## Foundation cycle 4 — integrated measurements and resource lifetime

Integrated baseline 275c2e24, packages 47191849778, independent source QA 47192155288 (f5c5b006 differs only in the Direction checkpoint), package QA 47195643499. Package profile after five inspections, without route churn: Linux PSS 285–294 MiB; 20 process-cold launch samples Windows p95 420.8 ms, Linux AppImage extract-and-run 2218.5 ms. Independent 50-route workload: Linux PSS p50 314.4 MiB/p95 377.2 MiB over the existing 60 s window, normalized CPU 0.0416%. UI diagnostic 47195569140 observed Home 299 MiB, Settings 318.7, return Home 319.5, 50 route cycles 375.9, settled 319.9; Tab RSS/PSS and transient allocations dominate growth; DOM counters and JS heap recovered, no demonstrated persistent JS/DOM leak. UI/UX owns targeted lazy disclosure mounting.

Development candidate e8a13034 closes/retire idle storage worker after two seconds with one serialized wake/close protocol and actual SQLite close. Independent QA 47195826980 passed both platforms. Separate-run Linux QA PSS p50 311.9 MiB/p95 378.1 MiB, startup p95 640.7 ms; these are not a controlled improvement or proof of budget compliance. Windows package p95 startup 420.7 ms, storage p95 56.1 ms, concurrent preference IPC 0.5 ms with overlap in all five samples, working set 288–322 MiB; metrics not Windows private-resident footprint. Linux comparison uses exact baseline and candidate artifacts on one runner with the same independent workload and 60 s window; profile summaries and native-launch capability are recorded in the package run. No target relaxation or physical-hardware qualification. Retain the 300 MiB initial idle target; Direction reviews combined UI/Dev evidence before Foundation closure.

Controlled A/B: [package run 47195757405](https://github.com/danilo-aversa/praxis/actions/runs/47195757405), Linux AMD EPYC 9V74, 4 logical cores, ~16 GiB RAM, 1100×733 actual viewport, Resource Saver off. Same runner, unchanged independent QA workload, exact previous integrated AppImage verified by SHA-256, both extracted once, baseline followed by candidate. 20 starts, 96 route samples, 20 scans/input samples and 12 idle samples over 60 s. Baseline/candidate p95: startup 329.9/333.3 ms, navigation 35.6/35.8 ms, storage 10.6/10.2 ms, concurrent UI input 9.18/8.44 ms, preference IPC 0.3/0.3 ms. Idle PSS p50 317.9/314.3 MiB (-3.6), p95 377.7/375.4 MiB (-2.2); normalized idle CPU 0.0374/0.0541%. Small measured reduction, not a confirmed material improvement across repetitions; 300 MiB target still missed after route churn. No artificial GC, metric/window substitution or target waiver. Preserve on-demand worker lifecycle because it actually releases the thread and does not materially worsen controlled latency; combine with UI disclosure change and independently retest. Cold Home package profile candidate PSS 289–296 MiB, a different workload from the 50-route comparison.

Same Linux candidate/runner, 20 samples each: AppImage extract-and-run p50/p95 1816.1/1828.1 ms; pre-extracted AppRun p50/p95 297.3/309.5 ms. Approximately 1.52 s p95 difference is associated with repeated extraction/wrapper overhead, not solely application initialization. The pre-extracted launch is a diagnostic of packaged files, not a new installer or a FUSE measurement. Native launch attempt failed with Playwright process launch error despite /dev/fuse being present; unavailable on tested environment, no native certification. OS page cache not flushed, no true OS-cold or warm resident process certification. Windows packaged p95 420.7 ms. Full profiles, comparisons and actual packages are in artifact 15769467811 (Windows) / 15768928651 (Linux). Direction must assess the combined UI candidate against the unchanged idle target; no architecture rewrite, physical low-end/battery or release claim.

## Iteration A implementation note

Iteration A service implementation uses bounded ZIP sizes/count, one validated lesson at a time, streaming verification of staged file digest, paginated list metadata, one progress query per listed revision, no retained parsed lesson cache, one worker with two-second idle retirement. Existing smoke logs PRAXIS_LEARNING_PROFILE: 20 small (5 blocks) and long (185 blocks) getLesson IPC samples, list samples, real import and observed overlap/preference IPC, idle-wake lesson. This measures service access and IPC, not rendered Reader navigation/layout or calibrated hardware; #18 and independent integrated QA remain authoritative for PD-15.

## Iteration B implementation note

Iteration B: paginated outlines/metadata, one draft lesson per save/read, bounded v1 bytes, no full content preload or persistent parsed lesson cache. Existing single worker handles archive encode/import/export and FTS index. Dirty scopes transactional; query processes at most four pending scopes, explicit rebuild batches scope IDs. FTS exact lookup uses indexed normalized terms and rowid locator mapping, no full index scan for exact term; results bounded. 500-concept synthetic unit benchmark logs PRAXIS_CONTENT_INDEX_PROFILE; packaged smoke logs PRAXIS_CONTENT_PROFILE with actual IPC save/commit/export/rebuild and 20 exact search samples. These are service diagnostics, not calibrated reference hardware or full Editor/Reader latency. #18 remains open.

## Iteration C implementation

Iteration C targets the observed Reader navigation tail: getLesson validates the archive entry as before, retains only one bounded block-ID set with file identity/size/mtime/ctime signature, and saveAnchor reuses it only for that same validated file and lesson. Unchanged anchor plus resume returns without redundant SQLite write; new anchor remains durable. No parsed content cache or worker idle lifetime increase. Host PRAXIS_READER_TRACE=1 emits getLesson resolve/archive/projection and saveAnchor validation/durability stages for diagnostics, disabled normally. Fixed registry/summary projections avoid eager ledger scans; explicit rebuild and migration batches, bounded result pages. Actual packaged comparison and #18 remain open; no PD-15 change.

### Iteration C — paired installed B/C diagnostic (2026-12-04)

Same runner, same B Reader/Home workload, exact accepted B package 02f5e494 (47309362719) versus Reader-equivalent C backend 07f8b3bd (47348366353), checksummed packages and trace disabled for UI measurement; separate 40-sample direct IPC diagnostic with trace enabled. Windows [47349461119](https://github.com/danilo-aversa/praxis/actions/runs/47349461119), Linux [47348696872](https://github.com/danilo-aversa/praxis/actions/runs/47348696872) completed per-platform comparisons. Initial Windows diagnostic harness failed to produce its baseline report; corrected invocation retained on validation-only branch.

| p95 metric (ms unless noted) | Windows B → C | Linux B → C |
|---|---:|---:|
| Reader navigation | 70.23 → 61.35 | 65.96 → 65.89 |
| First lesson open | 111.35 → 107.44 | 81.40 → 80.89 |
| Ordinary Reader input | 32.11 → 32.19 | 34.89 → 34.42 |
| Concurrent Reader input | 66.62 → 49.03 | 34.30 → 44.99 |
| Process-cold Home ready | 428.91 → 498.80 | 1826.47 → 1824.03 |
| Changed anchor IPC | 8.10 → 7.65 | 4.05 → 3.76 |
| Unchanged anchor IPC | 3.14 → 2.55 | 1.98 → 2.07 |
| Lesson IPC | 5.37 → 6.10 | 5.50 → 6.36 |
| Reader idle PSS (MiB) | not available | 441.38 → 435.58 |
| Home idle PSS (MiB) | not available | 371.26 → 370.41 |

Post-idle inspection + database backup (one combined observation, not isolated worker startup) Windows 116.74 → 6463.08 ms, Linux 30.35 → 32.03 ms. Preserve the adverse Windows outlier; no confirmed causal attribution to worker wake or progression. Trace records: 120 candidate stages per OS (B does not emit C trace). No claim of OS-cold/cache-free tests, native FUSE, battery, calibrated low-end hardware or private-resident Windows memory. Linux startup uses extract-and-run AppImage. B→C ordered sequential execution, not randomized; same-runner evidence reduces but does not remove contention/cache/time-order variation. No numeric threshold or test workload changes. #18 remains open: Linux PSS exceeds 300 MiB and concurrent input/wake tails remain variable. No speculative worker-lifetime change, filesystem cache, or durability tradeoff in final integration.

## Iteration D implementation

D uses bounded state and a maximum 128-action history; deterministic replay recomputes only the current prefix. One verified source signature per worker, no full-content cache, no eager registry/session load at Home. Renderer owns offscreen playback cancellation. Dev smoke measures actual worker/IPC model transitions; independent comparable UI/Reader/profile and packaged resource tests remain required. No PD-15 change.

### D final qualification: measured queue contention

Exact delivered integrated package 934296f5 / 47376322900 PASS Windows/Linux. Installed IPC p95 Win/Linux ms: 64-step long search 7.13/2.76, 22 interleaved Reader requests 11.01/4.25, 20 sequence operations 5.87/2.16. This is not a proven long-import overlap or renderer input metric. Independent stage diagnostic 47376620829 (validation-only instrumentation; actual 20 overlapping imports each OS) shows:

| Stage p95, ms | Windows | Linux |
|---|---:|---:|
| Import installation | 72.07 | 38.57 |
| FTS refresh | 1257.37 | 189.60 |
| Main import | 1305.14 | 214.15 |
| Step queue wait | 1259.20 | 176.85 |
| Active Step main execution | 14.90 | 2.42 |
| Actual click to pending DOM | 0.80 | 0.80 |
| Actual click to confirmed DOM | 1270.50 | 179.50 |

Index refresh dominates FIFO wait, not model transitions. Pending feedback retains last confirmed history; not a paint or durable response metric.

Paired validation-only 47377418727 (9cc9a4bb), same runner ordered baseline→candidate, same 20 long imports/actual overlaps each. Only reuse the three existing SQLite INSERT prepared statements within one index scope. No persistent cache, no schema, SQL semantic, savepoint, validation, operation queue or cancellation change.

| p95 ms | Windows baseline → candidate | Linux baseline → candidate |
|---|---:|---:|
| Index refresh | 2135.43 → 1522.16 | 180.24 → 115.78 |
| Step queue wait | 2153.02 → 1537.08 | 157.43 → 86.60 |
| Actual confirmed DOM | 2163.60 → 1548.60 | 160.50 → 89.20 |
| Pending DOM | 0.80 → 0.70 | 0.80 → 0.80 |

Index p95 reduced approximately 29%/36%; Windows index maximum worsened 2317.40→2420.19 ms, import-install p95 also varied materially 172.01→50.35ms without changes to install logic. Same-runner ordered comparison does not isolate all machine/cache variability. Actual typecheck, 61 unit/integration tests and paired workload passed both OS. Adopt only scope-local statement reuse; add injected rollback regression (partial writes restored, dirty scope hidden, successful refresh and separate concept scope verified). No speculative worker/transaction rewrite. Exact updated integrated build and independent tests still required. #18 remains open with prior C and D adverse tails and Linux memory excess. No relaxed budget or calibrated hardware qualification.
