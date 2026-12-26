import { z } from 'zod';

export type ChatMessage = { role: 'system'|'user'|'assistant'|'tool'; content: string; name?: string; tool_call_id?: string; tool_calls?: Array<{id:string;type:'function';function:{name:string;arguments:string}}> };
export type ToolSpec = { name: string; description: string; parameters: Record<string, unknown> };
export type ToolCall = { id: string; name: string; arguments: string };
export type ModelReply = { content: string; toolCalls: ToolCall[]; finishReason: string };
export interface ModelAdapter { complete(input: { messages: ChatMessage[]; tools?: ToolSpec[]; signal?: AbortSignal }): Promise<ModelReply>; }
export const ModelConfigSchema = z.object({
  provider:z.enum(['openai-compatible','ollama']),
  baseUrl:z.string().url(),
  model:z.string().min(1),
  fallbackModels:z.array(z.string().trim().min(1)).default([]),
  apiKey:z.string().optional(),
  timeoutMs:z.number().int().positive().default(120000)
});
export type ModelConfig = z.input<typeof ModelConfigSchema>;
type ResolvedModelConfig = z.output<typeof ModelConfigSchema>;

/** Parse comma-separated OpenRouter model IDs from NAAZ_FALLBACK_MODELS. */
export function parseFallbackModels(value?: string): string[] {
  return [...new Set((value ?? '').split(',').map(model => model.trim()).filter(Boolean))];
}

export class OpenAICompatibleAdapter implements ModelAdapter {
  constructor(readonly config: ResolvedModelConfig) {}
  async complete(input:{messages:ChatMessage[];tools?:ToolSpec[];signal?:AbortSignal}):Promise<ModelReply> {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(), this.config.timeoutMs);
    const abort = () => controller.abort(); input.signal?.addEventListener('abort', abort, {once:true});
    try {
      const routing = this.config.fallbackModels.length
        ? {models:[this.config.model,...this.config.fallbackModels]}
        : {model:this.config.model};
      const response = await fetch(`${this.config.baseUrl.replace(/\/$/,'')}/chat/completions`, {
        method:'POST',
        headers:{'content-type':'application/json', ...(this.config.apiKey?{authorization:`Bearer ${this.config.apiKey}`}:{})},
        body:JSON.stringify({...routing,messages:input.messages, ...(input.tools?.length?{tools:input.tools.map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:t.parameters}}))}:{}),tool_choice:'auto'}),
        signal:controller.signal
      });
      if(!response.ok) throw new Error(`Model request failed (${response.status}): ${(await response.text()).slice(0,500)}`);
      const responseBody = await response.text();
      if (!responseBody.trim()) throw new Error(`Model returned an empty response (HTTP ${response.status}). Check the model provider endpoint and API key.`);
      let data: {choices?:Array<{message?:{content?:string|null;tool_calls?:Array<{id:string;function:{name:string;arguments:string}}>};finish_reason?:string}>};
      try { data = JSON.parse(responseBody) as typeof data; }
      catch { throw new Error(`Model returned invalid JSON (HTTP ${response.status}): ${responseBody.slice(0,300)}`); }
      const choice=data.choices?.[0]; if(!choice?.message) throw new Error('Model response contained no chat message.');
      return {content:choice.message.content??'',toolCalls:(choice.message.tool_calls??[]).map(c=>({id:c.id,name:c.function.name,arguments:c.function.arguments})),finishReason:choice.finish_reason??'stop'};
    } finally {clearTimeout(timer);input.signal?.removeEventListener('abort',abort);}
  }
}
export function createModelAdapter(config:ModelConfig):ModelAdapter { return new OpenAICompatibleAdapter(ModelConfigSchema.parse(config)); }
