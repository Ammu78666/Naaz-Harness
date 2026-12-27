---
name: desktop-app-builder
description: Build and package desktop applications using the existing project stack, with Electron as the default Node option when no native stack exists.
---

# Desktop application workflow

1. Inspect the repository, OS targets, package manager, existing desktop framework and build scripts before selecting a framework.
2. Prefer extending an existing Electron, Tauri, Qt, .NET or native project. For a new Node desktop app, choose Electron when broad web-stack compatibility is more important than bundle size; do not silently introduce a new framework.
3. Separate renderer UI, main-process code, preload APIs and IPC contracts. Expose only narrowly scoped, validated preload APIs; never enable unrestricted renderer Node integration.
4. Implement packaging metadata, app icons/placeholders only when real assets are available, update strategy, error handling and platform-specific configuration. Do not leave fake menu items or nonfunctional buttons.
5. Use the isolated Node sandbox for package installation, typecheck, tests and Linux packaging commands. Use the live preview tool for a web renderer only; it is not a native desktop window.
6. Report target OS and architecture explicitly. A Linux container cannot prove a Windows/macOS installer works, launch a native GUI on the host, sign an application or access host hardware. Use the matching host/CI runner for those steps.
7. Run all available checks, inspect packaged file lists and report exact artifacts and platform limitations. Never claim a desktop binary was launched if only source files were generated.
