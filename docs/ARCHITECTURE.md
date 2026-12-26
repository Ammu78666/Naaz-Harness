# Architecture

Naaz Harness is split into small TypeScript workspaces. The model adapter translates the internal message/tool format to an OpenAI-compatible Chat Completions request. AgentRuntime owns a bounded loop and emits structured lifecycle events. Tools are separate from the model and are only dispatched after a permission decision. ProjectTools resolves every requested path against a real project root. The Fastify service exposes HTTP and WebSocket transports; SQLite persists session/event history. The React app is a thin client of that service. The CLI provides the currently supported interactive approval flow.

## Trust boundaries

Model output, repository content, tool arguments and network responses are untrusted. Zod validates external request/config shapes. Permission policy is evaluated in the runtime, independently of model intent. The server denies approval-required actions because it has no user approval workflow yet. A model must never be treated as an authority to grant its own permissions.

## Run lifecycle

1. Create or reuse a session ID.
2. Send system and user messages to the adapter with the read/list/search tool descriptions.
3. Parse tool arguments as JSON.
4. Evaluate permission policy.
5. Execute only registered, permitted handlers.
6. Append tool results and continue until the model stops or the step budget is reached.
7. Emit completion/failure events. The server persists events to SQLite.
