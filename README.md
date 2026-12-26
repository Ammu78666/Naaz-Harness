# Naaz Harness

A local-first, TypeScript AI coding-agent harness. It combines a provider adapter, bounded agent loop, project-scoped tools, explicit permission checks, a Fastify API/WebSocket server, SQLite event/session storage, a React dashboard, and a CLI.

> **Current status:** foundation implementation. Read PROGRESS.md for the implemented and unimplemented scope. Do not treat roadmap items as shipped.

## Requirements

- Node.js 22+
- pnpm 9+
- An OpenAI-compatible model endpoint and API key (or a local compatible endpoint such as Ollama)

## Quick start

```bash
corepack enable
pnpm install
cp .env.example .env
# Edit .env and set NAAZ_BASE_URL, NAAZ_MODEL and NAAZ_API_KEY
pnpm build
pnpm test
pnpm --filter @naaz/server start
```

In another terminal:

```bash
pnpm --filter @naaz/web dev
```

Open the Vite URL printed in the terminal (normally http://localhost:5173). The API listens on 127.0.0.1:4317 by default.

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
- @naaz/models: OpenAI-compatible Chat Completions adapter (works with compatible local endpoints).
- @naaz/core: bounded agent loop, lifecycle events, permission-aware tool dispatch.
- @naaz/server: Fastify HTTP/WebSocket API, SQLite sessions/events, and a basic FTS5 memory store.
- @naaz/cli: terminal entry point.
- apps/web: React/Vite dashboard.

## Safety notes

- Start in read-only or ask mode. Never expose the server on a public interface without adding authentication and CSRF/origin controls.
- The current HTTP chat route does not execute approval-requiring tools; it rejects them safely. The CLI is the supported interactive approval flow.
- The command runner is intentionally not registered as an agent tool. Shell execution requires a separate product-level approval design and must not be exposed to untrusted clients.
- API keys belong in environment variables, never source control. Logs mask common token formats but are not a substitute for secret hygiene.
- This is not a sandbox. Run it against a disposable project or a container with restricted permissions.

## Development

```bash
pnpm typecheck
pnpm test
pnpm build
```

See docs/ARCHITECTURE.md, docs/SECURITY.md, and PROGRESS.md.
