# Core — current project knowledge

Read this entry point at the beginning of a new role chat. Follow only the relevant links. Core contains current, durable project rules and references, not daily progress.

## Product baseline

- Praxis is a free, open-source, local-first desktop computer science learning workspace: understand, experiment, build. AI is optional and replaceable; portable structured lessons and deterministic rendering belong to the software.
- Core learning works offline without an account. Optional shared official knowledge and community services may use Supabase later. Personal progress stays local; ranked progress is separate.
- Windows x64 and Linux x64 are first targets; macOS follows. Electron/React/strict TypeScript, modular monolith, experimental toolchain, GitHub-hosted CI. Exact candidates require real qualification.
- Configurable storage locations and a tested Storage Manager/Janitor are mandatory in the initial foundation. No required remote service, paid hosting or persistent local runner.
- Performance is a cross-cutting requirement from Foundation: responsive low-resource offline study, bounded caches and actual regression evidence. See [PD-15](../architecture/performance.md).
- Software license: GPL-3.0-only. Official educational content license remains pending; CC BY-SA 4.0 is proposed.

## Current authoritative documents

| Topic | Read when needed |
| --- | --- |
| Product identity, audience, scope | [Vision](../vision.md) |
| Product milestones | [Roadmap](../roadmap.md) |
| Detailed product and subsystem design (required before feature coding) | [Product design](product-design.md) |
| Architecture and accepted stack | [Architecture](../architecture/overview.md) |
| Consequential decisions (ADR-001–009) | [Accepted decisions](../decisions/README.md) |
| UI/UX principles and evolving design system | [UI/UX baseline](ui-ux.md), [mandatory UI library and checks](design-system.md) |
| Native learning content | [Course format](../features/course-format.md) |
| Reader, tutor, practice and progression | [Learning experience](../features/learning-experience.md) |
| Storage paths and cleanup requirements | [Storage management](../features/storage-management.md) |
| Four roles, coordination and documentation rules | [Workflow and mandates](workflow.md) |
| Contribution and software licensing | [Contributing](../../CONTRIBUTING.md), [LICENSE](../../LICENSE) |

Canonical specifications stay at their existing paths. Keep the index short; update the actual source document, not a second copy in this index. New permanent feature/design specifications may be linked here. Historical references are indexed in [History](../history/README.md).
