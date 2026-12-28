import fs from "node:fs/promises";
import { randomUUID } from 'node:crypto';
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { safePath, maskSecrets } from "@naaz/safety";
import { MoliBrowser } from './moli.js';
import { DockerSandbox, SandboxCommandSchema } from './sandbox.js';
const execFileAsync=promisify(execFile);
const cap=(s:string)=>maskSecrets(s).slice(0,20000);
export const ToolSchemas = {
 read_file:z.object({path:z.string()}),
 list_files:z.object({path:z.string().default("."),max:z.number().int().min(1).max(500).default(150)}),
 search_text:z.object({query:z.string().min(1),max:z.number().int().min(1).max(100).default(40)}),
 write_file:z.object({path:z.string().min(1),content:z.string().max(1000000)}),
 edit_file:z.object({path:z.string().min(1),oldText:z.string().min(1),newText:z.string().max(1000000)}),
 run_command:z.object({command:z.string().min(1).max(300)}),
 run_project_command:SandboxCommandSchema,
 install_dependencies:z.object({manager:z.enum(['npm','pnpm','yarn','pip']),runtime:z.enum(['node','python']).optional(),cwd:z.string().max(500).optional(),timeoutMs:z.number().int().min(1000).max(300000).optional()}),
 start_preview:z.object({command:z.string().trim().min(1).max(120),args:z.array(z.string().max(2000)).max(80).default([]),cwd:z.string().max(500).default('.'),runtime:z.enum(['node','python']).default('node'),timeoutMs:z.number().int().min(1000).max(300000).default(20000),port:z.number().int().min(1).max(65535).default(5173)}),
 stop_preview:z.object({previewId:z.string().min(4).max(40)}),
 browser_open:z.object({url:z.string().url()}),
 browser_read:z.object({}),
 browser_click_link:z.object({selector:z.string().min(1).max(500)}),
 browser_click:z.object({selector:z.string().min(1).max(500)}),
 browser_fill:z.object({selector:z.string().min(1).max(500),value:z.string().max(5000)}),
 browser_press_key:z.object({key:z.string().min(1).max(20)}),
 browser_save_profile:z.object({name:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/)}),
 browser_load_profile:z.object({name:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/)}),
 browser_delete_profile:z.object({name:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/)}),
 browser_type_search:z.object({selector:z.string().min(1).max(500),text:z.string().max(1000)}),
 browser_submit_form:z.object({formSelector:z.string().min(1).max(500),fields:z.record(z.string().min(1).max(500),z.string().max(2000)).refine(fields=>Object.keys(fields).length>=1&&Object.keys(fields).length<=20),submitSelector:z.string().min(1).max(500).optional()}),
 browser_download:z.object({selector:z.string().min(1).max(500),path:z.string().min(1).max(500)}),
 browser_scroll:z.object({direction:z.enum(['up','down']),pixels:z.number().int().min(1).max(2000)}),
 browser_close:z.object({}),
 browser_screenshot:z.object({fullPage:z.boolean().optional()}),
};
export class ProjectTools {
 private readonly browser: MoliBrowser;
 private readonly sandbox: DockerSandbox;
 constructor(readonly root:string){this.sandbox=new DockerSandbox(root);this.browser=new MoliBrowser(root);}
 async read_file(input:{path:string}) {const p=await safePath(this.root,input.path); return cap(await fs.readFile(p,"utf8"));}
 async list_files(input:{path?:string,max?:number}={}) {const base=await safePath(this.root,input.path??"."); const out:string[]=[]; const walk=async(d:string)=>{if(out.length>=(input.max??150))return; for(const e of await fs.readdir(d,{withFileTypes:true})){if(["node_modules",".git","dist"].includes(e.name))continue; const p=path.join(d,e.name); if(e.isDirectory())await walk(p); else if(e.isFile())out.push(path.relative(this.root,p)); if(out.length>=(input.max??150))break;}}; await walk(base); return out;}
 async search_text(input:{query:string;max?:number}) {
  const files=await this.list_files({max:500});
  const hits:string[]=[];
  const limit=input.max??40;
  const needle=input.query.toLowerCase();
  // Read a bounded batch concurrently instead of awaiting every file serially.
  for(let offset=0;offset<files.length&&hits.length<limit;offset+=16){
   const batch=files.slice(offset,offset+16);
   const contents=await Promise.all(batch.map(async file=>{
    try{return {file,text:await this.read_file({path:file})};}
    catch{return {file,text:''};}
   }));
   for(const item of contents){
    if(hits.length>=limit)break;
    const lines=item.text.split("\n");
    for(let i=0;i<lines.length&&hits.length<limit;i++){
     const line=lines[i]!;
     if(line.toLowerCase().includes(needle))hits.push(item.file+":"+(i+1)+": "+line.slice(0,300));
    }
   }
  }
  return hits;
 }
 async write_file(input:{path:string;content:string}) {const p=await safePath(this.root,input.path);await fs.mkdir(path.dirname(p),{recursive:true});const temp=p+".naaz-"+randomUUID()+".tmp";try{await fs.writeFile(temp,input.content,{encoding:'utf8',flag:'wx'});await fs.rename(temp,p);}catch(error){await fs.rm(temp,{force:true});throw error;}return {path:input.path,bytes:Buffer.byteLength(input.content),written:true};}
 async edit_file(input:{path:string;oldText:string;newText:string}) {const p=await safePath(this.root,input.path);const original=await fs.readFile(p,'utf8');const first=original.indexOf(input.oldText);if(first<0)throw new Error('Target text was not found.');if(original.indexOf(input.oldText,first+input.oldText.length)>=0)throw new Error('Target text is ambiguous; provide a unique match.');const updated=original.slice(0,first)+input.newText+original.slice(first+input.oldText.length);await this.write_file({path:input.path,content:updated});return {path:input.path,edited:true};}
 async run_command(command:string,approved:boolean) {if(!approved)throw new Error("Command requires explicit approval."); const safeCommands=new Set(["pnpm typecheck","pnpm test","pnpm build","git status --short","git diff --check","git diff --stat","node --version","pnpm --version"]); if(!safeCommands.has(command.trim()))throw new Error("Command is not in the Naaz safe command allowlist."); const parts=command.trim().split(/\s+/); const {stdout,stderr}=await execFileAsync(parts[0]!,parts.slice(1),{cwd:this.root,timeout:120000,maxBuffer:2*1024*1024,env:{...process.env,CI:"1"}}); return cap(stdout+"\n"+stderr);}
 async run_project_command(input:unknown) { return this.sandbox.run(SandboxCommandSchema.parse(input)); }
 async install_dependencies(input:unknown) { const parsed=ToolSchemas.install_dependencies.parse(input); return this.sandbox.installDependencies({manager:parsed.manager,...(parsed.runtime?{runtime:parsed.runtime}:{}),...(parsed.cwd?{cwd:parsed.cwd}:{}),...(parsed.timeoutMs?{timeoutMs:parsed.timeoutMs}:{})}); }
 async start_preview(input:unknown) { const parsed=ToolSchemas.start_preview.parse(input); return this.sandbox.startPreview({...parsed,network:false,gpu:false}); }
 async stop_preview(input:unknown) { const parsed=ToolSchemas.stop_preview.parse(input); return this.sandbox.stopPreview(parsed.previewId); }
 async list_previews() { return this.sandbox.listPreviews(); }
 async browser_open(input:{url:string}) { return this.browser.open(ToolSchemas.browser_open.parse(input)); }
 async browser_read() { return this.browser.read(); }
 async browser_click_link(input:{selector:string}) { return this.browser.clickLink(ToolSchemas.browser_click_link.parse(input)); }
 async browser_click(input:{selector:string}) { return this.browser.click(ToolSchemas.browser_click.parse(input)); }
 async browser_fill(input:{selector:string;value:string}) { return this.browser.fill(ToolSchemas.browser_fill.parse(input)); }
 async browser_press_key(input:{key:string}) { return this.browser.pressKey(ToolSchemas.browser_press_key.parse(input)); }
 async browser_save_profile(input:{name:string}) { return this.browser.saveProfile(ToolSchemas.browser_save_profile.parse(input)); }
 async browser_load_profile(input:{name:string}) { return this.browser.loadProfile(ToolSchemas.browser_load_profile.parse(input)); }
 async browser_list_profiles() { return this.browser.listProfiles(); }
 async browser_delete_profile(input:{name:string}) { return this.browser.deleteProfile(ToolSchemas.browser_delete_profile.parse(input)); }
 async browser_type_search(input:{selector:string;text:string}) { return this.browser.typeSearch(ToolSchemas.browser_type_search.parse(input)); }
 async browser_submit_form(input:unknown) { const parsed=ToolSchemas.browser_submit_form.parse(input); return this.browser.submitForm({formSelector:parsed.formSelector,fields:parsed.fields,...(parsed.submitSelector?{submitSelector:parsed.submitSelector}:{})}); }
 async browser_download(input:unknown) { return this.browser.download(ToolSchemas.browser_download.parse(input)); }
 async browser_scroll(input:{direction:'up'|'down';pixels:number}) { return this.browser.scroll(ToolSchemas.browser_scroll.parse(input)); }
 async browser_close() { return this.browser.close(); }
 async browser_screenshot(input:{fullPage?:boolean}={}) { return this.browser.screenshot({fullPage:input.fullPage??false}); }
 async dispose() { await this.sandbox.stopAllPreviews(); await this.browser.dispose(); }
}
