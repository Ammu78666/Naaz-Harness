# Implementation status

Updated: 2026-12-28

## Implemented
- pnpm workspace, strict TypeScript configuration and project documentation.
- Safety primitives: project path containment with symlink checks, secret masking, permission decisions, in-memory checkpoints, and durable on-disk checkpoints with restore.
- Project tools: bounded file read/list/search, atomic file writes, unique exact-match edits, a restricted command runner, and Moli-powered public web browsing.
- OpenAI-compatible Chat Completions adapter with request timeout and model fallback support; native Anthropic Messages and Google Gemini generateContent adapters with tool-call mapping.
- Bounded agent loop with lifecycle events, permission-aware tool dispatch, project-scoped coding tools, bounded contextual memory, and per-tool failure recovery so one failed tool does not abort the whole run.
- Web chat can now create/edit files inside the configured project root in `auto-inside-project` mode.
- Web agent can run only fixed validation commands: typecheck, tests, build, Git diff checks, and version checks. Arbitrary shell commands are not exposed. It can use Moli over CDP/Playwright for public page navigation, rendered text extraction, ordinary link following, search-field filling without form submission, and scrolling.
- Fastify health/session/event/chat endpoints, SQLite event/session storage, durable FTS5 memory with CRUD APIs and dashboard management, bounded automatic recall, plus agent tools for searching and saving verified reusable memories.
- Local rules and API-key settings, with the key excluded from settings responses and `.naaz/` ignored by Git.
- React/Vite dashboard with chat, tools, runs, and settings pages.
- CLI with doctor and chat, including interactive tool approval.

## Not implemented
- Native Anthropic/Gemini streaming transport remains unimplemented; both providers currently use request/response mode.
- Memory summarization, automatic background fact extraction, semantic deduplication and compaction; automatic background fact extraction, semantic deduplication and compaction; lifecycle hooks; and live OAuth flows. Agent-directed memory search/save, exact duplicate prevention, CRUD and bounded retrieval are implemented. Markdown skills are installable and loaded as agent guidance; MCP client connections are implemented.
- Reviewable diff/patch approval UI remains unimplemented. Automatic durable pre-edit checkpoints now wrap agent write/edit tools; checkpoint create/list/restore controls are available in Runs & events. OpenAI-compatible SSE token streaming and the live chat UI are implemented. Bounded read-only helper agents and parallel delegation are implemented.
- Multi-user identity, roles and account management remain unimplemented. The API now defaults to loopback-only access, requires a bearer token for remote clients, blocks cross-site state-changing browser requests, and applies per-route request rate limits.
- Browser E2E tests, model-quality evaluation datasets, cost analytics and comprehensive observability dashboards, and a full interactive browser terminal. Provider token counts are recorded in model lifecycle events. A deterministic safety/agent smoke evaluation runner is available through `pnpm eval`.
- Full interactive browser/computer use (screenshots, arbitrary form submission, authenticated browser profiles, and advanced downloads) and full multi-agent planning/orchestration. Bounded read-only helper agents (up to three concurrent research tasks) are implemented. Moli's bounded public research browser is implemented.
- Autonomous self-modification. Daily CI can detect regressions, but code changes remain task-driven and must pass verification.

## Verification
- CI is the source of truth for typecheck, tests, and production builds.
- Do not mark a check passed until the corresponding workflow completes successfully.
