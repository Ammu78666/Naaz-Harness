import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderAnimeVideo } from './givemotion-renderer.js';

const enabled=process.env.NAAZ_RUN_GIVEMOTION_INTEGRATION==='1';
const html=`<!doctype html>
<html data-width="1280" data-height="720" data-fps="24" data-duration="5">
<head><style>
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#090d1a;color:#fff;font-family:Arial,sans-serif}
.scene{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(circle at 50% 50%,#26345a,#090d1a 70%)}
.hero{font-size:88px;font-weight:800;letter-spacing:-.04em;text-shadow:0 0 30px #78aaff;animation:arrive 1.2s cubic-bezier(.16,1,.3,1) both}
@keyframes arrive{from{opacity:0;transform:translateY(100px) scale(.8);filter:blur(12px)}to{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}
</style></head><body><main class="scene"><div class="hero">NAAZ VIDEO TEST</div></main></body></html>`;

describe('Givemotion end-to-end rendering',()=>{
  it.skipIf(!enabled)('renders and verifies a real H.264 MP4',async()=>{
    const root=await mkdtemp(join(tmpdir(),'naaz-givemotion-'));
    try{
      const outputDir=join(root,'anime-video','episode-2026-12-31','renders','final');
      const result=await renderAnimeVideo({script:'A cinematic test scene demonstrates the new code-driven anime video renderer.',compositionHtml:html,outputDir,projectRoot:root,durationSeconds:5,width:1280,height:720,fps:24});
      const file=await stat(result.outputPath);
      const source=await readFile(result.sourcePath,'utf8');
      expect(result.verified).toBe(true);
      expect(result.engine).toBe('givemotion');
      expect(result.codec).toBe('h264');
      expect(result.durationSeconds).toBeGreaterThanOrEqual(4);
      expect(result.fileSizeBytes).toBeGreaterThan(1024);
      expect(file.isFile()).toBe(true);
      expect(source).toContain('data-duration="5"');
      expect((await stat(result.snapshotPath)).isFile()).toBe(true);
    }finally{await rm(root,{recursive:true,force:true});}
  },180_000);
});
