<div align="center">

  <img src="apps/web/public/naaz-harness-mark.png" width="104" alt="Naaz Harness" />

  <h1>Naaz Harness</h1>

  **Your AI workspace for building software.**

  Understand codebases, work with AI agents, run tools in controlled environments, and manage development from one place.

  <p>
    <a href="https://github.com/Ammu78666/Naaz-Harness/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Ammu78666/Naaz-Harness/ci.yml?style=for-the-badge&label=build" alt="Build status" /></a>
    <a href="https://github.com/Ammu78666/Naaz-Harness/stargazers"><img src="https://img.shields.io/github/stars/Ammu78666/Naaz-Harness?style=for-the-badge&logo=github&label=stars" alt="GitHub stars" /></a>
    <a href="https://github.com/Ammu78666/Naaz-Harness/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-see%20LICENSE-informational?style=for-the-badge" alt="License" /></a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/TypeScript-primary-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React-UI-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
    <img src="https://img.shields.io/badge/Electron-desktop-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron" />
    <img src="https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-platforms-555?style=flat-square" alt="Windows, macOS and Linux" />
  </p>

  <p>
    <a href="#-overview">Overview</a> ·
    <a href="#-capabilities">Capabilities</a> ·
    <a href="#-architecture">Architecture</a> ·
    <a href="#-get-started">Get started</a> ·
    <a href="#-security">Security</a>
  </p>

</div>

---

## ✦ Overview

Naaz Harness is a local-first AI development environment. It brings an AI agent runtime, project tools, model providers, integrations, and a desktop interface into one workspace.

| | |
|:--|:--|
| **Purpose** | AI-assisted software development |
| **Technology** | TypeScript, React, Vite, Fastify, Electron, SQLite |
| **Workspace** | pnpm monorepo |
| **Interfaces** | Web dashboard, CLI, desktop app |
| **Platforms** | Windows, macOS, Linux |

> [!IMPORTANT]
> Naaz is actively being developed. Capabilities depend on configuration and local services. Review [implementation status](PROGRESS.md) and [current limitations](#-current-limitations) before relying on it in production.

## ✨ Capabilities

<table>
  <tr>
    <th width="50%">🧠 AI and agents</th>
    <th width="50%">🛠️ Development tools</th>
  </tr>
  <tr>
    <td valign="top">
      <strong>Multiple model providers</strong><br />
      Connect OpenAI-compatible APIs, Anthropic, Gemini, or Ollama.<br /><br />
      <strong>Agent runtime</strong><br />
      Run bounded tool-use workflows with structured events and permission-aware dispatch.<br /><br />
      <strong>Delegated work</strong><br />
      Use scoped research and implementation delegates with conflict checks.
    </td>
    <td valign="top">
      <strong>Project-aware coding</strong><br />
      Read, search, list, write, and precisely edit files inside a configured project.<br /><br />
      <strong>Controlled command execution</strong><br />
      Run supported commands in Docker with resource limits and networking disabled by default.<br /><br />
      <strong>Live previews</strong><br />
      Launch supported project previews through isolated containers.
    </td>
  </tr>
  <tr>
    <th>🔌 Integrations and context</th>
    <th>🖥️ Workspace experience</th>
  </tr>
  <tr>
    <td valign="top">
      <strong>MCP connections</strong><br />
      Connect local stdio and remote Streamable HTTP MCP servers.<br /><br />
      <strong>Browser research</strong><br />
      Use the Moli-powered browser tools for constrained research and screenshots.<br /><br />
      <strong>Persistent context</strong><br />
      Store searchable memory, sessions, events, and checkpoints in SQLite.
    </td>
    <td valign="top">
      <strong>Chat and Code modes</strong><br />
      Move from questions and planning into a project-based coding workflow.<br /><br />
      <strong>Multiple interfaces</strong><br />
      Work through the React dashboard, terminal CLI, or Electron desktop shell.<br /><br />
      <strong>Recovery controls</strong><br />
      Use checkpoints and restore controls for supported workflows.
    </td>
  </tr>
</table>

## 🤖 Agent workspaces

Open **Agents** in the sidebar to use built-in specialists or create your own. Built-in agents include Anime Video Agent, YouTube Channel Agent, Software Builder, Research Agent and Frontend Designer. Each agent has its own instructions and persistent conversation sessions. Custom agents are stored locally in SQLite; built-in agents are protected. Skills are reusable playbooks and are separate from agents.

The **Updates** page checks for official desktop releases. Packaged desktop builds check for updates at startup and periodically; downloaded updates install when you restart. Releases must be published through the repository's release workflow before clients can receive them. Web development mode cannot install desktop updates.

## 🖼️ Product preview

Real application screenshots have not yet been added to this repository. Rather than show mockups as if they were working product screens, this section will be updated with captures from a verified build.

## 🧭 Architecture

A request enters through the dashboard or CLI, reaches the API and agent runtime, passes permission checks, and is dispatched to registered tools. Results and events are returned to the interface and stored locally.

```mermaid
flowchart TD
    USER[Developer] --> UI[Web / CLI / Desktop]
    UI --> API[Fastify API]
    API --> AGENT[Agent runtime]
    AGENT <--> MODEL[AI model provider]
    AGENT --> GUARD[Safety and permission checks]
    GUARD --> TOOLS[Registered tools]
    TOOLS --> PROJECT[Project files]
    TOOLS --> DOCKER[Docker execution and previews]
    TOOLS --> BROWSER[Moli browser]
    TOOLS --> MCP[MCP integrations]
    PROJECT --> AGENT
    DOCKER --> AGENT
    BROWSER --> AGENT
    MCP --> AGENT
    AGENT <--> DB[(SQLite)]
    AGENT --> UI
```

### Workspace map

| Component | Role |
|:--|:--|
| `packages/models` | Model provider adapters, streaming, and fallback |
| `packages/core` | Agent loop, lifecycle events, and tool dispatch |
| `packages/safety` | Permissions, path checks, secret masking, and checkpoints |
| `packages/tools` | File tools, Docker, previews, dependency installation, and browser tools |
| `packages/server` | Fastify API, SQLite, memory, MCP, and observability |
| `packages/cli` | Terminal interface and diagnostics |
| `apps/web` | React and Vite dashboard |
| `apps/desktop` | Electron desktop application |
| `skills/`, `docs/`, `evals/` | Workflow guidance, documentation, and evaluations |

More detail: [Architecture documentation](docs/ARCHITECTURE.md).

## 💬 Working modes

<details open>
  <summary><strong>Chat mode</strong> — ask, explore, and plan</summary>

  Use Chat mode for questions, explanations, research, and planning.
</details>

<details>
  <summary><strong>Code mode</strong> — work inside a project</summary>

  Code mode adds a project workflow: inspect files, plan changes, edit code, install dependencies through the dedicated installer, run sandboxed commands, and preview supported projects.

  Code mode does not bypass safety controls or expose the host shell to the model.
</details>

## 🔗 Model providers and integrations

Configure a provider in your `.env` file.

| Provider | `NAAZ_PROVIDER` | Example endpoint |
|:--|:--|:--|
| OpenAI-compatible / OpenRouter | `openai-compatible` | `https://openrouter.ai/api/v1` |
| Anthropic | `anthropic` | `https://api.anthropic.com` |
| Google Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta` |
| Ollama | `ollama` | `http://127.0.0.1:11434/v1` |

Naaz also supports local and remote MCP servers. MCP tools can interact with external services, so connect only servers you trust.

## 🚀 Get started

### Requirements

- Node.js 22+
- pnpm 9+
- An AI provider/API key, or a local model server such as Ollama (cloud providers require internet; local CPU inference depends on RAM and model size)
- Docker Desktop or Docker Engine for sandboxed commands, dependency installation, and previews (Docker is not required just to open the dashboard or use chat)
- Moli installed for browser research (optional)

### 1. Clone and install

```bash
git clone https://github.com/Ammu78666/Naaz-Harness.git
cd Naaz-Harness
corepack enable
pnpm install
```

### 2. Configure your environment

**Windows CMD**

```cmd
copy .env.example .env
```

**PowerShell, macOS, or Linux**

```bash
cp .env.example .env
```

Open `.env` and set your provider, model, base URL, and API key.

### 3. Build and run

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

For combined development mode, use `pnpm dev`.

### Desktop package

```bash
pnpm desktop:dist
```

Build targets are Windows NSIS, macOS DMG, and Linux AppImage. Signing and notarization require platform certificates and CI secrets. See the [desktop build guide](apps/desktop/README.md).

### Publish an automatic update

1. Update `apps/desktop/package.json` to the new semantic version.
2. Push the change to `main` and wait for the CI workflow to pass.
3. Open **Actions → Publish desktop release → Run workflow**.
4. Enter the exact desktop package version (for example `0.2.2`).
5. The workflow creates the matching `v` tag, repeats the test suite ten times on Windows and Linux, runs build/evaluation/E2E checks, then publishes platform installers and updater metadata to GitHub Releases.
6. Installed desktop clients check the release feed at startup and every six hours. When an update downloads, restart Naaz to install it.

A release is not available to clients until this publishing workflow succeeds. macOS automatic updates additionally require signing and a native macOS release build.

## ⚙️ Configuration

The complete configuration template is [`.env.example`](.env.example). Common settings:

| Variable | Description |
|:--|:--|
| `NAAZ_PROVIDER` | Provider adapter |
| `NAAZ_BASE_URL` | Provider API endpoint |
| `NAAZ_MODEL` | Model identifier |
| `NAAZ_API_KEY` | Provider credential |
| `NAAZ_FALLBACK_MODELS` | Optional comma-separated fallback model IDs |
| `NAAZ_PROJECT_ROOT` | Project directory exposed to tools |
| `NAAZ_DATABASE` | SQLite database path |
| `HOST` / `PORT` | Server bind address and port |
| `NAAZ_SERVER_TOKEN` | Optional bearer token for non-loopback API clients |
| `NAAZ_REQUIRE_LOCAL_AUTH` | Require bearer auth for loopback clients when set to `1` |
| `NAAZ_MOLI_PATH` | Optional Moli executable path |
| `NAAZ_EMBEDDING_BASE_URL` / `NAAZ_EMBEDDING_MODEL` | Optional semantic-memory embedding service |
| `NAAZ_ENABLE_GPU` | Allow GPU passthrough for configured Python Docker commands when set to `1` |

Never commit `.env`, API keys, or access tokens. Local state is stored under `.naaz/`.

## 🔐 Security

Naaz treats model output, repository files, tool arguments, and network responses as untrusted input.

- Project file operations are confined to the configured root and reject traversal and symlink escapes.
- Project commands run in Docker with resource limits and networking disabled by default.
- Dependency installation uses a separate network-enabled flow. Keep secrets out of the mounted workspace.
- The API binds to loopback by default. Remote access should use a server token and a trusted network.
- Browser tools are restricted to public destinations and do not bypass authentication, CAPTCHAs, or access controls.
- MCP tools may modify connected external services.
- Secret masking is heuristic; it does not replace keeping credentials out of project files.
- The current server is single-user. A bearer token is not a multi-user identity or role system.

> [!WARNING]
> This is a local container sandbox, not a hosted VM or a complete virtual-machine security boundary. Do not expose a development instance directly to the public internet. Read the [security guide](docs/SECURITY.md) before changing execution or network settings.

## 🧪 Development and quality checks

Run from the repository root:

```bash
pnpm typecheck
pnpm test:10
pnpm build
pnpm eval
```

Optional checks:

- `pnpm test:10` — run the full deterministic test suite ten consecutive times; stops on the first failure.
- `pnpm eval:model` — live model checks; requires provider credentials and may incur API costs.
- `pnpm eval:benchmark` — model-graded coding benchmark; not independent human certification.
- `pnpm e2e` — Chromium dashboard end-to-end tests.
- `NAAZ_DOCKER_INTEGRATION_EVAL=1` — enable optional Docker runtime and preview integration checks.

CI is the source of truth for whether a commit passed. A commit by itself does not mean tests passed.

## 💻 Low-end laptop support

Naaz's dashboard, agent registry and text workflows do not require a discrete GPU. For local inference, use a small quantized model supported by Ollama or LM Studio and ensure system RAM is sufficient; CPU-only generation will be slower than cloud inference. Heavy image/video diffusion is not a baseline feature. Video export requires a real media renderer/FFmpeg executable in the permitted environment; the Anime and YouTube agents detect and report missing tools rather than creating fake MP4s.

## ⚠️ Current limitations

- Multi-user accounts, roles, and per-user data isolation are not implemented; interactive provider OAuth is also unavailable.
- Browser profiles can be saved encrypted, but password-field entry and full browser/computer interaction are not exposed.
- Multi-agent scheduling supports up to three non-overlapping implementation scopes; task decomposition remains model-guided.
- GPU passthrough is available for configured Python commands, but full GPU training/inference orchestration is not implemented or hardware-certified.
- Desktop signing and notarization depend on external platform certificates and credentials.
- Live model evaluations and the broader coding benchmark require provider credentials and have not been independently human-certified.
- Naaz does not run an unattended self-modification loop; code changes are task-driven.

See [PROGRESS.md](PROGRESS.md) for the detailed implementation status.

## 📖 Documentation

| Guide | What it covers |
|:--|:--|
| [Architecture](docs/ARCHITECTURE.md) | System design and component boundaries |
| [Security](docs/SECURITY.md) | Permissions, execution, and trust boundaries |
| [Progress](PROGRESS.md) | Implemented work and outstanding items |
| [Evaluations](evals/README.md) | Test and evaluation workflows |
| [Desktop](apps/desktop/README.md) | Desktop packaging instructions |

## 🤝 Contributing

1. Read this README and the [architecture guide](docs/ARCHITECTURE.md).
2. Review the [security guide](docs/SECURITY.md) before changing tools, permissions, or execution.
3. Check [PROGRESS.md](PROGRESS.md) so unfinished work is not mistaken for a shipped feature.
4. Make changes in the relevant workspace and add tests for allowed and denied behavior.
5. Run typecheck, tests, build, and relevant evaluations.

When adding tools, enforce permissions and path/network limits in application code—not only in prompts. Keep provider-specific protocol handling inside `packages/models`.

---

<div align="center">

  **Naaz Harness**

  *A workspace to understand, build, and ship software with AI.*

  <sub>Open source · Local-first · Under active development</sub>

</div>
