import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import websocket from '@fastify/websocket';
import Database from 'better-sqlite3';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import https from 'node:https';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync, readdirSync, unlinkSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { AgentRuntime } from '@naaz/core';
import { createModelAdapter, ModelConfigSchema, parseFallbackModels } from '@naaz/models';
import { maskSecrets, DurableCheckpoints } from '@naaz/safety';
import { compactMemoryFact, extractDurableMemoryCandidates, isSemanticallyDuplicate, summariseMemoryFacts, MAX_AUTOMATIC_MEMORIES, MEMORY_COMPACTION_BATCH } from './memory-learning.js';
import { createTextEmbedding, rankEmbeddingMatches, type EmbeddingConfig } from './memory-embeddings.js';

const LOCAL_MODEL_CONTEXT_LENGTH = 16384;

export function isAllowedWebSocketOrigin(origin:string|undefined,configured=process.env.NAAZ_ALLOWED_ORIGINS??''):boolean {
  if(!origin)return true;
  const defaults=['http://localhost:5173','http://127.0.0.1:5173','http://localhost:4317','http://127.0.0.1:4317'];
  const allowed=new Set([...defaults,...configured.split(',').map(value=>value.trim()).filter(Boolean)]);
  return allowed.has(origin);
}

function openDatabase(filename: string) {
  if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.exec('CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,title TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,session_id TEXT NOT NULL,type TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(session_id) REFERENCES sessions(id));CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(id UNINDEXED,content,created_at UNINDEXED);CREATE TABLE IF NOT EXISTS lifecycle_hooks(id TEXT PRIMARY KEY,name TEXT NOT NULL,stage TEXT NOT NULL,url TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);CREATE TABLE IF NOT EXISTS memory_embeddings(id TEXT PRIMARY KEY,model TEXT NOT NULL,vector TEXT NOT NULL,updated_at TEXT NOT NULL);');
  return db;
}
const ChatSchema = z.object({ message: z.string().min(1).max(20000), sessionId: z.string().uuid().optional(), mode: z.enum(['chat','code']).default('chat') });
const MemorySchema = z.object({ content: z.string().min(1).max(10000) });
const SettingsSchema = z.object({ rules: z.string().max(30000).default(''), apiKey: z.string().max(1000).optional(), modelMode: z.enum(['cloud','local']).optional(), modelBaseUrl: z.string().url().optional(), modelName: z.string().min(1).max(300).optional(), modelRuntime: z.enum(['lm-studio','ollama']).optional() });
const LocalModelConnectSchema = z.object({ modelName: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{1,299}$/).default('qwen3-4b-instruct-2507-heretic-Q4_K_M'), modelPath: z.string().trim().max(2048).optional() });
const SkillSchema = z.object({ name: z.string().regex(/^[a-z0-9][a-z0-9-]{1,48}$/), content: z.string().min(20).max(20000) });
type StoredSettings = { rules: string; apiKey?: string; modelMode?: 'cloud'|'local'; modelBaseUrl?: string; modelName?: string; modelRuntime?: 'lm-studio'|'ollama' };

export async function buildServer(opts: { root?: string; databasePath?: string; modelConfig?: unknown; webRoot?: string } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: true, bodyLimit: 1024 * 1024 });
  app.setErrorHandler((error, request, reply) => {
    const details = error && typeof error === 'object'
      ? error as { statusCode?: unknown; message?: unknown }
      : {};
    const statusCode = typeof details.statusCode === 'number' && details.statusCode >= 400 && details.statusCode <= 599
      ? details.statusCode
      : 500;
    const message = typeof details.message === 'string' && details.message
      ? details.message
      : 'Internal server error.';
    let safeMessage = message;
    try { safeMessage = maskSecrets(message); } catch { /* Preserve a safe generic response if redaction itself fails. */ }
    const payload = JSON.stringify({ error: safeMessage, statusCode, requestId: request.id });
    try {
      request.log.error({ err: error, requestId: request.id, method: request.method, url: request.url }, 'Unhandled HTTP request error');
    } catch { /* Logging must never prevent an HTTP error response. */ }
    if (reply.sent) return reply;
    try {
      return reply.code(statusCode).header('content-type', 'application/json; charset=utf-8').header('x-naaz-request-id', request.id).send(payload);
    } catch (responseError) {
      try { request.log.error({ err: responseError, requestId: request.id }, 'Could not serialize HTTP error response'); } catch { /* no-op */ }
      if (!reply.raw.headersSent) {
        reply.raw.statusCode = statusCode;
        reply.raw.setHeader('content-type', 'application/json; charset=utf-8');
        reply.raw.end(payload);
      }
      return reply;
    }
  });
  const rateBuckets=new Map<string,{count:number;resetAt:number}>();
  const defaultRateLimit=Math.max(10,Math.min(1000,Number(process.env.NAAZ_RATE_LIMIT_PER_MINUTE)||120));
  app.addHook('onRequest',async(request,reply)=>{
    const remote=request.raw.socket.remoteAddress??'unknown';
    const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote);
    const serverToken=process.env.NAAZ_SERVER_TOKEN?.trim();
    const requireLocalAuth=process.env.NAAZ_REQUIRE_LOCAL_AUTH==='1';
    if(request.url==='/ws'&&!isAllowedWebSocketOrigin(request.headers.origin))return reply.code(403).send({error:'WebSocket origin is not allowed. Configure NAAZ_ALLOWED_ORIGINS for trusted dashboard origins.'});
    if((!loopback||requireLocalAuth)&&(!serverToken||request.headers.authorization!=='Bearer '+serverToken))return reply.code(403).send({error:'API access is disabled or the server token is invalid.'});
    const stateChanging=['POST','PUT','PATCH','DELETE'].includes(request.method);
    const allowedOrigin=Boolean(request.headers.origin&&isAllowedWebSocketOrigin(request.headers.origin));
    if(stateChanging&&request.headers.origin&&!allowedOrigin)return reply.code(403).send({error:'Request origin is not allowed. Configure NAAZ_ALLOWED_ORIGINS for trusted dashboard origins.'});
    if(stateChanging&&request.headers['sec-fetch-site']==='cross-site'&&!allowedOrigin)return reply.code(403).send({error:'Cross-site state-changing requests are blocked.'});
    if(!request.url.startsWith('/api/'))return;
    const now=Date.now();const key=remote+' '+request.method+' '+request.url.split('?')[0];
    let bucket=rateBuckets.get(key);
    if(!bucket||bucket.resetAt<=now){bucket={count:0,resetAt:now+60000};rateBuckets.set(key,bucket);}
    bucket.count++;
    const limit=request.url.startsWith('/api/chat')?Math.max(1,Math.min(60,Number(process.env.NAAZ_CHAT_RATE_LIMIT_PER_MINUTE)||12)):defaultRateLimit;
    reply.header('x-ratelimit-limit',String(limit)).header('x-ratelimit-remaining',String(Math.max(0,limit-bucket.count))).header('x-ratelimit-reset',String(Math.ceil(bucket.resetAt/1000)));
    if(bucket.count>limit){reply.header('retry-after',String(Math.max(1,Math.ceil((bucket.resetAt-now)/1000))));return reply.code(429).send({error:'Request rate limit exceeded. Retry after the reset window.'});}
    if(rateBuckets.size>5000){for(const [entry,value] of rateBuckets)if(value.resetAt<=now)rateBuckets.delete(entry);}
  });
  app.addHook('onError', async (request, _reply, error) => {
    try {
      request.log.error({ err: error, requestId: request.id, method: request.method, url: request.url }, 'HTTP request lifecycle error');
    } catch { /* Request diagnostics must not affect the response. */ }
  });
  await app.register(websocket);
  const root = resolve(opts.root ?? process.cwd());
  const checkpoints = new DurableCheckpoints(root);
  const db = openDatabase(opts.databasePath ?? '.naaz/naaz.sqlite');
  const embeddingConfig = ():EmbeddingConfig|undefined => {
    const baseUrl=process.env.NAAZ_EMBEDDING_BASE_URL?.trim();
    const model=process.env.NAAZ_EMBEDDING_MODEL?.trim();
    if(!baseUrl||!model)return undefined;
    return {baseUrl,model,...(process.env.NAAZ_EMBEDDING_API_KEY?.trim()?{apiKey:process.env.NAAZ_EMBEDDING_API_KEY.trim()}:{}),timeoutMs:20000};
  };
  const makeMemoryEmbedding = async (content:string):Promise<{model:string;vector:number[]}|undefined> => {
    const config=embeddingConfig();if(!config)return undefined;
    try{return {model:config.model,vector:await createTextEmbedding(content,config)};}
    catch(error){app.log.warn({err:error},'Memory embedding unavailable; lexical memory search remains active.');return undefined;}
  };
  const persistMemoryEmbedding = (id:string,embedding:{model:string;vector:number[]}|undefined) => {
    if(!embedding)return;
    try{db.prepare('INSERT OR REPLACE INTO memory_embeddings(id,model,vector,updated_at) VALUES(?,?,?,?)').run(id,embedding.model,JSON.stringify(embedding.vector),new Date().toISOString());}
    catch(error){app.log.warn({err:error},'Could not persist a memory embedding.');}
  };
  const hasEmbeddingDuplicate = async (embedding:{model:string;vector:number[]}|undefined):Promise<boolean> => {
    if(!embedding)return false;
    const rows=db.prepare('SELECT id,model,vector FROM memory_embeddings WHERE model=?').all(embedding.model) as Array<{id:string;model:string;vector:string}>;
    return rankEmbeddingMatches(embedding.vector,rows,1,0.86).length>0;
  };
  const recallMemories = async (query:string,limit=6):Promise<Array<{content:string}>> => {
    const embedding=await makeMemoryEmbedding(query);
    if(embedding){
      const rows=db.prepare('SELECT id,model,vector FROM memory_embeddings WHERE model=?').all(embedding.model) as Array<{id:string;model:string;vector:string}>;
      const matches=rankEmbeddingMatches(embedding.vector,rows,limit,0.48);
      if(matches.length){
        const byId=new Map(matches.map(item=>[item.id,item.score]));
        const records=db.prepare('SELECT id,content FROM memory_fts WHERE id IN ('+matches.map(()=>'?').join(',')+')').all(...matches.map(item=>item.id)) as Array<{id:string;content:string}>;
        return records.sort((a,b)=>(byId.get(b.id)??0)-(byId.get(a.id)??0)).map(item=>({content:item.content}));
      }
    }
      const memories=await recallMemories(parsed.data.message,6);
      const result=await activeRuntime.run(parsed.data.message,{sessionId,mode:parsed.data.mode,approve:async()=>false,...(memoryContext?{context:memoryContext}:{})});
      if(result.status==='completed')learnMemoryInBackground(parsed.data.message);
      send({type:'done',sessionId,status:result.status,messages:result.messages.filter(message=>message.role==='assistant').map(message=>maskSecrets(message.content))});
    }catch(error){send({type:'error',sessionId,error:'Chat request failed: '+maskSecrets(error instanceof Error?error.message:String(error))});}
    finally{activeRuntime.off('event',listener);if(!reply.raw.destroyed)reply.raw.end();}
    return reply;
  });
  app.post('/api/chat', async (req, reply) => {
    const parsed = ChatSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten(), statusCode: 400 });
    const sessionId = parsed.data.sessionId ?? randomUUID();
    try {
      const now = new Date().toISOString();
      db.prepare('INSERT INTO sessions(id,title,created_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET updated_at=excluded.updated_at')
        .run(sessionId, parsed.data.message.slice(0, 100), now, now);
      if (!effectiveApiKey() && settings.modelMode !== 'local' && (process.env.NAAZ_PROVIDER ?? 'openai-compatible') !== 'ollama') {
        return reply.code(503).send({ sessionId, error: 'API key is missing. Open Settings in Naaz and add your OpenRouter API key.', statusCode: 503 });
      }
      const memories = await recallMemories(parsed.data.message,6);
      const result = await runtime.run(parsed.data.message, { sessionId, mode: parsed.data.mode, approve: async () => false, ...(memoryContext ? {context:memoryContext} : {}) });
      if(result.status==='completed')learnMemoryInBackground(parsed.data.message);
      return { sessionId, status: result.status, messages: result.messages.filter(m => m.role === 'assistant').map(m => maskSecrets(m.content)) };
    } catch (error) {
      req.log.error({ err: error, sessionId }, 'Chat request failed');
      const detail = maskSecrets(error instanceof Error ? error.message : String(error));
      return reply.code(502).send({ sessionId, error: 'Chat request failed: ' + detail, statusCode: 502 });
    }
  });
  app.get('/ws', { websocket: true }, (socket, request) => {
    if(!isAllowedWebSocketOrigin(request.headers.origin)){socket.close(1008,'Origin not allowed');return;}
    socket.send(JSON.stringify({ type: 'connected', at: new Date().toISOString() }));
    let messageCount=0;let messageWindow=Date.now()+60000;
    socket.on('message', async (raw: unknown) => {
      try {
        const now=Date.now();if(now>=messageWindow){messageCount=0;messageWindow=now+60000;}messageCount++;if(messageCount>30){socket.send(JSON.stringify({type:'error',message:'WebSocket message rate limit exceeded.'}));return;}
        const msg = JSON.parse(String(raw)) as { type?: string; message?: string };
        if (msg.type === 'ping') { socket.send(JSON.stringify({ type: 'pong' })); return; }
        if (msg.type === 'chat' && typeof msg.message==='string' && msg.message.length>0 && msg.message.length<=20000) {
          const result = await runtime.run(msg.message, { approve: async () => false });
          socket.send(JSON.stringify({ type: 'result', sessionId: result.sessionId, messages: result.messages.filter(m => m.role === 'assistant').map(m => m.content) }));
        }
      } catch { socket.send(JSON.stringify({ type: 'error', message: 'Invalid request or agent failure.' })); }
    });
  });
  if(opts.webRoot&&existsSync(resolve(opts.webRoot,'index.html'))){
    await app.register(fastifyStatic,{root:resolve(opts.webRoot),prefix:'/',wildcard:false});
    app.setNotFoundHandler((request,reply)=>{
      if(request.method==='GET'&&!request.url.startsWith('/api/')&&request.url!=='/health'&&request.url!=='/ws')return reply.type('text/html').sendFile('index.html');
      return reply.code(404).send({error:'Route not found.'});
    });
  }
  app.addHook('onClose', async () => { await Promise.all([...mcpConnections.values()].map(connection=>connection.client.close().catch(()=>undefined)));mcpConnections.clear();await runtime.dispose();db.close(); });
  return app;
}
