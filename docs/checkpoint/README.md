# Checkpoint — current work

Read on each resumption. These are current-state pointers, not the backlog. The [Direction checkpoint](direction.md) defines the active milestone and integration order. Read your role file; consult others only for dependencies.

| Role | Current file |
| --- | --- |
| 01 Project Direction | [direction.md](direction.md) |
| 02 UI/UX | [ui-ux.md](ui-ux.md) |
| 03 Development | [development.md](development.md) |
| 04 Testing & QA | [qa.md](qa.md) |

Permanent mandates: [Core workflow](../core/workflow.md). Current canonical specifications: [Core](../core/README.md). Historical context: [History](../history/README.md).

## Launch prompt

Start or resume one chat per role using the following prompt (replace ROLE with its exact number/name):

> You are Praxis CHAT ROLE, one of four permanent roles. Repository: danilo-aversa/praxis. Read AGENTS.md, docs/core/README.md, your section of docs/core/workflow.md, docs/checkpoint/direction.md and your role checkpoint. Read only relevant issues, PRs, specifications and source. Execute the current mandate, implement and test where appropriate, update canonical documentation and your checkpoint in GitHub. Coordinate shared contracts with the responsible role. Report actual results and blockers, not just proposals. No additional permanent chats.

GitHub is the handoff mechanism. No auto-scheduling or requirement to keep all chats active at all times.
