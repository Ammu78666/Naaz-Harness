import {it,expect,vi} from "vitest"; import fs from "node:fs/promises"; import os from "node:os"; import path from "node:path"; import {ProjectTools,ToolSchemas} from "./index.js"; import {validateBrowserUrl} from "./moli.js";
it("reads and searches project files",async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-tools-")); await fs.writeFile(path.join(root,"a.txt"),"hello harness"); const t=new ProjectTools(root); expect(await t.read_file({path:"a.txt"})).toContain("hello"); expect((await t.search_text({query:"harness"})).length).toBe(1);});
it("requires command approval",async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-tools-")); const t=new ProjectTools(root); await expect(t.run_command("node --version",false)).rejects.toThrow("approval");});
it("writes files and edits only a unique exact match",async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-tools-"));const t=new ProjectTools(root);await t.write_file({path:"nested/a.txt",content:"before value"});await t.edit_file({path:"nested/a.txt",oldText:"before",newText:"after"});expect(await t.read_file({path:"nested/a.txt"})).toContain("after value");});
it("rejects ambiguous edits",async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-tools-"));const t=new ProjectTools(root);await fs.writeFile(path.join(root,"a.txt"),"x x");await expect(t.edit_file({path:"a.txt",oldText:"x",newText:"y"})).rejects.toThrow("ambiguous");});
it("runs only fixed safe validation commands",async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-tools-"));const t=new ProjectTools(root);const output=await t.run_command("node --version",true);expect(output).toMatch(/v\d+/);await expect(t.run_command("node -e process.exit(1)",true)).rejects.toThrow("allowlist");});

it("allows public web URLs and blocks local/private browser destinations",()=>{expect(validateBrowserUrl("https://example.com/path")).toContain("https://example.com");expect(()=>validateBrowserUrl("file:///etc/passwd")).toThrow();expect(()=>validateBrowserUrl("http://127.0.0.1:4317")).toThrow();expect(()=>validateBrowserUrl("http://192.168.1.1")).toThrow();expect(()=>validateBrowserUrl("http://localhost")).toThrow();});

it('validates browser screenshot requests and defaults to viewport capture',()=>{expect(ToolSchemas.browser_screenshot.parse({})).toEqual({});expect(ToolSchemas.browser_screenshot.parse({fullPage:true})).toEqual({fullPage:true});expect(()=>ToolSchemas.browser_screenshot.parse({fullPage:'yes'})).toThrow();});

import { buildSandboxDockerArgs, buildPreviewDockerArgs, SandboxCommandSchema, DockerSandbox } from './sandbox.js';
it('builds a hardened, network-isolated Docker execution command by default',()=>{
 const args=buildSandboxDockerArgs('/workspace',{command:'node',args:['--version'],cwd:'.',runtime:'node',timeoutMs:5000,network:false},'naaz-test-1');
 expect(args).toContain('--network');expect(args[args.indexOf('--network')+1]).toBe('none');
 expect(args).toContain('--read-only');expect(args).toContain('--cap-drop');expect(args).toContain('ALL');
 expect(args).toContain('--pids-limit');expect(args).toContain('256');expect(args).toContain('node:22-bookworm-slim');
});
it('enables outbound networking only when a command explicitly requests it',()=>{
 const parsed=SandboxCommandSchema.parse({command:'npm',args:['--version']});expect(parsed.network).toBe(false);
 const args=buildSandboxDockerArgs('/workspace',{command:'npm',args:['install'],cwd:'.',runtime:'node',timeoutMs:5000,network:true},'naaz-test-2');
 expect(args[args.indexOf('--network')+1]).toBe('bridge');
});
it('rejects shell interpreters and unapproved executable paths',()=>{
 expect(()=>buildSandboxDockerArgs('/workspace',{command:'sh',args:['-c','id'],cwd:'.',runtime:'node',timeoutMs:5000,network:false},'naaz-test-3')).toThrow('not available');
 expect(()=>buildSandboxDockerArgs('/workspace',{command:'../node',args:[],cwd:'.',runtime:'node',timeoutMs:5000,network:false},'naaz-test-4')).toThrow();
});
it('rejects invalid sandbox limits and oversized argument lists',()=>{
 expect(()=>SandboxCommandSchema.parse({command:'node',timeoutMs:999999})).toThrow();
 expect(()=>SandboxCommandSchema.parse({command:'node',args:Array.from({length:81},()=> 'x')})).toThrow();
});

it('refuses GPU execution until the host opt-in is enabled',async()=>{
 vi.stubEnv('NAAZ_ENABLE_GPU','0');
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'naaz-gpu-gate-'));
 try{const sandbox=new DockerSandbox(root);await expect(sandbox.run({command:'python',args:['train.py'],runtime:'python',gpu:true})).rejects.toThrow('NAAZ_ENABLE_GPU=1');}
 finally{await fs.rm(root,{recursive:true,force:true});vi.unstubAllEnvs();}
});
it('supports explicitly gated GPU passthrough only for Python commands',()=>{
 const parsed=SandboxCommandSchema.parse({command:'python',args:['train.py'],runtime:'python',gpu:true});
 const args=buildSandboxDockerArgs('/workspace',parsed,'naaz-gpu-test');
 expect(args).toContain('--gpus');expect(args[args.indexOf('--gpus')+1]).toBe('all');
 expect(()=>buildSandboxDockerArgs('/workspace',{command:'node',args:[],runtime:'node',gpu:true},'naaz-gpu-node')).toThrow('Python ML');
});
it('publishes previews only on loopback inside an isolated internal network',()=>{
 const args=buildPreviewDockerArgs('/workspace',{command:'npm',args:['run','dev','--','--host','0.0.0.0'],cwd:'.',runtime:'node',timeoutMs:20000,network:false,port:5173},'naaz-pv-test','naaz-net-test');
 expect(args[args.indexOf('--network')+1]).toBe('naaz-net-test');
 expect(args[args.indexOf('--publish')+1]).toBe('127.0.0.1::5173');
 expect(args).toContain('com.naaz.preview=true');expect(args.some(value=>value.startsWith('com.naaz.workspace='))).toBe(true);
 expect(args).toContain('--read-only');expect(args).toContain('--cap-drop');
});
it('rejects unsafe preview port, network-enabled preview and shell commands',()=>{
 expect(()=>buildPreviewDockerArgs('/workspace',{command:'npm',args:[],cwd:'.',runtime:'node',timeoutMs:20000,network:false,port:70000},'naaz-pv-test','naaz-net-test')).toThrow();
 expect(()=>buildPreviewDockerArgs('/workspace',{command:'npm',args:[],cwd:'.',runtime:'node',timeoutMs:20000,network:true,port:5173},'naaz-pv-test','naaz-net-test')).toThrow();
 expect(()=>buildPreviewDockerArgs('/workspace',{command:'sh',args:['-c','id'],cwd:'.',runtime:'node',timeoutMs:20000,network:false,port:5173},'naaz-pv-test','naaz-net-test')).toThrow();
});

it('validates encrypted browser profile names and visible control selectors',()=>{
 expect(ToolSchemas.browser_save_profile.parse({name:'work-account'})).toEqual({name:'work-account'});
 expect(ToolSchemas.browser_load_profile.parse({name:'work-account'})).toEqual({name:'work-account'});
 expect(ToolSchemas.browser_delete_profile.parse({name:'work-account'})).toEqual({name:'work-account'});
 expect(ToolSchemas.browser_click.parse({selector:'button[type="button"]'}).selector).toBe('button[type="button"]');
 expect(ToolSchemas.browser_fill.parse({selector:'input[name="email"]',value:'dev@example.com'}).value).toBe('dev@example.com');
 expect(ToolSchemas.browser_press_key.parse({key:'Enter'}).key).toBe('Enter');
 expect(()=>ToolSchemas.browser_save_profile.parse({name:'../secrets'})).toThrow();
 expect(()=>ToolSchemas.browser_click.parse({selector:''})).toThrow();
});
it('validates bounded browser form submissions',()=>{
 const parsed=ToolSchemas.browser_submit_form.parse({formSelector:'form#contact',fields:{'input[name="name"]':'Ammu','textarea[name="message"]':'Hello'},submitSelector:'button[type="submit"]'});
 expect(parsed.formSelector).toBe('form#contact');expect(Object.keys(parsed.fields)).toHaveLength(2);
 expect(()=>ToolSchemas.browser_submit_form.parse({formSelector:'form',fields:{}})).toThrow();
 const tooMany=Object.fromEntries(Array.from({length:21},(_,i)=>['input[name="f'+i+'"]','x']));
 expect(()=>ToolSchemas.browser_submit_form.parse({formSelector:'form',fields:tooMany})).toThrow();
});

it('validates bounded project-relative browser download requests',()=>{
 const parsed=ToolSchemas.browser_download.parse({selector:'a.download',path:'artifacts/report.pdf'});
 expect(parsed.path).toBe('artifacts/report.pdf');
 expect(()=>ToolSchemas.browser_download.parse({selector:'',path:'x'})).toThrow();
 expect(()=>ToolSchemas.browser_download.parse({selector:'a',path:'x'.repeat(501)})).toThrow();
});
