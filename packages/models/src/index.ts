import { z } from 'zod';

export type ChatMessage = { role: 'system'|'user'|'assistant'|'tool'; content: string; name?: string; tool_call_id?: string; tool_calls?: Array<{id:string;type:'function';function:{name:string;arguments:string}}> };
export type ToolSpec = { name: string; description: string; parameters: Record<string, unknown> };
export type ToolCall = { id: string; name: string; arguments: string };
export type ModelReply = { content: string; toolCalls: ToolCall[]; finishReason: string; usage?: {inputTokens?:number|undefined;outputTokens?:number|undefined;totalTokens?:number|undefined} };
export interface ModelAdapter { complete(input: { messages: ChatMessage[]; tools?: ToolSpec[]; signal?: AbortSignal; onTextDelta?: (delta:string)=>void }): Promise<ModelReply>; }
export const ModelConfigSchema = z.object({
  provider:z.enum(['openai-compatible','ollama','anthropic','gemini']),
  baseUrl:z.string().url(),
  model:z.string().min(1),
  fallbackModels:z.array(z.string().trim().min(1)).default([]),
  apiKey:z.string().optional(),
  timeoutMs:z.number().int().positive().default(120000)
});
export type ModelConfig = z.input<typeof ModelConfigSchema>;
type ResolvedModelConfig = z.output<typeof ModelConfigSchema>;

export function parseFallbackModels(value?: string): string[] {
  return [...new Set((value ?? '').split(',').map(model => model.trim()).filter(Boolean))];
}

function normalizeMessages(messages:ChatMessage[]) {
  const system=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
  const converted=messages.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'assistant':'user',content:m.content}));
  return {system,converted};
}
function parseToolArgs(value:string|undefined):unknown{try{return JSON.parse(value??'{}');}catch{return {};}}
function toAnthropicMessages(messages:ChatMessage[]){
  const result:Array<{role:'user'|'assistant';content:unknown[]}>=[];
  const append=(role:'user'|'assistant',blocks:unknown[])=>{const last=result.at(-1);if(last?.role===role)last.content.push(...blocks);else result.push({role,content:blocks});};
  for(const message of messages){if(message.role==='system')continue;if(message.role==='tool'){append('user',[{type:'tool_result',tool_use_id:message.tool_call_id??'unknown-tool',content:message.content}]);continue;}
    const blocks:unknown[]=[];if(message.content)blocks.push({type:'text',text:message.content});
    if(message.role==='assistant')for(const call of message.tool_calls??[]){const fn=call.function;blocks.push({type:'tool_use',id:call.id,name:fn.name,input:parseToolArgs(fn.arguments)});}
    append(message.role==='assistant'?'assistant':'user',blocks.length?blocks:[{type:'text',text:''}]);
  }
  return result;
}
function toGeminiContents(messages:ChatMessage[]){
  const result:Array<{role:'user'|'model';parts:unknown[]}>=[];
  const append=(role:'user'|'model',parts:unknown[])=>{const last=result.at(-1);if(last?.role===role)last.parts.push(...parts);else result.push({role,parts});};
  const toolNames=new Map((messages.flatMap(m=>m.tool_calls??[])).map(call=>[call.id,call.function.name]));
  for(const message of messages){if(message.role==='system')continue;if(message.role==='tool'){append('user',[{functionResponse:{name:toolNames.get(message.tool_call_id??'')??message.name??'tool',response:{content:message.content}}}]);continue;}
    const parts:unknown[]=[];if(message.content)parts.push({text:message.content});
    if(message.role==='assistant')for(const call of message.tool_calls??[])parts.push({functionCall:{name:call.function.name,args:parseToolArgs(call.function.arguments)}});
    append(message.role==='assistant'?'model':'user',parts.length?parts:[{text:''}]);
  }
  return result;
}
function parseOpenAIToolCalls(value:unknown):ToolCall[] {
  if(!Array.isArray(value))return [];
  return value.flatMap((item):ToolCall[]=>{
    if(!item||typeof item!=='object')return [];
    const call=item as {id?:unknown;function?:{name?:unknown;arguments?:unknown}};
    if(typeof call.id!=='string'||typeof call.function?.name!=='string')return [];
    return [{id:call.id,name:call.function.name,arguments:typeof call.function.arguments==='string'?call.function.arguments:'{}'}];
  });
}
async function requestJson(url:string,init:RequestInit,timeoutMs:number,signal?:AbortSignal):Promise<Record<string,unknown>> {
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);
  const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
  try {
    const response=await fetch(url,{...init,signal:controller.signal});
    const body=await response.text();
    if(!response.ok)throw new Error('Model request failed ('+response.status+'): '+body.slice(0,500));
    if(!body.trim())throw new Error('Model returned an empty response (HTTP '+response.status+').');
    try{return JSON.parse(body) as Record<string,unknown>;}catch{throw new Error('Model returned invalid JSON (HTTP '+response.status+'): '+body.slice(0,300));}
  } finally {clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}


async function requestEventStream(url:string,init:RequestInit,timeoutMs:number,signal:AbortSignal|undefined,onEvent:(event:Record<string,unknown>)=>void):Promise<void>{
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
  try{
    const response=await fetch(url,{...init,signal:controller.signal});
    if(!response.ok)throw new Error('Model request failed ('+response.status+'): '+(await response.text()).slice(0,500));
    if(!response.body)throw new Error('Model provider did not return a readable event stream.');
    const reader=response.body.getReader();const decoder=new TextDecoder();let buffer='';
    const consume=(line:string)=>{const trimmed=line.trim();if(!trimmed.startsWith('data:'))return;const data=trimmed.slice(5).trim();if(!data||data==='[DONE]')return;try{onEvent(JSON.parse(data) as Record<string,unknown>);}catch{throw new Error('Model provider returned malformed streaming event data.');}};
    while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop()??'';for(const line of lines)consume(line);}
    buffer+=decoder.decode();if(buffer)consume(buffer);
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}

export class OpenAICompatibleAdapter implements ModelAdapter {
  constructor(readonly config: ResolvedModelConfig) {}
  async complete(input:{messages:ChatMessage[];tools?:ToolSpec[];signal?:AbortSignal;onTextDelta?:(delta:string)=>void}):Promise<ModelReply> {
    const routing=this.config.fallbackModels.length?{models:[this.config.model,...this.config.fallbackModels]}:{model:this.config.model};
    const url=this.config.baseUrl.replace(/\/$/,'')+'/chat/completions';
    if(input.onTextDelta){
      let content='';let finishReason='stop';const calls=new Map<number,{id:string;name:string;arguments:string}>();let usage:ModelReply['usage'];
      await requestEventStream(url,{method:'POST',headers:{'content-type':'application/json',...(this.config.apiKey?{authorization:'Bearer '+this.config.apiKey}:{})},body:JSON.stringify({...routing,messages:input.messages,...(input.tools?.length?{tools:input.tools.map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:t.parameters}}))}:{}),tool_choice:'auto',stream:true,stream_options:{include_usage:true}})},this.config.timeoutMs,input.signal,event=>{
        const choices=event.choices as Array<{delta?:{content?:string|null;tool_calls?:Array<{index:number;id?:string;function?:{name?:string;arguments?:string}}>};finish_reason?:string}>|undefined;
        const choice=choices?.[0];const delta=choice?.delta;
        if(typeof delta?.content==='string'&&delta.content){content+=delta.content;input.onTextDelta?.(delta.content);}
        for(const call of delta?.tool_calls??[]){const current=calls.get(call.index)??{id:call.id??'tool-'+call.index,name:'',arguments:''};if(call.id)current.id=call.id;if(call.function?.name)current.name+=call.function.name;if(call.function?.arguments)current.arguments+=call.function.arguments;calls.set(call.index,current);}
        if(choice?.finish_reason)finishReason=choice.finish_reason;
        const u=event.usage as {prompt_tokens?:number;completion_tokens?:number;total_tokens?:number}|undefined;if(u)usage={inputTokens:u.prompt_tokens,outputTokens:u.completion_tokens,totalTokens:u.total_tokens};
      });
      return {content,toolCalls:[...calls.values()].filter(call=>call.name).map(call=>({...call,arguments:call.arguments||'{}'})),finishReason,...(usage?{usage}:{})};
    }
    const data=await requestJson(url,{
      method:'POST',headers:{'content-type':'application/json',...(this.config.apiKey?{authorization:'Bearer '+this.config.apiKey}:{})},
      body:JSON.stringify({...routing,messages:input.messages,...(input.tools?.length?{tools:input.tools.map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:t.parameters}}))}:{}),tool_choice:'auto'})
    },this.config.timeoutMs,input.signal);
    const choices=data.choices as Array<{message?:{content?:string|null;tool_calls?:unknown};finish_reason?:string}>|undefined;
    const choice=choices?.[0];if(!choice?.message)throw new Error('Model response contained no chat message.');
    const usage=data.usage as {prompt_tokens?:number;completion_tokens?:number;total_tokens?:number}|undefined;
    return {content:choice.message.content??'',toolCalls:parseOpenAIToolCalls(choice.message.tool_calls),finishReason:choice.finish_reason??'stop',...(usage?{usage:{inputTokens:usage.prompt_tokens,outputTokens:usage.completion_tokens,totalTokens:usage.total_tokens}}:{})};
  }
}

export class AnthropicAdapter implements ModelAdapter {
  constructor(readonly config:ResolvedModelConfig){}
  async complete(input:{messages:ChatMessage[];tools?:ToolSpec[];signal?:AbortSignal;onTextDelta?:(delta:string)=>void}):Promise<ModelReply>{
    const normalized=normalizeMessages(input.messages);
    const messages=toAnthropicMessages(input.messages);
    const tools=(input.tools??[]).map(tool=>({name:tool.name,description:tool.description,input_schema:tool.parameters}));
    if(input.onTextDelta){
      let content='';let stopReason='stop';let inputTokens:number|undefined;let outputTokens:number|undefined;
      const calls=new Map<number,{id:string;name:string;arguments:string}>();
      await requestEventStream(this.config.baseUrl.replace(/\/$/,'')+'/v1/messages',{
        method:'POST',headers:{'content-type':'application/json','x-api-key':this.config.apiKey??'','anthropic-version':'2023-06-01'},
        body:JSON.stringify({model:this.config.model,max_tokens:8192,stream:true,...(normalized.system?{system:normalized.system}:{}),messages,...(tools.length?{tools}:{})})
      },this.config.timeoutMs,input.signal,event=>{
        const type=String(event.type??'');
        if(type==='message_start'){const usage=(event.message as {usage?:{input_tokens?:number;output_tokens?:number}}|undefined)?.usage;inputTokens=usage?.input_tokens;outputTokens=usage?.output_tokens;}
        if(type==='content_block_start'){const index=Number(event.index??0);const block=event.content_block as {type?:string;id?:string;name?:string}|undefined;if(block?.type==='tool_use')calls.set(index,{id:block.id??'tool-'+index,name:block.name??'',arguments:''});}
        if(type==='content_block_delta'){const index=Number(event.index??0);const delta=event.delta as {type?:string;text?:string;partial_json?:string}|undefined;if(delta?.type==='text_delta'&&delta.text){content+=delta.text;input.onTextDelta?.(delta.text);}if(delta?.type==='input_json_delta'&&delta.partial_json){const call=calls.get(index);if(call)call.arguments+=delta.partial_json;}}
        if(type==='message_delta'){const delta=event.delta as {stop_reason?:string}|undefined;if(delta?.stop_reason)stopReason=delta.stop_reason;const usage=event.usage as {output_tokens?:number}|undefined;if(usage?.output_tokens!==undefined)outputTokens=usage.output_tokens;}
      });
      return {content,toolCalls:[...calls.values()].map(call=>({...call,arguments:call.arguments||'{}'})),finishReason:stopReason,...(inputTokens!==undefined||outputTokens!==undefined?{usage:{inputTokens,outputTokens,totalTokens:(inputTokens??0)+(outputTokens??0)}}:{})};
    }
    const data=await requestJson(this.config.baseUrl.replace(/\/$/,'')+'/v1/messages',{
      method:'POST',headers:{'content-type':'application/json','x-api-key':this.config.apiKey??'','anthropic-version':'2023-06-01'},
      body:JSON.stringify({model:this.config.model,max_tokens:8192,...(normalized.system?{system:normalized.system}:{}),messages,...(tools.length?{tools}: {})})
    },this.config.timeoutMs,input.signal);
    const blocks=data.content as Array<{type?:string;text?:string;id?:string;name?:string;input?:unknown}>|undefined;
    const content=(blocks??[]).filter(b=>b.type==='text').map(b=>b.text??'').join('');
    const toolCalls=(blocks??[]).filter(b=>b.type==='tool_use'&&b.id&&b.name).map(b=>({id:b.id!,name:b.name!,arguments:JSON.stringify(b.input??{})}));
    const usage=data.usage as {input_tokens?:number;output_tokens?:number}|undefined;
    return {content,toolCalls,finishReason:String(data.stop_reason??'stop'),...(usage?{usage:{inputTokens:usage.input_tokens,outputTokens:usage.output_tokens,totalTokens:(usage.input_tokens??0)+(usage.output_tokens??0)}}:{})};
  }
}

export class GeminiAdapter implements ModelAdapter {
  constructor(readonly config:ResolvedModelConfig){}
  async complete(input:{messages:ChatMessage[];tools?:ToolSpec[];signal?:AbortSignal;onTextDelta?:(delta:string)=>void}):Promise<ModelReply>{
    const normalized=normalizeMessages(input.messages);
    const contents=toGeminiContents(input.messages);
    const tools=(input.tools??[]).length?[{functionDeclarations:(input.tools??[]).map(tool=>({name:tool.name,description:tool.description,parameters:tool.parameters}))}]:undefined;
    const url=this.config.baseUrl.replace(/\/$/,'')+'/models/'+encodeURIComponent(this.config.model)+':generateContent'+(this.config.apiKey?'?key='+encodeURIComponent(this.config.apiKey):'');
    if(input.onTextDelta){
      let content='';let finishReason='stop';let inputTokens:number|undefined;let outputTokens:number|undefined;let totalTokens:number|undefined;
      const calls=new Map<string,ToolCall>();
      const streamUrl=this.config.baseUrl.replace(/\/$/,'')+'/models/'+encodeURIComponent(this.config.model)+':streamGenerateContent?alt=sse'+(this.config.apiKey?'&key='+encodeURIComponent(this.config.apiKey):'');
      await requestEventStream(streamUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...(normalized.system?{systemInstruction:{parts:[{text:normalized.system}]}}:{}),contents,...(tools?{tools}:{})})},this.config.timeoutMs,input.signal,event=>{
        const candidates=event.candidates as Array<{content?:{parts?:Array<{text?:string;functionCall?:{name?:string;args?:unknown}}>};finishReason?:string}>|undefined;
        const parts=candidates?.[0]?.content?.parts??[];
        for(let index=0;index<parts.length;index++){const part=parts[index];if(!part)continue;if(typeof part.text==='string'&&part.text){content+=part.text;input.onTextDelta?.(part.text);}if(part.functionCall?.name){const key=part.functionCall.name+':'+index;calls.set(key,{id:'gemini-'+key,name:part.functionCall.name,arguments:JSON.stringify(part.functionCall.args??{})});}}
        if(candidates?.[0]?.finishReason)finishReason=candidates[0].finishReason;
        const usage=event.usageMetadata as {promptTokenCount?:number;candidatesTokenCount?:number;totalTokenCount?:number}|undefined;
        if(usage){inputTokens=usage.promptTokenCount;outputTokens=usage.candidatesTokenCount;totalTokens=usage.totalTokenCount;}
      });
      return {content,toolCalls:[...calls.values()],finishReason,...(inputTokens!==undefined||outputTokens!==undefined||totalTokens!==undefined?{usage:{inputTokens,outputTokens,totalTokens}}:{})};
    }
    const data=await requestJson(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...(normalized.system?{systemInstruction:{parts:[{text:normalized.system}]}}:{}),contents,...(tools?{tools}: {})})},this.config.timeoutMs,input.signal);
    const candidates=data.candidates as Array<{content?:{parts?:Array<{text?:string;functionCall?:{name?:string;args?:unknown}}>};finishReason?:string}>|undefined;
    const parts=candidates?.[0]?.content?.parts??[];
    const content=parts.map(p=>p.text??'').filter(Boolean).join('');
    const toolCalls=parts.flatMap((p,index)=>p.functionCall?.name?[{id:'gemini-'+index+'-'+Date.now(),name:p.functionCall.name,arguments:JSON.stringify(p.functionCall.args??{})}]:[]);
    const usage=data.usageMetadata as {promptTokenCount?:number;candidatesTokenCount?:number;totalTokenCount?:number}|undefined;
    return {content,toolCalls,finishReason:candidates?.[0]?.finishReason??'stop',...(usage?{usage:{inputTokens:usage.promptTokenCount,outputTokens:usage.candidatesTokenCount,totalTokens:usage.totalTokenCount}}:{})};
  }
}

export function createModelAdapter(config:ModelConfig):ModelAdapter {
  const parsed=ModelConfigSchema.parse(config);
  if(parsed.provider==='anthropic')return new AnthropicAdapter(parsed);
  if(parsed.provider==='gemini')return new GeminiAdapter(parsed);
  return new OpenAICompatibleAdapter(parsed);
}
