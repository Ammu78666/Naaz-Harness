# Naaz Harness 2.0 — Hermes-based rebuild plan

## Branch and source

- Product repository: https://github.com/Ammu78666/Naaz-Harness
- Working branch: `naaz-harness-2.0`
- Branch base: the current `main` head at the time this branch was created.
- Upstream reference: https://github.com/NousResearch/hermes-agent
- Upstream default branch: `main`
- Upstream license: MIT, with an additional fork/redistribution notice requiring our own Google Cloud OAuth client. Never reuse Nous Research OAuth client credentials.

This is an independent Naaz product line. Keep the existing Naaz Harness `main` stable. Do not copy upstream branding, logos, website assets, OAuth credentials, or claim that Naaz is an official Nous Research product. Preserve the upstream copyright and MIT license notices for any substantial copied or adapted code. Audit every dependency, asset, provider term and integration before redistribution.

## Product direction

**Suggested product name:** Naaz Harness 2.0  
**Suggested agent/runtime identity:** Naaz Agent Engine  
**Positioning:** A polished, local-first AI operating workspace that combines a persistent personal agent, coding and research tools, reusable skills, scheduled automation and messaging channels.

The name Naaz Harness 2.0 remains the user-facing product name. "Naaz Agent Engine" is an internal/runtime label, not a replacement brand. Keep a visible "About / Version / Credits" screen that identifies upstream components and licenses.

## Design changes

Replace the current retro cassette-futurism presentation with a clean, premium, modern desktop workspace:

- Naaz identity: custom wordmark, icon, splash screen, installer artwork and application icon. No Hermes/Nous logos or names in the product chrome.
- Visual style: deep graphite/navy surfaces, warm neutral typography, restrained teal/indigo accent, subtle gradients and clear status colors.
- Layout: left navigation for Chat, Agents, Skills, Memory, Automations, Channels, Tools, Projects and Settings; center conversation/workspace; optional right-side context panel for files, plans, tool activity and memory.
- Chat: polished streaming responses, markdown/code rendering, tool activity timeline, attachments, search, conversation history, stop/retry/edit, model selector and context/usage indicator.
- First-run onboarding: provider selection, local/cloud choice, model test, optional integrations, privacy explanation and a guided first task.
- Accessibility: keyboard navigation, visible focus, scalable text, reduced motion, screen-reader labels, responsive layout and high-contrast option.
- Branding: rename all user-visible Hermes-specific product strings to Naaz where legally and technically appropriate; retain third-party notices, upstream attributions and provider names where required.

## Feature roadmap

### P0 — Foundation and safe desktop experience

1. Audit the upstream Hermes architecture, install scripts, dependency tree, license notices and Windows support before importing code.
2. Establish a reproducible source snapshot/commit reference and a documented upstream sync process.
3. Create a Naaz Python runtime service boundary with typed JSON-RPC/stdin-stdout messages between the existing Electron/TypeScript shell and the Python agent engine.
4. Preserve local-first storage, project isolation, encrypted secrets, explicit tool permissions and user-visible approval for destructive or external actions.
5. Build a clean installer/update identity, app data migration, crash reporting controls and diagnostics.
6. Add tests for runtime startup/shutdown, IPC, permissions, provider configuration, persistence and packaged Windows builds.

### P1 — Core Hermes capabilities under Naaz branding

- Multi-provider model setup and quick model switching; support API-key and local endpoints without locking users to one vendor.
- Persistent memory with user-inspectable, editable facts, conversation search, retention controls and export/delete tools.
- Skills library compatible with the Agent Skills open standard, including import/export, per-skill permissions and a safe skill creation/review flow.
- Autonomous task planning with visible steps, progress, checkpoints, cancellation, retry and bounded execution.
- Multi-agent delegation with isolated workspaces, configurable model/provider per subagent, concurrency limits and shared task status.
- Terminal execution backends: local restricted mode first, then Docker and SSH; remote/serverless backends only after security review.
- Browser automation with explicit profile selection, encrypted session storage and approval gates for account-changing actions.

### P2 — Automation and communication

- Natural-language scheduled jobs with timezone, recurrence, run history, retry policy, pause/resume and notification delivery.
- Messaging gateway adapters (Telegram, Discord, Slack, WhatsApp/Signal only where supported and policy-compliant), with per-channel pairing and access control.
- Email/calendar integrations through user-authorized OAuth; independent OAuth clients and least-privilege scopes.
- Voice input/output, transcription and hands-free mode with clear recording/privacy indicators.
- Webhooks and event triggers with signed secrets, allowlists and audit logs.

### P3 — Advanced / optional

- Self-improving skills: propose changes from task outcomes, but require review before installing or modifying trusted skills.
- Agent analytics: token/cost tracking, task success, latency, tool failures and per-project budgets.
- Workflow templates for coding, research, content, personal admin and software delivery.
- Optional remote workspace/server mode, with separate threat model and account isolation.
- Plugin/extension SDK with capability manifests, permission scopes and compatibility checks.

## Integration strategy

Do not blindly replace the existing TypeScript application with the entire upstream repository. The upstream repository is a large Python-first project with its own CLI, gateway, terminal backends, persistence, provider integrations, tests and desktop/mobile surfaces. Naaz currently has a TypeScript/React/Electron architecture.

Use a staged integration:

1. Read and map the upstream entry points, runtime loop, tool registry, providers, memory, skills, cron, gateway, terminal backends, security model and tests.
2. Build a feature matrix against the existing Naaz implementation; identify reusable modules and duplicate/conflicting systems.
3. Import the smallest coherent upstream runtime modules into a clearly isolated `vendor/hermes-agent` or dedicated runtime package, retaining upstream license notices and pinned upstream commit metadata.
4. Wrap the Python runtime behind a versioned, schema-validated IPC protocol. Keep the React/Electron UX and Naaz settings as the product shell.
5. Adapt configuration, paths, app-data locations, logging, secrets, update ownership and branding to Naaz. Do not break existing user data.
6. Implement one capability at a time with unit, integration, security and packaged-app tests. Keep feature flags until each capability passes.
7. Track upstream updates explicitly; review diffs and security changes before syncing. Never auto-import upstream changes into a release.

Avoid importing Hermes' full history, generated artifacts, caches, large model files, local credentials, release binaries or irrelevant mobile/website assets into the Naaz desktop package.

## Security and compliance gates

- MIT requires retaining the applicable copyright and permission notices.
- The upstream LICENSE includes a specific OAuth restriction: Naaz must use its own Google Cloud OAuth client and must not reuse Nous Research's client ID. Google approval is needed for Gemini Connect access.
- Each external provider, messaging platform and OAuth integration needs its own terms, scope, consent and credential review.
- Treat model output, downloaded skills, plugins, browser content and tool arguments as untrusted.
- Require user confirmation for destructive filesystem operations, sending messages, purchases, account changes, publishing and other consequential external actions.
- Keep secrets out of logs, telemetry, Git history and crash reports.
- Use sandboxing, least privilege, rate limits, path validation, command allowlists and audit logs.
- Never claim a capability is shipped until it has implementation, tests and a working packaged-app path.

## Definition of done for 2.0

- Branded Naaz desktop app launches and updates cleanly on supported platforms.
- Existing Naaz user data is migrated or preserved with a tested rollback path.
- Core chat, provider switching, memory, skills, tool permissions and task execution pass tests.
- Scheduled tasks, messaging, delegation and browser workflows have end-to-end tests and documented limitations.
- Windows installer and updater are tested on a clean Windows environment.
- Security review, dependency/license audit, third-party notices and user-facing privacy controls are complete.
- CI includes typecheck/lint, unit tests, integration tests, security checks, E2E and packaged-app smoke tests.
- Release notes distinguish implemented features from planned/experimental features.

## Initial status

- [x] Create isolated `naaz-harness-2.0` branch from current Naaz `main`.
- [x] Inspect upstream repository metadata, top-level layout, README and license notice.
- [ ] Pin an upstream Hermes commit and complete architecture/security/dependency audit.
- [ ] Build a detailed file/module-level feature parity matrix.
- [ ] Import and adapt the first runtime slice.
- [ ] Implement and test the Naaz 2.0 visual redesign.
- [ ] Add capabilities in priority order and package the first alpha.

This plan is a starting point, not a claim that the listed features have already been implemented.
