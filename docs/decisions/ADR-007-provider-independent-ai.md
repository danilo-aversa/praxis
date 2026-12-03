---
id: ADR-007
title: Provider-independent AI and local-first MCP
type: decision
status: accepted
date: 2026-12-03
related_to: [ADR-002, ADR-005, ADR-006, FEAT-LEARNING]
---

# ADR-007 — Provider-independent AI and local-first MCP

## Decision

The maintainer approved the local MCP-first strategy on 2026-12-03 and requested compatibility beyond ChatGPT. Praxis owns learning, rendering, storage, assessment and progression. AI is optional and replaceable. Core functionality must work without any provider, account or network.

Use one standards-based MCP server and shared application use cases, with client-specific installation/configuration adapters rather than separate business logic. The official TypeScript MCP SDK is the initial candidate, pending compatibility testing. Support local stdio first and optional authenticated loopback Streamable HTTP where necessary. Bridge to the same application core and single database writer. No public listener by default.

## External agents and distribution

Prioritize direct local connections with no project-funded hosting, mandatory API key or user-managed tunnel. Candidate clients include ChatGPT Desktop, Claude Desktop, Claude Code, Codex, Gemini CLI, OpenCode and LM Studio. Support varies by client, OS, account, model and protocol revision; certify each with actual read/write tests. Offer guided connection/setup and official client installation packages where supported. Claude Desktop extensions and LM Studio local MCP configuration are candidates for user-friendly distribution. Do not equate local MCP compatibility with public directory approval or free-tier entitlement.

For ChatGPT, prefer a desktop-local plugin, subject to OpenAI partner eligibility, review and platform support. Use official private Secure MCP Tunnel only for eligible development/testing accounts; do not make users configure individual tunnels. Test actual connection and invocation, not merely discovery. Manage optional tunnel lifecycle, credentials, bounded diagnostics and cleanup; no mandatory persistent daemon. A browser-based WebMCP companion is an optional experiment, not a required component.

Remote browser clients cannot normally reach localhost directly. If necessary later, investigate a shared public HTTPS MCP relay (working name Praxis Connect), with OAuth, device pairing/revocation, strict account isolation, outbound authenticated app connections, minimal transient data and bounded retention. Supabase may support account/device metadata but is not assumed to be a complete relay. No hosting or spending authorized now; require a separate decision on costs, privacy, compatibility and distribution. Offline devices must return actual unavailable results, not fake successful writes.

Provide an AI-independent fallback: versioned authoring instructions and schema, structured document import/export through ordinary files. This is not live app control but works with AI clients lacking MCP.

## Integrated inference

Optional future provider adapters may support official API keys, authorized subscription inference (e.g. Sign in with ChatGPT) and local endpoints (Ollama, LM Studio). Do not require these for external MCP usage. Distinguish tool transport from model inference; users remain subject to the selected client's usage limits or API billing. Subscription-authorized inference is not assumed to share ordinary chat allowances. Follow provider policies; never reuse unofficial session credentials, silently fallback to cloud or claim free inference. Start with one tested adapter only when needed. Provider-specific types stay outside domain.

## Shared tool and document contracts

Use one application-level gateway (not a microservice) with scoped authorization, typed requests/results, bounded context, versioned schemas, stable IDs, draft persistence, idempotent writes and revision conflict handling. Reuse the same services as the GUI. No direct unrestricted SQL, filesystem, shell, credential or progression writes. Destructive, external and privileged actions need distinct authorization; ordinary authorized writes should not require confirmation of each block. Follow ADR-006 for executable content.

Begin with capabilities, knowledge search, list/get course, create draft, upsert lesson draft, validate/commit and scoped read-only progress. Exact tool names/contracts are implementation candidates. Prefer short calls and incremental durable drafts; cancellable jobs for long app-side operations when needed. Return actual persisted IDs/revisions and machine-readable errors, not model assertions.

Publish a versioned authoring skill/instructions and catalog of semantic blocks. AI generates structured JSON documents, not arbitrary HTML/JS or layout coordinates. Praxis validates, renders and persists; the tutor can adapt explanations but cannot silently rewrite curated definitions or set XP/mastery. Preserve provenance and revision history. Chat history is optional and separate from canonical teaching documents. Validate imports and never execute imported content automatically.

## Qualification

First implement local MCP and shared authoring contracts, then private end-to-end testing and at least one additional local client; pursue ChatGPT desktop distribution when eligible. Additional clients are incremental compatibility targets, not claims of completed integration. Test malformed data, authorization, retries, conflict handling, disconnects, persistent drafts, real read/write round trips, Windows/Linux packaging and cleanup. External and integrated AI failures must leave offline study functional.

No SDK, plugin, provider credentials, tunnel, account or relay has been installed or created by this decision. No public distribution entitlement, exact inference quota, or production hosting cost is guaranteed.

References: [Step 07 proposal](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7379725671), [zero-hosting refinement](https://github.com/danilo-aversa/praxis/issues/1#issuecomment-7380188671), [Claude Desktop local MCP](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), [Gemini CLI MCP](https://google-gemini.github.io/gemini-cli/docs/tools/mcp-server.html), [OpenCode MCP](https://opencode.ai/docs/mcp-servers/), [LM Studio MCP](https://lmstudio.ai/docs/app/mcp).
