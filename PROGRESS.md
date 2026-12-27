# Implementation status

Updated: 2026-12-28

## Implemented
- pnpm workspace, strict TypeScript configuration and project documentation.
- Safety primitives: project path containment with symlink checks, secret masking, permission decisions, in-memory checkpoints, and durable on-disk checkpoints with restore.
- Project tools: bounded file read/list/search, atomic file writes, unique exact-match edits, a restricted command runner, and Moli-powered public web browsing.
- Model providers: OpenAI-compatible Chat Completions with fallback support, native Anthropic Messages, and native Google Gemini generateContent adapters with tool-call mapping.
- OpenAI-compatible SSE token streaming, live chat rendering, model/tool timing events, and provider token-count capture when the provider returns usage metadata.
- Bounded agent loop with lifecycle events, permission-aware tool dispatch, project-scoped coding tools, bounded contextual memory, and per-tool failure recovery.
- Up to three concurrent read-only helper agents for independent codebase research tasks. Main-agent file edits remain centralized.
- Automatic durable pre-edit checkpoints before agent write/edit operations; checkpoint create/list/restore controls are available in Runs & events.
- Durable SQLite FTS5 memory with create/search/list/update/delete APIs, dashboard management, bounded automatic recall, agent-directed save/search tools, and exact duplicate prevention.
- API protections: loopback-only by default, bearer-token requirement for remote clients, cross-site state-changing request rejection, and per-route request rate limits.
- Web chat can create/edit files inside the configured project root in `auto-inside-project` mode. The web agent can run only fixed validation commands; arbitrary shell commands are not exposed.
- Moli public browser: page navigation, rendered text extraction, ordinary link following, search-field filling without form submission, and scrolling.
- Local rules and API-key settings, with keys excluded from settings responses and `.naaz/` ignored by Git.
- React/Vite dashboard with chat, tools, runs, settings, skills, MCP connections, memory and checkpoint controls.
- CLI with doctor and chat, including interactive tool approval.
- Deterministic safety/runtime evaluation runner available through `pnpm eval`, and wired into CI.

## Not implemented
- Native Anthropic/Gemini streaming transport; those adapters currently use request/response mode.
- Automatic background memory fact extraction, summarization, semantic deduplication and compaction. Current learning is agent-directed, with exact duplicate prevention.
- Reviewable diff/patch approval UI and visual rollback review. Checkpoint storage and restore work, but file diffs are not yet presented for approval.
- Lifecycle hooks and interactive provider OAuth flows.
- Multi-user identity, roles, account management and per-user data isolation.
- Browser E2E tests, model-quality evaluation datasets, cost/pricing analytics and a comprehensive observability dashboard. Provider token counts and model/tool durations are recorded, but cost is not calculated.
- Full interactive browser/computer use: screenshots, authenticated browser profiles, arbitrary form submission and advanced downloads. Moli remains a bounded public research browser.
- Full multi-agent planning/orchestration. Current helper agents are read-only and task-scoped.
- Autonomous self-modification. Daily CI detects regressions, but code changes remain task-driven and must pass verification.

## Verification
- CI is the source of truth for typecheck, tests, build and deterministic evaluations.
- Do not mark a check passed until the corresponding workflow completes successfully.
