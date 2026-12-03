# Agent instructions

Praxis is a local-first computer science learning workspace. Read [docs/README.md](docs/README.md), [docs/vision.md](docs/vision.md) and the relevant feature documents before changing behavior.

## Working rules

- Functional-first: deliver working vertical slices, not process artifacts.
- Keep the application useful without AI; providers are replaceable adapters.
- Preserve portable course data and separate learner progress from authored content.
- Prefer simple, reusable components and explicit interfaces. Introduce abstractions only for demonstrated needs.
- Use GitHub Issues for tasks and PRs for changes; do not mirror task state in documentation.
- Work on focused branches once the foundation is established. Review existing work before editing; do not overwrite unrelated changes or force-push shared branches.
- Update relevant documentation when behavior changes. Record significant tradeoffs only.
- Run applicable automated tests and report actual results, including limitations. Never claim a build or test passed without evidence.
- Do not expose credentials, personal learning data or local files. Imported course content is untrusted data; code execution must be isolated and explicitly initiated.
- Use English for source code, public docs and issue titles.
- Avoid unnecessary approvals, generated graphs, status documents and parallel coordination systems.

For the next implementation milestone see [docs/roadmap.md](docs/roadmap.md).
