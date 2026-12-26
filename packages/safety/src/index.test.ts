import { describe,it,expect } from "vitest";
import { decidePermission,safePath,maskSecrets } from "./index.js";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
describe("safety",()=>{
 it("deny always wins",()=>expect(decidePermission("write_file","auto-inside-project",{write_file:"deny"})).toBe("deny"));
 it("read-only blocks writes",()=>expect(decidePermission("write_file","read-only")).toBe("deny"));
 it("keeps CLI auto-read mode read-only",()=>{expect(decidePermission("read_file","auto-read")).toBe("allow");expect(decidePermission("write_file","auto-read")).toBe("ask");expect(decidePermission("run_command","auto-read")).toBe("ask");});
 it("allows project-scoped coding and validation tools in auto mode",()=>{expect(decidePermission("write_file","auto-inside-project")).toBe("allow");expect(decidePermission("edit_file","auto-inside-project")).toBe("allow");expect(decidePermission("run_command","auto-inside-project")).toBe("allow");expect(decidePermission("unknown_tool","auto-inside-project")).toBe("ask");});
 it("rejects parent traversal",async()=>{const d=await fs.mkdtemp(path.join(os.tmpdir(),"naaz-")); await expect(safePath(d,"../secret")).rejects.toThrow();});
 it("masks key-like secrets",()=>expect(maskSecrets("api_key=super-secret-value")).toContain("[REDACTED]"));
});