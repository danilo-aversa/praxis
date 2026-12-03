---
id: ADR-009
title: Software license and repository
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-008, FEAT-COURSE-FORMAT]
---

# ADR-009 — Software license and repository

The maintainer selected reciprocal open-source licensing on 2026-12-03: distributed derivative versions must preserve source availability and the freedoms of the original license.

Use GNU General Public License version 3 (SPDX GPL-3.0-only) for the Praxis software and software contributions, rather than Apache-2.0. Version 3 only is the initial interpretation of the selected GPL 3.0 license; no automatic permission for future GPL versions is assumed. The full license text is at the repository root in LICENSE, sourced verbatim from the SPDX license list.

GPL permits commercial use, private modification and redistribution subject to its conditions. Conveyed covered derivative works must be licensed under GPL with corresponding source available to recipients as required by the license. Private modifications and merely providing a network service do not automatically trigger GPL source distribution; any future standalone server component's licensing may be considered separately. GPL does not require independent software or learner documents to be GPL merely because they interoperate with Praxis.

Keep official educational content separately licensed. CC BY-SA 4.0 remains the proposed license for original curated material, pending explicit confirmation; do not apply it yet. User-created, generated and imported courses are not automatically relicensed under the software license; preserve applicable rights, attribution, provenance and content-level license information. Third-party dependencies and materials retain their own licenses. Review compatibility and corresponding source obligations before distribution. Brand and logo rights are distinct from software licensing.

Retain public GitHub repository, main integration branch, topic branches/PRs for substantial changes, Issues, Actions, Releases and Markdown documentation. Apply GPL-3.0-only package metadata when the scaffold is created. Include required notices and access to corresponding source with distributed packages. No separate heavy contribution process.

All nine infrastructure decisions are now recorded; runtime, CI, packaging, storage and integrations still require implementation and qualification. Official content licensing remains a separate decision before publishing that content.

References: [GPLv3](https://www.gnu.org/licenses/gpl-3.0.en.html), [GNU GPL FAQ](https://www.gnu.org/licenses/gpl-faq.html), [license issue #3](https://github.com/danilo-aversa/praxis/issues/3).
