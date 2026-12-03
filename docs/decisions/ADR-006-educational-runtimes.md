---
id: ADR-006
title: Educational runtimes and execution modes
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-002, ADR-003, ADR-005, FEAT-LEARNING, FEAT-STORAGE-MANAGEMENT]
---

# ADR-006 — Educational runtimes and execution modes

## Decision

The maintainer approved Infrastructure Step 06 on 2026-12-03, with a reservation about the proposed name Simulation because it overlaps conceptually with Laboratory. The architecture is accepted; **Explorer** (Concept Explorer) is the proposed replacement working label, pending confirmation of final UI terminology.

| Mode | Purpose | Execution boundary |
| --- | --- | --- |
| Explorer (working label; formerly Simulation) | Understand concepts through interactive models, diagrams and visual experiments | Declarative native components; no arbitrary imported code |
| Laboratory | Write and execute exercises, inspect results and run assessments | Explicit execution within a qualified restricted environment |
| Workspace | Develop real software using projects, shell, Git and toolchains | Trusted user-authorized native development environment; not a sandbox |

The modes are complementary learning tools, not mandatory linear stages. No code executes automatically on course import/open. Course or AI content cannot silently launch tools, install packages or escalate permissions.

## Runtime Manager

Provide a central Runtime Manager to detect existing installations and offer optional managed installations. Resolve exact runtime requirements per course/project, support multiple versions, and configure per-process environments without silently changing global PATH or requiring administrator privileges. Development Node/Electron versions in ADR-003 are distinct from educational runtimes. Course manifests declare requirements rather than arbitrary installation commands.

Prefer upstream tools and distributions rather than implementing a package manager from scratch: official Node distributions, pnpm/TypeScript, uv for Python, rustup/cargo for Rust, separate SQLite exercise databases, and later LLVM/Clang, OpenJDK, Go and Git. Evaluate mise as an optional candidate, not a mandatory dependency. Verify exact versions, distribution integrity, licensing and Windows/Linux compatibility when introducing each runtime. Do not install all languages at startup.

Integrate every managed runtime, download, cache, staging directory and package-manager store with the Storage Manager and Janitor (ADR-005). Respect per-category paths, report space usage, clean failed installations and preserve runtime versions required by projects. Never automatically delete external toolchains. Avoid uncontrolled writes to default OS data directories; document unavoidable external-tool exceptions.

## Execution

Use a typed execution broker with explicit working directory, environment, stdout/stderr, exit status, cancellation, process-tree cleanup and enforceable time/memory/output limits where supported. Do not expose application credentials to execution contexts.

Laboratories require a demonstrated restricted execution boundary. Child processes, workers, Node vm or Node permissions alone are not sufficient security sandboxes for hostile code. Evaluate browser/WASM execution for JavaScript, isolated disposable databases for SQL and Pyodide for Python; WASI/Wasmtime is an optional candidate for compiled-code exercises. Restrict host bridges and network by default. Never use the application database for SQL exercises. Do not enable untrusted executable content until the isolation boundary has been tested. Where unavailable, make the limitation clear and offer trusted workspace execution only with explicit user authorization.

Native workspaces run with the user's OS privileges. Package installation hooks and native commands are trusted actions and require explicit authorization; cwd separation is not a security sandbox. Containers/VMs and OS-specific sandbox backends may support advanced labs later. Docker, Podman and WSL are not mandatory prerequisites. Treat terminal output as untrusted data.

## Educational editor and terminal

Monaco Editor and xterm.js are selected implementation candidates; add them when the relevant features are built. Integrate actual shells through a platform PTY adapter for trusted workspace mode. Introduce Language Server Protocol and Debug Adapter Protocol support incrementally rather than implementing each language's tooling from scratch. Use native React/SVG declarative components for concept exploration.

## Implementation and qualification

Suggested delivery order: interactive concept models; JavaScript and SQL labs; TypeScript and Python; real terminal and Git; Rust; C/C++, Go and Java; further runtimes and advanced environments. The initial offline reader/scaffold does not require installing runtimes; storage ownership and architectural boundaries apply from the foundation.

For each runtime, verify detection, version resolution, custom paths, installation/cleanup and interrupted operations on Windows and Linux. For executable labs, verify cancellation, resource limits, actual isolation from private data and credentials, no automatic execution, and relevant network restrictions before claiming isolation. Verify trusted workspace launch and terminal behavior separately. Do not introduce a custom multi-language VM.

No runtime, editor, terminal, sandbox or dependency has been installed or tested by this ADR. The approved decision concerns architectural direction; exact backend choices and qualification remain implementation work.

See [Step 06 proposal](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7379504854), [ADR-005](ADR-005-local-first-cloud-optional-persistence.md), and [learning experience](../features/learning-experience.md).
