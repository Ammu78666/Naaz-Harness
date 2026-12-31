# Hermes upstream audit — Naaz Harness 2.0

## Snapshot reviewed

- Repository: https://github.com/NousResearch/hermes-agent
- Branch: `main`
- Reviewed commit: `efc18139e7fde40a6d82f79cf6ca8b27ad83d367`
- Commit date: 2026-12-31T17:31:57Z
- Upstream package: `hermes-agent` version `1.0.6`
- Language/runtime: Python package (`requires-python >=3.11,<3.15` in the reviewed `pyproject.toml`), plus TypeScript desktop/TUI packages.
- License: MIT. The upstream LICENSE also includes a separate OAuth/fork notice.

This is a point-in-time source review. Before importing code, refresh the upstream commit SHA and repeat the security/dependency/license review.

## Confirmed upstream architecture

| Area | Upstream entry points / modules | What it provides | Naaz 2.0 approach |
|---|---|---|---|
| Agent runtime | `run_agent.py`, `agent/conversation_loop.py`, `agent/turn_*.py` | Main agent facade, bounded/unbounded turn loop, tool execution, streaming and context handling | Reuse/adapt the core turn engine behind a versioned Python service boundary; do not duplicate the existing TS runtime until parity is proven |
| CLI/TUI | `cli.py`, `hermes_cli/`, `ui-tui/`, `tui_gateway/` | Rich interactive terminal, command dispatch, JSON-RPC gateway | Keep as optional developer mode; desktop remains the primary user experience |
| Providers | `providers/`, `plugins/model-providers/`, `agent/transports/` | Provider registry and model routing across multiple API shapes | Build provider matrix and map Naaz provider settings; do not inherit upstream credentials or Nous Portal assumptions |
| Persistent memory | `agent/memory_*.py`, `persistence/`, `tools/memory_tool.py` | Long-lived memory, session search, context injection and durable stores | Map against Naaz SQLite/FTS memory; migrate only with export/import tests and user controls |
| Skills | `skills/`, `optional-skills/`, `tools/skills_*.py` | Bundled/optional skills, skill management, provenance, review and self-improvement workflow | Adopt compatible skill format and safe install/review model; downloaded skills remain untrusted |
| Scheduling | `cron/jobs.py`, `cron/scheduler.py`, `tools/cronjob_tools.py` | Durable schedules, timezone-aware recurrence, missed-run policy, execution ledger and delivery | High-priority gap candidate; implement only with persistence, consent, run history, pause/resume and timezone tests |
| Messaging gateway | `gateway/`, `plugins/platforms/`, `bots/` | Single host gateway, adapters, authorization, streaming and channel delivery | Add adapters incrementally; each needs pairing, allowlists, secret storage and platform policy review |
| Delegation | `agent/subagents/`, `tools/delegate_task_tool.py`, delegation backends | Parallel isolated subagents and task coordination | Map to Naaz's existing scoped task planner; avoid two competing orchestration systems |
| Terminal backends | `terminal_backends/`, `tools/terminal_tool.py` | Local, Docker, SSH, Modal, Daytona, Vercel Sandbox and plugins | Start with Naaz restricted local/Docker execution; add remote backends only after threat-model and isolation tests |
| Browser/computer use | `browser/`, `tools/browser_*.py`, `tools/computer_use/` | Browser automation, browser sessions and computer-use workflows | Reconcile with Naaz encrypted browser profiles and explicit approvals; do not import broad machine-control permissions |
| Desktop | `apps/desktop/` | Native Electron desktop shell with renderer/backend/Electron capability separation | Use UX and boundary patterns as references only. Naaz's existing Electron app is separate; upstream desktop has its own dependencies and Node >=26 requirement in the reviewed manifest |
| Voice/media | `speech/`, `tools/tts_*.py`, media tools | Speech input/output and media tools | Add optional providers behind feature flags, explicit recording state and separate dependency bundles |

## Important upstream engineering constraints

- Upstream describes one core serving CLI, TUI, Desktop, browser-hosted Webapp, ACP and messaging.
- Agent loop is implemented in `agent/conversation_loop.py`; `run_agent.py` is the public facade.
- Cron is a real scheduler with durable job records, timezone/catch-up semantics, single-tick ownership and bounded execution; copying only a timer loop would not provide equivalent reliability.
- The gateway is designed as one process serving multiple profiles. A per-profile gateway should not be introduced.
- Persistence is abstracted through repository protocols and assembled by `persistence_assembly.py`; SQLite is a backend, not a set of ad-hoc writes.
- Upstream explicitly treats downloaded skills, plugins, model output and external content as untrusted. Preserve this posture.
- Upstream desktop separates Electron machine capabilities, renderer UX and agent backend work. Do not give renderer code direct Node/Electron access.
- Upstream direct Python dependencies are intentionally pinned; the lockfile and environment manager are part of the build contract. Do not casually merge its Python dependency graph into Naaz's pnpm lockfile.

## Initial Naaz parity assessment

Naaz's existing architecture (reviewed on `naaz-harness-2.0`) already includes:
- TypeScript/React/Electron desktop and Fastify HTTP/WebSocket service.
- A bounded TypeScript agent runtime and OpenAI-compatible model adapter.
- SQLite sessions/event history and lexical/optional semantic memory.
- Agent library, built-in/custom skills, MCP integrations and scoped delegation.
- Project tools, permission policy, checkpoints, preview lifecycle and encrypted browser profiles.

Therefore, importing all of Hermes wholesale would duplicate important systems and create conflicting storage, permissions, settings and lifecycle owners. The best first integration target is a small Python runtime package that can run independently and expose typed JSON-RPC/stdio events to the Naaz service. Keep one authoritative owner for each concern.

## Initial feature-gap priorities

| Priority | Candidate | Reason | Gate before shipping |
|---|---|---|---|
| P0 | Runtime boundary and clean Windows packaging | Needed to integrate Python safely into Naaz desktop | Process lifecycle, IPC schema validation, crash recovery, clean install smoke tests |
| P1 | Durable scheduled automations | Major capability beyond the current simple agent loop | Timezone, duplicate prevention, missed-run policy, consent, pause/resume and audit history |
| P1 | Provider profiles/model switching | More flexible model selection and provider-specific transport | Secrets isolation, endpoint validation, model compatibility and fallback tests |
| P1 | Skill import, provenance and review | Expand skills without silently trusting arbitrary downloaded code | Static scan, provenance, permissions, versioning and rollback |
| P1 | Multi-agent isolated delegation | Parallel task execution | Workspace isolation, concurrency limits, cancellation and result validation |
| P2 | Messaging gateway | Use agents from chat channels | Pairing, sender allowlists, secure secrets, platform compliance and delivery retries |
| P2 | Additional terminal backends | Remote/serverless execution | Threat model, credential handoff, network and filesystem isolation |
| P2 | Voice input/output | Hands-free experience | Clear recording indicators, consent, provider cost and local privacy controls |
| P3 | Skill learning loop | Turn task outcomes into reusable workflows | Human review, diff preview, regression suite and one-click rollback |

## Decisions before code import

1. Keep `naaz-harness-2.0` separate from `main`.
2. Pin this upstream snapshot in source-control metadata and track later upstream updates explicitly.
3. Do not import the full upstream git history, build caches, model files, generated assets, local credentials, release binaries, mobile apps or deprecated web dashboard.
4. Start with a curated runtime slice only after mapping its transitive imports and tests.
5. Keep the current Naaz runtime available behind a compatibility/feature flag until the Python runtime passes the same behavior contracts.
6. Preserve third-party notices and include a "Powered by / Open-source credits" view.
7. Use Naaz-owned OAuth clients. Never reuse Nous Research client IDs or credentials.
8. Keep all consequential actions behind Naaz's own permission/approval system.

## Review status

- [x] Upstream repository metadata and default branch checked.
- [x] README, license and fork/OAuth notice reviewed.
- [x] Agent, CLI, gateway, cron, persistence, providers, tools, terminal backends and skills structure reviewed.
- [x] Upstream commit pinned for this initial review.
- [ ] Full dependency vulnerability and license scan.
- [ ] File-level import map for the selected runtime slice.
- [ ] Naaz IPC protocol and Python packaging prototype.
- [ ] First end-to-end Windows packaged runtime test.
