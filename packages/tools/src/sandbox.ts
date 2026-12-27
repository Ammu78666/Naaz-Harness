import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { safePath, maskSecrets } from '@naaz/safety';
import { z } from 'zod';

const execFileAsync = promisify(execFile);
const MAX_OUTPUT = 20000;
export const SandboxCommandSchema = z.object({
  command: z.string().trim().min(1).max(120),
  args: z.array(z.string().max(2000)).max(80).default([]),
  cwd: z.string().max(500).default('.'),
  runtime: z.enum(['node', 'python']).default('node'),
  timeoutMs: z.number().int().min(1000).max(300000).default(120000),
  network: z.boolean().default(false)
}).strict();
export type SandboxCommand = z.infer<typeof SandboxCommandSchema>;
const IMAGES = { node: 'node:22-bookworm-slim', python: 'python:3.12-slim' } as const;
const EXECUTABLES: Record<SandboxCommand['runtime'], Set<string>> = {
  node: new Set(['node','npm','npx','corepack','pnpm','yarn','vite','tsc','eslint','prettier','electron-builder','electron-forge']),
  python: new Set(['python','python3','pip','pytest','ruff','uv','jupyter','mypy'])
};

export function buildSandboxDockerArgs(root: string, input: SandboxCommand, name: string): string[] {
  const parsed = SandboxCommandSchema.parse(input);
  if (root.includes(',')) throw new Error('Workspace paths containing commas cannot be mounted safely by Docker.');
  if (!/^[a-zA-Z0-9._-]+$/.test(parsed.command)) throw new Error('Command must be a bare executable name; paths and shell syntax are not allowed.');
  const executable = parsed.command;
  if (!EXECUTABLES[parsed.runtime].has(executable)) throw new Error('Command executable is not available in the selected sandbox runtime.');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,60}$/.test(name)) throw new Error('Invalid sandbox container name.');
  const args = [
    'run','--rm','--name',name,
    '--memory','2g','--memory-swap','2g','--cpus','2','--pids-limit','256',
    '--read-only','--security-opt','no-new-privileges','--cap-drop','ALL',
    '--tmpfs','/tmp:rw,nosuid,nodev,size=256m',
    '--mount',`type=bind,source=${root},target=/workspace`,
    '--workdir',`/workspace/${parsed.cwd === '.' ? '' : parsed.cwd}`,
    '--user','1000:1000',
    '--env','CI=1','--env','HOME=/tmp','--env','PYTHONPATH=/workspace/.naaz/python-packages',
    '--network',parsed.network?'bridge':'none',
    IMAGES[parsed.runtime],parsed.command,...parsed.args
  ];
  return args;
}

export class DockerSandbox {
  constructor(readonly root: string) {}

  async run(input: SandboxCommand): Promise<{exitCode:number;stdout:string;stderr:string;runtime:string;network:boolean;containerized:true}> {
    const parsed = SandboxCommandSchema.parse(input);
    const workspace = await fs.realpath(this.root);
    const cwd = await safePath(workspace, parsed.cwd);
    const relativeCwd = path.relative(workspace, cwd);
    const normalized = {...parsed,cwd:relativeCwd || '.'};
    const name = 'naaz-' + process.pid + '-' + Math.random().toString(36).slice(2,10);
    const dockerArgs = buildSandboxDockerArgs(workspace, normalized, name);
    try {
      const result = await execFileAsync(process.env.NAAZ_DOCKER_PATH?.trim() || 'docker', dockerArgs, {
        cwd: workspace, timeout: parsed.timeoutMs + 15000, maxBuffer: 2 * 1024 * 1024,
        windowsHide: true, env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT }
      });
      return {exitCode:0,stdout:maskSecrets(result.stdout).slice(0,MAX_OUTPUT),stderr:maskSecrets(result.stderr).slice(0,MAX_OUTPUT),runtime:parsed.runtime,network:parsed.network,containerized:true};
    } catch (error) {
      const failure = error as Error & {code?:number|string;stdout?:string;stderr?:string;killed?:boolean};
      const detail = (failure.stderr || failure.message || 'Docker execution failed.').toString();
      if (/docker.*not found|enoent/i.test(detail)) throw new Error('Docker is required for isolated project execution. Install and start Docker Desktop, then retry.');
      if (failure.killed || /timed out/i.test(detail)) throw new Error('Sandbox command timed out after '+Math.round(parsed.timeoutMs/1000)+' seconds.');
      return {exitCode:typeof failure.code==='number'?failure.code:1,stdout:maskSecrets(String(failure.stdout??'')).slice(0,MAX_OUTPUT),stderr:maskSecrets(detail).slice(0,MAX_OUTPUT),runtime:parsed.runtime,network:parsed.network,containerized:true};
    }
  }

  async installDependencies(input:{manager:'npm'|'pnpm'|'yarn'|'pip';runtime?:'node'|'python';cwd?:string;timeoutMs?:number}) {
    const runtime = input.runtime ?? (input.manager === 'pip' ? 'python' : 'node');
    if ((input.manager === 'pip') !== (runtime === 'python')) throw new Error('pip requires the Python runtime; npm, pnpm and yarn require Node.');
    const command = input.manager === 'pip' ? 'pip' : input.manager === 'npm' ? 'npm' : 'corepack';
    const args = input.manager === 'npm' ? ['install','--no-audit','--no-fund','--ignore-scripts'] :
      input.manager === 'pnpm' ? ['pnpm','install','--no-frozen-lockfile','--ignore-scripts'] :
      input.manager === 'yarn' ? ['yarn','install','--ignore-scripts'] : ['install','--disable-pip-version-check','--only-binary=:all:','--target','.naaz/python-packages','-r','requirements.txt'];
    return this.run({command,args,cwd:input.cwd??'.',runtime,network:true,timeoutMs:input.timeoutMs??300000});
  }
}
