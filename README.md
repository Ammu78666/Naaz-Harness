# Naaz Harness

A local-first, TypeScript autonomous coding-agent harness. It combines an OpenAI-compatible model adapter, bounded agent loop, project-scoped file editing, a fixed safe validation-command runner, permission checks, a Fastify API/WebSocket server, SQLite event/session storage, a React dashboard, and a CLI.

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

The CLI prompts before each tool call unless --auto-read is selected. The server auto-allows only the enumerated read-only project tools. Write/edit actions are denied because the UI does not yet expose an approval queue.

## Packages

- @naaz/safety: permission decisions, project path containment, secret masking, in-memory checkpoints.
- @naaz/tools: bounded project read/list/search tools and a restricted, approval-gated command runner.
- @naaz/models: OpenAI-compatible Chat Completions adapter with OpenRouter model fallback support.
- @naaz/core: bounded agent loop, lifecycle events, permission-aware tool dispatch.
- @naaz/server: Fastify HTTP/WebSocket API, SQLite sessions/events, and a basic FTS5 memory store.
- @naaz/cli: terminal entry point.
- apps/web: React/Vite dashboard.

## Safety notes

- Start in read-only or ask mode. Never expose the server on a public interface without adding authentication and CSRF/origin controls.
- The local web chat runs in auto-inside-project mode: file writes and edits are confined to the configured project root. The CLI supports interactive approvals.
- The web agent exposes only a fixed allowlist of validation commands (typecheck, tests, build, Git diff checks, and version checks). Arbitrary shell commands remain unavailable. The command runner is not a sandbox; use OS/container isolation for untrusted repositories.
- API keys belong in environment variables, never source control. Logs mask common token formats but are not a substitute for secret hygiene.
- This is not a sandbox. Run it against a disposable project or a container with restricted permissions.

## Development

```bash
pnpm typecheck
pnpm test
pnpm build
```

See docs/ARCHITECTURE.md, docs/SECURITY.md, and PROGRESS.md.
