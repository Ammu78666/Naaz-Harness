import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { decidePermission, safePath, maskSecrets, DurableCheckpoints } from '../packages/safety/dist/index.js';
import { AgentRuntime } from '../packages/core/dist/index.js';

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
 await check('agent emits model lifecycle events within its step budget',async()=>{const runtime=new AgentRuntime({complete:async()=>({content:'Evaluation passed.',toolCalls:[],finishReason:'stop'})},{root,permissionMode:'read-only',maxSteps:1});const events=[];runtime.on('event',event=>events.push(event.type));const result=await runtime.run('Return a short evaluation response.');assert.equal(result.status,'completed');assert.ok(events.includes('model.requested'));assert.ok(events.includes('model.completed'));await runtime.dispose();});
}finally{await fs.rm(root,{recursive:true,force:true});}
for(const result of results)process.stdout.write((result.ok?'PASS ':result.skipped?'SKIP ':'FAIL ')+result.name+(result.error?' — '+result.error:'')+'\n');
const failed=results.filter(result=>!result.ok&&!result.skipped).length;
const skipped=results.filter(result=>result.skipped).length;
process.stdout.write((results.length-failed-skipped)+'/'+(results.length-skipped)+' runnable deterministic evaluations passed; '+skipped+' skipped.');
if(failed)process.exitCode=1;
