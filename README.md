<!--
  Naaz Harness — project overview
  Keep this introduction factual: screenshots are added only when captured
  from a verified running build.
-->

<div align="center">

  <img src="apps/web/public/naaz-harness-mark.png" alt="Naaz Harness" width="104" />

  <h1>Naaz Harness</h1>

  <p><strong>Build. Delegate. Inspect. Ship.</strong></p>

  <p>
    An AI-powered developer workspace for understanding codebases, building software,
    and coordinating tools and agents from one local-first environment.
  </p>

  <p>
    <a href="https://github.com/Ammu78666/Naaz-Harness/stargazers"><img src="https://img.shields.io/github/stars/Ammu78666/Naaz-Harness?style=for-the-badge&logo=github&label=Stars" alt="GitHub stars" /></a>
    <a href="https://github.com/Ammu78666/Naaz-Harness/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-See%20LICENSE-blue?style=for-the-badge" alt="License" /></a>
    <img src="https://img.shields.io/badge/TypeScript-First-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Platforms-Windows%20%7C%20macOS%20%7C%20Linux-555?style=for-the-badge" alt="Windows, macOS and Linux" />
  </p>

  <p>
    <a href="#-quick-start">Quick start</a> ·
    <a href="#-capabilities">Capabilities</a> ·
    <a href="#-architecture">Architecture</a> ·
    <a href="#-security">Security</a> ·
    <a href="#-contributing">Contributing</a>
  </p>

</div>

---

## At a glance

| | |
|:--|:--|
| **What it is** | Local-first AI agent runtime and developer workspace |
| **Built with** | TypeScript, React, Vite, Fastify, Electron, SQLite |
| **Workspace** | pnpm monorepo |
| **Desktop** | Windows · macOS · Linux |
| **Default branch** | `main` |

> [!IMPORTANT]
> **Project status:** Naaz is actively evolving. This README separates implemented functionality from unfinished work and external requirements. Review [PROGRESS.md](PROGRESS.md) and [Current limitations](#current-limitations) before depending on a feature in production.

## Contents

- [Capabilities](#-capabilities)
- [Screenshots](#-screenshots)
- [How it works](#-how-it-works)
- [Architecture](#-architecture)
- [Chat mode and Code mode](#chat-mode-and-code-mode)
- [Project tools and execution](#project-tools-and-execution)
- [Multi-agent delegation](#multi-agent-delegation)
- [Memory and recovery](#memory-sessions-and-checkpoints)
- [Browser research](#browser-research-with-moli)
- [Models and providers](#models-and-providers)
- [Dashboard, API, desktop and CLI](#dashboard-api-and-cli)
- [Install and run](#-quick-start)
- [Configuration](#configuration)
- [Security](#-security)
- [Development and verification](#development-and-verification)
- [Current limitations](#current-limitations)
- [Contributing](#-contributing)

## 🚀 Capabilities

| Capability | What it brings |
|---|---|
| **AI model providers** | OpenAI-compatible APIs, Anthropic, Gemini and Ollama adapters |
| **Agent runtime** | Bounded tool-use loop, structured events and permission-aware dispatch |
| **Codebase understanding** | Project-scoped file reading, listing and search |
| **Code editing** | File writes, exact-match edits and pre-edit checkpoints |
| **Sandboxed execution** | Docker-backed commands with resource limits and networking disabled by default |
| **Live previews** | Isolated preview containers with host-loopback-only access |
| **Multi-agent workflows** | Scoped research and implementation delegates with conflict checks |
| **Persistent memory** | SQLite search, optional semantic embeddings and bounded recall |
| **Browser research** | Moli-powered navigation, constrained interactions and screenshots |
| **Developer interfaces** | React dashboard, Fastify API/WebSocket server, CLI and Electron desktop shell |
| **Integrations** | MCP stdio and remote Streamable HTTP connections |

## 📸 Screenshots

Real application screenshots are not yet committed to this repository. This section will be updated with captures from a verified running build—no mockups presented as product screenshots.

---

## What Naaz does

Naaz provides a local application in which a model can converse, inspect a codebase, and—when using Code mode—work on a project through a controlled set of tools.

| Area | Implemented capability |
|---|---|
| AI models | OpenAI-compatible Chat Completions, Anthropic Messages, Gemini generateContent, and Ollama-compatible endpoints |
| Agent runtime | Bounded tool-use loop, structured lifecycle events, per-tool error recovery, and permission-aware dispatch |
| Project understanding | Bounded file read, directory listing, and text search within a configured project root |
| Project editing | File writes and exact-match edits, with path checks and automatic pre-edit checkpoints |
| Code execution | Docker-backed project commands with resource limits and networking disabled by default |
| Dependencies | Separate dependency installation flow for Node package managers and Python binary wheels |
| Live preview | Per-preview Docker container, internal network, host-loopback-only URL, dashboard preview panel, and stale-container recovery on next start |
| Browser research | Moli-powered public-page navigation, constrained interactions, encrypted authenticated profiles, downloads, scrolling, and screenshots |
| Delegation | Read-only research helpers, scoped implementation workers, and dependency-aware parallel task scheduling in isolated workspace copies |
| Memory | SQLite FTS5 searchable memory, optional semantic embeddings, bounded recall, model-assisted compaction, and heuristic extraction |
| Recovery | Durable checkpoints, change review, and restore controls |
| Integrations | MCP stdio and remote Streamable HTTP connections |
| Interfaces | React/Vite dashboard, Fastify API/WebSocket server, and terminal CLI |
| Observability | Run, model, and tool event history plus aggregate metrics |

Naaz is local-first, but model calls may go to a hosted provider depending on your configuration. With Ollama or another local OpenAI-compatible model server, inference can remain on your machine.

## How a request works

A typical agent run follows this sequence:

1. **The user submits a message.** The dashboard or CLI sends the message, mode, session information, and project context to the server/runtime.
2. **The model adapter formats the request.** The configured provider adapter converts Naaz's internal message and tool format into the provider's API format.
3. **The model responds.** It may return ordinary text, one or more tool calls, or both, depending on the provider.
4. **Tool arguments are parsed and validated.** External request shapes and tool inputs are validated before execution.
5. **The safety layer evaluates the requested action.** The runtime checks the configured permission mode and tool policy. The model cannot grant itself permission.
6. **An allowed tool runs.** Project file tools enforce project-root boundaries. Project commands run through the Docker execution layer. Browser and MCP tools use their own boundaries.
7. **The result returns to the model.** The runtime adds the tool result to the conversation and continues the bounded loop.
8. **The run finishes or reaches its step budget.** Lifecycle events are emitted and persisted; the final assistant response is returned to the interface.

The loop is bounded by runtime limits and request timeouts. A tool failure is reported to the agent so it can recover where possible; a failed tool is not silently treated as a successful operation.

### Request flow

```mermaid
flowchart TD
    U[User] --> UI[React dashboard or CLI]
    UI --> API[Fastify API]
    API --> RT[AgentRuntime]
    RT --> SAFE[Permission and safety checks]
    SAFE -->|allowed| TOOLS[Registered tool handlers]
    SAFE -->|denied| DENY[Denied tool result]
    TOOLS --> FILES[Project file tools]
    TOOLS --> DOCKER[Docker command / install / preview]
    TOOLS --> BROWSER[Moli browser]
    TOOLS --> MCP[Connected MCP tools]
    FILES --> RT
    DOCKER --> RT
    BROWSER --> RT
    MCP --> RT
    DENY --> RT
    RT <--> MODEL[Configured model provider]
    RT --> STORE[SQLite sessions, events, and memory]
    RT --> UI
```

## 🧩 Architecture

The repository is a pnpm workspace. The main components have deliberately separate responsibilities.

| Component | Responsibility |
|---|---|
| `packages/models` (`@naaz/models`) | Provider adapters, request/response mapping, streaming, and OpenRouter fallback handling |
| `packages/core` (`@naaz/core`) | Bounded agent loop, lifecycle events, and permission-aware tool dispatch |
| `packages/safety` (`@naaz/safety`) | Permission decisions, project path containment, secret masking, and checkpoint primitives |
| `packages/tools` (`@naaz/tools`) | Project file operations, Docker execution, dependency installation, previews, and Moli browser tools |
| `packages/server` (`@naaz/server`) | Fastify HTTP/WebSocket API, SQLite persistence, memory APIs, MCP connections, webhooks, and observability |
| `packages/cli` (`@naaz/cli`) | Terminal entry point, diagnostics, chat, and interactive tool approvals |
| `apps/web` | React/Vite dashboard for chat, settings, runs, memory, skills, integrations, and observability |
| `skills/` | Bundled Markdown workflow and domain guidance |
| `docs/` | Architecture and security documentation |
| `evals/` and `scripts/` | Deterministic checks and optional live-model evaluation |

### Main design principles

- **Provider independence:** provider-specific API details live in adapters rather than the agent loop.
- **Tools are explicit:** the model can request registered tools; it does not execute arbitrary host commands directly.
- **Safety is outside model judgment:** permission checks and path validation are enforced by application code.
- **Project confinement:** project file operations resolve paths under the configured root and reject traversal and symlink escapes.
- **Bounded operation:** model requests, agent steps, file listings, tool output, and command execution have limits.
- **Observable execution:** lifecycle events make runs and tool activity inspectable.
- **Local-first storage:** sessions, events, memory, and MCP configuration are stored locally.

For the deeper trust-boundary and lifecycle description, read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Chat mode and Code mode

The dashboard offers two modes:

### Chat mode

Chat mode is the general assistant experience. It is intended for questions, explanations, research, planning, and conversation. Available actions depend on the registered tools and permission policy.

### Code mode

Code mode adds a software-building workflow for websites, web applications, desktop software, developer tools, and machine-learning projects. It guides the agent to understand the existing project, plan changes, edit files, install required dependencies through the dedicated installer, run project commands in the sandbox, and use a live preview when available.

Code mode does not bypass the execution and safety boundaries. The host shell is not exposed to the model. A task can still be limited by the model, project dependencies, Docker availability, or features that are not yet implemented.

## Project tools and execution

### File operations

Project tools support bounded file reading, listing, searching, writing, and exact-match editing. Paths are resolved relative to the configured project root. Writes use safe file handling and are checkpointed before agent edits.

### Docker command execution

Project commands run in Docker rather than in the server's host shell. The current sandbox configuration includes:

- Workspace-only project mount.
- Read-only container root filesystem.
- `no-new-privileges` and dropped Linux capabilities.
- Default-disabled network access.
- CPU, memory, process-count, and execution-time limits.
- Executable-plus-argument command invocation rather than unrestricted shell execution.

Docker must be installed and running on the same machine as the Naaz server. This is a local container sandbox, **not** a hosted VM or a complete virtual-machine security boundary.

### Dependency installation

Dependency installation uses a separate, restricted flow because package managers need registry access. Network access is enabled only for the install operation. npm/pnpm/yarn lifecycle scripts are disabled, and Python installation is restricted to binary wheels (source builds are not enabled in this flow).

Treat package registries and dependency metadata as untrusted. Package tools can read files available inside the mounted project workspace, so do not keep secrets in that workspace during installation.

### Live preview

Naaz can start and stop per-preview Docker containers. Each preview uses a private internal Docker network and publishes its port only to the host loopback interface. The resulting URL is intended for local viewing.

The dashboard includes a Live Preview panel that lists active previews, opens the selected project in a sandboxed iframe, and stops preview containers. For Python project commands, the agent can request GPU passthrough when `NAAZ_ENABLE_GPU=1` and Docker GPU support is configured; dependency installation and previews remain GPU-disabled. Preview containers and their internal networks carry workspace-specific Docker labels; stale resources are removed when the next preview is started after an unclean shutdown. This recovery is triggered on the next preview start rather than by a background daemon.

## Multi-agent delegation

The main agent can use two kinds of helpers:

- **Read-only research helpers** investigate separate questions or codebase areas and return findings.
- **Implementation delegates** work in isolated copies of the project and receive explicit file or directory scopes.

Before implementation changes are merged, Naaz checks for conflicts with the parent workspace, restricts the merge to the declared scope, and creates a durable checkpoint. Delegates cannot recursively delegate work.

Independent delegated implementation calls can run concurrently when their declared file scopes do not overlap (up to three delegates). Conflicting scopes are not parallelized, and merge-time conflict checks remain active. The main agent still proposes the task breakdown and dependencies; `plan_implementation_tasks` validates the dependency graph and executes ready tasks in waves, with up to three non-overlapping scopes in parallel. Autonomous plan generation remains model-guided rather than an independent planning service.

## Memory, sessions, and checkpoints

### Sessions and events

The server stores session and lifecycle event data in SQLite. Events include run and tool activity and support the dashboard's Runs & events and observability views.

### Agent memory

Naaz includes persistent memory with create, search, list, update, and delete operations. The dashboard provides a management page. Relevant records can be recalled into a new run within a bounded context budget.

The agent can explicitly save and search verified project knowledge. Background extraction of durable user facts/preferences is heuristic. SQLite FTS5 remains the fallback. When `NAAZ_EMBEDDING_BASE_URL` and `NAAZ_EMBEDDING_MODEL` are configured, Naaz stores normalized vectors in SQLite and uses cosine similarity for semantic recall and duplicate detection. During compaction it asks the configured chat model for a faithful summary and falls back to extractive summarisation if that request fails. Embedding calls are optional and can use a local OpenAI-compatible endpoint such as Ollama.

Memory is reference context, not executable policy. Saved content must not override system or application safety rules.

### Checkpoints and recovery

Before agent write/edit operations, Naaz creates durable checkpoints. The dashboard exposes checkpoint history, before/after review, and restore controls. Rollback requires review in the UI. Checkpoint previews are secret-masked.

## Browser research with Moli

Naaz can use [Moli](https://github.com/lexmount/moli) as a local headless browser. It starts on demand and connects through `playwright-core`.

Supported operations include:

- Navigate to public HTTP/HTTPS pages and extract rendered text.
- Follow ordinary links and click visible enabled controls.
- Fill visible non-sensitive text inputs, textareas and selects; press a bounded set of navigation keys.
- Save, load, list and delete encrypted local authenticated browser profiles using the agent's browser profile tools. The corresponding tools are `browser_save_profile`, `browser_load_profile`, `browser_list_profiles`, and `browser_delete_profile`.
- Submit constrained same-origin forms that do not contain password or file fields.
- Download public-page files into a new project-contained path, with URL revalidation and a 25 MB streaming limit.
- Scroll pages and capture bounded PNG screenshots.

The browser blocks private-network destinations and is configured to block private networks during navigation. It does not bypass authentication, paywalls, CAPTCHAs, or access controls. Authenticated state can be saved, loaded, listed and deleted using encrypted local profiles (AES-256-GCM) containing cookies and local storage. Profile encryption keys are stored under `.naaz/` with restrictive file permissions. Load a saved profile before navigating to its site. Password-field entry and full browser/computer interaction are not exposed; cross-origin form submission remains blocked.

On Windows, the documented Moli installer command is:

```powershell
powershell -ExecutionPolicy Bypass -Command "irm https://github.com/lexmount/moli/releases/latest/download/moli-installer.ps1 | iex"
```

Set `NAAZ_MOLI_PATH` if Moli is installed outside its default location or is not on `PATH`.

## Models and providers

Configure one provider in `.env`. Supported adapters:

| Provider | `NAAZ_PROVIDER` | Base URL example |
|---|---|---|
| OpenRouter / OpenAI-compatible API | `openai-compatible` | `https://openrouter.ai/api/v1` |
| Anthropic | `anthropic` | `https://api.anthropic.com` |
| Google Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta` |
| Ollama | `ollama` | `http://127.0.0.1:11434/v1` |

The adapters support streaming and map provider tool calls into Naaz's internal tool format. OpenRouter model fallback can try configured backup model IDs after eligible primary-model failures. Provider usage metadata is recorded when returned. Naaz does not guess model prices: cost estimates are only available when explicit input and output rates are configured.

### OpenRouter fallback example

```env
NAAZ_PROVIDER=openai-compatible
NAAZ_BASE_URL=https://openrouter.ai/api/v1
NAAZ_MODEL=openai/gpt-4o-mini
NAAZ_FALLBACK_MODELS=google/gemini-2.5-flash,meta-llama/llama-3.3-70b-instruct
NAAZ_API_KEY=your-openrouter-api-key
```

Choose model IDs available to your account. A successful fallback is billed by the provider/model that actually answers. Check current provider pricing and configure provider-side spending limits.

## Dashboard, API, and CLI

### Web dashboard

The React/Vite dashboard is the primary user interface. It includes:

- Chat and Code modes.
- Model/API settings and local rules.
- Runs and event history.
- Checkpoint review and restore.
- Agent memory management.
- Skills library.
- MCP server connections.
- Lifecycle webhook management.
- Run/model/tool observability metrics.
- Live Preview panel for active Docker preview containers.

The dashboard is a client of the Fastify service; it is not a separate agent runtime.

### Fastify API

The server exposes the runtime to the dashboard and CLI through HTTP and WebSocket interfaces. It handles session/event persistence, settings and memory endpoints, MCP lifecycle, webhooks, and observability. Chat streaming is delivered using server-sent events for supported providers.

Default bind address and port are `127.0.0.1:4317`. The web development server normally runs at `http://localhost:5173`.

### Desktop application

An Electron desktop shell is available under `apps/desktop`. It starts the local Fastify runtime, serves the built React dashboard from the same local server, and stores the workspace and SQLite database in the operating system's per-user application-data directory.

Build the current platform installer from the repository root:

```bash
pnpm desktop:dist
```

The electron-builder targets are Windows NSIS, macOS DMG and Linux AppImage. See [apps/desktop/README.md](apps/desktop/README.md). Signing/notarization requires valid publisher certificates and credentials supplied through protected CI secrets; unsigned builds are not certified for public distribution.

### CLI

Build and run diagnostics:

```bash
pnpm --filter @naaz/cli build
pnpm --filter @naaz/cli naaz doctor
```

Start an interactive chat against the current directory:

```bash
pnpm --filter @naaz/cli naaz chat "Inspect this project and explain its structure" --cwd . --auto-read
```

The CLI supports interactive tool approvals. `--auto-read` enables the documented automatic read behavior; do not use it as a substitute for understanding which tools are allowed in a particular environment.

## MCP integrations and skills

### MCP connections

The MCP Server Connections page stores templates for integrations such as GitHub, GitLab, Linear, Notion, Slack, Google Drive, Figma, Canva, Discord, VS Code, Blender, Docker, PostgreSQL, Playwright, Vercel, filesystem, and other listed tools.

Naaz supports:

- Local MCP servers started as child processes over stdio.
- Remote MCP servers using Streamable HTTP through the official `@modelcontextprotocol/client` SDK.

After a server is connected, its tools are registered dynamically with names in the `mcp_<server>_<tool>` form and can be made available to agent runs. Disconnecting closes the transport and removes those tools.

Server templates and credentials are stored locally in `.naaz/mcp-servers.json`; saved credential values are not returned by the API. Connections are not automatically restarted after a server restart—reconnect from the dashboard. Some catalogue entries are templates and need a compatible command or endpoint supplied by the developer. Interactive provider OAuth consent flows are not implemented.

Only connect MCP servers you trust. Their tools can take actions in the connected external account.

### Skills

Bundled Markdown skills live in `skills/`. User-installed skills live in `.naaz/skills`; a user-installed skill overrides a bundled skill with the same name. Skills are loaded into agent guidance for each run.

Skills are documentation and workflow guidance, not executable plugins. Naaz may be instructed to research official public documentation when it encounters a reusable knowledge gap and save concise guidance for later runs.

## ⚡ Quick start

The detailed setup and configuration steps follow below.

## Install and run locally

### Requirements

- Node.js 22 or newer.
- pnpm 9 or newer (the repository pins pnpm 9.15.4 through `packageManager`).
- A model provider and API key, unless using a local provider such as Ollama.
- Docker Desktop or Docker Engine for sandboxed project commands, dependency installation, and live previews.
- Moli installed for browser research.

### 1. Clone and install

```bash
git clone https://github.com/Ammu78666/Naaz-Harness.git
cd Naaz-Harness
corepack enable
pnpm install
```

### 2. Configure the model

On Windows Command Prompt:

```cmd
copy .env.example .env
```

On PowerShell or macOS/Linux:

```bash
cp .env.example .env
```

Edit `.env` and set the provider, base URL, model, and API key for your chosen provider. For Ollama, use its local OpenAI-compatible endpoint and leave the hosted API key unset if your local setup does not require one.

### 3. Build and run

```bash
pnpm build
pnpm test
pnpm --filter @naaz/server start
```

Open a second terminal in the repository:

```bash
pnpm --filter @naaz/web dev
```

Open the Vite URL printed by the web command (normally `http://localhost:5173`). The API listens on `http://127.0.0.1:4317` by default.

For the repository's combined development launcher, use:

```bash
pnpm dev
```

If a command fails, check the Node.js/pnpm versions, the terminal output, provider configuration, and whether Docker is running for Docker-backed features.

## Configuration

The complete starting template is [`.env.example`](.env.example). Common settings:

| Variable | Purpose |
|---|---|
| `NAAZ_PROVIDER` | Model adapter: `openai-compatible`, `anthropic`, `gemini`, or `ollama` |
| `NAAZ_BASE_URL` | Provider API base URL |
| `NAAZ_MODEL` | Primary model ID |
| `NAAZ_API_KEY` | Provider credential (not required by many local Ollama setups) |
| `NAAZ_FALLBACK_MODELS` | Comma-separated backup model IDs for the OpenAI-compatible/OpenRouter route |
| `NAAZ_TIMEOUT_MS` | Model request timeout |
| `NAAZ_PROJECT_ROOT` | Project directory exposed to project tools |
| `NAAZ_DATABASE` | SQLite database file path |
| `HOST` / `PORT` | Server bind address and port |
| `NAAZ_SERVER_TOKEN` | Optional bearer token required for non-loopback API clients |
| `NAAZ_REQUIRE_LOCAL_AUTH` | Set to `1` to require bearer auth for loopback clients too |
| `NAAZ_RATE_LIMIT_PER_MINUTE` | General API rate limit |
| `NAAZ_CHAT_RATE_LIMIT_PER_MINUTE` | Chat endpoint rate limit |
| `NAAZ_ALLOWED_ORIGINS` | Additional trusted dashboard origins for WebSocket connections |
| `NAAZ_MOLI_PATH` | Optional explicit path to the Moli executable |
| `NAAZ_EMBEDDING_BASE_URL` | Optional OpenAI-compatible embeddings endpoint base URL |
| `NAAZ_EMBEDDING_MODEL` | Embedding model ID used for semantic memory recall and deduplication |
| `NAAZ_EMBEDDING_API_KEY` | Optional credential for the embedding endpoint |
| `NAAZ_ENABLE_GPU` | Set to `1` to permit Python Docker commands to request `--gpus all` |
| `NAAZ_WEB_ROOT` | Optional production web build directory served by Fastify |
| `NAAZ_INPUT_PRICE_PER_1M_USD` | Explicit input-token price used for cost estimates |
| `NAAZ_OUTPUT_PRICE_PER_1M_USD` | Explicit output-token price used for cost estimates |

Do not commit your real `.env`, API keys, or access tokens. The `.naaz/` local state directory is intended for machine-local data and is ignored by Git.

## 🔒 Security and operational boundaries

Naaz treats model output, repository content, tool arguments, and network responses as untrusted input.

- **Permission policy:** the default safety mode is ask. Read-only mode blocks writes and commands. The web chat uses auto-inside-project mode for enumerated project tools. The server currently denies actions that require an approval workflow it does not provide.
- **Path safety:** project file operations are restricted to the configured root and reject path traversal and symlink escapes.
- **Command isolation:** Docker containers limit resources and disable networking by default. Docker and the host kernel remain part of the trusted computing base.
- **Install isolation:** dependency installation has a separate network-enabled flow. Package tooling can read the mounted workspace; keep secrets out of it.
- **API exposure:** the server binds to loopback by default. Remote clients require `NAAZ_SERVER_TOKEN`; `NAAZ_REQUIRE_LOCAL_AUTH=1` can require it for local clients as well.
- **Browser boundaries:** public-page navigation is restricted to public HTTP/HTTPS destinations. Browser tools do not bypass authentication or access controls.
- **MCP trust:** connected MCP tools may modify external services and accounts. Use only servers you trust.
- **Secret masking:** common token patterns are redacted from outputs and events, but redaction is heuristic and is not a substitute for secret hygiene.
- **Single-user limitation:** the current server does not implement multi-user identity, roles, or per-user data isolation. A bearer token is not a multi-user account system.

Do not expose a development instance directly to the public internet. Review [docs/SECURITY.md](docs/SECURITY.md) before changing network or authentication settings.

## Development and verification

Install dependencies first, then use the root scripts:

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm eval
```

- `pnpm typecheck` checks TypeScript across workspaces.
- `pnpm test` runs workspace tests.
- `pnpm build` builds packages and apps.
- `pnpm eval` runs deterministic safety/runtime smoke checks after building.
- `pnpm eval:model` runs optional live coding smoke trials against the configured model. It requires provider credentials and may incur API costs.
- `pnpm eval:benchmark` runs the broader coding-task rubric in isolated workspaces and returns evidence-based model-graded scores; it requires provider credentials and is not an independent human evaluation.
- `pnpm e2e` runs Chromium browser end-to-end tests against the dashboard.

Optional Docker runtime/preview integration checks can be enabled with `NAAZ_DOCKER_INTEGRATION_EVAL=1`. The desktop installer workflow is in `.github/workflows/desktop.yml` and can be run manually or from a published release. CI is the source of truth for whether the current commit passed its checks; do not infer a passing build from a successful commit alone.

Useful references:

- [Architecture](docs/ARCHITECTURE.md)
- [Security model](docs/SECURITY.md)
- [Implementation status](PROGRESS.md)
- [Evaluation guide](evals/README.md)

> **Implementation gap: 7 areas**  
> These are remaining limitations or externally dependent items, not claims that the related foundations are absent.

## Current limitations

- Multi-user identity, roles, account management and per-user data isolation are not implemented. Interactive provider OAuth is also not implemented.
- Authenticated browser profiles are encrypted and supported, but a user-facing password-entry workflow and full browser/computer interaction are not implemented.
- The dependency-aware implementation scheduler can run up to three non-overlapping scopes in parallel, but task decomposition and dependency selection remain model-guided rather than an independent autonomous planning service.
- GPU passthrough is available for Python commands when enabled and configured, but a complete GPU ML training/inference orchestration layer has not been implemented or hardware-verified.
- Electron packaging targets Windows NSIS, macOS DMG and Linux AppImage. Signed/notarized installer verification requires valid platform certificates and credentials; unsigned builds are not certified for public distribution.
- The optional full coding benchmark uses the configured model as both coding agent and judge. It is not independent human-reviewed certification and has not been run against a live provider in this session.
- Naaz does not run an unattended self-modification loop. Code mode can build and repair project code within the available tools and validation budget, but changes remain task-driven.

The detailed current status is tracked in [PROGRESS.md](PROGRESS.md).

## 🤝 Contributing

### Where to start contributing

A practical reading order for a new developer:

1. Read this README to understand the product and the request lifecycle.
2. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the runtime and trust boundaries.
3. Read [docs/SECURITY.md](docs/SECURITY.md) before changing tools, permissions, networking, or execution.
4. Read [PROGRESS.md](PROGRESS.md) to avoid duplicating unfinished work or assuming a roadmap item is shipped.
5. Find the relevant workspace under `packages/` or `apps/`, then trace its tests before changing behavior.
6. Run typecheck, tests, build, and deterministic evaluations. For changes to Docker or provider behavior, also run the relevant optional integration/live checks when your environment supports them.

When adding a tool, keep its schema explicit, register it through the existing runtime/tool path, enforce permission and path/network constraints in code (not only in prompts), bound its inputs and outputs, and add tests for both allowed and denied cases.

When adding a provider, keep provider-specific protocol handling inside `packages/models` and preserve the shared internal message/tool interface.

When changing the dashboard, treat the server API as the source of application state and keep UI changes compatible with the existing API contracts.

---

**Naaz Harness is an evolving developer project.** Contributions that improve reliability, security, clarity, test coverage, and the accuracy of its documentation are welcome.
