# Independent QA — Foundation

Owner: CHAT 04. Scope: [Foundation #1](https://github.com/danilo-aversa/praxis/issues/1), [QA #5](https://github.com/danilo-aversa/praxis/issues/5). Requirements: [storage management](../../docs/features/storage-management.md#foundation-acceptance-tests), [hosted CI](../../docs/decisions/ADR-004-hosted-ci.md), [distribution](../../docs/decisions/ADR-008-distribution-and-updates.md).

## Run the fixture self-tests

From the repository root:

```sh
node --test tests/qa/storage-fixture.test.mjs
```

No packages, account or application data are needed. Tests create temporary directories and remove only those directories after completion. The fixture records logical file sizes and SHA-256 contents independently of production code; links are recorded without traversal. A junction is attempted on Windows; a directory symlink on Linux. An unsupported link operation is an explicit skip, not a pass. The backup sentinel is plain text, not a SQLite database. Names describing active, pinned, referenced and eligible artifacts are scenario labels, not actual production ownership metadata.

The self-tests deliberately mutate disposable data to demonstrate that the oracle catches lost and changed data and still-present cleanup candidates. They do not execute or qualify the Janitor.

## Product acceptance coverage

Use the real production services/desktop application; do not substitute a test-only implementation.

| Area | Required observation |
| --- | --- |
| Desktop startup/offline | Real Electron window opens; usable workspace without credentials or network. |
| Storage paths | Select custom root, independently override categories, restart and verify actual writes and bootstrap pointer; check OS-managed exceptions. |
| Relocation | Verify data contents after success; interrupt copy or fail destination access and verify original data/recovery on restart. |
| Janitor | Register real ownership/leases, seed eligible and protected files, assert age/size policies, preview/actual bytes, repeated and interrupted cleanup, active/reference protection and bounded accumulation. |
| Boundaries | Verify shared-parent and external sentinels, symlinks/junctions, traversal, durable files, locked files and permission errors. |
| SQLite | Use actual SQLite records and migrations/consistent backups, verify integrity and recovery; WAL/SHM are not cleanup candidates. |
| UI | Check keyboard access, loading/error/empty states, storage configuration and cleanup preview/feedback against UI/UX handoff. |
| Packaging | Launch actual packaged binaries, verify custom install/data roots, portable behavior, data retention and applicable update/uninstall scenarios. |

Run applicable acceptance tests on Windows and Linux with the exact qualified toolchain. Record commit, OS, actual command and Actions run link in PR/issue; explicitly report blocked/skipped cases. Development owns CI configuration and package scripts: coordinate fixture and future product-suite invocation with CHAT 03 in #5. Keep fixtures separate from real user data.

Current limitation: the initial scaffold and production interfaces were absent when these fixtures were implemented. Product test wiring, hosted CI, Windows qualification and packaged application checks are pending. The initial local copy self-test ran on Linux x86_64 / Node 22.16.0 (5 passed, 0 failed, 0 skipped); this is not the selected production toolchain or GitHub Actions evidence.
