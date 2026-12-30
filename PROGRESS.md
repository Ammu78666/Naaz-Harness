# Implementation status

Updated: 2026-12-30

## Implemented
- Persistent Agent Library in the dashboard: built-in Anime Video Agent, YouTube Channel Agent, Software Builder, Research Agent and Frontend Designer; create/edit/delete custom agents; protected built-ins; isolated agent sessions and SQLite-persisted chat history.
- Dedicated Updates navigation page; desktop updater checks on startup and every six hours in packaged builds. A manual GitHub Actions release workflow validates the version, runs ten test cycles plus build/evaluation/E2E checks, creates a tag, and builds/publishes Windows NSIS, macOS DMG/ZIP and Linux AppImage packages with updater metadata.
- Anime Video Agent is available inside the Agent Library with isolated, persistent sessions. It asks the agent to inspect connected MCP media tools and FFmpeg, then create storyboard/character/voice/clip manifests and attempt media generation/export. Media providers and an end-to-end renderer/download service are still external or not implemented. This is a workflow UI, not proof that media providers are configured or that an MP4 renderer/download service is present.
- Explicit Chat and Code modes with project-aware software-building instructions for websites, applications, desktop projects, developer tools and ML workflows.
- Strict TypeScript pnpm workspace, developer documentation, bundled skills for frontend, software engineering, desktop packaging and CPU-first ML.
- Safety primitives: project path containment with symlink checks, secret masking, permission decisions and durable checkpoints with review/restore.
- Project tools: bounded file read/list/search, atomic writes, exact-match edits, Docker command execution, separate network-enabled dependency installation, loopback-only preview containers and stale preview recovery on the next preview start.
- Dashboard Live Preview panel: lists active previews, displays selected apps in a sandboxed iframe and can stop preview containers.
- Docker sandbox: read-only container root, no-new-privileges, dropped capabilities, CPU/memory/PID/time limits, network disabled by default. Optional Python GPU passthrough uses Docker `--gpus all` only when `NAAZ_ENABLE_GPU=1`; host drivers and Docker GPU support remain prerequisites.
- Model providers: OpenAI-compatible, Anthropic, Gemini and Ollama-compatible adapters with streaming and provider tool-call mapping.
- Bounded agent loop, lifecycle hooks/events, permission-aware tool dispatch and per-tool failure recovery.
- Read-only research helpers and isolated implementation delegates. Up to three independent delegates can run concurrently when declared file scopes are disjoint; overlapping scopes are kept sequential and merges retain conflict checks/checkpoints. The dependency-aware `plan_implementation_tasks` executor validates a task DAG and schedules ready, non-overlapping tasks in waves; the model still supplies the task breakdown and dependencies.
- Persistent SQLite FTS5 memory with explicit CRUD, bounded recall, heuristic fact extraction and compaction. Optional OpenAI-compatible embedding endpoints enable semantic recall and duplicate detection; model-generated summaries are attempted during compaction with extractive fallback.
- Moli browser: public-page navigation, text extraction, link following, visible control clicks, constrained form submission, bounded downloads, scrolling and screenshots. Authenticated state can be saved, loaded, listed and deleted as AES-256-GCM-encrypted local profiles containing cookies and local storage.
- API protections: loopback-only by default, optional bearer auth, state-changing origin checks, request rate limits, WebSocket origin allowlisting and message limits.
- Persistent HTTPS lifecycle webhook registry with public-address DNS validation, pinned HTTPS connections, redirect rejection and bounded dispatch.
- React/Vite dashboard with chat, tools, runs, settings, skills, MCP, memory, checkpoint, webhook, observability and live preview views.
- Protected core skills: software, frontend design, desktop and machine-learning playbooks are bundled, loaded into relevant agent runs, and blocked from replacement or deletion through the Skills UI/API; custom skills cannot shadow built-in names.
- Protected Anime Video Generating Agent skill: complete-script breakdown, persistent character/voice bibles, resumable shot manifests, connected-provider discovery, real clip generation, per-clip playable preview links, provider/local assembly, MP4 verification and a two-question final review gate. Default target is 150 seconds (30-second intro + 120-second story). The skill is automatically loaded and locked in the Skills UI/API. These instructions do not bundle a video model, provider account, credits or credentials.
- Fastify server can optionally serve the production web build for desktop packaging. CLI provides diagnostics and interactive chat.
- Electron desktop shell starts the local server and loads the packaged web app. electron-builder configuration targets Windows NSIS, macOS DMG and Linux AppImage; the desktop workflow builds platform-specific artifacts. Code-signing credentials are supported through protected CI secrets.
- Deterministic safety/runtime evaluations, model smoke tests, scored coding benchmark runner and Chromium browser E2E tests are included in the repository/CI configuration. The broader benchmark requires provider credentials and uses model-based grading.

- CPU-first YouTube Channel Agent playbook for scripts, content calendars, SEO metadata, thumbnails, captions and safe authenticated uploads; upload still requires a connected authorized YouTube provider.

- CPU-first local model default: Qwen3 1.7B with an 8K context to reduce memory requirements; performance still depends on system RAM and CPU.

## Not implemented or externally dependent
- A dedicated native video-agent dashboard/job queue and integrated in-app video player/download UI; current workflow can only expose genuine preview/download URLs returned by connected media tools in chat. Bundled FFmpeg/OpenToonz runtime and end-to-end provider-backed MP4 tests are also not present. The protected skill orchestrates connected tools but does not bundle a video model, provider account, credits or credentials.
- Multi-user identity, account management, roles and per-user data isolation; interactive provider OAuth login.
- A fully interactive browser/computer-control experience and a user-facing credential-entry flow. Encrypted browser profiles preserve existing authenticated state, but the browser tool does not expose password-field entry or bypass access controls.
- Autonomous plan generation remains model-guided: the main agent must propose the task breakdown and dependency graph. The dependency-aware plan executor handles validation, wave scheduling, concurrency and blocked downstream tasks.
- A complete GPU ML training/inference orchestration layer. GPU passthrough is available for Python project commands when the host is correctly configured, but GPU hardware workflows have not been exercised in this environment.
- Signed, notarized and verified public desktop installers. Packaging targets exist, but valid publisher certificates/notarization credentials must be supplied through protected secrets and native platform builds must complete before distribution can be certified.
- Independent human-reviewed coding benchmark scoring. The optional full task-set runner uses the configured model as both agent and judge; it has not been run against a live provider in this session.
- Fully autonomous self-modification and dependency-aware repair scheduling. Code mode can implement, run checks and recover from tool failures, but it is not an unattended self-updating system.

## Verification
- CI is the source of truth for typecheck, tests, build and deterministic evaluations.
- Do not mark a check passed until the corresponding workflow completes successfully.
