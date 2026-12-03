# UI/UX baseline

Status: initial principles; concrete visual identity, layout and component tokens are not yet designed or accepted. UI/UX owns this evolving specification and its implemented design system.

- Prioritize legible, concise, visually informative learning content, consistent native semantic rendering and accessibility.
- Do not use chat transcripts as the canonical reader; AI-generated lessons are structured documents.
- Explorer (working label), Laboratory and Workspace support different learning activities; consult ADR-006.
- Core study, library and settings must be useful without AI or login.
- First-run storage selection, per-category overrides, usage inspection and cleanup are required; see [storage management](../features/storage-management.md).
- Use centralized CSS and reusable React components; respect [ADR-002](../decisions/ADR-002-language-and-architecture.md).
- Keep UI controls understandable and avoid displaying internal implementation complexity to beginners.
- Use real empty, loading, error and unavailable states; do not present unimplemented functions as working.

UI/UX should develop the design direction, information architecture, components, interaction and accessibility conventions incrementally. Document decisions with the implementation, including links to actual components. Do not import an unapproved design system or invent a final palette in this baseline. Design choices affecting product scope or shared contracts are coordinated with Direction and Development.
