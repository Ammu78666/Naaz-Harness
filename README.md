<div align="center">

  <img src="apps/web/public/naaz-harness-mark.png" alt="Naaz Harness logo" width="112" />

  # Naaz Harness

  **Build. Delegate. Inspect. Ship.**

  A local-first AI workspace that helps developers understand codebases, build software,
  and coordinate tools and agents from one place.

  <p>
    <a href="https://github.com/Ammu78666/Naaz-Harness/actions"><img src="https://img.shields.io/github/actions/workflow/status/Ammu78666/Naaz-Harness/ci.yml?style=flat-square&logo=githubactions&label=CI" alt="CI status" /></a>
    <a href="https://github.com/Ammu78666/Naaz-Harness/stargazers"><img src="https://img.shields.io/github/stars/Ammu78666/Naaz-Harness?style=flat-square&logo=github" alt="GitHub stars" /></a>
    <a href="https://github.com/Ammu78666/Naaz-Harness/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-see%20LICENSE-blue?style=flat-square" alt="License" /></a>
    <img src="https://img.shields.io/badge/TypeScript-first-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Windows-macOS-Linux-555?style=flat-square" alt="Windows, macOS and Linux" />
  </p>

  **[Get started](#-quick-start) · [Explore features](#-what-it-does) · [Architecture](#-how-it-works) · [Security](#-security) · [Contributing](#-development)**

</div>

---

## Project overview

| | |
|---|---|
| **Product** | AI agent runtime and developer workspace |
| **Stack** | TypeScript · React · Vite · Fastify · Electron · SQLite |
| **Monorepo** | pnpm workspaces |
| **Desktop targets** | Windows · macOS · Linux |
| **Default branch** | `main` |

> [!NOTE]
> Naaz is under active development. Feature availability depends on configuration and local services. See [Current limitations](#-current-limitations) and [PROGRESS.md](PROGRESS.md) before using it in production.

## ✨ What it does

| Capability | Description |
|---|---|
| **AI providers** | OpenAI-compatible APIs, Anthropic, Gemini and Ollama |
| **Agent runtime** | Bounded tool-use loop, structured events and permission-aware dispatch |
| **Codebase tools** | Project-scoped file reading, listing, searching, writing and exact-match editing |
| **Safe execution** | Docker-backed commands with resource limits and networking disabled by default |
| **Live preview** | Isolated Docker previews exposed on host loopback |
| **Multi-agent work** | Scoped research and implementation delegates with conflict checks |
| **Memory & recovery** | SQLite-backed searchable memory, checkpoints and restore controls |
| **Browser research** | Moli-powered browsing, constrained interactions and screenshots |
| **Integrations** | MCP stdio and remote Streamable HTTP connections |
| **Interfaces** | React dashboard, Fastify API/WebSocket server, CLI and Electron desktop app |

## 🖥️ Screenshots

Actual application screenshots are not yet committed. This section will be populated with captures from a verified running build rather than mockups.

## 🧭 How it works

A request moves through the interface, runtime, safety checks and registered tools. Tool results return to the model until the run completes or reaches its configured limit.

```mermaid
flowchart TD
    U[You] --> UI[Dashboard / CLI]
    UI --> API[Fastify API]
    API --> AGENT[Agent runtime]
    AGENT <--> MODEL[Configured AI provider]
    AGENT --> POLICY[Permission and safety checks]
    POLICY -->|Allowed| TOOLS[Registered tools]
    POLICY -->|Denied| RESULT[Denied result]
    TOOLS --> FILES[Project files]
    TOOLS --> DOCKER[Docker execution / preview]
    TOOLS --> BROWSER[Moli browser]
    TOOLS --> MCP[MCP integrations]
    FILES --> AGENT
    DOCKER --> AGENT
    BROWSER --> AGENT
    MCP --> AGENT
    RESULT --> AGENT
    AGENT --> DB[(SQLite sessions, events, memory)]
    AGENT --> UI
```

### Core packages

| Package | Responsibility |
|---|---|
| `packages/models` | Provider adapters, streaming and model fallback |
| `packages/core` | Agent loop, lifecycle events and tool dispatch |
| `packages/safety` | Permission decisions, path checks, secret masking and checkpoints |
| `packages/tools` | File operations, Docker, previews, dependency installation and browser tools |
| `packages/server` | Fastify API, SQLite, memory, MCP and observability |
| `packages/cli` | Terminal interface and diagnostics |
| `apps/web` | React/Vite dashboard |
| `apps/desktop` | Electron desktop shell |
| `skills/`, `docs/`, `evals/` | Workflow guidance, documentation and evaluations |

For detailed component boundaries, see [Architecture](docs/ARCHITECTURE.md).

## 🧰 Working modes

- **Chat mode** is for questions, explanations, research and planning.
- **Code mode** adds a project workflow: inspect files, plan changes, edit code, install dependencies through the dedicated installer, run sandboxed commands and preview supported projects.

Code mode does not bypass safety controls or expose the host shell to the model.

## 🔌 Models and integrations

Set a provider in `.env`. Supported adapters:

| Provider | `NAAZ_PROVIDER` | Example base URL |
|---|---|---|
| OpenAI-compatible / OpenRouter | `openai-compatible` | `https://openrouter.ai/api/v1` |
| Anthropic | `anthropic` | `https://api.anthropic.com` |
| Google Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta` |
| Ollama | `ollama` | `http://127.0.0.1:11434/v1` |

Naaz also supports local and remote MCP servers. Connected MCP tools can act on external services, so connect only servers you trust. See [Configuration](#-configuration).

## ⚡ Quick start

### Requirements

- Node.js 22+
- pnpm 9+
- An AI provider/API key, or a local model server such as Ollama
- Docker Desktop or Docker Engine for sandboxed commands, dependency installation and previews
- Moli installed for browser research

### Install

```bash
git clone https://github.com/Ammu78666/Naaz-Harness.git
cd Naaz-Harness
corepack enable
pnpm install
```

Create your environment file:

**Windows CMD**
```cmd
copy .env.example .env
```

**PowerShell / macOS / Linux**
```bash
cp .env.example .env
```

Edit `.env` with your provider, model, base URL and API key. Then build and start:

```bash
pnpm build
pnpm test
pnpm --filter @naaz/server start
```

In a second terminal:

```bash
pnpm --filter @naaz/web dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The API listens on `http://127.0.0.1:4317` by default.

For combined development mode, run `pnpm dev`.

### Desktop build

```bash
pnpm desktop:dist
```

Targets: Windows NSIS, macOS DMG and Linux AppImage. Signing and notarization require platform certificates and CI secrets. See [Desktop documentation](apps/desktop/README.md).

## ⚙️ Configuration

The full template is [`.env.example`](.env.example). Common settings:

| Variable | Purpose |
|---|---|
| `NAAZ_PROVIDER` | Provider adapter: `openai-compatible`, `anthropic`, `gemini` or `ollama` |
| `NAAZ_BASE_URL` | Provider API endpoint |
| `NAAZ_MODEL` | Model ID |
| `NAAZ_API_KEY` | Provider credential |
| `NAAZ_FALLBACK_MODELS` | Optional comma-separated fallback model IDs |
| `NAAZ_PROJECT_ROOT` | Project directory available to tools |
| `NAAZ_DATABASE` | SQLite database path |
| `HOST` / `PORT` | Server bind address and port |
| `NAAZ_SERVER_TOKEN` | Optional bearer token for non-loopback API clients |
| `NAAZ_REQUIRE_LOCAL_AUTH` | Require bearer auth for loopback clients when set to `1` |
| `NAAZ_MOLI_PATH` | Optional Moli executable path |
| `NAAZ_EMBEDDING_BASE_URL` / `NAAZ_EMBEDDING_MODEL` | Optional semantic-memory embedding service |
| `NAAZ_ENABLE_GPU` | Allow Python Docker commands to request GPU passthrough when set to `1` |

Never commit `.env`, API keys or access tokens. Local state is stored under `.naaz/`.

## 🔐 Security

Naaz treats model output, repository files, tool arguments and network responses as untrusted input.

- Project file operations are confined to the configured root and reject traversal and symlink escapes.
- Project commands run in Docker with resource limits and networking disabled by default.
- Dependency installation has a separate network-enabled flow; keep secrets out of the mounted workspace.
- The API binds to loopback by default. Remote access should use a server token and a trusted network.
- Browser tools are restricted to public destinations and do not bypass authentication, CAPTCHAs or access controls.
- MCP tools may modify connected external services.
- Secret masking is heuristic; it is not a substitute for keeping credentials out of project files.
- The current server is single-user. A bearer token is not a multi-user identity or role system.

This is a local container sandbox, not a hosted VM or a complete virtual-machine security boundary. Do not expose a development instance directly to the public internet. Read [docs/SECURITY.md](docs/SECURITY.md) before changing execution or network settings.

## 🧪 Development

Run checks from the repository root:

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm eval
```

Optional checks:

- `pnpm eval:model` — live model checks; requires provider credentials and may incur API costs.
- `pnpm eval:benchmark` — model-graded coding benchmark; not independent human certification.
- `pnpm e2e` — Chromium dashboard end-to-end tests.
- `NAAZ_DOCKER_INTEGRATION_EVAL=1` — enable optional Docker runtime/preview integration checks.

CI is the source of truth for whether a commit passed. A successful commit alone does not mean tests passed.

## ⚠️ Current limitations

- Multi-user accounts, roles and per-user data isolation are not implemented; interactive provider OAuth is also unavailable.
- Browser profiles can be saved encrypted, but password-field entry and full browser/computer interaction are not exposed.
- Multi-agent scheduling supports up to three non-overlapping implementation scopes; task decomposition remains model-guided.
- GPU passthrough is available for configured Python commands, but full GPU training/inference orchestration is not implemented or hardware-certified.
- Desktop signing/notarization depends on external platform certificates and credentials.
- Live model evaluations and the broader coding benchmark require provider credentials and have not been independently human-certified.
- Naaz does not run an unattended self-modification loop; code changes are task-driven.

The detailed implementation status is maintained in [PROGRESS.md](PROGRESS.md).

## 📚 Documentation

- [Architecture and runtime design](docs/ARCHITECTURE.md)
- [Security model](docs/SECURITY.md)
- [Implementation status](PROGRESS.md)
- [Evaluation guide](evals/README.md)
- [Desktop build instructions](apps/desktop/README.md)

## 🤝 Contributing

1. Read this README and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
2. Review [docs/SECURITY.md](docs/SECURITY.md) before changing tools, permissions or execution.
3. Check [PROGRESS.md](PROGRESS.md) so unfinished work is not mistaken for a shipped feature.
4. Make changes in the relevant workspace and add tests for both allowed and denied behavior.
5. Run typecheck, tests, build and the relevant evaluations.

When adding tools, enforce permissions and path/network limits in application code—not only in prompts. When adding providers, keep provider-specific protocol handling inside `packages/models`.

---

<div align="center">

  **Naaz Harness** · An evolving open-source developer workspace

  <sub>Built for developers who want to understand, build and ship with AI.</sub>

</div>
