import {describe,it,expect} from 'vitest';
import {buildServer} from './index.js';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const config={provider:'openai-compatible',baseUrl:'http://127.0.0.1:1/v1',model:'test'};
describe('HTTP server',()=>{
  it('exposes health endpoint',async()=>{
    const app=await buildServer({root:process.cwd(),databasePath:':memory:',modelConfig:config});
    const response=await app.inject({method:'GET',url:'/health'});
    expect(response.statusCode).toBe(200);
    expect(response.json().ok).toBe(true);
    await app.close();
  });
  it('persists workspace rules, applies them to runtime settings, and never returns the API key',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-settings-'));
    try {
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const rules='Always answer in clear Markdown. Run tests after code changes.';
      const saved=await app.inject({method:'PUT',url:'/api/settings',payload:{rules,apiKey:'secret-test-key'}});
      expect(saved.statusCode).toBe(200);
      expect(saved.json()).toMatchObject({ok:true,rules,hasApiKey:true});
      expect(saved.body).not.toContain('secret-test-key');
      const loaded=await app.inject({method:'GET',url:'/api/settings'});
      expect(loaded.json()).toEqual({rules,hasApiKey:true});
      expect(readFileSync(join(root,'.naaz','settings.json'),'utf8')).toContain(rules);
      await app.close();

      const restarted=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const afterRestart=await restarted.inject({method:'GET',url:'/api/settings'});
      expect(afterRestart.json()).toEqual({rules,hasApiKey:true});
      await restarted.close();
    } finally {
      rmSync(root,{recursive:true,force:true});
    }
  });
});
