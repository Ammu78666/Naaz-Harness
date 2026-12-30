import { describe, expect, it } from 'vitest';
import { prepareAnimeComposition } from './givemotion-renderer.js';
const html='<!doctype html><html data-width="1280" data-height="720" data-fps="24"><head></head><body><main>Anime scene</main></body></html>';
describe('prepareAnimeComposition',()=>{
 it('sets requested duration and output dimensions',()=>{const result=prepareAnimeComposition(html,150,1920,1080,30);expect(result).toContain('data-duration="150"');expect(result).toContain('data-width="1920"');expect(result).toContain('data-height="1080"');expect(result).toContain('data-fps="30"');});
 it('replaces an existing duration',()=>{const result=prepareAnimeComposition(html.replace('<html ','<html data-duration="20" '),90);expect(result.match(/data-duration=/g)).toHaveLength(1);expect(result).toContain('data-duration="90"');});
 it('rejects remote resources and dynamic imports',()=>{expect(()=>prepareAnimeComposition(html.replace('</body>','<script>fetch("https://example.com")</script></body>'),30)).toThrow(/Remote network URLs/);expect(()=>prepareAnimeComposition(html.replace('</body>','<script>import("x")</script></body>'),30)).toThrow(/Dynamic module imports/);});
 it('rejects incomplete and oversized documents',()=>{expect(()=>prepareAnimeComposition('<div>'+ 'x'.repeat(120) + '</div>',30)).toThrow(/complete HTML document/);expect(()=>prepareAnimeComposition(html+' '.repeat(500_001),30)).toThrow(/500 KB/);});
});
