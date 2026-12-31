# Hermes-inspired integration

Updated: 2026-12-31

Naaz Harness remains a TypeScript/Node.js + Electron application. Hermes Agent is a separate Python agent runtime. This integration reuses compatible workflows and ideas without embedding or replacing Naaz's runtime with an unreviewed second application stack.

## Added in Naaz 0.2.15

- **Naaz Autonomous Operator**: a protected built-in Code-mode agent for end-to-end task ownership, project inspection, dependency-aware planning, tool use, memory, reusable skills, testing and evidence-based completion reports.
- **Autonomous Agent Operations skill**: a protected, reusable playbook covering planning, scoped delegation, memory hygiene, tool safety, recovery, verification and honest reporting.
- **Regression test**: checks that the built-in operator is seeded and exposed through the Agents API.
- **License attribution**: documents the upstream Hermes MIT notice and the separate Google OAuth credential restriction.

These additions run on Naaz's existing bounded AgentRuntime and existing registered tools. They do not install Hermes's Python runtime or imply that every Hermes feature is available.

## Existing Naaz capabilities reused

| Workflow | Naaz implementation |
|---|---|
| Specialist agents and sessions | Built-in/custom Agent Library, SQLite sessions |
| Reusable agent skills | Protected bundled skills and custom skills; public GitHub SKILL.md installer |
| Long-running task structure | Bounded runtime loop, dependency-aware implementation task planner |
| Helper agents | Up to three bounded read-only helpers; scoped implementation delegates |
| Persistent memory | SQLite FTS5, optional semantic embeddings, fact compaction |
| Tool ecosystem | MCP stdio/HTTP connections and permission-aware dispatch |
| Browser work | Moli navigation, extraction, constrained interactions and encrypted local profiles |
| Project execution | Workspace-bounded tools, Docker isolation, checkpoints and previews |
| Monitoring | Lifecycle events/hooks, observability and local logs |

## Not included in this integration

The following are not silently claimed as implemented. They require separate engineering, security review, provider credentials and dedicated tests:

- Persistent user-managed cron/interval jobs and a durable background scheduler.
- Hermes-compatible Telegram, Discord, Slack, WhatsApp, Signal or other messaging gateway adapters.
- A full interactive computer-use/browser-control experience beyond the current constrained browser tool.
- Native OAuth account linking and provider-specific authorization flows.
- Hermes's complete tool catalogue, terminal backends, provider adapters, model routing and Python package manager.
- Automatic skill generation/improvement from every interaction. Naaz supports explicit custom skills and GitHub skill installation; automatic self-modification is not enabled.
- Full feature parity with upstream Hermes or an independently deployable Hermes runtime.

## License and credentials

Hermes Agent is distributed under the MIT License. When incorporating or redistributing Hermes source code or substantial portions, retain the upstream copyright and MIT permission notice and audit all bundled third-party dependencies and assets separately.

Hermes's repository license also contains a Google OAuth notice: forks/redistributions must use their own Google Cloud OAuth client and must not reuse Nous Research's registered client ID. A fork's client does not automatically receive Gemini Connect access; Google approval is required. Naaz must use its own authorized OAuth credentials if such a connector is implemented.

Upstream: https://github.com/NousResearch/hermes-agent
License: https://github.com/NousResearch/hermes-agent/blob/main/LICENSE
