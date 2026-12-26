import 'dotenv/config';
#!/usr/bin/env node
import { Command } from 'commander';
import { resolve } from 'node:path';
import { AgentRuntime } from '@naaz/core';
import { createModelAdapter, ModelConfigSchema, parseFallbackModels } from '@naaz/models';
import { input } from '@inquirer/prompts';
const program=new Command();
program.name('naaz').description('Naaz Harness — local-first AI coding agent').version('0.2.0');
program.command('chat').argument('[prompt]').option('-C, --cwd <path>','.','.') .option('--auto-read','Automatically allow read-only project tools',false).action(async(prompt:string|undefined,opts:{cwd:string;autoRead:boolean})=>{
 const root=resolve(opts.cwd);const env=process.env;const config=ModelConfigSchema.parse({provider:env.NAAZ_PROVIDER??'openai-compatible',baseUrl:env.NAAZ_BASE_URL??'https://openrouter.ai/api/v1',model:env.NAAZ_MODEL??'openai/gpt-4o-mini',fallbackModels:parseFallbackModels(env.NAAZ_FALLBACK_MODELS),...(env.NAAZ_API_KEY?{apiKey:env.NAAZ_API_KEY}:{}),timeoutMs:Number(env.NAAZ_TIMEOUT_MS??120000)});
 const runtime=new AgentRuntime(createModelAdapter(config),{root,permissionMode:opts.autoRead?'auto-inside-project':'ask',maxSteps:8});runtime.on('event',e=>{if(e.type==='tool.requested')process.stderr.write(`\n[tool] ${String(e.data.tool)} (${String(e.data.decision)})\n`);});
 const ask=async(tool:string,args:unknown)=>{const answer=await input({message:`Allow ${tool} with ${JSON.stringify(args)}? (type yes)`});return answer.trim().toLowerCase()==='yes';};
 const message=prompt??await input({message:'What should Naaz do?'});const result=await runtime.run(message,{approve:ask});for(const m of result.messages.filter(m=>m.role==='assistant'))console.log(m.content);
});
program.command('doctor').description('Check runtime configuration').action(()=>{console.log(`Node ${process.version}`);console.log(`Project ${process.cwd()}`);console.log(`Model ${process.env.NAAZ_MODEL??'(not configured)'}`);console.log(`Fallback models ${parseFallbackModels(process.env.NAAZ_FALLBACK_MODELS).join(', ')||'(none configured)'}`);console.log('Set NAAZ_BASE_URL, NAAZ_MODEL, NAAZ_FALLBACK_MODELS and NAAZ_API_KEY in your .env file.');});
program.parseAsync(process.argv).catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1;});
