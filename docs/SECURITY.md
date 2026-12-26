# Security model and limitations

- **Project confinement:** file tools resolve paths under the configured root and reject traversal and symlink escapes.
- **Least privilege:** default mode is ask; read-only blocks writes/commands; auto-inside-project auto-allows only enumerated read tools.
- **Explicit execution:** shell runner requires an explicit approval boolean and an executable allowlist; shell metacharacters are rejected. It is not exposed to the agent loop or server.
- **Secret handling:** common API key/Bearer formats are redacted from tool output and event text. Redaction is heuristic.
- **Resource bounds:** model requests have a timeout; agent steps, file listings, tool output and HTTP body size are bounded.

## Known gaps

The server has no authentication, request rate limits, per-origin WebSocket policy, or interactive approval UI. Bind to loopback only. Do not deploy it to a public network. The command runner is not a security sandbox; use OS/container isolation for untrusted repositories. SQLite FTS is provisioned but not yet wired to a memory API.
