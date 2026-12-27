import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createModelAdapter } from '../packages/models/dist/index.js';
import { AgentRuntime } from '../packages/core/dist/index.js';

const provider=process.env.NAAZ_PROVIDER??'openai-compatible';
const baseUrl=process.env.NAAZ_BASE_URL;
const model=process.env.NAAZ_MODEL;
const apiKey=process.env.NAAZ_API_KEY;
if(!baseUrl||!model||(provider!=='ollama'&&!apiKey)){
  process.stderr.write('Set NAAZ_BASE_URL, NAAZ_MODEL and (except for Ollama) NAAZ_API_KEY before running the live model evaluation.\n');
  process.exitCode=2;
}else{
  const adapter=createModelAdapter({provider,baseUrl,model,...(apiKey?{apiKey}:{}),timeoutMs:Number(process.env.NAAZ_TIMEOUT_MS)||120000});
  const dataset=await fs.readFile(new URL('../evals/model-smoke.jsonl',import.meta.url),'utf8');
  const cases=dataset.split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  const results=[];
  for(const testCase of cases){
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-model-eval-'));
    const started=Date.now();
    let status='failed';
    let error='';
    try{
      const runtime=new AgentRuntime(adapter,{root,permissionMode:'auto-inside-project',maxSteps:12});
      try{const run=await runtime.run(testCase.prompt,{mode:'code'});status=run.status;}
      finally{await runtime.dispose();}
      const checks=[];
      for(const check of testCase.checks){
        if(check.type!=='file_contains'){checks.push({check,passed:false,error:'Unknown check type'});continue;}
        try{const value=await fs.readFile(path.join(root,check.path),'utf8');checks.push({check:check.type+':'+check.path,passed:value.includes(check.value)});}
        catch{checks.push({check:check.type+':'+check.path,passed:false});}
      }
      results.push({id:testCase.id,category:testCase.category,status,checks,passed:status==='completed'&&checks.every(check=>check.passed),durationMs:Date.now()-started});
    }catch(caught){
      error=caught instanceof Error?caught.message:String(caught);
      results.push({id:testCase.id,category:testCase.category,status,error,passed:false,durationMs:Date.now()-started});
    }finally{await fs.rm(root,{recursive:true,force:true});}
  }
  const passed=results.filter(result=>result.passed).length;
  process.stdout.write(JSON.stringify({provider,model,generatedAt:new Date().toISOString(),passed,total:results.length,passRate:results.length?passed/results.length:0,results},null,2)+'\n');
  if(passed!==results.length)process.exitCode=1;
}
