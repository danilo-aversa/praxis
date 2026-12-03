---
id: ADR-008
title: Distribution, installation and updates
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-001, ADR-003, ADR-004, ADR-005, FEAT-STORAGE-MANAGEMENT]
---

# ADR-008 — Distribution, installation and updates

## Decision

The maintainer approved Infrastructure Step 08 on 2026-12-03.

Select electron-builder and electron-updater as packaging and update implementation candidates. Verify their exact compatible versions with the experimental toolchain before claiming support. Distribute through public GitHub Releases without a dedicated distribution service.

Initial targets: Windows x64 assisted per-user NSIS installer with selectable installation directory and optional portable distribution; Linux x64 AppImage, with deb/rpm deferred; macOS DMG/ZIP progressively after the relevant signing and notarization decision.

## Installation and data

Separate installation binaries from user data. Respect ADR-005: first-run selectable data root and individual directory overrides, safe relocation and no silent bulk storage in AppData. Portable mode offers an explicit data location, including beside the application where writable. Per-user installation without administrator privileges is preferred when feasible. Desktop and menu shortcuts and startup behavior are optional user choices; no hidden services, startup tasks, global PATH modification or automatic educational runtime installation.

Uninstall preserves personal data and external runtimes by default. Any optional removal requires explicit consent and a clearly scoped preview. Apply Storage Manager and Janitor ownership and retention policies to managed downloads, update staging, diagnostic files and failed operations; document unavoidable OS/installer-managed temporary paths.

## Releases and update policy

Use SemVer, initially 0.x, with Stable and opt-in Preview channels. Preview versions use pre-release suffixes; do not silently migrate stable users to preview. Development builds use short-lived Actions artifacts under ADR-004. Public release publication is a separate, explicitly authorized operation from a trusted version tag, after license confirmation and relevant tests. Build platform-specific packages, smoke-test them, publish release notes, checksums and source tags. Preserve previous known-good releases; never commit compiled binaries to source control. Limit publication credentials to trusted release jobs.

The updater checks for releases on startup and periodically only when enabled. Display version, notes and download progress. Respect user choice about installation timing; apply on confirmed restart or exit after closing writers and protecting SQLite migration data. Manual updates remain supported. Portable and distribution-managed packages may use manual or package-manager updates. Rollback across schema migrations requires compatibility or a suitable backup; do not promise arbitrary binary downgrades.

Verify trusted release metadata and artifact integrity. Checksums alone do not authenticate the publisher. Until a suitable signing and verification policy is qualified, unsigned development builds use explicit manual installation from official Releases rather than silent automatic execution of downloaded installers. Disable updater activity in development/test unless deliberately testing it. Offline study must remain functional.

## Signing and costs

Do not purchase certificates, hosting or other services without a separate maintainer decision. Investigate SignPath Foundation for eligible open-source Windows signing; acceptance is not guaranteed. Unsigned Windows packages may trigger SmartScreen warnings. Evaluate macOS signing/notarization and Apple Developer Program costs or eligible waivers before ordinary macOS distribution. Do not instruct users to disable operating-system protections. Public GitHub release assets have provider limits, including a per-file size limit; verify the current terms when publishing.

## Qualification

Test actual packaged application launch, custom installation and data directories, clean installation, portable behavior, upgrade with existing SQLite records and customized paths, preview opt-in, interrupted downloads, update failures, invalid metadata/hashes, bounded staging cleanup and uninstall preserving user data on Windows and Linux as applicable. Test signing and publisher verification before enabling automatic update installation.

No installer, package, update mechanism, release or signature has been produced by this decision. No paid service has been purchased. The software license was subsequently approved in ADR-009 (GPL-3.0-only); public distribution still requires actual packaging/qualification and applicable content rights.

See [Step 08 proposal](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7380503288), [ADR-004](ADR-004-hosted-ci.md), [ADR-005](ADR-005-local-first-cloud-optional-persistence.md), [electron-builder](https://www.electron.build/), [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases), and [SignPath Foundation](https://signpath.org/terms).
