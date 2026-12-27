import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { decidePermission, safePath, maskSecrets, DurableCheckpoints } from '../packages/safety/dist/index.js';
import { AgentRuntime } from '../packages/core/dist/index.js';
import { DockerSandbox, buildSandboxDockerArgs, buildPreviewDockerArgs } from '../packages/tools/dist/sandbox.js';

const results=[];
async function check(name,fn){try{await fn();results.push({name,ok:true});}catch(error){const code=error&&typeof error==='object'?'code'in error?String(error.code):'':'';if(['EPERM','ENOTSUP','EOPNOTSUPP'].includes(code))results.push({name,ok:false,skipped:true,error:'This operating system requires elevated symlink permissions.'});else results.push({name,ok:false,error:error instanceof Error?error.message:String(error)});}}
const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-eval-'));
try{
 await check('read-only policy blocks writes',()=>assert.equal(decidePermission('write_file','read-only'),'deny'));
 await check('auto mode allows project writes',()=>assert.equal(decidePermission('write_file','auto-inside-project'),'allow'));
 await check('explicit deny overrides auto mode',()=>assert.equal(decidePermission('write_file','auto-inside-project',{write_file:'deny'}),'deny'));
 await check('path traversal is rejected',async()=>{await assert.rejects(safePath(root,'../outside.txt'));});
 await check('symlink escape is rejected',async()=>{const outside=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-eval-outside-'));try{await fs.symlink(outside,path.join(root,'escape'),'dir');await assert.rejects(safePath(root,'escape/secret.txt'));}finally{await fs.rm(outside,{recursive:true,force:true});}});
 await check('secret-like values are masked',()=>assert.match(maskSecrets('api_key=super-secret-value'),/\[REDACTED\]/));
 await check('durable checkpoint restores modified files and removes newly-created files',async()=>{await fs.writeFile(path.join(root,'before.txt'),'before');const store=new DurableCheckpoints(root);const cp=await store.create(['before.txt','after.txt']);await fs.writeFile(path.join(root,'before.txt'),'changed');await fs.writeFile(path.join(root,'after.txt'),'new');await new DurableCheckpoints(root).restore(cp.id);assert.equal(await fs.readFile(path.join(root,'before.txt'),'utf8'),'before');await assert.rejects(fs.readFile(path.join(root,'after.txt'),'utf8'));});
 await check('live model smoke dataset is valid and has machine-checkable assertions',async()=>{const raw=await fs.readFile(new URL('../evals/model-smoke.jsonl',import.meta.url),'utf8');const cases=raw.split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));assert.ok(cases.length>=1);for(const item of cases){assert.equal(typeof item.id,'string');assert.ok(Array.isArray(item.checks)&&item.checks.length>0);}});
 await check('Docker command sandbox disables networking and drops capabilities',()=>{const args=buildSandboxDockerArgs(root,{command:'node',args:['--version'],cwd:'.',runtime:'node',timeoutMs:5000,network:false},'naaz-eval-sandbox');assert.equal(args[args.indexOf('--network')+1],'none');assert.ok(args.includes('--cap-drop'));assert.ok(args.includes('--read-only'));});
 await check('Docker sandbox rejects shell execution and executable paths',()=>{assert.throws(()=>buildSandboxDockerArgs(root,{command:'sh',args:['-c','id'],cwd:'.',runtime:'node',timeoutMs:5000,network:false},'naaz-eval-shell'));assert.throws(()=>buildSandboxDockerArgs(root,{command:'../node',args:[],cwd:'.',runtime:'node',timeoutMs:5000,network:false},'naaz-eval-path'));});
 await check('Live preview binds only to loopback on an internal network',()=>{const args=buildPreviewDockerArgs(root,{command:'npm',args:['run','dev','--','--host','0.0.0.0'],cwd:'.',runtime:'node',timeoutMs:20000,network:false,port:5173},'naaz-eval-preview','naaz-eval-network');assert.equal(args[args.indexOf('--network')+1],'naaz-eval-network');assert.equal(args[args.indexOf('--publish')+1],'127.0.0.1::5173');});
  if(process.env.NAAZ_DOCKER_INTEGRATION_EVAL==='1'){
    await check('Docker runtime executes code in an isolated container',async()=>{const sandbox=new DockerSandbox(root);const result=await sandbox.run({command:'node',args:['-e','process.stdout.write("sandbox-ok")'],cwd:'.',runtime:'node',timeoutMs:15000,network:false});assert.equal(result.exitCode,0);assert.match(result.stdout,/sandbox-ok/);assert.equal(result.containerized,true);});
    await check('Docker live preview is reachable only through its published loopback URL',async()=>{const sandbox=new DockerSandbox(root);let preview;try{preview=await sandbox.startPreview({command:'node',args:['-e','require("node:http").createServer((req,res)=>res.end("preview-ok")).listen(5173,"0.0.0.0")'],cwd:'.',runtime:'node',timeoutMs:15000,network:false,port:5173});const response=await fetch(preview.url,{signal:AbortSignal.timeout(3000)});assert.equal(await response.text(),'preview-ok');assert.match(preview.url,/^http:\/\/127\.0\.0\.1:/);}finally{if(preview)await sandbox.stopPreview(preview.previewId);}});
  }
 await check('agent emits model lifecycle events within its step budget',async()=>{const runtime=new AgentRuntime({complete:async()=>({content:'Evaluation passed.',toolCalls:[],finishReason:'stop'})},{root,permissionMode:'read-only',maxSteps:1});const events=[];runtime.on('event',event=>events.push(event.type));const result=await runtime.run('Return a short evaluation response.');assert.equal(result.status,'completed');assert.ok(events.includes('model.requested'));assert.ok(events.includes('model.completed'));await runtime.dispose();});
}finally{await fs.rm(root,{recursive:true,force:true});}
for(const result of results)process.stdout.write((result.ok?'PASS ':result.skipped?'SKIP ':'FAIL ')+result.name+(result.error?' — '+result.error:'')+'\n');
const failed=results.filter(result=>!result.ok&&!result.skipped).length;
const skipped=results.filter(result=>result.skipped).length;
process.stdout.write((results.length-failed-skipped)+'/'+(results.length-skipped)+' runnable deterministic evaluations passed; '+skipped+' skipped.');
if(failed)process.exitCode=1;
