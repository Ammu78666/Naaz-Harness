import { z } from 'zod';

/**
 * Versioned host/runtime contract for the optional Naaz Python agent runtime.
 * The transport is newline-delimited JSON; stdout is reserved for protocol
 * messages and runtime diagnostics must be written to stderr.
 */
export const NAAZ_RUNTIME_PROTOCOL_VERSION = 1 as const;
export const DEFAULT_RUNTIME_MAX_MESSAGE_BYTES = 1024 * 1024;

const RequestId = z.string().min(1).max(128).regex(/^[a-zA-Z0-9._:-]+$/);
const SessionId = z.string().min(1).max(128);
const AgentId = z.string().min(2).max(64).regex(/^[a-z0-9][a-z0-9-]+$/);

const EnvelopeBase = z.object({
  protocolVersion: z.literal(NAAZ_RUNTIME_PROTOCOL_VERSION),
  requestId: RequestId,
}).strict();

export const RuntimeHelloSchema = EnvelopeBase.extend({
  type: z.literal('hello'),
  payload: z.object({
    runtimeName: z.literal('naaz-agent-engine'),
    runtimeVersion: z.string().min(1).max(64),
    capabilities: z.array(z.string().min(1).max(80)).max(128),
  }).strict(),
}).strict();

export const RuntimeRunStartSchema = EnvelopeBase.extend({
  type: z.literal('run.start'),
  payload: z.object({
    sessionId: SessionId,
    agentId: AgentId.optional(),
    message: z.string().min(1).max(20_000),
    mode: z.enum(['chat', 'code']).default('chat'),
    timeoutMs: z.number().int().min(1_000).max(30 * 60_000).default(120_000),
    maxToolCalls: z.number().int().min(0).max(200).default(40),
  }).strict(),
}).strict();

export const RuntimeRunEventSchema = EnvelopeBase.extend({
  type: z.literal('run.event'),
  payload: z.object({
    runId: z.string().min(1).max(128),
    event: z.enum(['text.delta', 'plan.updated', 'tool.started', 'tool.completed', 'tool.failed', 'usage.updated']),
    data: z.record(z.unknown()),
  }).strict(),
}).strict();

export const RuntimeRunCancelSchema = EnvelopeBase.extend({
  type: z.literal('run.cancel'),
  payload: z.object({ runId: z.string().min(1).max(128) }).strict(),
}).strict();

export const RuntimeRunResultSchema = EnvelopeBase.extend({
  type: z.literal('run.result'),
  payload: z.object({
    runId: z.string().min(1).max(128),
    status: z.enum(['completed', 'cancelled', 'failed', 'timed_out']),
    content: z.string().max(200_000).default(''),
    error: z.string().max(4_000).optional(),
  }).strict(),
}).strict();

export const RuntimeShutdownSchema = EnvelopeBase.extend({
  type: z.literal('runtime.shutdown'),
  payload: z.object({ reason: z.enum(['host_exit', 'restart', 'user_request']) }).strict(),
}).strict();

export const RuntimeMessageSchema = z.discriminatedUnion('type', [
  RuntimeHelloSchema,
  RuntimeRunStartSchema,
  RuntimeRunEventSchema,
  RuntimeRunCancelSchema,
  RuntimeRunResultSchema,
  RuntimeShutdownSchema,
]);

/** Parsed protocol message, with all schema defaults materialized. */
export type RuntimeMessage = z.infer<typeof RuntimeMessageSchema>;
/** Input accepted on the wire, before schema defaults are materialized. */
export type RuntimeMessageInput = z.input<typeof RuntimeMessageSchema>;
export type RuntimeRunStart = z.infer<typeof RuntimeRunStartSchema>;

export function parseRuntimeMessage(line: string, maxBytes = DEFAULT_RUNTIME_MAX_MESSAGE_BYTES): RuntimeMessage {
  if (Buffer.byteLength(line, 'utf8') > maxBytes) {
    throw new Error(`Runtime protocol message exceeds the ${maxBytes}-byte limit.`);
  }
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    throw new Error('Runtime protocol message is not valid JSON.');
  }
  const parsed = RuntimeMessageSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid runtime protocol message: ${parsed.error.issues.map(issue => issue.path.join('.') + ' ' + issue.message).join('; ')}`);
  }
  return parsed.data;
}

/**
 * Encode the wire/input shape rather than the parsed/output shape so callers
 * can omit fields with protocol defaults (mode, timeoutMs, maxToolCalls).
 */
export function encodeRuntimeMessage(message: RuntimeMessageInput, maxBytes = DEFAULT_RUNTIME_MAX_MESSAGE_BYTES): string {
  const parsed = RuntimeMessageSchema.parse(message);
  const line = JSON.stringify(parsed);
  if (Buffer.byteLength(line, 'utf8') > maxBytes) {
    throw new Error(`Runtime protocol message exceeds the ${maxBytes}-byte limit.`);
  }
  return line + '\n';
}
