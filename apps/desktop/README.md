# Naaz Harness Desktop

The Electron shell starts the same local Naaz Fastify server used by the web app and loads the production Vite build from the packaged application. Workspace files and the SQLite database are stored in Electron's per-user application-data directory.

## Build installers

From the repository root:

```sh
pnpm install
pnpm build
pnpm --filter @naaz/desktop package
```

The package command produces a Windows NSIS installer, macOS DMG, or Linux AppImage for the current build host. Build each operating system on its native runner.

## Code signing

The installer configuration supports electron-builder's standard signing environment variables. Supply a trusted code-signing certificate and credentials through protected CI secrets:

- Windows: `CSC_LINK` and `CSC_KEY_PASSWORD`
- macOS: `CSC_LINK`, `CSC_KEY_PASSWORD`, and the required Apple notarization credentials for notarized distribution.

Without a certificate, electron-builder can produce an unsigned installer. Naaz does not ship a fabricated or self-generated publisher identity. Unsigned installers may trigger operating-system warnings and are not suitable for trusted public distribution.

## Runtime requirements

The packaged app uses Electron's embedded Node runtime. Docker-backed project execution, dependency installation, live previews and optional GPU passthrough still require Docker Desktop (and compatible host GPU configuration for GPU tasks). The desktop shell does not bundle Docker or model-provider credentials.
