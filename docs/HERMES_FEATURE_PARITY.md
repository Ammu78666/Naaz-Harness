# Naaz Harness 2.0 — Hermes feature parity and integration matrix

Updated: 2026-12-31

## Product rule

The shipped product remains **Naaz Harness**: Naaz name, Naaz logo, Naaz installer identity, Naaz settings and Naaz support/update channel. Hermes is an upstream technology reference and (where selected source is adapted) an attributed dependency—not the product brand. Do not ship Hermes/Nous logos, OAuth credentials, product copy or upstream release binaries.

Upstream repository: https://github.com/NousResearch/hermes-agent  
Audited upstream snapshot: `efc18139e7fde40a6d82f79cf6ca8b27ad83d367` (see `HERMES_UPSTREAM_AUDIT.md`). Re-check the live upstream head before importing code.

## Feature parity matrix

Status means status in the current Naaz branch, not an assumption based on upstream availability.

| Hermes area / technology | Current Naaz baseline | 2.0 integration target | Status |
|---|---|---|---|
| Agent loop and tool orchestration | Bounded TypeScript AgentRuntime, registered tools, lifecycle events | Isolated Hermes-compatible Python runtime behind versioned JSONL IPC; preserve cancellation and budgets | Planned |
| Model/provider adapters | Naaz model adapters and fallback configuration | Review and selectively adapt provider routing, streaming, retries and usage accounting; retain provider-neutral config | Partial |
| Sessions and persistence | SQLite sessions, messages, FTS5 memory, embeddings | Import compatible session/compaction ideas; migration-safe persistence and export | Partial |
| Memory and context compaction | Durable facts, deduplication, compaction, semantic retrieval | User-inspectable memory, scoped recall, compaction events and controls | Partial |
| Skills | Bundled/custom skills and GitHub SKILL.md installation | Agent Skills-compatible import/export, metadata, permission review, isolated execution | Partial |
| Subagents | Bounded helper agents and scoped implementation delegates | Delegation tree, isolated context/workspaces, budgets, progress and cancellation | Partial |
| Cron / scheduled jobs | No complete durable user scheduler | Persistent timezone-aware scheduler, retries, pause/resume, run history and notifications | Planned |
| Messaging gateway | No full multi-channel gateway | Pairing/access control and adapters for supported channels; each adapter separately tested | Planned |
| Browser | Constrained Moli browser navigation/extraction/interactions | Browser backend abstraction, profiles, encrypted state, approval gates and audit trail | Partial |
| Terminal backends | Workspace-bounded tools and Docker isolation | Restricted local backend first, then Docker/SSH after threat-model review | Partial |
| Computer use | No complete desktop computer-use agent | Permission-gated desktop control, screenshots, action validation and kill switch | Planned |
| Voice / audio | No complete Hermes-style voice loop | Streaming speech input/output, transcription, clear recording indicators and opt-in | Planned |
| Hooks / events | Lifecycle hooks and observability | Event-driven automation with signed webhook secrets, allowlists and replay protection | Partial |
| Checkpoints / recovery | Durable checkpoints and rollback support | Reconcile with runtime tool actions and add recovery tests | Partial |
| Desktop / frontend | Naaz Electron + React UI; Naaz redesign is committed | Hermes-grade workspace capabilities redesigned with Naaz brand and navigation | In progress |
| Installer / updater | Naaz Windows NSIS packaging and GitHub draft updater | Runtime packaging, Python dependency bundling, clean-install/upgrade/rollback tests | In progress |
| OAuth / integrations | User-configured provider credentials and MCP integrations | Own OAuth clients, least privilege, account linking and explicit consent | Partial |
| Analytics / usage | Naaz observability and estimated cost metrics | Per-agent/project budgets, token usage, task quality and export | Partial |

## Integration order (do not skip validation)

1. **Inventory and freeze contracts:** map upstream runtime entry points, tool schemas, provider interfaces, config, session store, skill loader, scheduler, gateway and terminal backends. Record the exact upstream SHA and license files.
2. **Runtime boundary:** define a versioned JSONL protocol with request IDs, typed envelopes, schema validation, bounded message sizes, structured errors, cancellation, deadlines and graceful shutdown. No raw shell command assembled from model output.
3. **First vertical slice:** start/stop the Python runtime from the packaged desktop app, perform a health handshake, send one user turn, stream events, cancel a run, and prove that malformed/oversized messages are rejected. Keep it behind a feature flag until packaged Windows tests pass.
4. **Provider and tool adapters:** port only coherent modules whose dependencies and license terms are understood. Keep Naaz permission checks authoritative; upstream tools cannot bypass Naaz policy.
5. **Persistence and memory:** define explicit migrations and rollback. Never let two runtimes concurrently own the same SQLite tables or mutate the same session.
6. **Skills and delegation:** import compatible skills with permission manifests and review; isolate subagent contexts and enforce concurrency/cost budgets.
7. **Browser, terminal and computer use:** one backend at a time, with threat model, sandbox, allowlists, user approval and end-to-end tests.
8. **Scheduler and messaging:** durable jobs and per-channel pairing/access control; do not expose a public gateway by default.
9. **Voice and advanced UX:** opt-in audio, clear capture state, accessibility, recovery and offline/error states.
10. **Release:** clean Windows VM install/upgrade/rollback, signed release where available, license/SBOM audit, diagnostics and user-facing release notes.

## Runtime protocol draft

The boundary is a newline-delimited JSON stream (one JSON object per line). Every message includes `protocolVersion`, `requestId`, `type` and a typed `payload`. Initial message types:

- `hello`: protocol negotiation and runtime capabilities.
- `run.start`: user turn, session ID, selected agent and bounded execution options.
- `run.event`: streamed text, tool status, plan progress or usage events.
- `run.cancel`: cancellation request for an active run.
- `run.result`: terminal status and structured result.
- `runtime.shutdown`: graceful shutdown.

The host must reject unknown protocol versions, duplicate/invalid request IDs, unexpected message types, invalid payloads and messages over the configured byte limit. Stdout is protocol-only; diagnostics go to stderr. Secrets are passed through a protected environment/config channel, never protocol logs. Tool execution remains subject to Naaz-side policy and user approvals.

## Security and licensing gates

- Keep the upstream MIT license and copyright notice for any copied/adapted source and include all applicable third-party notices.
- Use Naaz-owned Google OAuth client credentials; never reuse Nous Research's registered client ID or secret. Verify provider approval and scopes before enabling an OAuth flow.
- Review all dependencies, assets, provider terms and messaging platform policies before redistribution.
- Treat model output, imported skills, browser pages, tool arguments and external messages as untrusted input.
- Destructive file changes, sending messages, publishing, purchases and account changes require explicit user approval.
- Keep secrets out of Git, logs, telemetry, crash reports and exported diagnostics.
- Do not advertise a matrix item as shipped until its code, tests and packaged-app path have passed.

## Immediate implementation checkpoint

- [x] Naaz 2.0 branch and branded desktop redesign.
- [x] Windows/Linux desktop CI build, typecheck, tests, eval and E2E for the current UI commit.
- [x] Upstream architecture and licensing audit.
- [x] Feature-by-feature parity matrix and staged integration order.
- [ ] Implement the runtime protocol package and contract tests.
- [ ] Vendor the first pinned, minimal Hermes runtime slice with license notices.
- [ ] Bundle Python runtime into Windows installer and test startup/upgrade/rollback.
- [ ] Port capabilities incrementally with end-to-end tests.
