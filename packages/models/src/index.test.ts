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
      usage:{prompt_tokens:17,completion_tokens:5,total_tokens:22},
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
    expect(reply.usage).toEqual({inputTokens:17,outputTokens:5,totalTokens:22});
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


  it('streams OpenAI-compatible text deltas and reconstructs tool calls',async()=>{
    const chunks=[
      'data: '+JSON.stringify({choices:[{delta:{content:'Live '}}]})+'\n\n',
      'data: '+JSON.stringify({choices:[{delta:{content:'answer',tool_calls:[{index:0,id:'call-1',function:{name:'read_file',arguments:'{"path":'}}]}}]})+'\n\n',
      'data: '+JSON.stringify({choices:[{delta:{tool_calls:[{index:0,function:{arguments:'"README.md"}'}}]},finish_reason:'tool_calls'}]})+'\n\n',
      'data: '+JSON.stringify({choices:[],usage:{prompt_tokens:10,completion_tokens:3,total_tokens:13}})+'\n\n',
      'data: [DONE]\n\n'
    ].join('');
    const fetchMock=vi.fn().mockResolvedValue(new Response(chunks,{status:200,headers:{'content-type':'text/event-stream'}}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'openai-compatible',baseUrl:'https://example.com/v1',model:'example/model',timeoutMs:1000});
    const deltas:string[]=[];
    const reply=await adapter.complete({messages:[{role:'user',content:'stream'}],onTextDelta:delta=>deltas.push(delta)});
    expect(deltas).toEqual(['Live ','answer']);
    expect(reply.content).toBe('Live answer');
    expect(reply.toolCalls).toEqual([{id:'call-1',name:'read_file',arguments:'{"path":"README.md"}'}]);
    expect(reply.usage?.totalTokens).toBe(13);
  });

  it('uses the native Anthropic Messages API and maps tool-use blocks',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({content:[{type:'text',text:'Working'},{type:'tool_use',id:'tool-1',name:'read_file',input:{path:'README.md'}}],stop_reason:'tool_use',usage:{input_tokens:11,output_tokens:7}}),{status:200}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'anthropic',baseUrl:'https://api.anthropic.com',model:'claude-test',apiKey:'anthropic-test',timeoutMs:1000});
    const reply=await adapter.complete({messages:[{role:'system',content:'Be safe'},{role:'user',content:'Read README'}],tools:[{name:'read_file',description:'Read a file',parameters:{type:'object'}}]});
    expect(reply.content).toBe('Working');
    expect(reply.usage).toEqual({inputTokens:11,outputTokens:7,totalTokens:18});
    expect(reply.toolCalls).toEqual([{id:'tool-1',name:'read_file',arguments:'{"path":"README.md"}'}]);
    const [url,request]=fetchMock.mock.calls[0] as [string,RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect((request.headers as Record<string,string>)['x-api-key']).toBe('anthropic-test');
    const body=JSON.parse(String(request.body));
    expect(body.system).toBe('Be safe');
    expect(body.tools[0].input_schema).toEqual({type:'object'});
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({content:[{type:'text',text:'Follow-up'}],stop_reason:'end_turn'}),{status:200}));
    await adapter.complete({messages:[{role:'assistant',content:'',tool_calls:[{id:'tool-1',type:'function',function:{name:'read_file',arguments:'{"path":"README.md"}'}}]},{role:'tool',name:'read_file',tool_call_id:'tool-1',content:'README content'},{role:'user',content:'Summarize it'}]});
    const followup=JSON.parse(String((fetchMock.mock.calls[1] as [string,RequestInit])[1].body));
    expect(followup.messages[0].content[0]).toMatchObject({type:'tool_use',id:'tool-1',name:'read_file'});
    expect(followup.messages[1].content[0]).toMatchObject({type:'tool_result',tool_use_id:'tool-1'});
  });
  it('uses the native Gemini generateContent API and maps function calls',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({candidates:[{content:{parts:[{text:'Checking'},{functionCall:{name:'list_files',args:{path:'.'}}}]},finishReason:'STOP'}],usageMetadata:{promptTokenCount:9,candidatesTokenCount:4,totalTokenCount:13}}),{status:200}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'gemini',baseUrl:'https://generativelanguage.googleapis.com/v1beta',model:'gemini-test',apiKey:'gemini-test',timeoutMs:1000});
    const reply=await adapter.complete({messages:[{role:'system',content:'Be safe'},{role:'user',content:'List files'}],tools:[{name:'list_files',description:'List files',parameters:{type:'object'}}]});
    expect(reply.content).toBe('Checking');
    expect(reply.usage).toEqual({inputTokens:9,outputTokens:4,totalTokens:13});
    expect(reply.toolCalls[0]).toMatchObject({name:'list_files',arguments:'{"path":"."}'});
    const [url,request]=fetchMock.mock.calls[0] as [string,RequestInit];
    expect(url).toContain('/models/gemini-test:generateContent?key=gemini-test');
    const body=JSON.parse(String(request.body));
    expect(body.systemInstruction.parts[0].text).toBe('Be safe');
    expect(body.tools[0].functionDeclarations[0].name).toBe('list_files');
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({candidates:[{content:{parts:[{text:'Follow-up'}]}}]}),{status:200}));
    await adapter.complete({messages:[{role:'assistant',content:'',tool_calls:[{id:'tool-2',type:'function',function:{name:'list_files',arguments:'{"path":"."}'}}]},{role:'tool',name:'list_files',tool_call_id:'tool-2',content:'["README.md"]'},{role:'user',content:'Continue'}]});
    const followup=JSON.parse(String((fetchMock.mock.calls[1] as [string,RequestInit])[1].body));
    expect(followup.contents[0].parts[0].functionCall.name).toBe('list_files');
    expect(followup.contents[1].parts[0].functionResponse.name).toBe('list_files');
  });

  it('streams native Anthropic text and tool argument deltas',async()=>{
    const events=[
      {type:'message_start',message:{usage:{input_tokens:12}}},
      {type:'content_block_start',index:1,content_block:{type:'tool_use',id:'tool-live',name:'read_file',input:{}}},
      {type:'content_block_delta',index:0,delta:{type:'text_delta',text:'Live answer'}},
      {type:'content_block_delta',index:1,delta:{type:'input_json_delta',partial_json:'{"path":"README.md"}'}},
      {type:'message_delta',delta:{stop_reason:'tool_use'},usage:{output_tokens:6}}
    ];
    const body=events.map(event=>'event: '+event.type+'\\ndata: '+JSON.stringify(event)+'\\n\\n').join('');
    const fetchMock=vi.fn().mockResolvedValue(new Response(body,{status:200,headers:{'content-type':'text/event-stream'}}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'anthropic',baseUrl:'https://api.anthropic.com',model:'claude-test',apiKey:'test',timeoutMs:1000});
    const deltas:string[]=[];
    const reply=await adapter.complete({messages:[{role:'user',content:'stream'}],onTextDelta:delta=>deltas.push(delta)});
    expect(deltas).toEqual(['Live answer']);
    expect(reply.content).toBe('Live answer');
    expect(reply.toolCalls).toEqual([{id:'tool-live',name:'read_file',arguments:'{"path":"README.md"}'}]);
    expect(reply.usage?.totalTokens).toBe(18);
    const [url,request]=fetchMock.mock.calls[0] as [string,RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(JSON.parse(String(request.body)).stream).toBe(true);
  });

  it('streams native Gemini text and function calls',async()=>{
    const body=[
      'data: '+JSON.stringify({candidates:[{content:{parts:[{text:'Live '}]}}]})+'\\n\\n',
      'data: '+JSON.stringify({candidates:[{content:{parts:[{text:'answer'},{functionCall:{name:'list_files',args:{path:'.'}}}]},finishReason:'STOP'}],usageMetadata:{promptTokenCount:8,candidatesTokenCount:5,totalTokenCount:13}})+'\\n\\n'
    ].join('');
    const fetchMock=vi.fn().mockResolvedValue(new Response(body,{status:200,headers:{'content-type':'text/event-stream'}}));
    vi.stubGlobal('fetch',fetchMock);
    const adapter=createModelAdapter({provider:'gemini',baseUrl:'https://generativelanguage.googleapis.com/v1beta',model:'gemini-test',apiKey:'test',timeoutMs:1000});
    const deltas:string[]=[];
    const reply=await adapter.complete({messages:[{role:'user',content:'stream'}],onTextDelta:delta=>deltas.push(delta)});
    expect(deltas).toEqual(['Live ','answer']);
    expect(reply.content).toBe('Live answer');
    expect(reply.toolCalls[0]).toMatchObject({name:'list_files',arguments:'{"path":"."}'});
    expect(reply.usage?.totalTokens).toBe(13);
    const [url,request]=fetchMock.mock.calls[0] as [string,RequestInit];
    expect(url).toContain(':streamGenerateContent?alt=sse&key=test');
    expect(JSON.parse(String(request.body)).contents[0].parts[0].text).toBe('stream');
  });


});
