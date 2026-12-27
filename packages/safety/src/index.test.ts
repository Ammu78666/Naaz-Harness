import { describe,it,expect } from "vitest";
import { decidePermission,safePath,maskSecrets,DurableCheckpoints } from "./index.js";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
describe("safety",()=>{
 it("deny always wins",()=>expect(decidePermission("write_file","auto-inside-project",{write_file:"deny"})).toBe("deny"));
 it("read-only blocks writes",()=>expect(decidePermission("write_file","read-only")).toBe("deny"));
 it("keeps CLI auto-read mode read-only",()=>{expect(decidePermission("read_file","auto-read")).toBe("allow");expect(decidePermission("write_file","auto-read")).toBe("ask");expect(decidePermission("run_command","auto-read")).toBe("ask");});
 it("allows project-scoped coding and validation tools in auto mode",()=>{expect(decidePermission("write_file","auto-inside-project")).toBe("allow");expect(decidePermission("edit_file","auto-inside-project")).toBe("allow");expect(decidePermission("run_command","auto-inside-project")).toBe("allow");expect(decidePermission("unknown_tool","auto-inside-project")).toBe("ask");expect(decidePermission("save_memory","auto-inside-project")).toBe("allow");expect(decidePermission("search_memory","auto-inside-project")).toBe("allow");expect(decidePermission("delegate_readonly_task","auto-inside-project")).toBe("allow");});
 it("rejects parent traversal",async()=>{const d=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-")); await expect(safePath(d,"../secret")).rejects.toThrow();});
 it("masks key-like secrets",()=>expect(maskSecrets("api_key=super-secret-value")).toContain("[REDACTED]"));
 it("persists checkpoints across store instances and restores modified and newly-created files",async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-durable-checkpoint-"));
  try{
   await fs.writeFile(path.join(root,"keep.txt"),"before","utf8");
   const store=new DurableCheckpoints(root);
   const created=await store.create(["keep.txt","new.txt"],"before risky edit");
   await fs.writeFile(path.join(root,"keep.txt"),"after","utf8");
   await fs.writeFile(path.join(root,"new.txt"),"created","utf8");
   const restartedStore=new DurableCheckpoints(root);
   expect((await restartedStore.list()).map(item=>item.id)).toContain(created.id);
   await restartedStore.restore(created.id);
   expect(await fs.readFile(path.join(root,"keep.txt"),"utf8")).toBe("before");
   await expect(fs.readFile(path.join(root,"new.txt"),"utf8")).rejects.toThrow();
  }finally{await fs.rm(root,{recursive:true,force:true});}

 it("previews checkpoint file changes before restore",async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-checkpoint-preview-"));
  try{
   await fs.writeFile(path.join(root,"existing.txt"),"before","utf8");
   const store=new DurableCheckpoints(root);
   const checkpoint=await store.create(["existing.txt","new.txt"],"review changes");
   await fs.writeFile(path.join(root,"existing.txt"),"after","utf8");
   await fs.writeFile(path.join(root,"new.txt"),"created","utf8");
   const preview=await store.preview(checkpoint.id);
   expect(preview.files).toEqual([
    {path:"existing.txt",status:"modified",before:"before",after:"after"},
    {path:"new.txt",status:"created",before:"",after:"created"}
   ]);
  }finally{await fs.rm(root,{recursive:true,force:true});}
 });

 });

});