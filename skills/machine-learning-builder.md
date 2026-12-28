---
name: machine-learning-builder
description: Create reproducible Python machine-learning projects, pipelines, CPU training workflows and evaluation reports.
---

# Machine-learning project workflow

1. Inspect available Python version, project manifests, dataset format, license and hardware constraints. Never assume a GPU is available.
2. Build a reproducible project structure with explicit data ingestion, validation, train/validation/test separation, deterministic seeds, preprocessing, model code, evaluation and inference entry points.
3. Keep raw/private datasets out of Git and out of logs. Validate paths and input schemas; do not download or execute unknown datasets or model code without inspection.
4. Use the Python sandbox runtime for project commands. The dependency installer uses binary wheels only and places packages under `.naaz/python-packages`; `PYTHONPATH` is configured for sandbox commands. Packages requiring source builds may fail and must be reported honestly.
5. The default container is CPU-only with bounded memory/CPU. An explicitly requested Python project command may request Docker GPU passthrough only when `NAAZ_ENABLE_GPU=1` and the host Docker GPU runtime/drivers are configured; this adds `--gpus all` to that Python container. Implement and validate a CPU-capable baseline first. Do not claim CUDA, ROCm, NPU, model training or hardware access unless actually verified.
6. Add unit tests for preprocessing, data leakage checks, serialization and inference. Evaluate with metrics appropriate to the task; include baselines, class balance and error analysis rather than reporting accuracy alone.
7. Persist model artifacts only inside the project, document provenance and reproducible commands, and distinguish synthetic test data from real evaluation data.
8. For demos, use the isolated preview tool with a supported Python web server and the correct port. Do not expose the preview beyond host loopback.
