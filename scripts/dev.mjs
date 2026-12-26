import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const spawnOptions = { stdio: 'inherit', shell: process.platform === 'win32' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(pnpm, args, spawnOptions);
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(`pnpm ${args.join(' ')} exited with code ${code ?? 'unknown'}.`)));
  });
}

console.log('[Naaz] Building the server and its workspace dependencies...');
await run(['--filter', '@naaz/server...', 'build']);

const instanceId = randomUUID();
const server = spawn(pnpm, ['--filter', '@naaz/server', 'dev'], {
  ...spawnOptions,
  env: { ...process.env, NAAZ_DEV_INSTANCE_ID: instanceId }
});
let serverExit;
let web;
let shuttingDown = false;
server.once('error', error => { serverExit = 1; console.error('[Naaz] Could not start API server:', error.message); });
server.once('exit', code => {
  serverExit = code ?? 1;
  if (web && !shuttingDown) {
    console.error(`[Naaz] API server exited (code ${serverExit}); stopping the web app.`);
    web.kill();
  }
});

console.log('[Naaz] Waiting for this API server to become healthy on 127.0.0.1:4317...');
const deadline = Date.now() + 45000;
let ready = false;
while (Date.now() < deadline) {
  if (serverExit !== undefined) {
    throw new Error('The API server exited before becoming ready. Check the server error printed above. A process already using port 4317 may be an old Naaz server.');
  }
  try {
    const response = await fetch('http://127.0.0.1:4317/health', { signal: AbortSignal.timeout(1000) });
    if (response.ok) {
      const health = await response.json();
      if (health.ok === true && health.instanceId === instanceId) {
        ready = true;
        break;
      }
    }
  } catch { /* Keep waiting while the API process starts. */ }
  await sleep(250);
}
if (!ready) {
  server.kill();
  throw new Error('The API server did not become healthy within 45 seconds. The web app was not started, so requests cannot be sent to a missing or stale backend.');
}

console.log('[Naaz] API is healthy. Starting the web dashboard...');
web = spawn(pnpm, ['--filter', '@naaz/web', 'dev'], spawnOptions);
const shutdown = () => {
  if (shuttingDown) return;
  shuttingDown = true;
  web?.kill();
  server.kill();
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
await new Promise(resolve => web.once('exit', resolve));
shutdown();
