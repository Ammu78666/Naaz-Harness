import { describe, expect, it } from 'vitest';
import {
  NAAZ_RUNTIME_PROTOCOL_VERSION,
  encodeRuntimeMessage,
  parseRuntimeMessage,
} from './hermes-protocol.js';

describe('Naaz runtime protocol v1', () => {
  it('round-trips a run.start message and applies bounded defaults', () => {
    const encoded = encodeRuntimeMessage({
      protocolVersion: NAAZ_RUNTIME_PROTOCOL_VERSION,
      requestId: 'req-1',
      type: 'run.start',
      payload: { sessionId: 'session-1', message: 'Inspect this project' },
    });
    const decoded = parseRuntimeMessage(encoded.trim());
    expect(decoded.type).toBe('run.start');
    if (decoded.type === 'run.start') {
      expect(decoded.payload.mode).toBe('chat');
      expect(decoded.payload.timeoutMs).toBe(120_000);
      expect(decoded.payload.maxToolCalls).toBe(40);
    }
  });

  it('rejects unsupported protocol versions and unknown envelope fields', () => {
    expect(() => parseRuntimeMessage(JSON.stringify({
      protocolVersion: 2, requestId: 'req-2', type: 'runtime.shutdown',
      payload: { reason: 'host_exit' },
    }))).toThrow(/Invalid runtime protocol message/);
    expect(() => parseRuntimeMessage(JSON.stringify({
      protocolVersion: 1, requestId: 'req-3', type: 'runtime.shutdown',
      payload: { reason: 'host_exit' }, untrusted: true,
    }))).toThrow(/Invalid runtime protocol message/);
  });

  it('rejects malformed JSON and oversized messages', () => {
    expect(() => parseRuntimeMessage('{bad json')).toThrow(/not valid JSON/);
    expect(() => parseRuntimeMessage(' '.repeat(33), 32)).toThrow(/exceeds the 32-byte limit/);
  });

  it('rejects invalid run budgets and oversized user turns', () => {
    expect(() => parseRuntimeMessage(JSON.stringify({
      protocolVersion: 1, requestId: 'req-4', type: 'run.start',
      payload: { sessionId: 's', message: 'hello', timeoutMs: 0 },
    }))).toThrow(/Invalid runtime protocol message/);
    expect(() => parseRuntimeMessage(JSON.stringify({
      protocolVersion: 1, requestId: 'req-5', type: 'run.start',
      payload: { sessionId: 's', message: 'x'.repeat(20_001) },
    }))).toThrow(/Invalid runtime protocol message/);
  });
});
