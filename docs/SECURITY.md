# Security model and limitations

- **Project confinement:** file tools resolve paths under the configured root and reject traversal and symlink escapes.
- **Least privilege:** default mode is ask; read-only blocks writes/commands; auto-inside-project auto-allows only enumerated read tools.
- **Isolated project execution:** project commands run in Docker containers with read-only container root filesystems, no-new-privileges, dropped Linux capabilities, 2 GB memory, 2 CPU and 256 process limits, a bounded timeout, and a workspace-only bind mount. Commands are passed as executable plus argument array; shell interpreters are not permitted. Network is disabled by default.\n- **Dependency installation:** the dedicated installer enables Docker bridge networking only for the install operation; npm/pnpm/yarn lifecycle scripts are disabled and Python installs require binary wheels. Treat package registries and dependency metadata as untrusted. The Docker daemon and host kernel remain part of the trusted computing base.
- **Secret handling:** common API key/Bearer formats are redacted from tool output and event text. Redaction is heuristic.
- **Resource bounds:** model requests have a timeout; agent steps, file listings, tool output and HTTP body size are bounded.

## Known gaps

The Docker sandbox requires a locally installed, running Docker daemon and is not yet a full VM boundary. Resource limits and network isolation depend on Docker and the host kernel. Dependency installation intentionally enables outbound networking and can still expose files inside the mounted project to package tooling; do not keep secrets in the project workspace. Live previews run in a per-preview Docker internal network and publish only to host loopback; the preview container lifecycle is tracked by the active runtime and cleanup after an unclean server restart remains incomplete. Authenticated browser profiles, multi-user authorization and full browser form/download workflows remain incomplete. The server's bearer-token protection is not a multi-user identity system.
