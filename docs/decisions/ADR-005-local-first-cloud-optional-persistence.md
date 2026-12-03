---
id: ADR-005
title: Local-first, cloud-optional persistence
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-001, ADR-002, ADR-003, ARCH-OVERVIEW, FEAT-COURSE-FORMAT, FEAT-LEARNING]
---

# ADR-005 — Local-first, cloud-optional persistence

## Decision

Confirmed by the maintainer on 2026-12-03 (Infrastructure Step 05, revised proposal).

Praxis uses a hybrid local persistence model and permits optional future shared services. Core study, local courses and personal progression must not depend on a network connection, account, AI provider or remote database. Supabase/PostgreSQL is the preferred candidate for future shared services, not an immediate integration or mandatory dependency.

## Data ownership and storage

| Category | Authority and storage |
| --- | --- |
| Authored courses, original study materials, assets and coding projects | Local filesystem; portable, versioned documents |
| Private progress, quiz attempts, skill evidence, XP, preferences and optional AI history | Local SQLite; personal records are authoritative |
| Library metadata and full-text search | Local SQLite, including FTS5; derived indexes are rebuildable |
| Credentials and tokens | OS-backed protected credential storage; never exported with courses |
| Official knowledge and assessments | Curated, versioned published content; downloaded or bundled local copy |
| Community profiles, ranked assessments and leaderboard projections | Future server-authoritative service; voluntary participation |

Use stable content IDs, revisions and relative asset references rather than absolute paths as identity. Preserve historical attempts when content changes. Keep local annotations and AI explanations separate from official content.

Use the built-in node:sqlite module as the first experimental persistence candidate behind a narrow adapter. Qualify availability, SQLite version, FTS5, transactions, migrations and backup inside actual packaged Electron on Windows and Linux. If it is insufficient, investigate better-sqlite3 explicitly rather than silently replacing the accepted candidate. Keep slow synchronous database work away from critical UI/main-process paths; use a worker when warranted. Prefer prepared statements, foreign keys, transactional migrations, a single writer, recoverable atomic imports and WAL on supported local filesystems. No ORM, vector database or blanket database encryption initially.

## Data location and portability

Separate application installation from user data. Proposed defaults: Windows %LOCALAPPDATA%/Praxis; Linux $XDG_DATA_HOME/praxis (fallback ~/.local/share/praxis); macOS ~/Library/Application Support/Praxis. The user can choose the data root during first-run setup, before creating substantial application data, and override individual storage categories. OS-standard locations are suggestions, not mandatory storage roots. A minimal per-user bootstrap pointer may remain in OS-standard configuration storage. See [storage management and janitor](../features/storage-management.md) for directory selection, migration and lifecycle requirements. Avoid live SQLite databases on network or synchronized filesystems.

Organize praxis.sqlite, library/ (courses with assets), sources/, workspaces/, runtimes/, cache/, logs/ and backups/ as needed. Backups must use a consistent SQLite-aware operation rather than raw copying a live database; include durable content and progress, exclude credentials by default, and support external destinations. Cache is disposable. Same-disk backups do not protect against disk loss.

Course interchange uses versioned JSON documents validated by JSON Schema within ZIP packages. The proposed extensions .praxis-course, .praxis-lab and .praxis-backup are not finalized. Do not mix private learner data with shared course packages. Use OS-backed encryption via Electron safeStorage's supported API, with session-only credentials when durable secure storage is unavailable; no plaintext fallback for durable secrets.

## Mandatory storage lifecycle management (2026-12-03 amendment)

The maintainer requires a functioning, automatically tested Storage Manager and Janitor from the first runnable foundation build. Every managed writer registers an ownership category and lifecycle policy; temporary files, failed operations, stale staging data and bounded caches must not accumulate indefinitely. The Janitor must never infer that an unknown file or durable user record is disposable. User-defined directories may contain unrelated files and must not be recursively cleaned as a whole. Cleanup is restricted to positively identified Praxis-owned disposable data, excludes active resources, and supports inspection and manual cleanup. See [storage management and janitor](../features/storage-management.md) for scope, behavior and acceptance tests. The foundation issue must cover this requirement.

## Official Knowledge Base

Praxis will curate common educational content: a computing glossary, encyclopedia, standardized question bank, skill and class registries, learning paths, and potentially challenges and course catalogs. Each published record has a stable ID, language, revision, provenance and license. AI can explain or suggest corrections but must not silently overwrite official definitions.

Start with repository-hosted, versioned content packages bundled with the app or distributed through GitHub Releases. Validate and atomically activate local snapshots; preserve an offline copy. A future remote provider may distribute the same logical records without changing the domain model. Define narrow provider-independent ports when implementing relevant features; avoid speculative generic sync infrastructure.

## Optional community services

Supabase is the preferred future candidate for PostgreSQL, optional authentication, shared content delivery and server-side operations. Public official content may be accessible without an account; community participation requires an optional account, explicit consent and opt-out/deletion. Personal data remains local by default; personal cross-device synchronization is a separate possible future feature.

Separate Personal Progress from Ranked Progress. Do not treat editable local XP or skill values as trustworthy competitive scores. Ranked results should derive from comparable official assessments, versioned scoring rules and server-side validation. A modifiable desktop client cannot guarantee cheat-proof assessment. Evaluate abuse controls, costs, privacy and moderation when community features are implemented.

If Supabase is introduced, use explicit grants and row-level security for exposed tables, server-authoritative scoring and curated-content writes, and never distribute privileged service keys in the client.

## Qualification and scope

No Supabase project, SDK, remote schema, credentials, authentication, synchronization, local database, migration or backup implementation is authorized merely by accepting this ADR. Qualify the local storage baseline during foundation work and implement remote features only when needed. This decision defines ownership and architectural direction, not a finished storage implementation.

See [ADR-001](ADR-001-desktop-platform.md), [architecture overview](../architecture/overview.md), [course format](../features/course-format.md), and the [revised Step 05 proposal](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7379173944).
