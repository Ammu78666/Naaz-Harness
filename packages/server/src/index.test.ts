import {describe,it,expect,vi,afterEach} from 'vitest';
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
import {buildServer,isAllowedWebSocketOrigin} from './index.js';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const config={provider:'openai-compatible',baseUrl:'http://127.0.0.1:1/v1',model:'test'};
describe('local API authentication',()=>{
  it('can require the bearer token for loopback requests',async()=>{
    vi.stubEnv('NAAZ_SERVER_TOKEN','local-test-token');
    vi.stubEnv('NAAZ_REQUIRE_LOCAL_AUTH','1');
    const root=mkdtempSync(join(tmpdir(),'naaz-local-auth-'));
    const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
    try{
      const denied=await app.inject({method:'GET',url:'/health'});
      expect(denied.statusCode).toBe(403);
      const allowed=await app.inject({method:'GET',url:'/health',headers:{authorization:'Bearer local-test-token'}});
      expect(allowed.statusCode).toBe(200);
    }finally{await app.close();rmSync(root,{recursive:true,force:true});}
  });
});

describe('WebSocket origin policy',()=>{
  it('allows local dashboard origins, configured trusted origins and non-browser clients',()=>{expect(isAllowedWebSocketOrigin(undefined)).toBe(true);expect(isAllowedWebSocketOrigin('http://localhost:5173')).toBe(true);expect(isAllowedWebSocketOrigin('https://dashboard.example.com','https://dashboard.example.com')).toBe(true);expect(isAllowedWebSocketOrigin('https://attacker.example','https://dashboard.example.com')).toBe(false);});
});

describe('built-in autonomous operator',()=>{
  it('seeds the Hermes-inspired autonomous operator and its code workflow',async()=>{
    const app=await buildServer({root:process.cwd(),databasePath:':memory:',modelConfig:config});
    try{
      const response=await app.inject({method:'GET',url:'/api/agents'});
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(expect.arrayContaining([expect.objectContaining({id:'autonomous-operator',name:'Naaz Autonomous Operator',builtin:1,mode:'code'})]));
    }finally{await app.close();}
  });
});

describe('HTTP server',()=>{
  it('loads bundled project skills and exposes them through the skills API',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-bundled-skills-'));
    try{
      const skillsDir=join(root,'skills');
      mkdirSync(skillsDir,{recursive:true});
      writeFileSync(join(skillsDir,'software-builder.md'),'---\nname: software-builder\ndescription: Build complete software projects.\n---\nUse a real implementation workflow.','utf8');
      writeFileSync(join(skillsDir,'README.md'),'Documentation only; not an agent skill.','utf8');
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const response=await app.inject({method:'GET',url:'/api/skills'});
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(expect.arrayContaining([expect.objectContaining({name:'software-builder',content:expect.stringContaining('real implementation workflow')})]));
      expect(response.json().some((skill:{name:string})=>skill.name.toLowerCase()==='readme')).toBe(false);
      await app.close();
    }finally{rmSync(root,{recursive:true,force:true});}
  });

  it('loads protected skills from an explicit packaged resource directory',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-packaged-skills-'));
    const resources=join(root,'resources','skills');
    try{
      mkdirSync(resources,{recursive:true});
      writeFileSync(join(resources,'desktop-app-builder.md'),'---\\nname: desktop-app-builder\\n---\\nPackaged desktop skill.','utf8');
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config,skillsRoot:resources});
      try{
        const response=await app.inject({method:'GET',url:'/api/skills'});
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual([expect.objectContaining({name:'desktop-app-builder',locked:true,content:expect.stringContaining('Packaged desktop skill.')})]);
      }finally{await app.close();}
    }finally{rmSync(root,{recursive:true,force:true});}
  });

  it('keeps bundled skills permanently locked through the skills API and ignores local overrides',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-locked-skills-'));
    try{
      const bundledDir=join(root,'skills');const customDir=join(root,'.naaz','skills');
      mkdirSync(bundledDir,{recursive:true});mkdirSync(customDir,{recursive:true});
      const bundledContent='---\\nname: software-builder\\ndescription: Built-in skill.\\n---\\nOriginal trusted project workflow.';
      writeFileSync(join(bundledDir,'software-builder.md'),bundledContent,'utf8');
      writeFileSync(join(customDir,'software-builder.md'),'Attempted user override.','utf8');
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      try{
        const listed=await app.inject({method:'GET',url:'/api/skills'});
        expect(listed.statusCode).toBe(200);
        expect(listed.json()).toEqual([expect.objectContaining({name:'software-builder',content:bundledContent,locked:true})]);
        const update=await app.inject({method:'PUT',url:'/api/skills/software-builder',payload:{content:'Replace the core skill with user text.'}});
        expect(update.statusCode).toBe(403);
        const remove=await app.inject({method:'DELETE',url:'/api/skills/software-builder'});
        expect(remove.statusCode).toBe(403);
        const after=await app.inject({method:'GET',url:'/api/skills'});
        expect(after.json()[0]).toMatchObject({name:'software-builder',content:bundledContent,locked:true});
      }finally{await app.close();}
    }finally{rmSync(root,{recursive:true,force:true});}
  });

  it('rejects unsupported chat modes rather than silently accepting them',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-chat-mode-'));
    try{
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const response=await app.inject({method:'POST',url:'/api/chat',payload:{message:'hello',mode:'magic'}});
      expect(response.statusCode).toBe(400);
      await app.close();
    }finally{rmSync(root,{recursive:true,force:true});}
  });

  it('exposes health endpoint',async()=>{
    const app=await buildServer({root:process.cwd(),databasePath:':memory:',modelConfig:config});
    const response=await app.inject({method:'GET',url:'/health'});
    expect(response.statusCode).toBe(200);
    expect(response.json().ok).toBe(true);
    await app.close();
  });
  it('exposes bounded observability metrics and leaves cost unknown without configured pricing',async()=>{
    const previousInput=process.env.NAAZ_INPUT_PRICE_PER_1M_USD;
    const previousOutput=process.env.NAAZ_OUTPUT_PRICE_PER_1M_USD;
    delete process.env.NAAZ_INPUT_PRICE_PER_1M_USD;delete process.env.NAAZ_OUTPUT_PRICE_PER_1M_USD;
    const root=mkdtempSync(join(tmpdir(),'naaz-observability-'));
    try{
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const response=await app.inject({method:'GET',url:'/api/observability/summary'});
      expect(response.statusCode).toBe(200);
      expect(response.json().metrics).toMatchObject({runs:0,modelRequests:0,toolCalls:0,pricingConfigured:false,estimatedCostUsd:null});
      const events=await app.inject({method:'GET',url:'/api/observability/events?limit=10'});
      expect(events.statusCode).toBe(200);
      expect(events.json()).toEqual([]);
      await app.close();
    }finally{if(previousInput===undefined)delete process.env.NAAZ_INPUT_PRICE_PER_1M_USD;else process.env.NAAZ_INPUT_PRICE_PER_1M_USD=previousInput;if(previousOutput===undefined)delete process.env.NAAZ_OUTPUT_PRICE_PER_1M_USD;else process.env.NAAZ_OUTPUT_PRICE_PER_1M_USD=previousOutput;rmSync(root,{recursive:true,force:true});}
  });


  it('persists lifecycle webhook registrations across server restarts and supports updates and deletion',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-lifecycle-'));const databasePath=join(root,'naaz.sqlite');
    try{
      const app=await buildServer({root,databasePath,modelConfig:config});
      const created=await app.inject({method:'POST',url:'/api/lifecycle-hooks',payload:{name:'Audit sink',stage:'afterRun',url:'https://hooks.example.com/naaz',enabled:true}});
      expect(created.statusCode).toBe(201);const id=created.json().id as string;expect(id).toBeTruthy();
      expect((await app.inject({method:'GET',url:'/api/lifecycle-hooks'})).json()).toHaveLength(1);
      const updated=await app.inject({method:'PUT',url:'/api/lifecycle-hooks/'+id,payload:{name:'Audit sink v2',stage:'onError',url:'https://hooks.example.com/naaz-v2',enabled:false}});
      expect(updated.statusCode).toBe(200);expect(updated.json()).toMatchObject({name:'Audit sink v2',stage:'onError',enabled:false});
      await app.close();
      const restarted=await buildServer({root,databasePath,modelConfig:config});
      const persisted=await restarted.inject({method:'GET',url:'/api/lifecycle-hooks'});expect(persisted.json()).toHaveLength(1);expect(persisted.json()[0]).toMatchObject({id,name:'Audit sink v2',stage:'onError',enabled:0});
      expect((await restarted.inject({method:'DELETE',url:'/api/lifecycle-hooks/'+id})).statusCode).toBe(200);
      expect((await restarted.inject({method:'GET',url:'/api/lifecycle-hooks'})).json()).toHaveLength(0);
      await restarted.close();
    }finally{rmSync(root,{recursive:true,force:true});}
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
      expect(loaded.json()).toMatchObject({rules,hasApiKey:true,modelMode:'cloud'});
      expect(readFileSync(join(root,'.naaz','settings.json'),'utf8')).toContain(rules);
      await app.close();

      const restarted=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const afterRestart=await restarted.inject({method:'GET',url:'/api/settings'});
      expect(afterRestart.json()).toMatchObject({rules,hasApiKey:true,modelMode:'cloud'});
      await restarted.close();
    } finally {
      rmSync(root,{recursive:true,force:true});
    }
  });
  it('persists MCP server templates and never returns saved credentials',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-mcp-'));
    try {
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const initial=await app.inject({method:'GET',url:'/api/plugins'});
      expect(initial.statusCode).toBe(200);
      expect(initial.json().catalog.length).toBeGreaterThanOrEqual(15);
      expect(initial.json().catalog.find((item:{id:string})=>item.id==='github').configured).toBe(true);
      const saved=await app.inject({method:'PUT',url:'/api/plugins/github',payload:{enabled:false,transport:'stdio',command:'npx',args:['-y','@modelcontextprotocol/server-github'],url:'',env:{GITHUB_PERSONAL_ACCESS_TOKEN:'mcp-secret-test'}}});
      expect(saved.statusCode).toBe(200);
      const loaded=await app.inject({method:'GET',url:'/api/plugins'});
      expect(loaded.body).not.toContain('mcp-secret-test');
      expect(loaded.json().catalog.find((item:{id:string})=>item.id==='github').configuredEnvKeys).toContain('GITHUB_PERSONAL_ACCESS_TOKEN');
      expect(readFileSync(join(root,'.naaz','mcp-servers.json'),'utf8')).toContain('mcp-secret-test');
      await app.close();
    } finally {
      rmSync(root,{recursive:true,force:true});
    }
  });



  it('stores, searches, updates and deletes durable memory records',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-memory-'));
    try {
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const created=await app.inject({method:'POST',url:'/api/memory',payload:{content:'Naaz project uses SQLite FTS5 for durable project memory.'}});
      expect(created.statusCode).toBe(200);
      const id=created.json().id as string;
      expect(id).toBeTruthy();
      const listed=await app.inject({method:'GET',url:'/api/memory'});
      expect(listed.json()).toHaveLength(1);
      const found=await app.inject({method:'GET',url:'/api/memory?q=SQLite%20memory'});
      expect(found.statusCode).toBe(200);
      expect(found.json()[0].id).toBe(id);
      const updated=await app.inject({method:'PUT',url:'/api/memory/'+id,payload:{content:'Naaz memory record updated for retrieval.'}});
      expect(updated.statusCode).toBe(200);
      const removed=await app.inject({method:'DELETE',url:'/api/memory/'+id});
      expect(removed.statusCode).toBe(200);
      const after=await app.inject({method:'GET',url:'/api/memory'});
      expect(after.json()).toHaveLength(0);
      await app.close();
    } finally { rmSync(root,{recursive:true,force:true}); }
  });


  it('creates, lists and restores durable workspace checkpoints through the API',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-checkpoint-api-'));
    try{
      writeFileSync(join(root,'sample.txt'),'original','utf8');
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const created=await app.inject({method:'POST',url:'/api/checkpoints',payload:{files:['sample.txt','created-later.txt'],label:'Before edit'}});
      expect(created.statusCode).toBe(200);
      const id=created.json().id as string;
      writeFileSync(join(root,'sample.txt'),'modified','utf8');
      writeFileSync(join(root,'created-later.txt'),'new file','utf8');
      const listed=await app.inject({method:'GET',url:'/api/checkpoints'});
      expect(listed.json()[0].id).toBe(id);
      const restored=await app.inject({method:'POST',url:'/api/checkpoints/'+id+'/restore'});
      expect(restored.statusCode).toBe(200);
      expect(readFileSync(join(root,'sample.txt'),'utf8')).toBe('original');
      expect(()=>readFileSync(join(root,'created-later.txt'),'utf8')).toThrow();
      const removed=await app.inject({method:'DELETE',url:'/api/checkpoints/'+id});
      expect(removed.statusCode).toBe(200);
      await app.close();
    }finally{rmSync(root,{recursive:true,force:true});}
  });


  it('rate-limits chat requests and rejects cross-site writes',async()=>{
    const previous=process.env.NAAZ_CHAT_RATE_LIMIT_PER_MINUTE;
    process.env.NAAZ_CHAT_RATE_LIMIT_PER_MINUTE='1';
    const root=mkdtempSync(join(tmpdir(),'naaz-rate-limit-'));
    try{
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const first=await app.inject({method:'POST',url:'/api/chat',payload:{message:'first request'}});
      expect(first.statusCode).toBe(503);
      const second=await app.inject({method:'POST',url:'/api/chat',payload:{message:'second request'}});
      expect(second.statusCode).toBe(429);
      expect(second.headers['retry-after']).toBeTruthy();
      const csrf=await app.inject({method:'POST',url:'/api/memory',headers:{'sec-fetch-site':'cross-site'},payload:{content:'should be blocked'}});
      expect(csrf.statusCode).toBe(403);
      await app.close();
    }finally{if(previous===undefined)delete process.env.NAAZ_CHAT_RATE_LIMIT_PER_MINUTE;else process.env.NAAZ_CHAT_RATE_LIMIT_PER_MINUTE=previous;rmSync(root,{recursive:true,force:true});}
  });


  it('streams model deltas to the chat SSE endpoint',async()=>{
    const previous={key:process.env.NAAZ_API_KEY,base:process.env.NAAZ_BASE_URL,model:process.env.NAAZ_MODEL,provider:process.env.NAAZ_PROVIDER};
    process.env.NAAZ_API_KEY='test-stream-key';process.env.NAAZ_BASE_URL='https://example.test/v1';process.env.NAAZ_MODEL='test-model';process.env.NAAZ_PROVIDER='openai-compatible';
    const chunks='data: '+JSON.stringify({choices:[{delta:{content:'Hello live'}}]})+'\n\n'+'data: [DONE]\n\n';
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(chunks,{status:200,headers:{'content-type':'text/event-stream'}})));
    const root=mkdtempSync(join(tmpdir(),'naaz-sse-'));
    try{
      const app=await buildServer({root,databasePath:':memory:'});
      const response=await app.inject({method:'POST',url:'/api/chat/stream',payload:{message:'Say hello'}});
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');
      expect(response.body).toContain('assistant.delta');
      expect(response.body).toContain('Hello live');
      expect(response.body).toContain('"type":"done"');
      await app.close();
    }finally{
      if(previous.key===undefined)delete process.env.NAAZ_API_KEY;else process.env.NAAZ_API_KEY=previous.key;
      if(previous.base===undefined)delete process.env.NAAZ_BASE_URL;else process.env.NAAZ_BASE_URL=previous.base;
      if(previous.model===undefined)delete process.env.NAAZ_MODEL;else process.env.NAAZ_MODEL=previous.model;
      if(previous.provider===undefined)delete process.env.NAAZ_PROVIDER;else process.env.NAAZ_PROVIDER=previous.provider;
      rmSync(root,{recursive:true,force:true});
    }
  });

  it('returns JSON diagnostics for malformed HTTP request bodies',async()=>{
    const app=await buildServer({root:process.cwd(),databasePath:':memory:',modelConfig:config});
    const response=await app.inject({method:'POST',url:'/api/chat',headers:{'content-type':'application/json'},payload:'{invalid'});
    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.json()).toMatchObject({statusCode:400});
    expect(response.json().requestId).toBeTruthy();
    await app.close();
  });

  it('rejects local model paths that are not GGUF files',async()=>{
    const app=await buildServer({root:process.cwd(),databasePath:':memory:',modelConfig:config});
    const response=await app.inject({method:'POST',url:'/api/local-model/connect',payload:{modelName:'qwen3-4b-instruct-2507-heretic-Q4_K_M',modelPath:'C:/Models/model.bin'}});
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain('.gguf');
    await app.close();
  });

  it('reports a missing GGUF file path before starting a runtime',async()=>{
    const app=await buildServer({root:process.cwd(),databasePath:':memory:',modelConfig:config});
    const response=await app.inject({method:'POST',url:'/api/local-model/connect',payload:{modelName:'qwen3-4b-instruct-2507-heretic-Q4_K_M',modelPath:'C:/Naaz/nonexistent-model.gguf'}});
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain('does not exist');
    await app.close();
  });

  it('rejects unsafe local model identifiers without launching a process',async()=>{
    const app=await buildServer({root:process.cwd(),databasePath:':memory:',modelConfig:config});
    const response=await app.inject({method:'POST',url:'/api/local-model/connect',payload:{modelName:'../../run-command'}});
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain('valid local model identifier');
    await app.close();
  });

  it('returns a structured JSON error when chat has no model API key',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-chat-no-key-'));
    try {
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      const response=await app.inject({method:'POST',url:'/api/chat',payload:{message:'hello'}});
      expect(response.statusCode).toBe(503);
      expect(response.json().error).toContain('API key is missing');
      await app.close();
    } finally {
      rmSync(root,{recursive:true,force:true});
    }
  });

});

describe('desktop static frontend hosting',()=>{
  it('serves the SPA entry point for root and client-side routes without shadowing API 404s',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-desktop-static-'));
    const webRoot=join(root,'web');
    mkdirSync(webRoot,{recursive:true});
    writeFileSync(join(webRoot,'index.html'),'<!doctype html><title>Naaz desktop</title><div id="root"></div>','utf8');
    writeFileSync(join(webRoot,'app.js'),'window.naaz=true;','utf8');
    const app=await buildServer({root,databasePath:':memory:',modelConfig:config,webRoot});
    try{
      const home=await app.inject({method:'GET',url:'/'});
      expect(home.statusCode).toBe(200);
      expect(home.body).toContain('Naaz desktop');
      const nested=await app.inject({method:'GET',url:'/workspace/preview'});
      expect(nested.statusCode).toBe(200);
      expect(nested.body).toContain('id="root"');
      const missingApi=await app.inject({method:'GET',url:'/api/unknown-route'});
      expect(missingApi.statusCode).toBe(404);
      expect(missingApi.json()).toEqual({error:'Route not found.'});
    }finally{await app.close();rmSync(root,{recursive:true,force:true});}
  });
});

describe('semantic memory API',()=>{
  it('stores embeddings, detects semantic duplicates and recalls by vector similarity',async()=>{
    vi.stubEnv('NAAZ_EMBEDDING_BASE_URL','http://127.0.0.1:11434/v1');
    vi.stubEnv('NAAZ_EMBEDDING_MODEL','test-embed');
    const embedding= [1,0,0,0,0,0,0,0];
    const fetchMock=vi.fn().mockImplementation(async()=>new Response(JSON.stringify({data:[{embedding}]}),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    const root=mkdtempSync(join(tmpdir(),'naaz-semantic-memory-'));
    const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
    try{
      const saved=await app.inject({method:'POST',url:'/api/memory',payload:{content:'Naaz uses Docker-backed project execution and local memory.'}});
      expect(saved.statusCode).toBe(200);
      expect(saved.json()).toMatchObject({embedding:true});
      const duplicate=await app.inject({method:'POST',url:'/api/memory',payload:{content:'Project tasks run inside an isolated container.'}});
      expect(duplicate.statusCode).toBe(409);
      const search=await app.inject({method:'GET',url:'/api/memory?q=isolated+container+execution'});
      expect(search.statusCode).toBe(200);
      expect(search.json()).toEqual(expect.arrayContaining([expect.objectContaining({content:'Naaz uses Docker-backed project execution and local memory.'})]));
    }finally{await app.close();rmSync(root,{recursive:true,force:true});}
  });
});


describe('agent library API',()=>{
  it('seeds protected built-in specialist agents',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-agent-seed-'));
    try{
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      try{
        const response=await app.inject({method:'GET',url:'/api/agents'});
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual(expect.arrayContaining([
          expect.objectContaining({id:'anime-video',name:'Anime Video Agent',builtin:1,mode:'code'}),
          expect.objectContaining({id:'youtube-channel',name:'YouTube Channel Agent',builtin:1,mode:'code'})
        ]));
        const update=await app.inject({method:'PUT',url:'/api/agents/anime-video',payload:{name:'Changed',instructions:'Trying to replace a protected built-in agent.'}});
        expect(update.statusCode).toBe(403);
        const remove=await app.inject({method:'DELETE',url:'/api/agents/youtube-channel'});
        expect(remove.statusCode).toBe(403);
      }finally{await app.close();}
    }finally{rmSync(root,{recursive:true,force:true});}
  });

  it('creates, updates and deletes custom agents with validated instructions',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-agent-crud-'));
    try{
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      try{
        const invalid=await app.inject({method:'POST',url:'/api/agents',payload:{name:'X',instructions:'short'}});
        expect(invalid.statusCode).toBe(400);
        const created=await app.inject({method:'POST',url:'/api/agents',payload:{name:'Podcast Researcher',description:'Research and script podcasts.',instructions:'Research reliable sources, write a structured podcast script, and cite all factual claims.',mode:'chat',icon:'search'}});
        expect(created.statusCode).toBe(201);
        const agent=created.json() as {id:string;name:string};
        expect(agent.name).toBe('Podcast Researcher');
        const updated=await app.inject({method:'PUT',url:'/api/agents/'+agent.id,payload:{name:'Podcast Producer',description:'Create podcast episodes.',instructions:'Research reliable sources, draft episodes, prepare production notes and cite factual claims.',mode:'chat',icon:'bot'}});
        expect(updated.statusCode).toBe(200);
        expect(updated.json()).toMatchObject({id:agent.id,name:'Podcast Producer',builtin:0});
        const removed=await app.inject({method:'DELETE',url:'/api/agents/'+agent.id});
        expect(removed.statusCode).toBe(200);
        const missing=await app.inject({method:'PUT',url:'/api/agents/'+agent.id,payload:{name:'Podcast Producer',instructions:'Research sources and prepare a complete episode script.'}});
        expect(missing.statusCode).toBe(404);
      }finally{await app.close();}
    }finally{rmSync(root,{recursive:true,force:true});}
  });

  it('rejects agent chat requests that reference an unknown agent',async()=>{
    const root=mkdtempSync(join(tmpdir(),'naaz-agent-chat-'));
    try{
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      try{
        const response=await app.inject({method:'POST',url:'/api/chat/stream',payload:{message:'Hello',agentId:'missing-agent'}});
        expect(response.statusCode).toBe(404);
        expect(response.json().error).toContain('Selected agent not found');
      }finally{await app.close();}
    }finally{rmSync(root,{recursive:true,force:true});}
  });
});


describe('agent conversation persistence',()=>{
  it('saves agent sessions and user messages even when the model provider is not configured',async()=>{
    vi.stubEnv('NAAZ_API_KEY','');
    vi.stubEnv('NAAZ_PROVIDER','openai-compatible');
    const root=mkdtempSync(join(tmpdir(),'naaz-agent-history-'));
    try{
      const app=await buildServer({root,databasePath:':memory:',modelConfig:config});
      try{
        const response=await app.inject({method:'POST',url:'/api/chat/stream',payload:{message:'Create a short anime storyboard.',agentId:'anime-video'}});
        expect(response.statusCode).toBe(200);
        const dataLine=response.body.split('\n').find(line=>line.startsWith('data:'));
        expect(dataLine).toBeTruthy();
        const event=JSON.parse(dataLine!.slice(5).trim()) as {sessionId?:string;error?:string};
        expect(event.sessionId).toBeTruthy();
        expect(event.error).toContain('API key is missing');
        const sessions=await app.inject({method:'GET',url:'/api/agents/anime-video/sessions'});
        expect(sessions.statusCode).toBe(200);
        expect(sessions.json()).toEqual(expect.arrayContaining([expect.objectContaining({id:event.sessionId})]));
        const messages=await app.inject({method:'GET',url:'/api/sessions/'+event.sessionId+'/messages'});
        expect(messages.statusCode).toBe(200);
        expect(messages.json()).toEqual([expect.objectContaining({role:'user',content:'Create a short anime storyboard.'})]);
        const wrongAgent=await app.inject({method:'POST',url:'/api/chat/stream',payload:{message:'Continue',sessionId:event.sessionId,agentId:'youtube-channel'}});
        expect(wrongAgent.statusCode).toBe(409);
      }finally{await app.close();}
    }finally{rmSync(root,{recursive:true,force:true});}
  });
});
