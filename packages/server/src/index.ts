import Fastify, { type FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import Database from 'better-sqlite3';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AgentRuntime } from '@naaz/core';
import { createModelAdapter, ModelConfigSchema, parseFallbackModels } from '@naaz/models';
import { maskSecrets } from '@naaz/safety';

function openDatabase(filename:string){if(filename!==':memory:')mkdirSync(dirname(resolve(filename)),{recursive:true});const db=new Database(filename);db.pragma('journal_mode = WAL');db.exec(`CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,title TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,session_id TEXT NOT NULL,type TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(session_id) REFERENCES sessions(id));CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(id UNINDEXED,content,created_at UNINDEXED);`);return db;}
const ChatSchema=z.object({message:z.string().min(1).max(20000),sessionId:z.string().uuid().optional()});
const MemorySchema=z.object({content:z.string().min(1).max(10000)});
export async function buildServer(opts:{root?:string;databasePath?:string;modelConfig?:unknown}={}):Promise<FastifyInstance>{
 const app=Fastify({logger:true,bodyLimit:1024*1024});await app.register(websocket);const db=openDatabase(opts.databasePath??'.naaz/naaz.sqlite');const root=resolve(opts.root??process.cwd());
 const configuredApiKey=process.env.NAAZ_API_KEY?.trim();const cfg=ModelConfigSchema.parse(opts.modelConfig??{provider:process.env.NAAZ_PROVIDER??'openai-compatible',baseUrl:process.env.NAAZ_BASE_URL??'https://openrouter.ai/api/v1',model:process.env.NAAZ_MODEL?.trim()||'openai/gpt-4o-mini',fallbackModels:parseFallbackModels(process.env.NAAZ_FALLBACK_MODELS),...(configuredApiKey?{apiKey:configuredApiKey}:{})});const runtime=new AgentRuntime(createModelAdapter(cfg),{root,permissionMode:'auto-inside-project',maxSteps:8});
 runtime.on('event',event=>{db.prepare('INSERT INTO events(id,session_id,type,payload,created_at) VALUES(?,?,?,?,?)').run(event.id,event.sessionId,event.type,JSON.stringify(event.data),event.timestamp);});
 app.get('/health',async()=>({ok:true,name:'naaz-harness',version:'0.2.0'}));
 app.get('/api/sessions',async()=>db.prepare('SELECT id,title,created_at,updated_at FROM sessions ORDER BY updated_at DESC LIMIT 100').all());
 app.post('/api/memory',async(req,reply)=>{const parsed=MemorySchema.safeParse(req.body);if(!parsed.success)return reply.code(400).send({error:parsed.error.flatten()});const id=randomUUID();const createdAt=new Date().toISOString();db.prepare('INSERT INTO memory_fts(id,content,created_at) VALUES(?,?,?)').run(id,maskSecrets(parsed.data.content),createdAt);return {id,createdAt};});
 app.get('/api/memory',async(req,reply)=>{const query=(req.query as {q?:string}).q?.trim();if(!query)return reply.code(400).send({error:'A q search parameter is required.'});try{return db.prepare('SELECT id,content,created_at FROM memory_fts WHERE memory_fts MATCH ? ORDER BY rank LIMIT 20').all(query);}catch{return reply.code(400).send({error:'Invalid memory search query.'});}});
 app.get('/api/sessions/:id/events',async(req,reply)=>{const {id}=req.params as {id:string};return db.prepare('SELECT id,type,payload,created_at FROM events WHERE session_id=? ORDER BY created_at').all(id);});
 app.post('/api/chat',async(req,reply)=>{const parsed=ChatSchema.safeParse(req.body);if(!parsed.success)return reply.code(400).send({error:parsed.error.flatten()});const sessionId=parsed.data.sessionId??randomUUID();const now=new Date().toISOString();db.prepare('INSERT INTO sessions(id,title,created_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET updated_at=excluded.updated_at').run(sessionId,parsed.data.message.slice(0,100),now,now);try{if(cfg.provider==='openai-compatible'&&!cfg.apiKey)return reply.code(503).send({sessionId,error:'NAAZ_API_KEY is missing. Add your OpenRouter API key to the repository .env file, save it, and restart the Naaz server.'});const result=await runtime.run(parsed.data.message,{sessionId,approve:async()=>false});return {sessionId,status:result.status,messages:result.messages.filter(m=>m.role==='assistant').map(m=>maskSecrets(m.content))};}catch(error){req.log.error(error);const detail=maskSecrets(error instanceof Error?error.message:String(error));return reply.code(502).send({sessionId,error:`Agent run failed: ${detail}`});}});
 app.get('/ws', {websocket:true},(socket)=>{socket.send(JSON.stringify({type:'connected',at:new Date().toISOString()}));socket.on('message',async (raw:unknown)=>{try{const msg=JSON.parse(String(raw)) as {type?:string;message?:string};if(msg.type==='ping'){socket.send(JSON.stringify({type:'pong'}));return;}if(msg.type==='chat'&&msg.message){const result=await runtime.run(msg.message,{approve:async()=>false});socket.send(JSON.stringify({type:'result',sessionId:result.sessionId,messages:result.messages.filter(m=>m.role==='assistant').map(m=>m.content)}));}}catch{socket.send(JSON.stringify({type:'error',message:'Invalid request or agent failure.'}));}});});
 app.addHook('onClose',async()=>{db.close();});return app;
}
