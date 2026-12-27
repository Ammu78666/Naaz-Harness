# Deterministic evaluation runner

Run `pnpm eval` from the repository root. The command builds the workspace and runs `scripts/eval.mjs` against temporary files and a mock model; it does not call a paid provider or modify the project workspace.

The runner currently checks:
- Read-only and auto-inside-project permission decisions, including explicit deny precedence.
- Parent traversal and symlink escape rejection.
- Secret masking.
- Durable checkpoint restore, including removal of files created after the checkpoint.
- Docker sandbox command construction, default network isolation, dropped capabilities and shell/path rejection.\n- Live-preview container construction, private internal network and loopback-only port publication.\n- A bounded mock-model agent run and model lifecycle events.

`coding-tasks.jsonl` is a versioned starter dataset spanning frontend, backend, debugging, data, CPU ML, desktop, browser and security tasks. Each case includes acceptance criteria and safety constraints. `pnpm eval:model` runs the smaller `model-smoke.jsonl` task set against the configured live model in temporary workspaces and checks expected file outputs. It requires provider configuration and may incur model API costs; it is intentionally not run in CI. The broader `coding-tasks.jsonl` remains a reviewable benchmark specification and is not yet automatically scored.\n\nThese deterministic checks are safety/runtime smoke tests, not model-quality benchmarks. They do not measure tokens/second, latency against live providers, coding success rates, or browser task completion. Expand this suite with versioned task datasets before using it to compare models or claim quality improvements.

CI runs typecheck, unit tests and production builds. Set `NAAZ_DOCKER_INTEGRATION_EVAL=1` before `pnpm eval` to also run real Docker execution and preview integration checks (Docker daemon and Node image pull required). Run `pnpm eval` locally when evaluating the deterministic safety/runtime baseline. Run `pnpm eval:model` when you want a live coding-agent smoke score for your configured model.
