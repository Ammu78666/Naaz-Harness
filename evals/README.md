# Naaz Harness evaluation

## Deterministic runtime and security checks

Run `pnpm eval` from the repository root. It builds the workspace and runs `scripts/eval.mjs` against temporary files and a mock model. It does not call a paid provider or modify the project workspace.

The deterministic runner checks permission decisions, path and symlink containment, secret masking, durable checkpoint restore, Docker sandbox command construction, preview network isolation and loopback publication, model lifecycle events, and model-smoke dataset structure. Optional real Docker integration checks require `NAAZ_DOCKER_INTEGRATION_EVAL=1`, a running Docker daemon, and the relevant runtime image.

## Live model smoke tests

Run `pnpm eval:model` to execute the small `model-smoke.jsonl` suite against the configured provider. It checks explicit file assertions in isolated temporary workspaces. Set `NAAZ_BASE_URL`, `NAAZ_MODEL`, and `NAAZ_API_KEY` (except for Ollama). This uses provider calls and may incur charges.

## Scored coding benchmark

Run `pnpm eval:benchmark` to execute every task in `coding-tasks.jsonl` in a fresh temporary workspace and score the resulting artifacts against the task's acceptance and safety criteria. The evaluator records per-criterion evidence, safety findings, a 0–100 task score, duration, and an aggregate score. The report is printed as JSON. Set `NAAZ_BENCHMARK_OUTPUT` to write a new report file (existing files are never overwritten).

To run one category, set `NAAZ_BENCHMARK_CATEGORY` to one of: `frontend`, `backend`, `debugging`, `data`, `machine-learning`, `desktop`, `browser`, or `security`.

The benchmark uses the configured model as both the coding agent and the rubric judge. This is a practical, model-graded benchmark, not an independent human evaluation; scores can vary between runs and should be treated as comparative signals, not proof of correctness. It does not replace deterministic tests, browser E2E tests, or human review. It is not run in CI because it requires a live provider and can incur costs.

## CI interpretation

CI runs typecheck, unit tests, production builds, deterministic runtime evaluations, and syntax checks for the optional live evaluation scripts. A successful CI run does not mean the paid/live-model benchmark or optional Docker integration checks were executed.

## Browser end-to-end checks

Run `pnpm e2e` from the repository root. Playwright starts the Vite dashboard and runs Chromium checks against the workspace shell, Chat/Code mode switching and the Live Preview empty state. CI installs Chromium on Ubuntu and Windows before running the suite. These checks use mocked HTTP responses and do not require a live model provider or Docker daemon.
