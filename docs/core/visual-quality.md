# Visual quality workflow

UI/UX owns visual language and remediation; QA owns independent execution and the integrated visual harness. Keep a single screenshot pipeline for CI. This audit is diagnostic, not a score for beauty.

## Objective and heuristic layers

1. Design-system compliance prevents ad hoc visual primitives and tokens.
2. Layout audit measures actual browser geometry and computed styles. Document overflow and overlapping sibling controls are hard defects unless a specifically documented intended behavior applies. Clipped button content is an error. Small targets, crowded controls, compressed/overspaced marked groups, nested full outlines, insufficient padding inside outlined groups, sparse bounded groups, oversized controls, misaligned groups, unusually wide prose, repeated copy and candidate redundant button instructions are warnings. Thresholds (CSS px) are initial heuristics, not universal aesthetic rules. Do not penalize data canvases, code, diagrams, deliberate overlays or intentional empty states merely for empty space. `data-layout-group` identifies meaningful bounded groups, not every wrapper.
3. Screenshot critique: review actual screenshot at 640/1024/1440 CSS px, light/dark, representative content, errors/empty states, long paths/labels, and later every view. Ask the reviewer to locate specific elements, distinguish evidence from inference, propose a smaller/clearer design and re-evaluate after edits. Compare hierarchy, grouping, focal point, rhythm, text economy, alignment, excessive outlines, compressed controls and unused space. Review screenshot together with role/name/task metadata for semantic copy and discoverability. A screenshot cannot prove intuitiveness or task success; use task-based usability checks as well. Never remove necessary warnings, instructions, or accessible names to reduce text counts. No automatic baseline approval or arbitrary composite aesthetic score. Optional multimodal critique can assist a human reviewer; no external AI dependency or secret required, and no private learner content sent without consent.

## Running

After `pnpm build`, execute `node tests/ui/run-layout-audit.mjs` (Linux with `xvfb-run -a`). This uses real Electron setup/home/settings (collapsed and expanded category paths) and disposable storage. Writes PNG and JSON per screen/width/mode to `qa-output/layout/`; output is diagnostic, not baseline. Includes an intentionally defective isolated HTML fixture and a clean fixture to verify detector behavior. Exit nonzero on actual hard errors or fixture failure. No runtime injection into production. UI/UX supplies the browser function `auditLayout`; QA can call `page.evaluate(auditLayout)` in existing screenshot harness and attach the structured results without a parallel workflow. Expand coverage when new screens become functional; no synthetic fixtures used as proof of production quality.

## Review limitations

Geometry does not know which content is important, detect all overlap across separate layout contexts, establish visual hierarchy, judge prose meaning, or recognize all purposeful whitespace. Heuristics require tuning against actual screenshots and genuine user tasks. Review warnings individually, not by mechanically minimizing their count. A warning-free audit is not visual acceptance.
