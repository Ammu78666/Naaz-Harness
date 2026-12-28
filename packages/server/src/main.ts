import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildServer } from './index.js';

// Resolve configuration from the repository root, not pnpm's package cwd.
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
dotenv.config({ path: resolve(repositoryRoot, '.env') });

const projectRoot = resolve(repositoryRoot, process.env.NAAZ_PROJECT_ROOT ?? '.');
const configuredDatabase = process.env.NAAZ_DATABASE ?? '.naaz/naaz.sqlite';
const databasePath = configuredDatabase === ':memory:'
  ? configuredDatabase
  : resolve(repositoryRoot, configuredDatabase);

const webRoot = process.env.NAAZ_WEB_ROOT ? resolve(repositoryRoot, process.env.NAAZ_WEB_ROOT) : undefined;
const app = await buildServer({ root: projectRoot, databasePath, ...(webRoot ? { webRoot } : {}) });
const port = Number(process.env.PORT ?? 4317);
const host = process.env.HOST ?? '127.0.0.1';
await app.listen({ port, host });
