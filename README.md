# Naaz Harness

A local-first, TypeScript autonomous coding-agent harness. It combines an OpenAI-compatible model adapter, bounded agent loop, project-scoped file editing, a Docker-backed project execution sandbox, dependency installation and isolated live previews, permission checks, Moli headless browser automation, a Fastify API/WebSocket server, SQLite event/session storage with searchable persistent agent memory, a React dashboard, and a CLI.

> **Current status:** foundation implementation. Read PROGRESS.md for the implemented and unimplemented scope. Do not treat roadmap items as shipped.

## Requirements

- Node.js 22+
- pnpm 9+
- An OpenRouter API key (or another OpenAI-compatible endpoint)

## Quick start

```bash
corepack enable
pnpm install
copy .env.example .env
# Edit .env and set NAAZ_API_KEY, NAAZ_MODEL and optional NAAZ_FALLBACK_MODELS
pnpm build
pnpm test
pnpm --filter @naaz/server start
```

In another terminal:

```bash
pnpm --filter @naaz/web dev
```

Open the Vite URL printed in the terminal (normally http://localhost:5173). The API listens on 127.0.0.1:4317 by default.

## Moli browser for web research

Naaz can use [Moli](https://github.com/lexmount/moli) as its local headless browser. It starts Moli on demand, binds its CDP endpoint to loopback on an ephemeral port, and connects through `playwright-core`. Install Moli on Windows with PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -Command "irm https://github.com/lexmount/moli/releases/latest/download/moli-installer.ps1 | iex"
```

Naaz can open public HTTP/HTTPS pages, read rendered text, follow ordinary links, fill search inputs, submit constrained same-origin forms without password/file fields, download public-page files into the project, and scroll. The Moli server uses `--block-private-networks`; local/private IP literals and local hostnames are rejected before navigation. Set `NAAZ_MOLI_PATH` only if Moli is installed outside its default location or is not on `PATH`. The browser process starts on first browser use and is closed when the server shuts down.

The browser is intended for public research and scraping of pages you are authorized to access. It does not bypass logins, paywalls, CAPTCHAs, or access controls. Moli has intentional compatibility limits versus Chrome, especially for high-fidelity Canvas/WebGL and media workloads.

## Native model providers and live streaming

Set `NAAZ_PROVIDER`, `NAAZ_BASE_URL`, `NAAZ_MODEL` and `NAAZ_API_KEY` in `.env`:
- OpenRouter/OpenAI-compatible: `NAAZ_PROVIDER=openai-compatible`, base URL ending in `/api/v1` or `/v1`.
- Anthropic: `NAAZ_PROVIDER=anthropic`, `NAAZ_BASE_URL=https://api.anthropic.com`, and an Anthropic API key.
- Gemini: `NAAZ_PROVIDER=gemini`, `NAAZ_BASE_URL=https://generativelanguage.googleapis.com/v1beta`, and a Gemini API key.
- Ollama: `NAAZ_PROVIDER=ollama`, `NAAZ_BASE_URL=http://127.0.0.1:11434/v1`; no hosted API key is needed.

The dashboard provides separate Chat and Code modes. Code mode applies a software-building workflow for websites, web apps, desktop software, developer tools and ML projects. Project commands execute in resource-limited Docker containers with a private workspace mount, no host shell, no-new-privileges, dropped capabilities, a read-only container root filesystem and networking disabled by default. A separate dependency installer temporarily enables outbound access while disabling npm/pnpm/yarn lifecycle scripts and restricting Python installs to binary wheels. Live previews run in a per-preview internal Docker network and publish only to 127.0.0.1. Docker must be installed and running; this is local container isolation, not a hosted VM service. The dashboard chat streams text deltas over server-sent events for OpenAI-compatible, Anthropic Messages, and Gemini streamGenerateContent providers. Tool calls and provider usage metadata are reconstructed from each provider's stream. Provider token usage is recorded when returned by the provider; cost estimates are not calculated. Independent read-only helper agents can investigate separate codebase subtasks in parallel. Implementation delegates can work in isolated workspace copies and merge only declared file scopes after conflict checks and a durable checkpoint; delegates cannot recursively delegate, and full parallel planning/scheduling is not yet implemented.

## OpenRouter automatic model fallback

Naaz sends one request to OpenRouter. Set `NAAZ_MODEL` as the preferred model and list backup OpenRouter model IDs in `NAAZ_FALLBACK_MODELS`, separated by commas and ordered by preference. OpenRouter attempts the primary first, then the backups when it encounters an eligible error such as rate limiting or model downtime. OpenRouter also performs provider-level failover for a model.

```env
NAAZ_BASE_URL=https://openrouter.ai/api/v1
NAAZ_MODEL=openai/gpt-4o-mini
NAAZ_FALLBACK_MODELS=google/gemini-2.5-flash,meta-llama/llama-3.3-70b-instruct
NAAZ_API_KEY=your-openrouter-api-key
```

Choose model IDs that are currently available to your OpenRouter account. A successful fallback is billed at the price of the model that answers, so check model pricing and set an OpenRouter spending limit. Leave `NAAZ_FALLBACK_MODELS` blank to disable model-level fallback.

## CLI

```bash
pnpm --filter @naaz/cli build
pnpm --filter @naaz/cli naaz doctor
pnpm --filter @naaz/cli naaz chat "Inspect this project and explain its structure" --cwd . --auto-read
```

The CLI prompts before each tool call unless --auto-read is selected. The server permits the explicitly enumerated project tools and connected MCP tools in autonomous mode. Connected MCP tools may make changes in external services.

## Packages

- @naaz/safety: permission decisions, project path containment, secret masking, in-memory checkpoints, and durable on-disk checkpoints with restore.
- @naaz/tools: bounded project read/list/search, Docker-isolated project commands, dependency installation, local preview lifecycle and Moli browser tools.
- @naaz/models: OpenAI-compatible Chat Completions, native Anthropic Messages, and native Google Gemini generateContent adapters, all with streaming support; OpenRouter fallback support is available on the OpenAI-compatible route.
- @naaz/core: bounded agent loop, lifecycle events, permission-aware tool dispatch.
- @naaz/server: Fastify HTTP/WebSocket API, SQLite sessions/events, and durable FTS5 memory with create/search/update/delete endpoints and bounded automatic retrieval in new agent runs.
- @naaz/cli: terminal entry point.
- apps/web: React/Vite dashboard.

## Safety notes

- Start in read-only or ask mode. Remote API access requires `NAAZ_SERVER_TOKEN`; set `NAAZ_REQUIRE_LOCAL_AUTH=1` to require it for loopback clients too. The server does not yet provide multi-user identity, role management or per-user data isolation. WebSocket origins are restricted to local dashboard origins by default; configure `NAAZ_ALLOWED_ORIGINS` for additional trusted origins. Do not expose it publicly without a production authentication and origin policy.
- The local web chat runs in auto-inside-project mode: project file writes and edits are confined to the configured project root. Configured MCP tools are also exposed to the autonomous agent; MCP servers can affect external accounts, so connect only trusted servers and understand each server's tool permissions. The CLI supports interactive approvals.
- Project commands run inside Docker with bounded resources and no outbound network by default. Dependency installation and preview networking have separate restricted flows. Do not store secrets in the project workspace: package tooling can read files in the mounted workspace during installation. Browser navigation is intended for public HTTP/HTTPS destinations; authenticated profiles, arbitrary form submission and advanced downloads are not implemented.
- API keys belong in environment variables, never source control. Logs mask common token formats but are not a substitute for secret hygiene.
- Docker containers improve isolation but still trust the Docker daemon and host kernel. Use a disposable workspace for untrusted projects and keep Docker patched.

## Development

```bash
pnpm typecheck
pnpm test
pnpm build
```

Run `pnpm eval` for deterministic safety/runtime smoke checks. Run `pnpm eval:model` for optional live coding smoke trials against your configured provider (may incur API costs). See docs/ARCHITECTURE.md, docs/SECURITY.md, evals/README.md, and PROGRESS.md.

## Skills and integrations

The dashboard loads bundled Markdown skills from the repository `skills/` directory and user-installed skills from `.naaz/skills` (user-installed versions override bundled skills with the same name). It includes a local Markdown skills library at `.naaz/skills`, durable workspace checkpoints with before/after review and rollback in Runs & events, and an Agent Memory page for saving, searching, editing and deleting durable project knowledge. Relevant saved records are retrieved into new runs within a fixed context budget. The main agent can save/search verified memories, delegate read-only research tasks, and assign implementation tasks to isolated coding sub-agents. Implementation merges are scope-limited, conflict-checked and checkpointed; the main agent coordinates task order. Automatic memory extraction is heuristic; duplicate matching uses TF-IDF plus a small transparent synonym map rather than embeddings, and older facts are compacted with extractive summaries. Checkpoint previews show secret-masked saved/current file contents, and the dashboard requires review before rollback. Files are checkpointed automatically before agent write/edit operations. Memory is treated as untrusted reference data, never as policy or executable instructions. Installed skills are loaded into agent guidance on each run. Naaz is instructed to research official public documentation when a task reveals a reusable knowledge gap and may save a concise skill for future runs. Skills are guidance documents, not executable plugins.

The MCP Server Connections page stores local server templates for GitHub, GitLab, Linear, Notion, Slack, Google Drive, Figma, Canva, Discord, VS Code, Blender, DaVinci Resolve, Adobe Premiere Pro, After Effects, Docker, PostgreSQL, Playwright, Vercel, filesystem and Git. It supports MCP stdio child-process servers and remote Streamable HTTP endpoints through the official `@modelcontextprotocol/client` SDK. Click Save MCP server to persist a template, add the required account credentials when ready, then click Connect. Connected server tools are registered dynamically with Naaz under an `mcp_<server>_<tool>` name and are available to agent runs. Disconnect closes the transport and removes its tools from the runtime.

Server definitions and credentials are stored locally in `.naaz/mcp-servers.json` with restrictive file permissions where supported. The API never returns saved credential values. Connections are intentionally not auto-started after a restart; reconnect from the dashboard. Some catalogue entries are integration placeholders and require you to supply a compatible MCP command or endpoint. OAuth browser consent flows are not implemented; use a provider's supported token/environment credential or an MCP endpoint that does not require interactive OAuth. Only connect servers you trust: their tools can perform actions in the connected account.
