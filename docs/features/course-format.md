---
id: FEAT-COURSE-FORMAT
title: Native course format
type: feature
status: draft
tags: [courses, interoperability, rendering]
related_to: [ARCH-OVERVIEW, FEAT-LEARNING]
---

# Native course format

A course is an AI-independent learning artifact, authored by people or AI, with a publicly documented schema. It contains semantic content rather than provider-specific output or rendered HTML.

## Proposed package

A ZIP container (working extension .praxis-course; not finalized) containing manifest.json, lessons/ and optional assets/, exercises/ and references. A manifest records format version, stable course identity, content version, title, language, authors, license and ordered modules/lessons.

Each lesson has a stable ID, title, objectives and ordered typed blocks. Initial blocks: text, code example, declarative diagram and single-choice quiz. Future blocks may include tables, timelines, simulations, code exercises and labs.

## Behavioral requirements

- Validate structure, supported format version and references before importing.
- Keep authored content separate from learner progress and secrets.
- Reject unsafe paths, oversized archives and invalid references; never execute imported code automatically.
- Render supported blocks consistently regardless of author or AI provider.
- Store provenance and references when available; preserve attribution and course license on export.
- Version the schema and distinguish unsupported future formats from corrupt content.
- Use stable IDs to support edits, references, search and progress migration.

The first slice may load a bundled JSON course before ZIP import is implemented, but the milestone requires a real portable import path. The exact JSON Schema and package extension will be decided alongside a working parser, examples and tests, not in advance of implementation.
