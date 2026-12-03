# UI/UX baseline

Status: visual direction, navigation, typography, theme families and graphic motifs accepted by the maintainer (2026-12-03); component token tuning and rendered qualification continue. Track [#4](https://github.com/danilo-aversa/praxis/issues/4) and the [mandatory shared library](design-system.md). The first library and renderer slice is implemented on this PR; runtime qualification is pending.

## Product principles

- Prioritize legible, concise, visually informative learning content, consistent native semantic rendering and accessibility.
- AI-generated lessons are structured documents, not canonical chat transcripts. Explorer (working label), Laboratory and Workspace support distinct activities (ADR-006).
- Study, library and settings work offline without AI or login. Do not expose dead controls or require a provider before learning.
- Centralize CSS tokens and reusable React controls; respect ADR-002. Prefer native semantics over custom widgets. No extra UI dependency initially.

## Foundation information architecture

First launch enters storage setup before substantial data is written. On completion open a minimal local workspace. Use a persistent compact vertical Activity Bar for global navigation (Home and Storage settings in Foundation; additional areas only when functional). Horizontal tabs/subnavigation are contextual to an area. A collapsible secondary sidebar can contain lesson trees, files or other contextual navigation. Use a page heading and flexible primary content region. Home contains a concise local-library empty state; import, study, Laboratory and Workspace actions appear when implemented, not as inert navigation. The OS window frame is sufficient initially; no custom title bar. Settings is always reachable after setup. No account or onboarding carousel.

## Visual identity — maintainer direction

- Combine Digital Laboratory (professional technical tools, disciplined geometry, dense when appropriate) and Interactive Atlas (visual, exploratory, interactive learning). One coherent product language, not separate skins per area. Avoid a consumer-app aesthetic and excessive rounded cards.
- Five interchangeable, extensible theme families: Spectrum (indigo/violet, default), Blueprint (blue), Botanical (green), Graphite (neutral with warm accent), Aurora (teal). Separate family from Light/Dark/System mode; System is the provisional initial mode chosen by UI/UX. A theme changes semantic tokens, not component API, layout or diagram meaning. Keep status/data visualization tokens distinct from brand accents; verify contrast in each supported variant.
- Prefer geometric, squared forms; provisional radius scale 0/2/3/4/6 px for technical indicators, buttons, fields, panels and dialogs. Circular geometry only for meaningful nodes or controls. Preserve hierarchy with spacing, alignment and layered surfaces. Typography: Space Grotesk for headings; IBM Plex Sans for interface and reading; JetBrains Mono for code and technical metadata. Bundle licensed fonts locally for offline use; until assets are available use explicit system fallbacks and do not claim exact font rendering.
- Motion direction: fluid to rich, expressive and visually polished, especially for transitions and educational visualizations. Motion communicates spatial relationships, interaction feedback and learning concepts; no gratuitous delay, repeated distraction or loss of keyboard focus. Respect reduced motion; provide controls for instructional animation when relevant. Exact animation choreography will evolve with features.
- Scientific motifs: use Grid for coordinate/plot and simulation contexts, Dot Matrix for technical canvases or restrained header textures, Circuit for architecture/hardware-themed headers or illustrations. All three are part of the visual language; use sparingly, not behind dense reading text or controls. Motifs are decorative unless they encode real data. Decorative motifs are hidden from assistive technology.
- Motion tokens: micro 120 ms, control 200 ms, layout 300 ms, expressive 500 ms (initial values); ease-out for entrances, continuity of shared elements, no animation blocking input. Reduced motion removes nonessential travel/animation. Educational simulations may run longer with explicit controls.

The initial single-indigo light palette and soft radius values are superseded as a design proposal; the prior static contrast check does not qualify any new theme. Do not lock those earlier tokens into the production library. Implement the accepted direction in `src/renderer/ui/`, using the living gallery and QA gate in [design-system.md](design-system.md).

Use a compact vertical Activity Bar (initial width 48–56px) and flexible content; optional contextual sidebar around 220px only when relevant. At narrow widths collapse contextual panels and stack fields/actions; retain accessible navigation names and keyboard focus. No document-wide horizontal scroll at 640 CSS px; long paths wrap, and individual content such as code can scroll locally. Respect text zoom, reduced motion and keyboard use. Do not introduce icon-only controls without accessible names and tooltips.

## First-run and storage recovery

1. Show the actual service-provided recommended root and explain that courses, workspaces and settings remain on this computer. Offer the default or Choose folder; selected path is visible and wraps. Native picker cancellation preserves the current selection.
2. Validate through the storage service. Show validating, valid, or actionable invalid/unavailable status adjacent to the path. Do not infer writability or free space in the renderer.
3. Explicit Continue/Use this location commits the validated selection. Prevent duplicate submission; display progress or an honest busy state. A failed commit remains on setup and retains the selection for retry. Do not write to an alternative root without a new choice.
4. An unavailable previously configured root is a recovery state, not new-user onboarding: offer retry and only supported recovery actions. Never present an empty replacement library as the original data.

## Storage settings

Follow [Storage management](../features/storage-management.md). Use one page with clearly separated Data location, Storage usage and Cleanup sections.

- Data location: effective root and Change location; categories list resolved paths and whether inherited/overridden. Choose or reset an override through the service. Changes to live data follow the relocation flow, not a cosmetic path edit.
- Usage: show category name, resolved path, measured size (unknown is distinct from zero), and applicable retention or protected status. Display actual inspection time when available. Refresh is explicit; a failed refresh does not relabel stale values as current. Avoid a chart if totals are unknown.
- Relocation: show source, proposed destination, validation and explicit confirmation. Present reported progress or indeterminate activity. Disable conflicting operations; cancellation only when the service supports it. Failure/interruption preserves old authoritative data; success shows the actual effective location. Source deletion, if supported, is a separate confirmation with its own scope; no automatic original removal.
- Cleanup: show last actual outcome, protected data explanation, and Preview cleanup. List eligible categories and service-reported estimate, including exclusions/unknowns when available. Empty preview says nothing is eligible; failure offers retry. Confirm a fresh preview before executing; stale preview requires reinspection. Report actual reclaimed bytes, partial failures and refreshed usage. Never display estimated bytes as actual deletion or treat protected/unknown data as selectable trash. No generic filesystem-delete control.

## Components and interaction states

Initial reusable units: application frame, page heading, button, field/label/hint/error, status notice, loading/empty state, confirmation dialog, path display, storage category list and result summary. Render native buttons and inputs; use headings/landmarks and meaningful names. Modal confirmation traps focus, supports Escape when cancellation is safe and restores focus. Errors identify affected controls; status/progress uses appropriate live announcements without flooding. Keep current content visible during refresh when still valid; distinguish unavailable, loading, error, empty and success. Do not use disabled placeholders to imply functionality.

Development owns shared contracts, main/preload and storage effects. UI components consume the agreed typed service; no direct filesystem access, invented channels or false success. UI-only fixtures belong to tests, not production paths. Entry-point ownership is coordinated with Development in #4.

## Verification and handoff

UI/UX will test render/state transitions against the real agreed contracts once available. QA independently checks keyboard-only setup/navigation, visible focus, contrast and wrapping at 640/1024/1440 CSS px, folder-picker cancellation, validation and commit errors, unavailable configured root, category unknown/zero sizes, refresh failure, override and relocation success/failure, empty/stale/failed cleanup preview, and partial cleanup results. Actual Windows/Linux desktop tests must verify persistence, effective paths, preservation and reclaimed bytes through the real service; a fixture-only renderer test is not evidence of filesystem behavior. Record actual runs and limitations in the PR and checkpoint.

Native lesson rendering is the next milestone (#2); keep its layout independent of storage UI. Expand this specification alongside implemented components, not with speculative feature screens.

## Initial library implementation

Public entry: [`src/renderer/ui/index.tsx`](../../src/renderer/ui/index.tsx); shared CSS tokens and primitives are colocated. The first slice provides theme/mode selection, Button, Select, Activity Bar, frame, page heading, notices, path display/list and empty state. `src/renderer/main.tsx` uses the real first-run bridge, retains existing accessible setup names, and displays actual configured paths. Settings currently changes appearance for the active session; durable preference persistence, bundled font assets, recovery/inspection/cleanup/relocation wiring and further primitives remain pending. The three font families are declared with system fallbacks, not bundled. Developer gallery: run `pnpm exec vite src/renderer`, open the served URL with `#gallery`; the gallery imports actual components and is gated by Vite DEV. Production build excludes the development branch. No new dependency or privileged contract. Token contrast tests cover all ten family/mode combinations including accent on selected/hover tint; visual QA and actual CI remain required.

## Visual economy and layout quality

Use the least visual structure that expresses the information hierarchy. Default sections are unboxed; a surface or outline must identify a distinct interactive object, an editable boundary, a tool canvas, or a necessary state. Never outline both a grouping wrapper and every child by default. Use spacing and a subdued single separator for adjacent sections; controls retain visible boundaries and focus. Keep related controls together, with more separation between unrelated groups than inside each group. Use 8–12px intra-group gaps and 24–32px inter-section rhythm as initial defaults; dense toolbars, code, tables, and data canvases may differ intentionally. Reading/help prose is approximately 45–75 characters wide; paths and dense technical content may use available width. Focused forms use a narrower measure (initial 720px outer width); settings use a flexible 960px maximum; genuine workspaces may occupy the window. Empty states need not fill the viewport with decorative boxes. Align section headings and content to a shared grid. Do not add dummy content to satisfy a density metric.

Copy: remove implementation commentary, repeated headings, redundant descriptions of visible controls and marketing copy from operational screens. Name the action and object directly; keep necessary consequences, validation/errors, unfamiliar concepts, irreversible-action warnings, and accessibility text. Required guidance is not clutter. Avoid putting essential instructions solely in hover tooltips. Use contextual progressive disclosure for optional detail. Motifs and rich motion must reinforce hierarchy, not compete with content.

Automatic audit: use `tests/ui/layout-audit.mjs` as a browser-evaluable layout diagnostic; inspect real rendered geometry, not only source tokens. Hard horizontal document overflow and overlapping visible interactive siblings (outside intentional overlays) are candidate blocking defects; crowding, excessive whitespace, nested fully outlined containers, oversized prose and duplicate visible text are heuristic review findings, not aesthetic verdicts. Reports identify elements, bounds, observed values and thresholds; thresholds may be tuned against reviewed screens, not bypassed to silence issues. See [visual-quality workflow](../core/visual-quality.md). QA owns integration into its existing harness, screenshot baseline review and independent acceptance.

The initial storage screen keeps the effective data root visible and exposes individual category locations through a native keyboard-accessible disclosure. The full resolved paths remain available, including overrides. Grouping and spacing replace row-by-row outlines; show the category details on demand rather than making the entire technical list the default view. This is presentation only, not a change to storage behavior.
