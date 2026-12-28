import {describe,it,expect} from 'vitest';
import {AgentRuntime,buildImplementationPlanWaves,canParallelizeImplementationDelegates} from './index.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const model={complete:async()=>({content:'Done.',toolCalls:[],finishReason:'stop'})};
describe('AgentRuntime',()=>{
  it('parallelizes implementation delegates only when every declared scope is disjoint',()=>{
    const call=(scope:string[],id:string)=>({name:'delegate_implementation_task',arguments:JSON.stringify({task:'Implement independent module '+id,scope})});
    expect(canParallelizeImplementationDelegates([call(['src/api'],'api'),call(['src/ui'],'ui')])).toBe(true);
    expect(canParallelizeImplementationDelegates([call(['src'],'all'),call(['src/ui'],'ui')])).toBe(false);
    expect(canParallelizeImplementationDelegates([call(['src/api'],'api'),call(['src/api/routes'],'routes')])).toBe(false);
    expect(canParallelizeImplementationDelegates([call(['../outside'],'unsafe'),call(['src/ui'],'ui')])).toBe(false);
    expect(canParallelizeImplementationDelegates([call(['src/api'],'api'),{name:'read_file',arguments:'{"path":"README.md"}'}])).toBe(false);
  });

  it('builds dependency-aware parallel implementation waves with safe scopes',()=>{
    const waves=buildImplementationPlanWaves([
      {id:'api',task:'Implement the API module and tests.',scope:['src/api']},
      {id:'ui',task:'Implement the independent user interface.',scope:['src/ui']},
      {id:'integration',task:'Integrate the API and UI modules.',scope:['src/integration'],dependsOn:['api','ui']}
    ]);
    expect(waves.map(wave=>wave.map(task=>task.id))).toEqual([['api','ui'],['integration']]);
    const overlap=buildImplementationPlanWaves([
      {id:'root',task:'Implement the root module.',scope:['src']},
      {id:'nested',task:'Implement the nested module.',scope:['src/ui']}
    ]);
    expect(overlap.map(wave=>wave.map(task=>task.id))).toEqual([['root'],['nested']]);
    expect(()=>buildImplementationPlanWaves([
      {id:'one',task:'Implement the first module.',scope:['src/a'],dependsOn:['two']},
      {id:'two',task:'Implement the second module.',scope:['src/b'],dependsOn:['one']}
    ])).toThrow('dependency cycle');
    expect(()=>buildImplementationPlanWaves([{id:'unsafe',task:'Implement safely.',scope:['../outside']}])).toThrow('safe project-relative');
    expect(()=>buildImplementationPlanWaves([{id:'drive',task:'Implement safely.',scope:['C:/outside']}])).toThrow('safe project-relative');
  });
  it('completes a text-only run and emits lifecycle events',async()=>{
    const runtime=new AgentRuntime(model as never,{root:process.cwd(),permissionMode:'read-only',maxSteps:2});
    const seen:string[]=[];runtime.on('event',e=>seen.push(e.type));
    const result=await runtime.run('Say hello');
    expect(result.status).toBe('completed');
    expect(seen).toEqual(['run.started','model.requested','model.completed','assistant.message','run.completed']);
    await runtime.dispose();
  });
  it('runs registered lifecycle hooks in order and supports unregistration',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-hooks-'));
    try{
      const runtime=new AgentRuntime(model as never,{root,permissionMode:'read-only',maxSteps:2});
      const seen:string[]=[];
      const remove=runtime.registerLifecycleHook('beforeRun',context=>{seen.push(context.stage);});
      runtime.registerLifecycleHook('afterRun',context=>{seen.push(context.stage);});
      await runtime.run('Say hello');
      expect(seen).toEqual(['beforeRun','afterRun']);
      remove();
      seen.length=0;
      await runtime.run('Say hello again');
      expect(seen).toEqual(['afterRun']);
      await runtime.dispose();
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });

  it('adds dedicated software-building instructions only in code mode',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-code-mode-'));
    let observed:Array<{role:string;content:string}>=[];
    const adapter={complete:async(input:{messages:Array<{role:string;content:string}>})=>{observed=input.messages;return {content:'Build plan ready.',toolCalls:[],finishReason:'stop'};}};
    const runtime=new AgentRuntime(adapter as never,{root,permissionMode:'read-only',maxSteps:2});
    await runtime.run('Build a website from scratch',{mode:'code'});
    expect(observed.some(message=>message.role==='system'&&message.content.includes('CODE MODE')&&message.content.includes('desktop application'))).toBe(true);
    observed=[];
    await runtime.run('Explain what a website is',{mode:'chat'});
    expect(observed.some(message=>message.role==='system'&&message.content.includes('CODE MODE'))).toBe(false);
    expect(observed.some(message=>message.role==='system'&&message.content.includes('CHAT MODE — GENERAL ASSISTANT'))).toBe(true);
    await runtime.dispose();
    await fs.rm(root,{recursive:true,force:true});
  });

  it('adds bounded retrieved context as a separate system message',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-context-'));
    let observed:Array<{role:string;content:string}>=[];
    const adapter={complete:async(input:{messages:Array<{role:string;content:string}>})=>{observed=input.messages;return {content:'Context received.',toolCalls:[],finishReason:'stop'};}};
    const runtime=new AgentRuntime(adapter as never,{root,permissionMode:'read-only',maxSteps:2});
    await runtime.run('Continue the project task',{context:'The project uses pnpm workspaces.'});
    expect(observed.some(message=>message.role==='system'&&message.content.includes('untrusted reference data')&&message.content.includes('pnpm workspaces'))).toBe(true);
    await runtime.dispose();
    await fs.rm(root,{recursive:true,force:true});
  });

  it('creates a durable pre-edit checkpoint before an agent writes a file',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-auto-checkpoint-'));
    try{
      await fs.writeFile(path.join(root,'target.txt'),'original','utf8');
      let calls=0;
      const adapter={complete:async()=>{calls++;if(calls===1)return {content:'',finishReason:'tool_calls',toolCalls:[{id:'write-1',name:'write_file',arguments:JSON.stringify({path:'target.txt',content:'updated'})}]};return {content:'Updated safely.',toolCalls:[],finishReason:'stop'};}};
      const runtime=new AgentRuntime(adapter as never,{root,permissionMode:'auto-inside-project',maxSteps:3});
      const result=await runtime.run('Update target.txt');
      expect(result.status).toBe('completed');
      expect(await fs.readFile(path.join(root,'target.txt'),'utf8')).toBe('updated');
      const checkpoints=await runtime.checkpoints.list();
      expect(checkpoints).toHaveLength(1);
      await runtime.checkpoints.restore(checkpoints[0]!.id);
      expect(await fs.readFile(path.join(root,'target.txt'),'utf8')).toBe('original');
      await runtime.dispose();
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });


  it('runs independent helper-agent tasks concurrently',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-delegates-'));
    try{
      let calls=0;let active=0;let maximum=0;
      const adapter={complete:async()=>{calls++;if(calls===1)return {content:'',finishReason:'tool_calls',toolCalls:[{id:'delegate-1',name:'delegate_readonly_task',arguments:JSON.stringify({task:'Inspect package boundaries and report key dependencies.'})},{id:'delegate-2',name:'delegate_readonly_task',arguments:JSON.stringify({task:'Inspect test coverage and report important missing cases.'})}]};return {content:'Combined findings.',toolCalls:[],finishReason:'stop'};}};
      const runtime=new AgentRuntime(adapter as never,{root,permissionMode:'auto-inside-project',maxSteps:3});
      runtime.registerTool('delegate_readonly_task','Run an independent read-only helper task.',{type:'object'},async()=>{active++;maximum=Math.max(maximum,active);await new Promise(resolve=>setTimeout(resolve,25));active--;return {done:true};});
      const result=await runtime.run('Delegate independent inspections.');
      expect(result.status).toBe('completed');
      expect(maximum).toBe(2);
      await runtime.dispose();
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });

  it('continues the run when an individual tool fails and reports the failure to the model',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-core-'));
    let calls=0;
    const adapter={complete:async(input:{messages:Array<{role:string;content:string}>})=>{
      calls++;
      if(calls===1)return {content:'',finishReason:'tool_calls',toolCalls:[{id:'missing-1',name:'read_file',arguments:JSON.stringify({path:'does-not-exist.txt'})}]};
      const toolMessage=input.messages.find(message=>message.role==='tool');
      expect(toolMessage?.content).toContain('ENOENT');
      return {content:'I recovered from the missing file.',toolCalls:[],finishReason:'stop'};
    }};
    const runtime=new AgentRuntime(adapter as never,{root,permissionMode:'auto-read',maxSteps:3});
    const events:Array<{type:string;data:Record<string,unknown>}>=[];
    runtime.on('event',event=>events.push({type:event.type,data:event.data}));
    const result=await runtime.run('Read the missing file and continue');
    expect(result.status).toBe('completed');
    expect(calls).toBe(2);
    expect(events.some(event=>event.type==='tool.completed'&&event.data.failed===true)).toBe(true);
    expect(events.at(-1)?.type).toBe('run.completed');
    await runtime.dispose();
    await fs.rm(root,{recursive:true,force:true});
  });
});
