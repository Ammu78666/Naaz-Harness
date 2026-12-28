import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildServer } from './index.js';

afterEach(() => { vi.unstubAllEnvs(); });

describe('trusted dashboard request origins', () => {
  it('allows API-key settings writes from the exact configured desktop origin and rejects another port', async () => {
    const desktopOrigin = 'http://127.0.0.1:49231';
    vi.stubEnv('NAAZ_ALLOWED_ORIGINS', desktopOrigin);
    const root = mkdtempSync(join(tmpdir(), 'naaz-desktop-origin-'));
    const app = await buildServer({
      root,
      databasePath: ':memory:',
      modelConfig: { provider: 'openai-compatible', baseUrl: 'http://127.0.0.1:1/v1', model: 'test' }
    });
    try {
      const allowed = await app.inject({
        method: 'PUT',
        url: '/api/settings',
        headers: { origin: desktopOrigin },
        payload: { rules: '', apiKey: 'desktop-origin-test-key' }
      });
      expect(allowed.statusCode).toBe(200);
      expect(allowed.json()).toMatchObject({ ok: true, hasApiKey: true });

      const denied = await app.inject({
        method: 'PUT',
        url: '/api/settings',
        headers: { origin: 'http://127.0.0.1:49232' },
        payload: { rules: '', apiKey: 'attacker-key' }
      });
      expect(denied.statusCode).toBe(403);
    } finally {
      await app.close();
      rmSync(root, { recursive: true, force: true });
    }
  });
});
