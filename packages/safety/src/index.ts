import path from "node:path";
import { randomUUID } from 'node:crypto';
import fs from "node:fs/promises";
import { z } from "zod";

export type PermissionMode = "read-only" | "ask" | "auto-read" | "auto-inside-project";
export type Decision = "allow" | "ask" | "deny";
export const ToolPermissionSchema = z.object({ tool: z.string(), decision: z.enum(["allow","ask","deny"]) });
export function decidePermission(tool: string, mode: PermissionMode, rules: Record<string, Decision> = {}): Decision {
  const rule = rules[tool] ?? "ask";
  if (rule === "deny") return "deny";
  if (["write_file","edit_file","run_command","run_project_command","install_dependencies","start_preview","stop_preview","delegate_implementation_task","browser_submit_form","browser_download"].includes(tool) && mode === "read-only") return "deny";
  if (rule === "allow") return "allow";
  if (mode === "auto-read" && ["read_file","list_files","search_text","git_status","git_diff"].includes(tool)) return "allow";
  if (mode === "auto-inside-project" && ["read_file","list_files","search_text","write_file","edit_file","run_command","run_project_command","install_dependencies","start_preview","stop_preview","delegate_implementation_task","git_status","git_diff","browser_open","browser_read","browser_click_link","browser_type_search","browser_submit_form","browser_download","browser_scroll","browser_close","install_github_skill","save_memory","search_memory","delegate_readonly_task"].includes(tool)) return "allow";
  if (mode === "auto-inside-project" && tool.startsWith("mcp_")) return "allow";
  return "ask";
}
export async function safePath(root: string, requested: string): Promise<string> {
  const base = await fs.realpath(root);
  const candidate = path.resolve(base, requested);
  const rel = path.relative(base, candidate);
  if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error("Path is outside the project.");
  let cursor = candidate;
  while (cursor !== base && cursor !== path.dirname(cursor)) {
    let stat: Awaited<ReturnType<typeof fs.lstat>> | undefined;
    try { stat = await fs.lstat(cursor); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    if (stat?.isSymbolicLink()) {
      const real = await fs.realpath(cursor);
      const realRel = path.relative(base, real);
      if (realRel === ".." || realRel.startsWith(`..${path.sep}`) || path.isAbsolute(realRel)) throw new Error("Symlink escapes the project.");
    }
    cursor = path.dirname(cursor);
  }
  return candidate;
}
const SECRET_PATTERNS = [/((?:sk|rk)-[A-Za-z0-9_-]{16,})/g, /(Bearer\s+)[A-Za-z0-9._-]{12,}/gi, /(api[_-]?key\s*[=:]\s*)[^\s"'\x60]+/gi];
export function maskSecrets(value: string): string {
  return SECRET_PATTERNS.reduce((s, re) => s.replace(re, (_m, prefix) => `${prefix ?? ""}[REDACTED]`), value);
}
export class Checkpoints {
  private snapshots = new Map<string, Map<string,string>>();
  async create(root: string, files: string[]): Promise<string> {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const snapshot = new Map<string,string>();
    for (const file of files) { const p = await safePath(root,file); try { snapshot.set(file,await fs.readFile(p,"utf8")); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; snapshot.set(file,"\u0000NAAZ_MISSING"); } }
    this.snapshots.set(id,snapshot); return id;
  }
  async restore(root: string,id: string): Promise<void> {
    const snapshot=this.snapshots.get(id); if(!snapshot) throw new Error("Checkpoint not found.");
    for(const [file,content] of snapshot){const p=await safePath(root,file); if(content==="\u0000NAAZ_MISSING") await fs.rm(p,{force:true}); else {await fs.mkdir(path.dirname(p),{recursive:true}); await fs.writeFile(p,content,"utf8");}}
  }
}

export type DurableCheckpointInfo={id:string;createdAt:string;files:string[];label:string};
type DurableSnapshot={id:string;createdAt:string;label:string;files:Record<string,string>};
export class DurableCheckpoints {
  private readonly directory:string;
  constructor(readonly root:string){this.directory=path.resolve(root,'.naaz','checkpoints');}
  private async ensure(){await safePath(this.root,path.relative(this.root,this.directory));await fs.mkdir(this.directory,{recursive:true});}
  async create(files:string[],label='Workspace checkpoint'):Promise<DurableCheckpointInfo>{
    if(!files.length||files.length>200)throw new Error('A checkpoint must include between 1 and 200 files.');
    await this.ensure();
    const snapshot:DurableSnapshot={id:randomUUID(),createdAt:new Date().toISOString(),label:label.slice(0,120),files:{}};
    let totalBytes=0;
    for(const file of [...new Set(files)]){const target=await safePath(this.root,file);try{const content=await fs.readFile(target,'utf8');const bytes=Buffer.byteLength(content,'utf8');if(bytes>2*1024*1024||totalBytes+bytes>10*1024*1024)throw new Error('Checkpoint size limit exceeded (2 MB per file, 10 MB total).');totalBytes+=bytes;snapshot.files[file]=content;}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')snapshot.files[file]='\\u0000NAAZ_MISSING';else throw error;}}
    const destination=path.join(this.directory,snapshot.id+'.json');
    await fs.writeFile(destination,JSON.stringify(snapshot),{encoding:'utf8',flag:'wx',mode:0o600});
    return {id:snapshot.id,createdAt:snapshot.createdAt,files:Object.keys(snapshot.files),label:snapshot.label};
  }
  async list():Promise<DurableCheckpointInfo[]>{
    await this.ensure();const entries=await fs.readdir(this.directory,{withFileTypes:true});const result:DurableCheckpointInfo[]=[];
    for(const entry of entries){if(!entry.isFile()||!entry.name.endsWith('.json'))continue;try{const data=JSON.parse(await fs.readFile(path.join(this.directory,entry.name),'utf8')) as DurableSnapshot;if(typeof data.id==='string'&&typeof data.createdAt==='string'&&data.files&&typeof data.files==='object')result.push({id:data.id,createdAt:data.createdAt,label:String(data.label??'Workspace checkpoint'),files:Object.keys(data.files)});}catch{/* Ignore corrupt checkpoint files; never restore them. */}}
    return result.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,100);
  }
  async restore(id:string):Promise<DurableCheckpointInfo>{
    if(!/^[0-9a-f-]{36}$/i.test(id))throw new Error('Invalid checkpoint ID.');
    const file=path.join(this.directory,id+'.json');const snapshot=JSON.parse(await fs.readFile(file,'utf8')) as DurableSnapshot;
    if(snapshot.id!==id||!snapshot.files||typeof snapshot.files!=='object')throw new Error('Checkpoint data is invalid.');
    for(const [relative,content] of Object.entries(snapshot.files)){const target=await safePath(this.root,relative);if(content==='\\u0000NAAZ_MISSING')await fs.rm(target,{force:true});else{await fs.mkdir(path.dirname(target),{recursive:true});const temp=target+'.naaz-restore-'+randomUUID()+'.tmp';try{await fs.writeFile(temp,content,{encoding:'utf8',flag:'wx'});await fs.rename(temp,target);}catch(error){await fs.rm(temp,{force:true});throw error;}}}
    return {id:snapshot.id,createdAt:snapshot.createdAt,label:snapshot.label,files:Object.keys(snapshot.files)};
  }
  async preview(id:string):Promise<{id:string;createdAt:string;label:string;files:Array<{path:string;status:'unchanged'|'modified'|'created'|'deleted';before:string;after:string}>}>{
    if(!/^[0-9a-f-]{36}$/i.test(id))throw new Error('Invalid checkpoint ID.');
    const file=path.join(this.directory,id+'.json');
    const snapshot=JSON.parse(await fs.readFile(file,'utf8')) as DurableSnapshot;
    if(snapshot.id!==id||!snapshot.files||typeof snapshot.files!=='object')throw new Error('Checkpoint data is invalid.');
    const files=[];
    for(const [relative,before] of Object.entries(snapshot.files)){
      const target=await safePath(this.root,relative);
      let after:string;
      try{after=await fs.readFile(target,'utf8');}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')after='\\u0000NAAZ_MISSING';else throw error;}
      const missing='\\u0000NAAZ_MISSING';
      const wasMissing=before===missing;const isMissing=after===missing;
      const status:'unchanged'|'modified'|'created'|'deleted'=wasMissing?(isMissing?'unchanged':'created'):(isMissing?'deleted':before===after?'unchanged':'modified');
      files.push({path:relative,status,before:maskSecrets(wasMissing?'':before.slice(0,20000)),after:maskSecrets(isMissing?'':after.slice(0,20000))});
    }
    return {id:snapshot.id,createdAt:snapshot.createdAt,label:snapshot.label,files};
  }
  async remove(id:string):Promise<void>{if(!/^[0-9a-f-]{36}$/i.test(id))throw new Error('Invalid checkpoint ID.');await fs.rm(path.join(this.directory,id+'.json'));}
}
