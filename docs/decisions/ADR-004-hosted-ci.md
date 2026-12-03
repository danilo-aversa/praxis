---
id: ADR-004
title: Hosted CI and build infrastructure
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-001, ADR-003, ARCH-OVERVIEW]
---

# ADR-004 — Hosted CI and build infrastructure

## Decision

Confirmed by the maintainer on 2026-12-03 (Infrastructure Step 04).

Use GitHub-hosted standard runners for routine build, test and development packaging. No persistent self-hosted Windows or Linux runner is required. The initial x64 runner labels are windows-2025 and ubuntu-26.04, subject to availability verification during bootstrap; macOS follows later. Hosted images receive updates even when OS labels are fixed.

The primary matrix uses the exact Node 27 Alpha and Electron prerelease candidates from ADR-003 on both operating systems. Node 26 LTS is an optional diagnostic comparison with the same source and lockfile, not a second release target or a substitute for the primary matrix.

## Workflows

- ci.yml: push and pull_request; optional workflow_dispatch. Install the exact toolchain, verify its versions, install dependencies with the committed frozen lockfile, type-check, lint, run unit/integration tests, build, launch Electron and run relevant UI tests on Windows and Linux.
- build.yml: manual trigger or explicit candidate tag; package and smoke-test actual packaged desktop output on both OSes; upload short-lived artifacts (7 days). Do not automatically publish a public release.
- Generate and commit a real lockfile during bootstrap before requiring frozen installs. Prefer pnpm store caching; avoid caching node_modules.
- Use explicit runner labels and verified full commit SHAs for actions. Candidate Node installer: actions/setup-node v7.2.0 with exact version and allow-alpha enabled. Verify availability and behavior; if unsupported, install the exact official alpha archive with publisher integrity verification. No silent downgrade.
- Use Xvfb on Linux when headed Electron tests require it. Playwright's Electron support is experimental; retain a direct desktop launch smoke test. Browser tests alone do not prove desktop or package startup.
- Cancel superseded PR runs, use reasonable timeouts, retain ordinary logs and test reports. Use minimal read-only token permissions for untrusted PR CI; do not expose secrets or execute untrusted PR code under pull_request_target. Any future publishing job has separate, narrowly scoped permissions.

## Consequences

Standard hosted runner compute is free for public repositories under current GitHub terms, subject to service limits; artifact storage, signing and other services may incur costs. Routine development does not require the maintainer's computer to be online. Local hardware testing remains useful but is not a routine CI prerequisite.

The connected GitHub tools can inspect workflow runs and logs and rerun jobs; dedicated manual dispatch and settings mutation were not available during the review. Use push/PR triggers or GitHub's UI when necessary. Repository-specific Actions permissions were not verified because the connector rejected the permissions endpoint.

## Qualification

This is an approved infrastructure decision, not a successful CI result. No workflows have yet been created or executed. Verify runner availability, official alpha installation, frozen dependency installation, type checking, tests, build, desktop startup and packaged output on both target operating systems during foundation issue #1. Record failures and meaningful findings there. Packaging tooling, signing, public releases, persistence and runtime isolation remain separate decisions.

See [ADR-003](ADR-003-experimental-toolchain.md), [foundation issue #1](https://github.com/danilo-aversa/praxis/issues/1) and the [Step 04 proposal](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7378994639).
