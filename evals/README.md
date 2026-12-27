# Deterministic evaluation runner

Run `pnpm eval` from the repository root. The command builds the workspace and runs `scripts/eval.mjs` against temporary files and a mock model; it does not call a paid provider or modify the project workspace.

The runner currently checks:
- Read-only and auto-inside-project permission decisions, including explicit deny precedence.
- Parent traversal and symlink escape rejection.
- Secret masking.
- Durable checkpoint restore, including removal of files created after the checkpoint.
- Docker sandbox command construction, default network isolation, dropped capabilities and shell/path rejection.\n- Live-preview container construction, private internal network and loopback-only port publication.\n- A bounded mock-model agent run and model lifecycle events.

These are deterministic safety and runtime smoke checks, not model-quality benchmarks. They do not measure tokens/second, latency against live providers, coding success rates, or browser task completion. Expand this suite with versioned task datasets before using it to compare models or claim quality improvements.

CI runs typecheck, unit tests and production builds. Run `pnpm eval` locally when evaluating the safety/runtime baseline.
