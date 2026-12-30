import { describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderAnimeVideo } from './anime-renderer.js';

const ffmpegAvailable = spawnSync(process.env.NAAZ_FFMPEG_PATH || 'ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
const ffprobeAvailable = spawnSync(process.env.NAAZ_FFPROBE_PATH || 'ffprobe', ['-version'], { encoding: 'utf8' }).status === 0;

describe('procedural anime MP4 integration', () => {
  it.skipIf(!ffmpegAvailable || !ffprobeAvailable)('renders and verifies a playable H.264 MP4 with audio', async () => {
    const projectRoot = process.cwd();
    const outputDir = await mkdtemp(resolve(projectRoot, '.naaz-anime-render-test-'));
    try {
      const result = await renderAnimeVideo({
        script: 'A young hero stands beneath a stormy sky.\n\nA bright blade rises as glowing particles cross the scene.',
        outputDir,
        projectRoot,
        durationSeconds: 5,
        width: 640,
        height: 360,
        fps: 24
      });
      expect(result.verified).toBe(true);
      expect(result.codec).toBe('h264');
      expect(result.audio).toBe('silent-track');
      expect(result.durationSeconds).toBeGreaterThanOrEqual(4);
      expect(result.fileSizeBytes).toBeGreaterThan(1024);
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  }, 120_000);
});
