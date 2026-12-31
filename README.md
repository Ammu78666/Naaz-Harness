<div align="center">

  <img src="apps/web/public/naaz-harness-mark.png" width="96" alt="Naaz Harness" />

  # Naaz Harness

  **A local-first workspace for AI agents.**

  Create specialist agents, work in separate sessions, use project tools, and manage your desktop app from one place.

  [![CI](https://img.shields.io/github/actions/workflow/status/Ammu78666/Naaz-Harness/ci.yml?label=CI)](https://github.com/Ammu78666/Naaz-Harness/actions/workflows/ci.yml)
  [![License](https://img.shields.io/badge/license-see%20LICENSE-blue)](LICENSE)
  ![TypeScript](https://img.shields.io/badge/TypeScript-React%20%2B%20Node-3178C6)

</div>

---

## What Naaz includes

- **Agent Library:** open built-in agents or create your own with a name, description, instructions and Chat/Code mode.
- **Separate conversations:** each agent has its own saved sessions and chat history.
- **Built-in specialists:** Anime Video Agent, YouTube Channel Agent, Software Builder, Research Agent, Frontend Designer and Naaz Autonomous Operator.
- **Skills library:** reusable playbooks, including the Hermes-inspired Autonomous Agent Operations workflow. Built-in skills are protected; custom skills can be added separately.
- **Project tools:** bounded file access, controlled commands, checkpoints, previews and MCP integrations.
- **Local-first storage:** settings, agent definitions, sessions and memory are stored on the machine.
- **Updates:** packaged desktop clients can check, download and install published releases.

## Agent Library

Open **Agents** in the left navigation.

1. Select an existing agent to open its dedicated workspace.
2. Use **New session** to start a separate conversation.
3. Select a past session to continue it.
4. Choose **Create agent** to define a custom specialist.
5. Duplicate a built-in agent to customize its instructions. Built-in agents cannot be edited or deleted.

The Anime Video Agent is a protected, no-interruption workflow using the MIT-licensed Givemotion engine. Upload one script; the agent authors a complete HTML/CSS/JavaScript composition with SVG, Canvas and WebGL animation, then Givemotion checks it, creates a storyboard contact sheet and renders a verified H.264 MP4. Default timing is 30-second intro + 120-second story (150 seconds total). Chrome is installed automatically on first render; FFmpeg and FFprobe must be available on PATH. This is code-generated animation, not diffusion-generated footage. The output has audio only when the composition actually creates an audio stream. See docs/ANIME_VIDEO_TOOLCHAIN.md. The agent must report rendering errors honestly and never create placeholder MP4s.

The YouTube Channel Agent helps with channel planning, scripts, production notes, titles, descriptions, tags, chapters, thumbnails and upload preparation. Actual YouTube uploads require an authorized YouTube integration. Google does not provide a first-party YouTube MCP server; publishing requires OAuth authorization through a supported provider or a future native integration.

## Low-end laptop and CPU support

- The dashboard, agent library, chat, scripts and text workflows do **not** require a discrete GPU.
- The local-model default is Qwen3 1.7B with an 8K context to reduce memory pressure. Ollama or LM Studio can run it on CPU; the model weights, context cache and runtime all need RAM, so speed and compatibility still depend on the machine.
- Cloud model providers need an internet connection and a configured API key.
- Docker is used for isolated project commands and previews; it is optional for opening the dashboard and basic chat.
- The Anime Video Agent includes a CPU-friendly procedural 2D renderer driven by TypeScript and FFmpeg. It animates geometric character silhouettes, scene backgrounds and motion effects; it is not generative AI or hand-drawn anime.
- MP4 export requires FFmpeg and ffprobe on the host or configured executable paths. The current renderer outputs a silent audio track; speech, music and sound-effect generation are not yet built in.

## Requirements

- Node.js 22+
- pnpm 9+
- An AI provider/API key, or a supported local model runtime
- Docker Desktop/Engine for sandboxed coding commands, dependency installation and live previews

## Run from source

Clone and install:

```bash
git clone https://github.com/Ammu78666/Naaz-Harness.git
cd Naaz-Harness
corepack enable
pnpm install
```

Copy the environment template.

**Windows CMD**
```cmd
copy .env.example .env
```

**PowerShell / macOS / Linux**
```bash
cp .env.example .env
```

Set the model provider, model name, endpoint and API key in `.env`, then run:

```bash
pnpm build
pnpm dev
```

Open the local dashboard URL printed by the dev server. The API defaults to `http://127.0.0.1:4317`.

## Desktop build

```bash
pnpm desktop:dist
```

Supported package targets: Windows NSIS installer, macOS DMG and Linux AppImage. Platform signing and notarization require publisher credentials.

## Publish desktop updates

The **Publish desktop release** workflow now starts automatically when `apps/desktop/package.json` changes on `main`. It validates the version, runs typecheck, the ten-cycle suite, build/evaluation/E2E checks and the Givemotion render integration test, creates a version tag, then builds and publishes Windows, macOS and Linux packages with updater metadata. Manual workflow dispatch remains available when needed.

Installed desktop clients check for updates at startup and every six hours. When a compatible update has downloaded, restart Naaz to install it. Updates cannot arrive until a release has actually been published. macOS automatic updates require signing and a native macOS release build.

## Validation

Run from the repository root:

```bash
pnpm typecheck
pnpm test
pnpm test:10
pnpm build
pnpm eval
pnpm e2e
```

- `pnpm test:10` runs the full test suite ten consecutive times and stops on the first failure.
- `pnpm eval:model` requires provider credentials and may incur API costs.
- `pnpm e2e` runs Chromium browser tests.
- CI is the source of truth for verified checks; a commit alone does not mean a build passed.

## Security and limitations

- Project file operations are confined to the configured workspace.
- Project commands run in resource-limited Docker containers; networking is disabled by default.
- API credentials and local state should not be committed. Local state lives under `.naaz/` or the Electron user-data directory.
- MCP integrations can act on external services; connect only trusted servers.
- Naaz is currently a single-user local application, not a multi-user hosted service.
- A configured model provider is required for agent runs.
- Anime video rendering uses the bundled Givemotion npm engine; Chrome is downloaded on first render. FFmpeg and FFprobe must be installed on PATH (or configured with NAAZ_FFMPEG_PATH and NAAZ_FFPROBE_PATH). See the anime video toolchain guide. YouTube publishing still requires an authorized provider. Naaz does not fabricate files or upload results.

## Documentation

- [Implementation status](PROGRESS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Naaz Harness 2.0 rebuild plan](docs/NAZ_HARNESS_2.0_PLAN.md)
- [Hermes upstream audit and feature-gap matrix](docs/HERMES_UPSTREAM_AUDIT.md)
- [Hermes-inspired integration and feature gaps](docs/HERMES_INSPIRED_INTEGRATION.md)
- [Security](docs/SECURITY.md)
- [Desktop packaging](apps/desktop/README.md)
- [Skills catalogue](skills/README.md)
- [Anime video toolchain and required tools](docs/ANIME_VIDEO_TOOLCHAIN.md)
- [Evaluation guide](evals/README.md)

---

**Naaz Harness** · Local-first · CPU-friendly text workflows · Open source
