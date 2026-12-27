# Implementation status

Updated: 2026-12-28

## Implemented
- Explicit Chat and Code modes in the web composer. Code mode supplies a dedicated end-to-end software-building workflow for websites, web apps, desktop software, developer tools and ML projects, while respecting the tools and execution limits actually available.
- Bundled, project-distributed skills are loaded alongside user-installed local skills; user-installed skills override bundled versions with the same name. Includes frontend design, software building, desktop-app packaging guidance and reproducible CPU-first machine-learning project guidance.
- pnpm workspace, strict TypeScript configuration and project documentation.
- Safety primitives: project path containment with symlink checks, secret masking, permission decisions, in-memory checkpoints, and durable on-disk checkpoints with restore.
- Project tools: bounded file read/list/search, atomic file writes, unique exact-match edits, and Moli-powered public web browsing. Code mode now has Docker-backed project command execution with no host shell, default-disabled networking, CPU/memory/process/time limits, a separate dependency installer (network enabled only for installs; package lifecycle scripts disabled; Python source builds disabled), and persistent-per-runtime preview start/stop tools that publish only on loopback from a per-preview Docker internal network.
- Model providers: OpenAI-compatible Chat Completions with fallback support and SSE streaming; native Anthropic Messages and Gemini generateContent adapters with SSE streaming and tool-call mapping.
- OpenAI-compatible SSE token streaming, live chat rendering, model/tool timing events, and provider token-count capture when the provider returns usage metadata.
- Bounded agent loop with lifecycle events, permission-aware tool dispatch, project-scoped coding tools, bounded contextual memory, and per-tool failure recovery.
- Read-only research helpers plus implementation-capable delegated coding agents. Implementation delegates work in isolated workspace copies, exclude common secret files, accept explicit file/directory scopes, detect parent-workspace conflicts, merge only in-scope changes and create durable checkpoints before merging. Delegates cannot recursively delegate; the orchestrator still sequences tasks rather than running a fully parallel multi-agent plan.
- Automatic durable pre-edit checkpoints before agent write/edit operations; checkpoint create/list/restore controls and before/after change review are available in Runs & events. The UI requires review before rollback, and preview content is secret-masked.
- Durable SQLite FTS5 memory with create/search/list/update/delete APIs, dashboard management, bounded automatic recall, agent-directed save/search tools, background extraction of explicit durable user facts/preferences, TF-IDF weighted duplicate matching with a small transparent synonym map (not embeddings), extractive historical summarization and bounded automatic compaction. Automatic extraction remains heuristic.
- API protections: loopback-only by default, bearer-token requirement for remote clients (optional for local clients via `NAAZ_REQUIRE_LOCAL_AUTH=1`), state-changing HTTP origin checks, cross-site request rejection, per-route request rate limits, WebSocket origin allowlisting and per-connection message limits.
- Typed agent lifecycle hooks for before/after run, before/after model requests, before/after tool calls, and run errors, plus a SQLite-persisted HTTPS webhook registry with dashboard CRUD, enable/disable controls, public-address DNS checks pinned to the validated IP for the HTTPS connection, redirect rejection and bounded dispatch timeouts.
- Observability API and visual dashboard: bounded event history and 30-day default run/model/tool aggregates, failure rates, duration averages, token usage and daily series. Cost estimates are returned only when explicit input/output USD-per-million-token rates are configured with `NAAZ_INPUT_PRICE_PER_1M_USD` and `NAAZ_OUTPUT_PRICE_PER_1M_USD`; otherwise cost is `null` (never guessed).
- Chat mode remains a general assistant. Code mode can create/edit project files, run approved project executables in the Docker sandbox, install dependencies through the separate installer, and start/stop loopback-only previews. The host shell is not exposed.
- Moli public browser: page navigation, rendered text extraction, ordinary link following, search-field filling, constrained same-origin form submission, bounded project-contained downloads, scrolling, and PNG screenshot capture (3 MB maximum).
- Local rules and API-key settings, with keys excluded from settings responses and `.naaz/` ignored by Git.
- React/Vite dashboard with chat, tools, runs, settings, skills, MCP connections, memory, checkpoint controls, lifecycle webhook management and visual observability metrics.
- CLI with doctor and chat, including interactive tool approval.
- Deterministic safety/runtime evaluation runner available through `pnpm eval`, and wired into CI on Ubuntu and Windows. Added a versioned coding-task rubric dataset plus optional `pnpm eval:model` live coding smoke trials with machine-checkable file assertions (requires provider credentials; excluded from CI).

## Not implemented
- Full coding-agent experience remains in progress: Docker-backed project commands and dependency installation are implemented, but the dashboard's dedicated preview panel and preview cleanup after an unclean server restart, native GUI launch/signing and Windows/macOS installer verification, GPU passthrough and accelerated ML training/inference workflows are not yet implemented. CPU-first Python ML project execution and Node/Electron packaging commands are available inside Docker. The Docker sandbox requires a local Docker daemon; it is not a hosted remote execution service.
- Abstractive/model-generated memory summarization and embedding-based semantic deduplication. Current historical summaries are extractive, automatic extraction is cue-based, and duplicate matching uses TF-IDF plus a small synonym map rather than embeddings.
- Interactive provider OAuth flows and a vendor-maintained provider pricing catalogue. Cost estimation still requires explicitly configured rates.
- Multi-user identity, roles, account management and per-user data isolation.
- Full browser E2E coverage and automated scoring for the broader coding-task benchmark remain incomplete. The live model smoke evaluator covers only a small deterministic subset; optional Docker runtime/preview integration checks can be enabled with `NAAZ_DOCKER_INTEGRATION_EVAL=1`. No vendor pricing is bundled and no cost is inferred by default.
- Full interactive browser/computer use: authenticated browser profiles and browser end-to-end test coverage remain incomplete. A constrained form submit tool supports same-origin GET/POST forms with visible text inputs, textareas and selects; cross-origin, password and file forms are blocked. Public-page downloads are saved to a new project-contained path with URL revalidation and a streaming 25 MB cap. Screenshots are available for public Moli pages.
- Full multi-agent planning/orchestration and parallel task scheduling remain incomplete. Scoped implementation delegates are available, but the main agent must assign tasks and coordinate their order.
- Autonomous self-modification. Daily CI detects regressions, but code changes remain task-driven and must pass verification.

## Verification
- CI is the source of truth for typecheck, tests, build and deterministic evaluations.
- Do not mark a check passed until the corresponding workflow completes successfully.
