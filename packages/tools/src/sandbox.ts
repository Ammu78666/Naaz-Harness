import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { safePath, maskSecrets } from '@naaz/safety';
import { z } from 'zod';

const execFileAsync = promisify(execFile);
const MAX_OUTPUT = 20000;
function dockerEnvironment():NodeJS.ProcessEnv { const env:NodeJS.ProcessEnv={};if(process.env.PATH)env.PATH=process.env.PATH;if(process.env.SYSTEMROOT)env.SYSTEMROOT=process.env.SYSTEMROOT;return env; }
export const SandboxCommandSchema = z.object({
  command: z.string().trim().min(1).max(120),
  args: z.array(z.string().max(2000)).max(80).default([]),
  cwd: z.string().max(500).default('.'),
  runtime: z.enum(['node', 'python']).default('node'),
  timeoutMs: z.number().int().min(1000).max(300000).default(120000),
  network: z.boolean().default(false),
  gpu: z.boolean().default(false)
}).strict();
export type SandboxCommand = z.input<typeof SandboxCommandSchema>;
const IMAGES = { node: 'node:22-bookworm-slim', python: 'python:3.12-slim' } as const;
const EXECUTABLES: Record<'node'|'python', Set<string>> = {
  node: new Set(['node','npm','npx','corepack','pnpm','yarn','vite','next','webpack-dev-server','tsc','eslint','prettier','electron','electron-builder','electron-forge']),
  python: new Set(['python','python3','pip','pytest','ruff','uv','jupyter','jupyter-lab','mypy','streamlit','uvicorn','flask','gunicorn','gradio'])
};

export function buildSandboxDockerArgs(root: string, input: SandboxCommand, name: string): string[] {
  const parsed = SandboxCommandSchema.parse(input);
  if (root.includes(',')) throw new Error('Workspace paths containing commas cannot be mounted safely by Docker.');
  if (parsed.gpu && parsed.runtime !== 'python') throw new Error('GPU passthrough is supported only for Python ML workflows.');
  if (!/^[a-zA-Z0-9._-]+$/.test(parsed.command)) throw new Error('Command must be a bare executable name; paths and shell syntax are not allowed.');
  const executable = parsed.command;
  if (!EXECUTABLES[parsed.runtime].has(executable)) throw new Error('Command executable is not available in the selected sandbox runtime.');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,60}$/.test(name)) throw new Error('Invalid sandbox container name.');
  const args = [
    'run','--rm','--name',name,
    ...(parsed.gpu ? ['--gpus','all'] : []),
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

export function buildPreviewDockerArgs(root:string,input:SandboxCommand & {port:number},container:string,network:string):string[]{
  const {port,...commandInput}=input;
  const parsed=SandboxCommandSchema.parse(commandInput);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Preview port must be between 1 and 65535.');
  if(parsed.network)throw new Error('Preview containers use a private internal network; outbound networking is disabled.');
  if(parsed.gpu)throw new Error('GPU passthrough is available for project commands, not preview containers.');
  if(root.includes(','))throw new Error('Workspace paths containing commas cannot be mounted safely by Docker.');
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,60}$/.test(container)||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,60}$/.test(network))throw new Error('Invalid preview container or network name.');
  const executable=parsed.command;
  if(!/^[a-zA-Z0-9._-]+$/.test(executable)||!EXECUTABLES[parsed.runtime].has(executable))throw new Error('Command executable is not available in the selected sandbox runtime.');
  const relativeCwd=parsed.cwd==='.'?'':parsed.cwd;
  return ['run','--detach','--name',container,'--label','com.naaz.preview=true','--label','com.naaz.workspace='+createHash('sha256').update(root).digest('hex').slice(0,24),
    '--memory','2g','--memory-swap','2g','--cpus','2','--pids-limit','256',
    '--read-only','--security-opt','no-new-privileges','--cap-drop','ALL',
    '--tmpfs','/tmp:rw,nosuid,nodev,size=256m',
    '--mount','type=bind,source='+root+',target=/workspace',
    '--workdir','/workspace/'+relativeCwd,
    '--user','1000:1000','--env','CI=1','--env','HOME=/tmp','--network',network,
    '--publish','127.0.0.1::'+port,IMAGES[parsed.runtime],parsed.command,...parsed.args];
}
export class DockerSandbox {
  private readonly previews = new Map<string,{container:string;network:string;port:number;url:string}>();
  constructor(readonly root: string) {}

  private workspaceLabel(): string {
    return createHash('sha256').update(path.resolve(this.root)).digest('hex').slice(0,24);
  }

  private async recoverStalePreviews(workspace: string): Promise<void> {
    const docker = process.env.NAAZ_DOCKER_PATH?.trim() || 'docker';
    const label = 'com.naaz.workspace=' + this.workspaceLabel();
    const options = { cwd: workspace, timeout: 20000, maxBuffer: 512 * 1024, windowsHide: true, env: dockerEnvironment() };
    try {
      const containers = await execFileAsync(docker, ['ps', '-aq', '--filter', 'label=com.naaz.preview=true', '--filter', 'label=' + label], options);
      const ids = containers.stdout.split(String.fromCharCode(10)).map(value => value.trim()).filter(Boolean);
      if (ids.length) await execFileAsync(docker, ['rm', '--force', ...ids], options);
    } catch (error) {
      const failure = error as Error & { code?: string };
      if (failure.code === 'ENOENT') throw new Error('Docker is required for isolated live previews. Install and start Docker Desktop, then retry.');
      throw error;
    }
    try {
      const networks = await execFileAsync(docker, ['network', 'ls', '-q', '--filter', 'label=com.naaz.preview=true', '--filter', 'label=' + label], options);
      const ids = networks.stdout.split(String.fromCharCode(10)).map(value => value.trim()).filter(Boolean);
      for (const id of ids) await execFileAsync(docker, ['network', 'rm', id], options).catch(() => undefined);
    } catch { /* A missing network is harmless after container cleanup. */ }
  }

  listPreviews(): Array<{ previewId: string; url: string; status: 'running' }> {
    return [...this.previews.entries()].map(([previewId, preview]) => ({ previewId, url: preview.url, status: 'running' }));
  }

  async run(input: SandboxCommand): Promise<{exitCode:number;stdout:string;stderr:string;runtime:string;network:boolean;containerized:true}> {
    const parsed = SandboxCommandSchema.parse(input);
    if(parsed.gpu&&process.env.NAAZ_ENABLE_GPU!=='1')throw new Error('GPU passthrough is disabled. Set NAAZ_ENABLE_GPU=1 after configuring Docker GPU support and host drivers.');
    const workspace = await fs.realpath(this.root);
    const cwd = await safePath(workspace, parsed.cwd);
    const relativeCwd = path.relative(workspace, cwd);
    const normalized = {...parsed,cwd:relativeCwd || '.'};
    const name = 'naaz-' + process.pid + '-' + Math.random().toString(36).slice(2,10);
    const dockerArgs = buildSandboxDockerArgs(workspace, normalized, name);
    try {
      const result = await execFileAsync(process.env.NAAZ_DOCKER_PATH?.trim() || 'docker', dockerArgs, {
        cwd: workspace, timeout: parsed.timeoutMs + 15000, maxBuffer: 2 * 1024 * 1024,
        windowsHide: true, env: dockerEnvironment()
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

  async startPreview(input:SandboxCommand & {port:number}):Promise<{previewId:string;url:string;status:'ready'|'starting';containerized:true}> {
    const {port,...commandInput}=input;
    const parsed=SandboxCommandSchema.parse(commandInput);
    if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Preview port must be between 1 and 65535.');
    if(parsed.network)throw new Error('Preview containers use a private internal network; outbound networking is disabled.');
    const workspace=await fs.realpath(this.root);
    const cwd=await safePath(workspace,parsed.cwd);
    const relativeCwd=path.relative(workspace,cwd)||'.';
    if(workspace.includes(','))throw new Error('Workspace paths containing commas cannot be mounted safely by Docker.');
    const previewId='pv-'+Math.random().toString(36).slice(2,10);
    const container='naaz-'+previewId;
    const network='naaz-net-'+previewId;
    const docker=process.env.NAAZ_DOCKER_PATH?.trim()||'docker';
    const run=async(args:string[],timeoutMs=30000)=>execFileAsync(docker,args,{cwd:workspace,timeout:timeoutMs,maxBuffer:1024*1024,windowsHide:true,env:dockerEnvironment()});
    try{
      await run(['network','create','--internal','--label','com.naaz.preview=true','--label','com.naaz.workspace='+this.workspaceLabel(),network]);
      const dockerArgs=buildPreviewDockerArgs(workspace,{...parsed,port},container,network);
      await run(dockerArgs,30000);
      const published=await run(['port',container,String(port)+'/tcp']);
      const match=published.stdout.match(/127\.0\.0\.1:(\d+)/);
      if(!match)throw new Error('Docker did not publish the preview port on loopback.');
      const hostPort=Number(match[1]);
      const url='http://127.0.0.1:'+hostPort;
      let ready=false;
      const deadline=Date.now()+Math.min(parsed.timeoutMs,20000);
      while(Date.now()<deadline){
        try{await fetch(url,{signal:AbortSignal.timeout(1000)});ready=true;break;}catch{await new Promise(resolve=>setTimeout(resolve,250));}
      }
      this.previews.set(previewId,{container,network,port:hostPort,url});
      return {previewId,url,status:ready?'ready':'starting',containerized:true};
    }catch(error){
      try{await run(['rm','--force',container]);}catch{/* Container may not have been created. */}
      try{await run(['network','rm',network]);}catch{/* Network may not have been created. */}
      const message=error instanceof Error?error.message:String(error);
      if(/docker.*not found|enoent/i.test(message))throw new Error('Docker is required for isolated live previews. Install and start Docker Desktop, then retry.');
      throw new Error(maskSecrets(message).slice(0,2000));
    }
  }

  async stopPreview(previewId:string):Promise<{stopped:boolean;previewId:string}> {
    const preview=this.previews.get(previewId);
    if(!preview)throw new Error('Preview session not found in this runtime.');
    const docker=process.env.NAAZ_DOCKER_PATH?.trim()||'docker';
    try{await execFileAsync(docker,['rm','--force',preview.container],{timeout:15000,maxBuffer:256*1024,windowsHide:true});}
    finally{
      try{await execFileAsync(docker,['network','rm',preview.network],{timeout:10000,maxBuffer:256*1024,windowsHide:true});}catch{/* Docker removes unused networks asynchronously. */}
      this.previews.delete(previewId);
    }
    return {stopped:true,previewId};
  }

  async stopAllPreviews():Promise<void>{
    for(const id of [...this.previews.keys()]){try{await this.stopPreview(id);}catch{/* Best-effort cleanup during runtime disposal. */}}
  }
  async installDependencies(input:{manager:'npm'|'pnpm'|'yarn'|'pip';runtime?:'node'|'python';cwd?:string;timeoutMs?:number}) {
    const runtime = input.runtime ?? (input.manager === 'pip' ? 'python' : 'node');
    if ((input.manager === 'pip') !== (runtime === 'python')) throw new Error('pip requires the Python runtime; npm, pnpm and yarn require Node.');
    const command = input.manager === 'pip' ? 'pip' : input.manager === 'npm' ? 'npm' : 'corepack';
    const args = input.manager === 'npm' ? ['install','--no-audit','--no-fund','--ignore-scripts'] :
      input.manager === 'pnpm' ? ['pnpm','install','--no-frozen-lockfile','--ignore-scripts'] :
      input.manager === 'yarn' ? ['yarn','install','--ignore-scripts'] : ['install','--disable-pip-version-check','--only-binary=:all:','--target','.naaz/python-packages','-r','requirements.txt'];
    return this.run({command,args,cwd:input.cwd??'.',runtime,network:true,gpu:false,timeoutMs:input.timeoutMs??300000});
  }
}
