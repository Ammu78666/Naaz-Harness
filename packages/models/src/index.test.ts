import {afterEach,describe,it,expect,vi} from 'vitest';
import {ModelConfigSchema,createModelAdapter,parseFallbackModels} from './index.js';

afterEach(()=>vi.unstubAllGlobals());

describe('model adapter configuration',()=>{
  it('validates OpenAI-compatible configuration',()=>{
    expect(ModelConfigSchema.parse({provider:'ollama',baseUrl:'http://localhost:11434/v1',model:'qwen2.5-coder'}).model).toBe('qwen2.5-coder');
  });
  it('rejects invalid URLs',()=>{
    expect(()=>createModelAdapter({provider:'openai-compatible',baseUrl:'not-a-url',model:'x'} as never)).toThrow();
  });
  it('parses, trims and de-duplicates comma-separated fallback model IDs',()=>{
    expect(parseFallbackModels(' google/gemini-flash , meta-llama/llama-3 , ,google/gemini-flash ')).toEqual(['google/gemini-flash','meta-llama/llama-3']);
    expect(parseFallbackModels('')).toEqual([]);
  });
  it('sends primary and fallback model IDs to OpenRouter in priority order',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({
      model:'google/gemini-flash',
      choices:[{message:{content:'fallback worked'},finish_reason:'stop'}]
    }),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({
      provider:'openai-compatible',
      baseUrl:'https://openrouter.ai/api/v1',
      model:'openai/primary-model',
      fallbackModels:['google/gemini-flash','meta-llama/llama-3'],
      apiKey:'test-key',
      timeoutMs:1000
    });
    const reply=await adapter.complete({messages:[{role:'user',content:'hello'}]});
    expect(reply.content).toBe('fallback worked');
    const [,request]=fetchMock.mock.calls[0] as [string,RequestInit];
    const body=JSON.parse(String(request.body));
    expect(body.models).toEqual(['openai/primary-model','google/gemini-flash','meta-llama/llama-3']);
    expect(body).not.toHaveProperty('model');
    expect((request.headers as Record<string,string>).authorization).toBe('Bearer test-key');
  });
  it('keeps the single-model request format when no fallbacks are configured',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices:[{message:{content:'normal response'},finish_reason:'stop'}]
    }),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'openai-compatible',baseUrl:'https://example.com/v1',model:'example/model',timeoutMs:1000});
    await adapter.complete({messages:[{role:'user',content:'hello'}]});
    const [,request]=fetchMock.mock.calls[0] as [string,RequestInit];
    const body=JSON.parse(String(request.body));
    expect(body.model).toBe('example/model');
    expect(body).not.toHaveProperty('models');
  });
  it('reports an empty successful model response with provider context',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response('',{status:200}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'openai-compatible',baseUrl:'https://example.com/v1',model:'example/model',timeoutMs:1000});
    await expect(adapter.complete({messages:[{role:'user',content:'hello'}]})).rejects.toThrow('Model returned an empty response (HTTP 200)');
  });
  it('reports malformed model JSON without leaking a JSON parser exception',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response('{bad json',{status:200}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'openai-compatible',baseUrl:'https://example.com/v1',model:'example/model',timeoutMs:1000});
    await expect(adapter.complete({messages:[{role:'user',content:'hello'}]})).rejects.toThrow('Model returned invalid JSON (HTTP 200)');
  });

});
