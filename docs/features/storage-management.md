---
id: FEAT-STORAGE-MANAGEMENT
title: Configurable storage and janitor
type: feature
status: accepted-requirements
tags: [persistence, storage, janitor, foundation]
related_to: [ADR-005, ARCH-OVERVIEW]
---

# Storage management and janitor

The maintainer requires flexible placement of data and a tested janitor from the first runnable build (2026-12-03). This document specifies required behavior; the implementation details and initial retention values below are candidates to validate, not completed features.

## Storage Manager

Provide a central path-resolution service used by every application-managed writer. Distinguish application binaries, minimal bootstrap configuration, persistent user data, managed runtime data and disposable data.

During first-run setup, before writing substantial data, offer a default data root or a user-selected local directory. Allow individual overrides for the database, library/assets, source materials, workspaces, runtimes, caches, temporary/staging data, logs and backups. Additional managed categories (downloads, browser/session storage, update staging, crash dumps, generated outputs) must be routed through the same policy wherever Electron and external tools allow. Document unavoidable operating-system-managed exceptions. Do not silently use AppData for bulk data.

A minimal OS-standard bootstrap pointer may locate the selected configuration/data root. Resolve paths before Electron initialization where required, including userData/sessionData and logs. Apply environment/cwd overrides to managed child processes where supported; external tools may have their own storage behavior. Do not claim control over arbitrary external programs.

Allow later relocation: validate destination, free space and permissions, detect overlapping or unsafe roots, stop affected writers, copy/verify data (SQLite-consistent backup when applicable), switch the pointer only after success, and keep source data until explicit confirmed cleanup. Handle interruption and unavailable external drives without silently creating an empty replacement library. Keep stable content IDs independent of paths. Use a user-selected backup destination; do not assume one disk protects against disk failure.

## Ownership and lifecycle

Classify every managed artifact as durable, reproducible/cache, temporary/staging, diagnostic or managed dependency. Register owners and lifecycle policies when creating a storage category. Use dedicated Praxis-owned subdirectories within user-selected shared locations. Never interpret a selected parent directory as permission to delete its contents.

| Category | Policy |
| --- | --- |
| Courses, sources, progress, annotations, projects | Never automatic deletion |
| Official content snapshot | Retain active and needed offline versions; remove obsolete copies only if safe |
| Cache / reproducible indexes | Bounded by age and size; regenerate as needed |
| Temporary files and failed imports/downloads | Clean abandoned items after grace period and after recovery checks |
| Logs and crash diagnostics | Rotate and cap size/age |
| Runtimes and dependencies | Remove only unused managed versions after reference checks and explicit policy; never remove external installations |
| Backups | Separate retention settings; protect last known good backup and user-pinned copies |
| Unknown files, user-created data, unowned directories | Never automatic deletion |

## Janitor behavior

Implement with the Storage Manager in foundation issue #1, before feature-specific writers proliferate. Provide startup recovery/sweep, periodic bounded cleanup while running, operation-scoped cleanup on success/failure, and manual inspection/cleanup. Do not rely solely on normal shutdown.

Candidate initial defaults: abandoned staging after 24 hours, disposable cache 30 days or 1 GiB, diagnostics 14 days or 100 MiB, configurable. Apply per-category limits; defaults are provisional. Avoid deleting anything active, referenced, pinned or required for recovery. Use leases or operation ownership where necessary, not modification time alone. Do not blindly purge database WAL/SHM, SQLite files, backups, user workspaces or installed runtime dependencies. Do not follow symlinks, junctions or reparse points outside owned boundaries. Revalidate targets before deletion, handle locked files/permission errors without aggressive retries, make operations idempotent and avoid blocking application startup/UI. Unknown ownership fails closed.

Expose a storage settings view with paths, sizes by category, applicable retention, last cleanup result, preview of eligible cleanup and actual reclaimed bytes. Manual cleaning follows the same ownership protections. Avoid a separate daemon, service or custom certification system.

## Foundation acceptance tests

Run unit and integration tests using disposable test roots on Windows and Linux; include desktop smoke coverage for initial directory selection and actual runtime paths. Demonstrate:

- Custom root and independent category overrides persist across restart, including non-system disk paths where available; no unexpected bulk writes to default OS data locations.
- Successful relocation, interrupted relocation, inaccessible destination and restart recovery preserve original durable data.
- Normal and failed operations clean their own staging; stale owned artifacts are removed; repeated cleanup is safe.
- Age and size limits apply to generated cache/log fixtures; active operations and referenced data survive.
- Unrelated files in shared directories, durable documents, learner progress, backups and external tools survive cleanup.
- Symlink/junction/path traversal cases cannot cause deletion outside the owned scope; unsupported platform cases are reported.
- Locked files, insufficient permissions and interrupted cleanup do not corrupt state.
- SQLite-aware backups and migrations do not lose records; WAL/SHM files are not treated as trash.
- Actual reclaimed bytes and errors are reported accurately, and repeated representative operations do not cause unbounded staging/cache/log growth.

These tests evolve with new writers.

## Foundation implementation (Development #9)

The application now uses an OS-standard JSON bootstrap pointer, a temporary setup session with a recorded recovery pointer, and explicit category directories. First-run configuration is journaled; partial empty directories can be retried using the original selections. A missing configured category opens a recovery session rather than creating an empty replacement. The typed IPC status exposes recoveryError, pendingRelocation and restartRequired; restart after selecting paths.

Storage service opens praxis.sqlite in the selected database category, with foreign keys, WAL, transactional schema migrations v1–v2, preferences, learner records, FTS5 and a disposable-artifact registry. Database backup uses node:sqlite backup and integrity-checks the copy before publishing it in the chosen backup category. An ownership journal records incomplete database backups; startup cleans only the specific registered partial files and retains completed backups. A bootstrap marker prevents silent recreation of a missing previously initialized database. This is a database backup, not yet a full content backup.

Janitor currently supports **registered regular files** under praxis-managed in cache, staging, logs, downloads, crashes and updates. Internal writers call create, finish, protect and withStaging; after process restart abandoned active leases are released, then eligibility is evaluated by age/size. Deferred startup and hourly sweeps (up to 128 deletions per pass, 32 in Resource Saver) plus manual preview/cleanup use identical protections. Preferences hold per-category retention and last cleanup result. Inspection distinguishes total and registered bytes; reclaim counts logical file lengths, not physical filesystem allocation. Unknown, pinned, referenced and active files are preserved, as are durable categories. Engine-owned Chromium files or external-tool files are not treated as registered disposable data and are not swept blindly.

Relocation is explicitly scheduled and applied at next startup in an isolated temporary Electron session before normal writers open. A verified pointer switch returns restartRequired; one final restart activates the new real session paths. It validates destination overlap and volume free space, checkpoints closed SQLite with integrity checking, copies regular files/directories through journal-reserved staging, verifies SHA-256 manifests, then atomically replaces the bootstrap pointer. Original directories remain intact. Interrupted verified copies can resume; mismatched or unowned data stops recovery. Cancelling leaves any copies intact; choose a fresh destination or inspect them manually. No automatic old-root deletion. Symlinks/junctions/special files are rejected. Relocation, inspection, cleanup and SQLite/backup operations now execute on a single dedicated Node worker, serialized with no unbounded queue. getStorageOperation exposes actual busy kind and cancellability; inspect and relocation use cooperative cancellation at traversal/hash/copy boundaries. Cancellation does not delete original files or promise instant interruption of native copy. The initial storage configuration and small bootstrap/preference operations still perform synchronous I/O, and setup-session cleanup is synchronous. Main and renderer stay responsive during heavy worker jobs. No byte-percent progress is fabricated. Protection against adversarial concurrent external filesystem changes is not established.

The UI/UX role owns actual settings/recovery screens; see src/shared/desktop.ts for the service contract. Focused Development tests and desktop smoke run in Foundation CI. Independent QA and packaged tests are still required; no acceptance claim for locked files, non-system physical volumes or real power-loss durability yet.

Cycle 3 packaged acceptance verifies actual configured paths, SQLite backup, relocation across two restarts, missing database/directory recovery and offline renderer IPC. NSIS uninstallation preserves durable data. Full-content backup/restore, arbitrary external-tool cleanup, physical drive/locked-file/power-loss qualification remain separate limitations.

Cycle 4: the dedicated storage worker is demand-resident, not a permanent thread. An idle client closes SQLite through a confirmed worker receipt after two seconds and retires the thread. New operations wait for retirement before recreating the owner; recovery of abandoned leases and backup journals only occurs at application startup. Reopening validates configured paths and the initialized database guard. Requests remain serialized and cancellation semantics unchanged. Required recovery and durable writes are not skipped to reduce memory. The actual wake/reopen path is covered by package smoke and independent lifecycle tests.

## Iteration A — shared operation admission

Iteration A final integration: learning and storage operations are admitted through the same bounded FIFO queue; relocation and cancellation are serialized with them, optional maintenance is skipped when occupied. Active operation status/cancellation remain worker-scoped. A genuine full queue, unavailable configuration, restart requirement or service error is explicit, never silently retried.
