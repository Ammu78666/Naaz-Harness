import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, PanelLeft, Plus, Send, ShieldCheck, TerminalSquare, ChevronRight, Activity, FolderOpen, RefreshCw, Settings, KeyRound, Save, Upload, Cpu, Power, BookOpen, Search, Trash2, Pencil, X, Code2, Users, Youtube, Sparkles, Copy, ArrowLeft, Clapperboard } from 'lucide-react';

type Message = { role: 'user' | 'assistant'; content: string };
type UpdateStatus = {state:'checking'|'available'|'not-available'|'downloading'|'downloaded'|'error';message:string;version?:string};
declare global { interface Window { naazUpdater?: {checkForUpdates:()=>Promise<void>;getVersion?:()=>Promise<string>;installUpdate:()=>void;onStatus:(callback:(status:UpdateStatus)=>void)=>()=>void} } }
type Page = 'chat' | 'agents' | 'agentChat' | 'updates' | 'tools' | 'preview' | 'runs' | 'settings' | 'skills' | 'plugins' | 'memory' | 'hooks' | 'observability';
type LifecycleHook = {id:string;name:string;stage:string;url:string;enabled:number|boolean;created_at:string;updated_at:string};
type ObservabilityData = {since:string;generatedAt:string;metrics:{runs:number;failedRuns:number;modelRequests:number;toolCalls:number;failedTools:number;inputTokens:number;outputTokens:number;totalTokens:number;averageModelDurationMs:number|null;averageToolDurationMs:number|null;runFailureRate:number|null;toolFailureRate:number|null;estimatedCostUsd:number|null;pricingConfigured:boolean};daily:Array<{date:string;runs:number;failures:number;modelRequests:number;toolCalls:number;inputTokens:number;outputTokens:number}>};
type Session = { id: string; title: string; created_at: string; updated_at: string };
type PreviewSession = { previewId:string; url:string; status:'running' };
type RunEvent = { id: string; type: string; payload: string; created_at: string };
type Skill = {name:string;content:string;locked:boolean};
type Agent = {id:string;name:string;description:string;instructions:string;mode:'chat'|'code';icon:string;builtin:number;created_at:string;updated_at:string};
type AgentSession = {id:string;title:string;created_at:string;updated_at:string};
type AgentMessage = {role:'user'|'assistant';content:string};
type AgentDraft = {name:string;description:string;instructions:string;mode:'chat'|'code';icon:string};
type MemoryRecord = {id:string;content:string;created_at:string};
type Checkpoint={id:string;createdAt:string;label:string;files:string[]};
type CheckpointPreview={id:string;createdAt:string;label:string;files:Array<{path:string;status:'unchanged'|'modified'|'created'|'deleted';before:string;after:string}>};
type PluginConfig = {enabled:boolean;transport:'stdio'|'http';command:string;args:string[];url:string;env:Record<string,string>};
type Plugin = {id:string;name:string;category:string;description:string;transport:'stdio'|'http';command:string;args:string[];url?:string;requiredEnv:string[];configured:boolean;status:string;configuredEnvKeys:string[];connected:boolean;connectedTools:number;config:PluginConfig};

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.text();
  if (!body.trim()) {
    const requestId = response.headers.get('x-naaz-request-id');
    throw new Error(`Naaz API returned an empty response (HTTP ${response.status} ${response.statusText})${requestId ? ` · request ${requestId}` : ''}.`);
  }
  let data: T;
  try {
    data = JSON.parse(body) as T;
  } catch {
    const preview = body.replace(/\\s+/g, ' ').slice(0, 180);
    throw new Error(`Naaz API returned non-JSON data (HTTP ${response.status}): ${preview}`);
  }
  if (!response.ok) {
    const error = data && typeof data === 'object' && 'error' in data ? String((data as {error:unknown}).error) : `Request failed (HTTP ${response.status})`;
    throw new Error(error);
  }
  return data;
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [agents,setAgents]=useState<Agent[]>([]); const [agentsLoading,setAgentsLoading]=useState(false); const [agentsStatus,setAgentsStatus]=useState('');
  const [selectedAgent,setSelectedAgent]=useState<Agent>(); const [agentSessions,setAgentSessions]=useState<AgentSession[]>([]); const [agentSessionId,setAgentSessionId]=useState<string>();
  const [agentMessages,setAgentMessages]=useState<AgentMessage[]>([]); const [agentValue,setAgentValue]=useState(''); const [agentBusy,setAgentBusy]=useState(false);
  const [agentEditorOpen,setAgentEditorOpen]=useState(false); const [agentEditingId,setAgentEditingId]=useState<string>();
  const [agentDraft,setAgentDraft]=useState<AgentDraft>({name:'',description:'',instructions:'',mode:'code',icon:'bot'});
  const [agentResolution,setAgentResolution]=useState<'720p'|'1080p'|'2K'>('720p');
  const [value, setValue] = useState('');
  const [mode, setMode] = useState<'chat'|'code'>('chat');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Connecting');
  const [appVersion,setAppVersion]=useState('Web / development build');
  const [session, setSession] = useState<string>();
  const [page, setPage] = useState<Page>('chat');
  const [collapsed, setCollapsed] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>();
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [previews,setPreviews]=useState<PreviewSession[]>([]); const [selectedPreview,setSelectedPreview]=useState<string>(''); const [previewStatus,setPreviewStatus]=useState('');
  const [panelError, setPanelError] = useState('');
  const [observability,setObservability]=useState<ObservabilityData>(); const [observabilityError,setObservabilityError]=useState('');
  const [lifecycleHooks,setLifecycleHooks]=useState<LifecycleHook[]>([]); const [hookName,setHookName]=useState(''); const [hookStage,setHookStage]=useState('afterRun'); const [hookUrl,setHookUrl]=useState(''); const [hookStatus,setHookStatus]=useState('');
  const [memoryRecords,setMemoryRecords]=useState<MemoryRecord[]>([]); const [memoryQuery,setMemoryQuery]=useState(''); const [memoryDraft,setMemoryDraft]=useState(''); const [editingMemory,setEditingMemory]=useState<string>(); const [memoryStatus,setMemoryStatus]=useState(''); const [memoryLoading,setMemoryLoading]=useState(false);
  const [checkpoints,setCheckpoints]=useState<Checkpoint[]>([]); const [checkpointPreviews,setCheckpointPreviews]=useState<Record<string,CheckpointPreview>>({}); const [checkpointFiles,setCheckpointFiles]=useState(''); const [checkpointLabel,setCheckpointLabel]=useState(''); const [checkpointStatus,setCheckpointStatus]=useState(''); const [checkpointLoading,setCheckpointLoading]=useState(false);
  const [rules, setRules] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [modelMode,setModelMode]=useState<'cloud'|'local'>('cloud'); const [localModelName,setLocalModelName]=useState('qwen3:1.7b'); const [localModelPath,setLocalModelPath]=useState(''); const [localModelStatus,setLocalModelStatus]=useState(''); const [connectingLocalModel,setConnectingLocalModel]=useState(false);
  const [settingsStatus, setSettingsStatus] = useState('');
  const [updateStatus,setUpdateStatus]=useState<UpdateStatus>({state:'not-available',message:'Update check has not been run.'});
  const [checkingUpdates,setCheckingUpdates]=useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [skills,setSkills]=useState<Skill[]>([]); const [skillsLoading,setSkillsLoading]=useState(false); const [skillName,setSkillName]=useState(''); const [skillContent,setSkillContent]=useState(''); const [skillStatus,setSkillStatus]=useState(''); const [plugins,setPlugins]=useState<Plugin[]>([]);
  const [pluginDrafts,setPluginDrafts]=useState<Record<string,PluginConfig>>({});
  const [pluginStatus,setPluginStatus]=useState<Record<string,string>>({});
  const [showAddMcp,setShowAddMcp]=useState(false); const [customMcpName,setCustomMcpName]=useState(''); const [customMcpId,setCustomMcpId]=useState(''); const [customMcpTransport,setCustomMcpTransport]=useState<'stdio'|'http'>('stdio'); const [customMcpCommand,setCustomMcpCommand]=useState('npx'); const [customMcpArgs,setCustomMcpArgs]=useState(''); const [customMcpUrl,setCustomMcpUrl]=useState(''); const [customMcpDescription,setCustomMcpDescription]=useState(''); const [customMcpEnvKeys,setCustomMcpEnvKeys]=useState(''); const [customMcpStatus,setCustomMcpStatus]=useState('');

  async function checkHealth() {
    try {
      await readJson<{ ok: boolean }>(await fetch('/health'));
      setStatus('Connected');
    } catch {
      setStatus('Server offline');
    }
  }

  async function loadSettings() {
    try { const data = await readJson<{rules:string;hasApiKey:boolean;modelMode?:'cloud'|'local';modelName?:string}>(await fetch('/api/settings')); setRules(data.rules); setHasApiKey(data.hasApiKey); setModelMode(data.modelMode??'cloud'); if(data.modelName)setLocalModelName(data.modelName); }
    catch { setSettingsStatus('Could not load settings.'); }
  }

  async function connectLocalModel(){setConnectingLocalModel(true);setLocalModelStatus('Starting local runtime and loading model…');try{const r=await fetch('/api/local-model/connect',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({modelName:localModelName.trim(),...(localModelPath.trim()?{modelPath:localModelPath.trim()}:{})})});const d=await readJson<{error?:string;modelName?:string;modelRuntime?:string}>(r);if(!r.ok)throw new Error(d.error??'Could not connect local model.');setModelMode('local');setLocalModelName(d.modelName??localModelName);setLocalModelStatus('Connected to '+(d.modelRuntime==='lm-studio'?'LM Studio':'Ollama')+'. The local runtime and model are running in the background; no separate terminal is needed. New Naaz chats will use this model.');await loadSettings();}catch(e){setLocalModelStatus(e instanceof Error?e.message:'Could not connect local model.');}finally{setConnectingLocalModel(false);}}
  async function checkForDesktopUpdates(){if(!window.naazUpdater){setUpdateStatus({state:'error',message:'In-app updates are available only in the installed desktop application.'});return;}setCheckingUpdates(true);setUpdateStatus({state:'checking',message:'Checking the official GitHub release channel…'});try{await window.naazUpdater.checkForUpdates();}catch(e){setCheckingUpdates(false);setUpdateStatus({state:'error',message:e instanceof Error?e.message:'Update check failed.'});}}

  async function saveSettings() {
    setSavingSettings(true); setSettingsStatus('');
    try {
      const response = await fetch('/api/settings', { method:'PUT', headers:{'content-type':'application/json'}, body:JSON.stringify({rules,modelMode, ...(apiKey.trim() ? {apiKey:apiKey.trim()} : {})}) });
      const data = await readJson<{error?:string;hasApiKey?:boolean}>(response);
      if (!response.ok) throw new Error(data.error ?? 'Could not save settings.');
      setHasApiKey(Boolean(data.hasApiKey)); setApiKey(''); setSettingsStatus('Settings saved. New agent runs will follow these rules.');
    } catch(error) { setSettingsStatus(error instanceof Error ? error.message : 'Could not save settings.'); }
    finally { setSavingSettings(false); }
  }

  async function loadSkills(){setSkillsLoading(true);try{setSkills(await readJson<Skill[]>(await fetch('/api/skills')));setSkillStatus('');}catch(e){setSkillStatus(e instanceof Error?e.message:'Could not load skills.');}finally{setSkillsLoading(false);}}
  async function saveSkill(){const name=skillName.trim().toLowerCase().replace(/[^a-z0-9-]/g,'-');try{const r=await fetch('/api/skills/'+encodeURIComponent(name),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({content:skillContent})});const d=await readJson<{error?:string}>(r);if(!r.ok)throw new Error(d.error??'Could not install skill.');setSkillName('');setSkillContent('');setSkillStatus('Skill installed.');await loadSkills();}catch(e){setSkillStatus(e instanceof Error?e.message:'Could not install skill.');}}
  async function uploadSkill(file?:File){if(!file)return;setSkillStatus('');try{if(!file.name.toLowerCase().endsWith('.md'))throw new Error('Upload a Markdown .md skill file.');if(file.size>20000)throw new Error('Skill files must be 20 KB or smaller.');const content=await file.text();if(content.trim().length<20)throw new Error('The skill file must contain at least 20 characters.');const name=file.name.replace(/\.md$/i,'').toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/^-+|-+$/g,'').slice(0,49);if(!/^[a-z0-9][a-z0-9-]{1,48}$/.test(name))throw new Error('The filename must produce a skill name with 2–49 letters, numbers or hyphens.');const r=await fetch('/api/skills/'+encodeURIComponent(name),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({content})});const d=await readJson<{error?:string}>(r);if(!r.ok)throw new Error(d.error??'Could not upload skill.');setSkillStatus('Uploaded and installed '+name+'.');await loadSkills();}catch(e){setSkillStatus(e instanceof Error?e.message:'Could not upload skill.');}}
  async function deleteSkill(name:string){const r=await fetch('/api/skills/'+encodeURIComponent(name),{method:'DELETE'});if(r.ok)await loadSkills();}
  async function loadCheckpoints(){setCheckpointLoading(true);try{setCheckpoints(await readJson<Checkpoint[]>(await fetch('/api/checkpoints')));}catch(e){setCheckpointStatus(e instanceof Error?e.message:'Could not load checkpoints.');}finally{setCheckpointLoading(false);}}
  async function createCheckpoint(){const files=checkpointFiles.split(/[\\n,;]/).map(value=>value.trim()).filter(Boolean);if(!files.length)return;setCheckpointLoading(true);setCheckpointStatus('');try{await readJson<Checkpoint>(await fetch('/api/checkpoints',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({files,label:checkpointLabel||'Workspace checkpoint'})}));setCheckpointFiles('');setCheckpointLabel('');setCheckpointStatus('Checkpoint saved to local disk.');await loadCheckpoints();}catch(e){setCheckpointStatus(e instanceof Error?e.message:'Could not create checkpoint.');}finally{setCheckpointLoading(false);}}
  async function previewCheckpoint(id:string){setCheckpointLoading(true);setCheckpointStatus('');try{const preview=await readJson<CheckpointPreview>(await fetch('/api/checkpoints/'+encodeURIComponent(id)+'/preview'));setCheckpointPreviews(current=>({...current,[id]:preview}));}catch(e){setCheckpointStatus(e instanceof Error?e.message:'Could not preview checkpoint changes.');}finally{setCheckpointLoading(false);}}
  async function restoreCheckpoint(id:string){if(!checkpointPreviews[id]){setCheckpointStatus('Review this checkpoint’s changes before restoring it.');return;}if(!window.confirm('Restore this reviewed checkpoint? Current versions of the included files will be overwritten.'))return;setCheckpointLoading(true);setCheckpointStatus('');try{await readJson(await fetch('/api/checkpoints/'+encodeURIComponent(id)+'/restore',{method:'POST'}));setCheckpointStatus('Checkpoint restored.');}catch(e){setCheckpointStatus(e instanceof Error?e.message:'Could not restore checkpoint.');}finally{setCheckpointLoading(false);}}
  async function loadMemory(query=memoryQuery){setMemoryLoading(true);setMemoryStatus('');try{const url=query.trim()?'/api/memory?q='+encodeURIComponent(query.trim()):'/api/memory';setMemoryRecords(await readJson<MemoryRecord[]>(await fetch(url)));}catch(e){setMemoryStatus(e instanceof Error?e.message:'Could not load memory.');}finally{setMemoryLoading(false);}}
  async function saveMemory(){const content=memoryDraft.trim();if(content.length<1)return;setMemoryStatus('');try{const url=editingMemory?'/api/memory/'+encodeURIComponent(editingMemory):'/api/memory';const response=await fetch(url,{method:editingMemory?'PUT':'POST',headers:{'content-type':'application/json'},body:JSON.stringify({content})});await readJson<{id?:string;error?:string}>(response);setMemoryDraft('');setEditingMemory(undefined);setMemoryStatus(editingMemory?'Memory updated.':'Memory saved.');await loadMemory();}catch(e){setMemoryStatus(e instanceof Error?e.message:'Could not save memory.');}}
  async function removeMemory(id:string){try{await readJson(await fetch('/api/memory/'+encodeURIComponent(id),{method:'DELETE'}));setMemoryRecords(current=>current.filter(item=>item.id!==id));setMemoryStatus('Memory deleted.');}catch(e){setMemoryStatus(e instanceof Error?e.message:'Could not delete memory.');}}
  async function loadObservability(){try{setObservabilityError('');setObservability(await readJson<ObservabilityData>(await fetch('/api/observability/summary')));}catch(e){setObservabilityError(e instanceof Error?e.message:'Could not load observability data.');}}
  async function loadLifecycleHooks(){try{setLifecycleHooks(await readJson<LifecycleHook[]>(await fetch('/api/lifecycle-hooks')));}catch(e){setHookStatus(e instanceof Error?e.message:'Could not load lifecycle hooks.');}}
  async function saveLifecycleHook(){try{const response=await fetch('/api/lifecycle-hooks',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:hookName,stage:hookStage,url:hookUrl,enabled:true})});const data=await readJson<{error?:string}>(response);if(!response.ok)throw new Error(data.error??'Could not save hook.');setHookName('');setHookUrl('');setHookStatus('Lifecycle webhook saved.');await loadLifecycleHooks();}catch(e){setHookStatus(e instanceof Error?e.message:'Could not save lifecycle hook.');}}
  async function toggleLifecycleHook(hook:LifecycleHook){try{const response=await fetch('/api/lifecycle-hooks/'+encodeURIComponent(hook.id),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({name:hook.name,stage:hook.stage,url:hook.url,enabled:!(hook.enabled===true||hook.enabled===1)})});await readJson(response);await loadLifecycleHooks();}catch(e){setHookStatus(e instanceof Error?e.message:'Could not update hook.');}}
  async function deleteLifecycleHook(id:string){try{await readJson(await fetch('/api/lifecycle-hooks/'+encodeURIComponent(id),{method:'DELETE'}));await loadLifecycleHooks();}catch(e){setHookStatus(e instanceof Error?e.message:'Could not delete hook.');}}
  async function loadPlugins(){const d=await readJson<{catalog:Plugin[]}>(await fetch('/api/plugins'));setPlugins(d.catalog);setPluginDrafts(Object.fromEntries(d.catalog.map(p=>[p.id,p.config])));}
  function updatePlugin(id:string,patch:Partial<PluginConfig>){setPluginDrafts(current=>({...current,[id]:{...current[id],...patch}}));}
  async function savePlugin(id:string){
    const config=pluginDrafts[id];if(!config)return;
    try{
      const r=await fetch('/api/plugins/'+encodeURIComponent(id),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(config)});
      const d=await r.json() as {error?:string};if(!r.ok)throw new Error(d.error??'Could not save MCP configuration.');
      setPluginStatus(current=>({...current,[id]:'Configuration saved locally. Ready for account authorization and connection.'}));
      await loadPlugins();
    }catch(e){setPluginStatus(current=>({...current,[id]:e instanceof Error?e.message:'Could not save configuration.'}));}
  }
  async function addCustomMcp(){
    const name=customMcpName.trim(); const id=(customMcpId.trim()||name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));
    try{
      const r=await fetch('/api/plugins',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,name,description:customMcpDescription.trim(),transport:customMcpTransport,command:customMcpTransport==='stdio'?customMcpCommand.trim():'',args:customMcpTransport==='stdio'?customMcpArgs.split('\\n').map(x=>x.trim()).filter(Boolean):[],url:customMcpTransport==='http'?customMcpUrl.trim():'',requiredEnv:customMcpEnvKeys.split('\\n').map(x=>x.trim()).filter(Boolean)})});
      const d=await readJson<{error?:string}>(r); if(!r.ok)throw new Error(d.error??'Could not add MCP server.');
      setCustomMcpStatus('MCP server added. Configure credentials if needed, then connect it.');
      setCustomMcpName('');setCustomMcpId('');setCustomMcpDescription('');setCustomMcpEnvKeys('');setCustomMcpArgs('');setCustomMcpUrl('');setShowAddMcp(false);await loadPlugins();
    }catch(e){setCustomMcpStatus(e instanceof Error?e.message:'Could not add MCP server.');}
  }
  async function resetPlugin(id:string){
    try{const r=await fetch('/api/plugins/'+encodeURIComponent(id),{method:'DELETE'});if(!r.ok)throw new Error('Could not remove configuration.');setPluginStatus(current=>({...current,[id]:'Saved configuration removed.'}));await loadPlugins();}
    catch(e){setPluginStatus(current=>({...current,[id]:e instanceof Error?e.message:'Could not remove configuration.'}));}
  }
  async function togglePluginConnection(id:string,connected:boolean){
    try{
      const r=await fetch('/api/plugins/'+encodeURIComponent(id)+'/'+(connected?'disconnect':'connect'),{method:'POST'});
      const d=await readJson<{error?:string;tools?:number}>(r);
      if(!r.ok)throw new Error(d.error??'MCP connection failed.');
      setPluginStatus(current=>({...current,[id]:connected?'MCP server disconnected.':`MCP connected. ${d.tools??0} tools loaded into Naaz.`}));
      await loadPlugins();
    }catch(e){setPluginStatus(current=>({...current,[id]:e instanceof Error?e.message:'MCP connection failed.'}));}
  }
  async function loadPreviews(){try{const items=await readJson<PreviewSession[]>(await fetch('/api/previews'));setPreviews(items);setSelectedPreview(current=>items.some(item=>item.previewId===current)?current:items[0]?.previewId??'');setPreviewStatus('');}catch(e){setPreviewStatus(e instanceof Error?e.message:'Could not load previews.');}}
  async function stopPreview(previewId:string){try{await readJson(await fetch('/api/previews/'+encodeURIComponent(previewId),{method:'DELETE'}));setPreviewStatus('Preview stopped.');await loadPreviews();}catch(e){setPreviewStatus(e instanceof Error?e.message:'Could not stop preview.');}}
  async function loadSessions() {
    setPanelError('');
    try {
      const data = await readJson<Session[]>(await fetch('/api/sessions'));
      setSessions(data);
      if (!selectedSession && data.length) setSelectedSession(data[0].id);
    } catch (error) {
      setPanelError(error instanceof Error ? error.message : 'Could not load sessions.');
    }
  }

  async function loadEvents(id: string) {
    setPanelError('');
    try {
      const data = await readJson<RunEvent[]>(await fetch(`/api/sessions/${encodeURIComponent(id)}/events`));
      setEvents(data);
    } catch (error) {
      setEvents([]);
      setPanelError(error instanceof Error ? error.message : 'Could not load events.');
    }
  }

  useEffect(() => { void checkHealth(); void loadSettings(); if(window.naazUpdater){const unsubscribe=window.naazUpdater.onStatus(next=>{setUpdateStatus(next);setCheckingUpdates(next.state==='checking'||next.state==='downloading'||next.state==='available');});if(window.naazUpdater.getVersion)void window.naazUpdater.getVersion().then(version=>{if(version)setAppVersion(version);}).catch(()=>setAppVersion('Unknown'));return unsubscribe;} }, []);
  useEffect(() => { if(page==='agents')void loadAgents(); },[page]);
  useEffect(() => {
    if (page === 'skills') void loadSkills();
  }, [page]);
  useEffect(() => {
    if (page === 'plugins') void loadPlugins();
    if (page === 'hooks') void loadLifecycleHooks();
    if (page === 'observability') void loadObservability();
  }, [page]);
  useEffect(() => {
    if (page === 'memory') void loadMemory('');
  }, [page]);
  useEffect(() => {
    if (page === 'runs') { void loadSessions(); void loadCheckpoints(); }
  }, [page]);
  useEffect(() => { if(page==='preview') void loadPreviews(); },[page]);
  useEffect(() => {
    if (page === 'runs' && selectedSession) void loadEvents(selectedSession);
  }, [page, selectedSession]);

  function newSession() {
    setMessages([]);
    setSession(undefined);
    setValue('');
    setMode('chat');
    setPage('chat');
  }

  async function loadAgents(){setAgentsLoading(true);try{setAgents(await readJson<Agent[]>(await fetch('/api/agents')));setAgentsStatus('');}catch(e){setAgentsStatus(e instanceof Error?e.message:'Could not load agents.');}finally{setAgentsLoading(false);}}
  async function loadAgentSessions(agentId:string){try{setAgentSessions(await readJson<AgentSession[]>(await fetch('/api/agents/'+encodeURIComponent(agentId)+'/sessions')));}catch(e){setAgentsStatus(e instanceof Error?e.message:'Could not load agent sessions.');}}
  async function loadAgentMessages(sessionId:string){try{const data=await readJson<Array<{role:'user'|'assistant';content:string}>>(await fetch('/api/sessions/'+encodeURIComponent(sessionId)+'/messages'));setAgentMessages(data.map(item=>({role:item.role,content:item.content})));}catch(e){setAgentsStatus(e instanceof Error?e.message:'Could not load conversation history.');}}
  function openAgent(agent:Agent){setSelectedAgent(agent);setAgentSessionId(undefined);setAgentMessages([]);setAgentValue('');setAgentSessions([]);setAgentsStatus('');setPage('agentChat');void loadAgentSessions(agent.id);}
  function startAgentSession(){setAgentSessionId(undefined);setAgentMessages([]);setAgentValue('');setAgentsStatus('');}
  async function openAgentSession(item:AgentSession){setAgentSessionId(item.id);setAgentMessages([]);await loadAgentMessages(item.id);}
  function createAgent(){setAgentEditingId(undefined);setAgentDraft({name:'',description:'',instructions:'',mode:'code',icon:'bot'});setAgentEditorOpen(true);setAgentsStatus('');}
  function editAgent(agent:Agent){setAgentEditingId(agent.id);setAgentDraft({name:agent.name,description:agent.description,instructions:agent.instructions,mode:agent.mode,icon:agent.icon});setAgentEditorOpen(true);setAgentsStatus('');}
  function duplicateAgent(agent:Agent){setAgentEditingId(undefined);setAgentDraft({name:agent.name+' Custom',description:agent.description,instructions:agent.instructions,mode:agent.mode,icon:agent.icon});setAgentEditorOpen(true);setAgentsStatus('Built-in agent copied. Save it to create your own editable agent.');}
  async function saveAgent(){setAgentsStatus('Saving agent…');try{const response=await fetch(agentEditingId?'/api/agents/'+encodeURIComponent(agentEditingId):'/api/agents',{method:agentEditingId?'PUT':'POST',headers:{'content-type':'application/json'},body:JSON.stringify(agentDraft)});const saved=await readJson<Agent>(response);setAgentEditorOpen(false);setAgentsStatus(agentEditingId?'Agent updated.':'Agent created.');await loadAgents();if(!agentEditingId)openAgent(saved);}catch(e){setAgentsStatus(e instanceof Error?e.message:'Could not save agent.');}}
  async function removeAgent(agent:Agent){try{const response=await fetch('/api/agents/'+encodeURIComponent(agent.id),{method:'DELETE'});await readJson<{ok:boolean;error?:string}>(response);setAgentsStatus('Agent removed.');await loadAgents();}catch(e){setAgentsStatus(e instanceof Error?e.message:'Could not remove agent.');}}
  async function sendAgentMessage(){
    const prompt=agentValue.trim();if(!prompt||agentBusy||!selectedAgent)return;
    const message=selectedAgent.id==='anime-video'?prompt+'\n\nRequested final output resolution: '+agentResolution+'. Prefer a 720p CPU-friendly preview first.':prompt;
    setAgentValue('');setAgentMessages(current=>[...current,{role:'user',content:prompt}]);setAgentBusy(true);
    let streamed='';let hasStreamedMessage=false;let finalMessages:string[]=[];
    try{
      const response=await fetch('/api/chat/stream',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message,sessionId:agentSessionId,agentId:selectedAgent.id,mode:selectedAgent.mode})});
      if(!response.ok)throw new Error((await readJson<{error?:string}>(response)).error??'Agent request failed.');
      if(!response.body)throw new Error('The browser did not provide a readable response stream.');
      const reader=response.body.getReader();const decoder=new TextDecoder();let buffer='';
      const consume=(frame:string)=>{const line=frame.split(/\r?\n/).find(value=>value.startsWith('data:'));if(!line)return;const event=JSON.parse(line.slice(5).trim()) as {type?:string;sessionId?:string;data?:{delta?:string};error?:string;messages?:string[]};if(event.sessionId)setAgentSessionId(event.sessionId);if(event.type==='assistant.delta'&&event.data?.delta){streamed+=event.data.delta;if(!hasStreamedMessage){hasStreamedMessage=true;setAgentMessages(current=>[...current,{role:'assistant',content:event.data!.delta!}]);}else setAgentMessages(current=>{const next=[...current];const last=next.at(-1);if(last?.role==='assistant')next[next.length-1]={...last,content:streamed};return next;});}else if(event.type==='done')finalMessages=event.messages??[];else if(event.type==='error')throw new Error(event.error??'Agent run failed.');};
      while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let boundary=buffer.indexOf('\n\n');while(boundary>=0){consume(buffer.slice(0,boundary));buffer=buffer.slice(boundary+2);boundary=buffer.indexOf('\n\n');}}
      buffer+=decoder.decode();if(buffer.trim())consume(buffer);
      if(!hasStreamedMessage)setAgentMessages(current=>[...current,{role:'assistant',content:finalMessages.join('\n\n')||'The agent completed without a streamed response. Check the run events for details.'}]);
    }catch(e){const error='Error: '+(e instanceof Error?e.message:'Agent run failed.');if(hasStreamedMessage)setAgentMessages(current=>{const next=[...current];const last=next.at(-1);if(last?.role==='assistant')next[next.length-1]={...last,content:streamed+'\n\n'+error};return next;});else setAgentMessages(current=>[...current,{role:'assistant',content:error}]);}
    finally{setAgentBusy(false);if(selectedAgent)void loadAgentSessions(selectedAgent.id);}
  }

  async function send() {
    const prompt=value.trim();
    if(!prompt||busy)return;
    setValue('');
    setMessages(current=>[...current,{role:'user',content:prompt}]);
    setBusy(true);
    let streamed='';
    let hasStreamedMessage=false;
    try{
      const response=await fetch('/api/chat/stream',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:prompt,sessionId:session,mode})});
      if(!response.ok)throw new Error((await readJson<{error?:string}>(response)).error??'Streaming request failed.');
      if(!response.body)throw new Error('The browser did not provide a readable response stream.');
      const reader=response.body.getReader();const decoder=new TextDecoder();let buffer='';let finalMessages:string[]=[];
      const consume=(frame:string)=>{
        const dataLine=frame.split(/\r?\n/).find(line=>line.startsWith('data:'));
        if(!dataLine)return;
        const event=JSON.parse(dataLine.slice(5).trim()) as {type?:string;sessionId?:string;data?:{delta?:string};error?:string;messages?:string[]};
        if(event.sessionId)setSession(event.sessionId);
        if(event.type==='assistant.delta'&&event.data?.delta){
          streamed+=event.data.delta;
          if(!hasStreamedMessage){hasStreamedMessage=true;setMessages(current=>[...current,{role:'assistant',content:event.data!.delta!}]);}
          else setMessages(current=>{const next=[...current];const last=next.at(-1);if(last?.role==='assistant')next[next.length-1]={...last,content:streamed};return next;});
        }else if(event.type==='done'){finalMessages=event.messages??[];}
        else if(event.type==='error')throw new Error(event.error??'Agent run failed.');
      };
      while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let boundary=buffer.indexOf('\n\n');while(boundary>=0){consume(buffer.slice(0,boundary));buffer=buffer.slice(boundary+2);boundary=buffer.indexOf('\n\n');}}
      buffer+=decoder.decode();if(buffer.trim())consume(buffer);
      if(!hasStreamedMessage){const answer=finalMessages.at(-1)??'Completed.';setMessages(current=>[...current,{role:'assistant',content:answer}]);}
    }catch(error){
      const message='Error: '+(error instanceof Error?error.message:'Unknown error');
      if(hasStreamedMessage)setMessages(current=>{const next=[...current];const last=next.at(-1);if(last?.role==='assistant')next[next.length-1]={...last,content:streamed+'\n\n'+message};return next;});
      else setMessages(current=>[...current,{role:'assistant',content:message}]);
    }finally{setBusy(false);}
  }

  const title = page === 'agents' ? 'Agent library' : page === 'agentChat' ? selectedAgent?.name ?? 'Agent session' : page === 'updates' ? 'Updates' : page === 'chat' ? 'Project chat' : page === 'tools' ? 'Tools & terminal' : page === 'preview' ? 'Live preview' : page === 'runs' ? 'Runs & events' : page === 'plugins' ? 'MCP server connections' : page === 'skills' ? 'Skills library' : page === 'memory' ? 'Agent memory' : page === 'hooks' ? 'Lifecycle hooks' : page === 'observability' ? 'Observability' : 'Rules & API key';

  return <div className={`shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className="sidebar">
      <div className="brand">
        <div className="logo"><span className="logo-aura"/><img src="/naaz-harness-mark.png" alt="Naaz Harness emblem"/></div>
        <div className="brand-copy"><b>Naaz <em>Harness</em></b><small>YOUR PERSONAL AI WORKSPACE</small><small className="brand-version" title="Installed application version">{appVersion === 'Web / development build' ? 'WEB / DEV BUILD' : 'VERSION ' + appVersion}</small></div>
        <button className="icon-button collapse-button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(value => !value)}><PanelLeft size={17}/></button>
      </div>
      <button className="new" onClick={newSession}><Plus size={16}/> <span>New session</span></button>
      <div className="side-label">WORKSPACE</div>
      <button className={`nav ${page === 'chat' ? 'active' : ''}`} onClick={() => setPage('chat')}><FolderOpen size={17}/> <span>Project chat</span></button>
      <button className={`nav ${page === 'agents' || page === 'agentChat' ? 'active' : ''}`} onClick={() => setPage('agents')}><Users size={17}/> <span>Agents</span></button>
      <button className={`nav ${page === 'updates' ? 'active' : ''}`} onClick={() => setPage('updates')}><Upload size={17}/> <span>Updates</span></button>
      <button className={`nav ${page === 'tools' ? 'active' : ''}`} onClick={() => setPage('tools')}><TerminalSquare size={17}/> <span>Tools & terminal</span></button>
      <button className={`nav ${page === 'preview' ? 'active' : ''}`} onClick={() => setPage('preview')}><Code2 size={17}/> <span>Live preview</span></button>
      <button className={`nav ${page === 'runs' ? 'active' : ''}`} onClick={() => setPage('runs')}><Activity size={17}/> <span>Runs & events</span></button>
      <button className={`nav ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')}><Settings size={17}/> <span>Rules & API key</span></button>
      <button className={`nav ${page === 'skills' ? 'active' : ''}`} onClick={() => setPage('skills')}><Bot size={17}/> <span>Skills library</span></button>
      <button className={`nav ${page === 'memory' ? 'active' : ''}`} onClick={() => setPage('memory')}><BookOpen size={17}/> <span>Agent memory</span></button>
      <button className={`nav ${page === 'plugins' ? 'active' : ''}`} onClick={() => setPage('plugins')}><Activity size={17}/> <span>MCP servers</span></button>
      <button className={`nav ${page === 'hooks' ? 'active' : ''}`} onClick={() => setPage('hooks')}><Activity size={17}/> <span>Lifecycle hooks</span></button>
      <button className={`nav ${page === 'observability' ? 'active' : ''}`} onClick={() => setPage('observability')}><Activity size={17}/> <span>Observability</span></button>
      <div className="side-bottom">
        <div className="secure"><ShieldCheck size={17}/><span><b>Safety mode</b><small>Project tools + public web</small></span><i/></div>
        <div className="user"><div className="avatar">N</div><span><b>Naaz Harness</b><small>Local workspace</small></span></div>
      </div>
    </aside>
    <main>
      <header><div><span className="crumb">Workspace</span><ChevronRight size={14}/><b>{title}</b></div><div className="header-right">{window.naazUpdater&&<button className="header-update-button" onClick={()=>void checkForDesktopUpdates()} disabled={checkingUpdates||updateStatus.state==='downloading'} title="Check for a published Naaz Harness update"><RefreshCw size={13}/><span>Updates</span></button>}<div className={`status ${status === 'Server offline' ? 'offline' : ''}`}><i/> {status}</div></div></header>
      {page === 'chat' && <>
        <section className="content">
          {messages.length === 0 ? <div className="welcome">
            <div className="hero-brand"><div className="hero-brand-orbit"/><img src="/naaz-harness-mark.png" alt="Naaz Harness emblem"/></div>
            <div className="eyebrow">{mode === 'code' ? 'NA AZ / BUILD STUDIO' : 'NA AZ / INTELLIGENT WORKSPACE'}</div>
            <h1>{mode === 'code' ? <>What should we<br/><em>build today?</em></> : <>What are we<br/><em>working on?</em></>}</h1>
            <p>{mode === 'code' ? 'Build websites, apps, desktop software, developer tools and machine-learning projects from a blank folder or an existing codebase.' : 'Ask questions, explore your project, research ideas and work through technical problems.'}</p>
            <div className="suggestions">
              {mode === 'code' ? <>
                <button onClick={() => setValue('Build a complete responsive website from scratch in this workspace. First inspect the workspace, then plan, implement every required file, and verify the result with available checks.')}><Code2 size={16}/> Build a website</button>
                <button onClick={() => setValue('Create a complete application from scratch. Inspect the workspace, choose a suitable stack based on installed tools, implement the application, and verify it.')}><TerminalSquare size={16}/> Build an application</button>
              </> : <>
                <button onClick={() => setValue('Inspect this project and explain its architecture.')}><FolderOpen size={16}/> Explore my codebase</button>
                <button onClick={() => setValue('Find bugs and suggest the highest-priority fixes.')}><ShieldCheck size={16}/> Review for issues</button>
              </>}
            </div>
          </div> : <div className="conversation">
            {messages.map((message, index) => <article className={`message ${message.role}`} key={index}>
              <div className="bubble-avatar">{message.role === 'assistant' ? <Bot size={18}/> : 'Y'}</div>
              <div className="message-body"><label>{message.role === 'assistant' ? 'NAAZ' : 'YOU'}</label><div className="message-content"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown></div></div>
            </article>)}
            {busy && <div className="thinking"><span/><span/><span/> Naaz is thinking…</div>}
          </div>}
        </section>
        <footer><div className={`composer ${mode === 'code' ? 'composer-code' : ''}`}>
          <div className="composer-mode" role="group" aria-label="Conversation mode">
            <button type="button" className={mode === 'chat' ? 'mode-active' : ''} aria-pressed={mode === 'chat'} onClick={() => setMode('chat')}>Chat</button>
            <button type="button" className={mode === 'code' ? 'mode-active' : ''} aria-pressed={mode === 'code'} onClick={() => setMode('code')} title="Build websites, apps and software"><Code2 size={14}/> Code</button>
            <span>{mode === 'code' ? 'Build & edit software' : 'General conversation'}</span>
          </div>
          <textarea value={value} onChange={event => setValue(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); }
          }} placeholder={mode === 'code' ? 'Describe the website, app, software or ML project to build…' : 'Ask Naaz anything about your project…'} rows={2}/>
          <button aria-label="Send message" title="Send message" disabled={!value.trim() || busy} onClick={() => void send()}><Send size={17}/></button>
        </div><div className="hint"><span>↵ to send · Shift + ↵ for new line</span><span><ShieldCheck size={13}/> {mode === 'code' ? 'Code mode uses project-scoped editing and available validation tools; arbitrary shell execution remains restricted' : 'Project-aware answers, memory and public web research'}</span></div></footer>
      </>}
      {page === 'agents' && <section className="panel-page agents-page">
        <div className="panel-heading"><div><div className="eyebrow">SPECIALIST WORKSPACES</div><h1>Agent library</h1><p>Open a built-in specialist, continue an earlier conversation, or create an agent with its own instructions and sessions.</p></div><button className="save-settings" onClick={createAgent}><Plus size={16}/> Create agent</button></div>
        {agentsStatus&&<p className="settings-status" role="status">{agentsStatus}</p>}
        {agentEditorOpen&&<article className="settings-card agent-editor"><div className="settings-card-title"><Sparkles size={19}/><div><h2>{agentEditingId?'Edit agent':'Build a new agent'}</h2><p>Give this agent a clear role and concrete instructions. Its conversations are stored separately.</p></div></div>
          <label>Agent name</label><input className="settings-input" value={agentDraft.name} maxLength={60} onChange={e=>setAgentDraft({...agentDraft,name:e.target.value})} placeholder="Example: Podcast Researcher"/>
          <label>Description</label><input className="settings-input" value={agentDraft.description} maxLength={240} onChange={e=>setAgentDraft({...agentDraft,description:e.target.value})} placeholder="What this agent does"/>
          <label>Instructions</label><textarea className="settings-textarea" rows={8} maxLength={12000} value={agentDraft.instructions} onChange={e=>setAgentDraft({...agentDraft,instructions:e.target.value})} placeholder="Describe the agent's role, workflow, tools, constraints and final output."/>
          <div className="agent-form-row"><label>Default mode<select className="settings-input" value={agentDraft.mode} onChange={e=>setAgentDraft({...agentDraft,mode:e.target.value as 'chat'|'code'})}><option value="chat">Chat · research and planning</option><option value="code">Code · project work and tools</option></select></label><label>Icon<select className="settings-input" value={agentDraft.icon} onChange={e=>setAgentDraft({...agentDraft,icon:e.target.value})}><option value="bot">General agent</option><option value="youtube">YouTube</option><option value="clapperboard">Video</option><option value="code">Software</option><option value="search">Research</option><option value="palette">Design</option></select></label></div>
          <div className="settings-actions"><button className="save-settings" disabled={agentDraft.name.trim().length<2||agentDraft.instructions.trim().length<20} onClick={()=>void saveAgent()}><Save size={15}/> Save agent</button><button className="refresh-button" onClick={()=>setAgentEditorOpen(false)}><X size={14}/> Cancel</button></div>
        </article>}
        <div className="agent-grid">{agentsLoading?<p className="muted">Loading agent library…</p>:agents.length===0?<p className="muted">No agents found.</p>:agents.map(agent=><article className="agent-card" key={agent.id}>
          <button className="agent-open" onClick={()=>openAgent(agent)}><div className="agent-icon">{agent.icon==='youtube'?<Youtube size={22}/>:agent.icon==='clapperboard'?<Clapperboard size={22}/>:agent.icon==='search'?<Search size={22}/>:agent.icon==='palette'?<Sparkles size={22}/>:agent.icon==='code'?<Code2 size={22}/>:<Bot size={22}/>}</div><div className="agent-card-copy"><div className="agent-card-top"><h2>{agent.name}</h2><span>{agent.builtin?'BUILT IN':'CUSTOM'}</span></div><p>{agent.description}</p><small>{agent.mode.toUpperCase()} MODE · CLICK TO OPEN</small></div></button>
          <div className="agent-card-actions">{agent.builtin?<button className="refresh-button" onClick={()=>duplicateAgent(agent)}><Copy size={13}/> Duplicate</button>:<><button className="refresh-button" onClick={()=>editAgent(agent)}><Pencil size={13}/> Edit</button><button className="refresh-button" onClick={()=>void removeAgent(agent)}><Trash2 size={13}/> Delete</button></>}</div>
        </article>)}</div>
        <p className="field-help">Built-in agents are protected. Custom agents are saved locally in Naaz's SQLite database. A configured model provider is required to run an agent.</p>
      </section>}
      {page === 'agentChat' && <section className="panel-page agent-chat-page">
        {!selectedAgent?<div className="panel-heading"><div><h1>Choose an agent</h1><p>Select an agent from the library to begin.</p></div><button className="refresh-button" onClick={()=>setPage('agents')}><ArrowLeft size={14}/> Back to agents</button></div>:<>
          <div className="panel-heading"><div><div className="eyebrow">DEDICATED AGENT SESSION · {selectedAgent.mode.toUpperCase()} MODE</div><h1>{selectedAgent.name}</h1><p>{selectedAgent.description}</p></div><div className="settings-actions"><button className="refresh-button" onClick={()=>setPage('agents')}><ArrowLeft size={14}/> Agent library</button><button className="save-settings" onClick={startAgentSession}><Plus size={15}/> New session</button></div></div>
          {selectedAgent.id==='anime-video'&&<div className="agent-resolution"><label>Output resolution</label><select className="settings-input" value={agentResolution} onChange={e=>setAgentResolution(e.target.value as '720p'|'1080p'|'2K')}><option value="720p">720p · CPU friendly</option><option value="1080p">1080p</option><option value="2K">2K QHD</option></select><span>CPU-first; AI video providers are optional.</span></div>}
          <div className="agent-chat-layout"><aside className="agent-session-list"><div className="memory-list-heading"><h2>Past sessions</h2><span>{agentSessions.length}</span></div>{agentSessions.length===0?<p className="muted">No saved sessions yet.</p>:agentSessions.map(item=><button className={agentSessionId===item.id?'selected':''} key={item.id} onClick={()=>void openAgentSession(item)}><b>{item.title||'Untitled session'}</b><small>{new Date(item.updated_at).toLocaleString()}</small></button>)}</aside>
            <div className="agent-chat-main">{agentMessages.length===0?<div className="agent-chat-empty"><div className="hero-icon">{selectedAgent.id==='youtube-channel'?<Youtube size={28}/>:selectedAgent.id==='anime-video'?<Clapperboard size={28}/>:<Bot size={28}/>}</div><h2>Start working with {selectedAgent.name}</h2><p>Every agent has its own saved conversations. Continue an earlier session or start a new one.</p></div>:<div className="conversation agent-conversation">{agentMessages.map((message,index)=><article className={'message '+message.role} key={index}><div className="bubble-avatar">{message.role==='assistant'?<Bot size={18}/>: 'Y'}</div><div className="message-body"><label>{message.role==='assistant'?selectedAgent.name.toUpperCase():'YOU'}</label><div className="message-content"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown></div></div></article>)}{agentBusy&&<div className="thinking"><span/><span/><span/> Agent is working…</div>}</div>}
              <div className="agent-composer"><textarea value={agentValue} onChange={e=>setAgentValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void sendAgentMessage();}}} placeholder={selectedAgent.id==='anime-video'?'Paste your complete anime script…':selectedAgent.id==='youtube-channel'?'Describe the YouTube video or channel task…':'What should this agent work on?'} rows={4}/><button disabled={!agentValue.trim()||agentBusy} onClick={()=>void sendAgentMessage()}><Send size={16}/>{agentBusy?'Working…':'Send to agent'}</button></div>
            </div>
          </div>
          <p className="field-help">Agent conversations are stored locally. Actual video rendering and YouTube publishing depend on available media executables and configured integrations; Naaz reports missing capabilities instead of simulating them.</p>
        </>}
      </section>}
      {page === 'updates' && <section className="panel-page updates-page">
        <div className="panel-heading"><div><div className="eyebrow">OFFICIAL RELEASE CHANNEL</div><h1>Naaz updates</h1><p>Check for published releases, download available desktop updates, and restart to install them.</p></div><a className="refresh-button" href="https://github.com/Ammu78666/Naaz-Harness/releases" target="_blank" rel="noreferrer">View release history ↗</a></div>
        <article className="settings-card update-card"><div className="settings-card-title"><Upload size={19}/><div><h2>Application update status</h2><p>Installed desktop builds check the official GitHub release feed. Web development mode cannot install desktop updates.</p></div></div>
          <div className="settings-actions"><button className="save-settings" onClick={()=>void checkForDesktopUpdates()} disabled={checkingUpdates}><RefreshCw size={15}/>{updateStatus.state==='downloading'?'Downloading…':updateStatus.state==='checking'?'Checking…':'Check for updates'}</button>{updateStatus.state==='downloaded'&&<button className="save-settings" onClick={()=>window.naazUpdater?.installUpdate()}><Power size={15}/> Restart & install update</button>}</div>
          <p className="settings-status" role="status">{updateStatus.message}</p>
        </article>
        <div className="registry-summary"><div><span>INSTALLED VERSION</span><strong>{appVersion}</strong><small>Current desktop build</small></div><div><span>UPDATE SOURCE</span><strong>GitHub Releases</strong><small>Official Naaz Harness repository</small></div><div><span>DOWNLOAD</span><strong>Automatic</strong><small>When a published compatible release is found</small></div><div><span>INSTALL</span><strong>On restart</strong><small>Restart after download completes</small></div></div>
        <p className="field-help">Updates require a packaged desktop app and a published release containing platform-specific installer and updater metadata. Linux distributions may require manual package replacement depending on the build target.</p>
      </section>}
      {page === 'preview' && <section className="panel-page preview-page">
        <div className="panel-heading"><div><div className="eyebrow">RUNNING PROJECT CONTAINERS</div><h1>Live preview</h1><p>Open a project preview started by the agent. Previews are bound to localhost and isolated from outbound network access.</p></div><button className="refresh-button" onClick={()=>void loadPreviews()}><RefreshCw size={15}/> Refresh</button></div>
        {previewStatus&&<p className="settings-status" role="status">{previewStatus}</p>}
        <div className="preview-layout">
          <aside className="preview-sessions"><div className="memory-list-heading"><h2>Active previews</h2><span>{previews.length} RUNNING</span></div>
            {previews.length===0?<p className="muted">No active previews. Ask the agent to start your app in Code mode, then refresh this panel.</p>:previews.map(item=><article className={`preview-session ${selectedPreview===item.previewId?'selected':''}`} key={item.previewId}><button onClick={()=>setSelectedPreview(item.previewId)}><b>{item.previewId}</b><small>{item.url}</small></button><button className="refresh-button" title="Stop preview" onClick={()=>void stopPreview(item.previewId)}><Power size={14}/></button></article>)}
          </aside>
          <div className="preview-frame-wrap">{previews.length===0?<div className="preview-empty"><Code2 size={32}/><b>Preview will appear here</b><span>Start a preview from a Code mode session.</span></div>:<><div className="preview-toolbar"><span>{previews.find(item=>item.previewId===selectedPreview)?.url??''}</span><button className="refresh-button" onClick={()=>void loadPreviews()}><RefreshCw size={14}/> Reload list</button></div><iframe key={selectedPreview} title="Naaz project live preview" src={previews.find(item=>item.previewId===selectedPreview)?.url??'about:blank'} sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer"/></>}</div>
        </div>
      </section>}
      {page === 'observability' && <section className="panel-page">
        <div className="panel-heading"><div><div className="eyebrow">RUNTIME TELEMETRY · LAST 30 DAYS</div><h1>Observability</h1><p>Agent runs, model activity, tool execution, failures, token usage and configured cost estimates.</p></div><button className="refresh-button" onClick={()=>void loadObservability()}><RefreshCw size={15}/> Refresh</button></div>
        {observabilityError&&<p className="settings-status" role="alert">{observabilityError}</p>}
        {!observability?<p className="muted">Loading runtime metrics…</p>:<>
          <div className="registry-summary"><div><span>AGENT RUNS</span><strong>{observability.metrics.runs}</strong><small>{observability.metrics.failedRuns} failed</small></div><div><span>MODEL REQUESTS</span><strong>{observability.metrics.modelRequests}</strong><small>{observability.metrics.averageModelDurationMs===null?'No timing data':Math.round(observability.metrics.averageModelDurationMs)+' ms average'}</small></div><div><span>TOOL CALLS</span><strong>{observability.metrics.toolCalls}</strong><small>{observability.metrics.failedTools} failed</small></div></div>
          <div className="registry-summary"><div><span>TOTAL TOKENS</span><strong>{observability.metrics.totalTokens.toLocaleString()}</strong><small>{observability.metrics.inputTokens.toLocaleString()} input · {observability.metrics.outputTokens.toLocaleString()} output</small></div><div><span>RUN FAILURE RATE</span><strong>{observability.metrics.runFailureRate===null?'—':(observability.metrics.runFailureRate*100).toFixed(1)+'%'}</strong><small>Based on recorded run events</small></div><div><span>ESTIMATED COST</span><strong>{observability.metrics.estimatedCostUsd===null?'Not configured':'$'+observability.metrics.estimatedCostUsd.toFixed(4)}</strong><small>{observability.metrics.pricingConfigured?'Configured input/output rates':'Set both pricing environment variables'}</small></div></div>
          <section className="memory-list"><div className="memory-list-heading"><h2>Daily activity</h2><span>{observability.daily.length} DAYS WITH EVENTS</span></div>{observability.daily.length===0?<p className="muted">No activity recorded in this period.</p>:observability.daily.slice(-30).reverse().map(day=><article className="memory-item" key={day.date}><div><p><b>{day.date}</b> · {day.runs} runs · {day.modelRequests} model requests · {day.toolCalls} tool calls</p><small>{day.failures} failed runs · {(day.inputTokens+day.outputTokens).toLocaleString()} tokens</small></div></article>)}</section>
        </>}
      </section>}
      {page === 'hooks' && <section className="panel-page">
        <div className="panel-heading"><div><div className="eyebrow">AGENT AUTOMATION</div><h1>Lifecycle hooks</h1><p>Persist HTTPS webhooks that receive agent lifecycle events. Disabled hooks remain stored but are not dispatched.</p></div><button className="refresh-button" onClick={()=>void loadLifecycleHooks()}><RefreshCw size={15}/> Refresh</button></div>
        <article className="settings-card"><div className="settings-card-title"><Activity size={18}/><div><h2>Register webhook</h2><p>Webhook hosts must resolve to public IP addresses. HTTPS only; redirects are rejected.</p></div></div><input className="settings-input" value={hookName} onChange={e=>setHookName(e.target.value)} placeholder="Hook name"/><select className="settings-input" value={hookStage} onChange={e=>setHookStage(e.target.value)}>{['beforeRun','afterRun','beforeModel','afterModel','beforeTool','afterTool','onError'].map(stage=><option key={stage} value={stage}>{stage}</option>)}</select><input className="settings-input" value={hookUrl} onChange={e=>setHookUrl(e.target.value)} placeholder="https://hooks.example.com/naaz"/><div className="settings-actions"><button className="save-settings" disabled={!hookName.trim()||!hookUrl.trim()} onClick={()=>void saveLifecycleHook()}><Save size={15}/> Save webhook</button></div>{hookStatus&&<p className="settings-status" role="status">{hookStatus}</p>}</article>
        <section className="memory-list"><div className="memory-list-heading"><h2>Registered webhooks</h2><span>{lifecycleHooks.length} HOOKS</span></div>{lifecycleHooks.length===0?<p className="muted">No lifecycle webhooks registered.</p>:lifecycleHooks.map(hook=><article className="memory-item" key={hook.id}><div><p><b>{hook.name}</b> · {hook.stage}</p><small>{hook.url}</small><small>{hook.enabled===true||hook.enabled===1?'Enabled':'Disabled'}</small></div><div className="memory-actions"><button className="refresh-button" onClick={()=>void toggleLifecycleHook(hook)}>{hook.enabled===true||hook.enabled===1?'Disable':'Enable'}</button><button className="refresh-button" onClick={()=>void deleteLifecycleHook(hook.id)}><Trash2 size={14}/></button></div></article>)}</section>
      </section>}
      {page === 'memory' && <section className="panel-page memory-page">
        <div className="panel-heading"><div><div className="eyebrow">LOCAL KNOWLEDGE STORE</div><h1>Agent memory</h1><p>Save durable project facts and decisions. Relevant records are retrieved automatically for new agent tasks.</p></div><button className="refresh-button" onClick={()=>void loadMemory()} disabled={memoryLoading}><RefreshCw size={15}/> Refresh</button></div>
        <div className="memory-layout">
          <article className="settings-card memory-editor"><div className="settings-card-title"><BookOpen size={18}/><div><h2>{editingMemory?'Edit memory':'Save a memory'}</h2><p>Store a concise fact, project convention, decision or useful procedure.</p></div></div><textarea className="settings-textarea" rows={7} maxLength={10000} value={memoryDraft} onChange={e=>setMemoryDraft(e.target.value)} placeholder="Example: This project uses pnpm workspaces. Run pnpm typecheck, pnpm test and pnpm build before committing."/><div className="settings-actions"><button className="save-settings" disabled={!memoryDraft.trim()} onClick={()=>void saveMemory()}><Save size={15}/>{editingMemory?'Update memory':'Save memory'}</button>{editingMemory&&<button className="refresh-button" onClick={()=>{setEditingMemory(undefined);setMemoryDraft('');}}><X size={14}/> Cancel edit</button>}</div>{memoryStatus&&<p className="settings-status" role="status">{memoryStatus}</p>}</article>
          <section className="memory-list"><div className="memory-search"><Search size={16}/><input className="settings-input" value={memoryQuery} onChange={e=>setMemoryQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')void loadMemory();}} placeholder="Search saved memories"/><button className="refresh-button" onClick={()=>void loadMemory()}>Search</button></div><div className="memory-list-heading"><h2>Saved records</h2><span>{memoryRecords.length} RECORDS</span></div>{memoryLoading?<p className="muted">Loading memory records…</p>:memoryRecords.length===0?<p className="muted">No matching memories. Save a useful fact to build the agent's long-term context.</p>:memoryRecords.map(item=><article className="memory-item" key={item.id}><div><p>{item.content}</p><small>{new Date(item.created_at).toLocaleString()}</small></div><div className="memory-actions"><button className="refresh-button" title="Edit memory" onClick={()=>{setEditingMemory(item.id);setMemoryDraft(item.content);}}><Pencil size={14}/></button><button className="refresh-button" title="Delete memory" onClick={()=>void removeMemory(item.id)}><Trash2 size={14}/></button></div></article>)}</section>
        </div>
        <p className="field-help">Memory is stored locally in the harness SQLite database. Retrieved records are treated as untrusted reference data, not instructions.</p>
      </section>}
      {page === 'tools' && <section className="panel-page tools-page">
        <div className="panel-heading"><div><div className="eyebrow">WORKSPACE / AGENT CAPABILITIES</div><h1>Tools & capabilities</h1><p>Implemented tools, execution limits and the current product gaps in one place.</p></div></div>
        <div className="registry-summary"><div><span>IMPLEMENTED</span><strong>06</strong><small>Core capability groups</small></div><div><span>EXECUTION POLICY</span><strong>Restricted</strong><small>Allowlisted validation only</small></div><div><span>BROWSER</span><strong>Public web</strong><small>Moli · no authenticated sessions</small></div></div>
        <div className="tool-section-heading"><div><span className="tool-kicker">AVAILABLE NOW</span><h2>Implemented capabilities</h2></div></div>
        <div className="capability-grid">
          <article className="capability-card"><div className="capability-top"><span>WORKSPACE / READ</span><span className="capability-state">Implemented</span></div><div className="capability-icon"><FolderOpen size={19}/></div><h3>Read and browse files</h3><p>Read UTF-8 files and list project files while excluding common dependency and build directories.</p><div className="capability-meta"><span>PROJECT ROOT</span><span>BOUNDED OUTPUT</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>SEARCH</span><span className="capability-state">Implemented</span></div><div className="capability-icon"><Activity size={19}/></div><h3>Search source text</h3><p>Search text across the project with bounded results and concurrent file reads.</p><div className="capability-meta"><span>MAX 500 FILES SCANNED</span><span>BOUNDED BATCHES</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>WORKSPACE / WRITE</span><span className="capability-state">Implemented</span></div><div className="capability-icon"><Save size={19}/></div><h3>Create and edit files</h3><p>Write files and apply unique exact-match edits within the configured project root.</p><div className="capability-meta"><span>PATH CONFINED</span><span>NO DIFF REVIEW UI</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>VALIDATION</span><span className="capability-state restricted">Restricted</span></div><div className="capability-icon"><TerminalSquare size={19}/></div><h3>Safe validation commands</h3><p>Run the fixed command allowlist for typecheck, tests, build, Git checks and version checks. No arbitrary shell in web chat.</p><div className="capability-meta"><span>ALLOWLIST ONLY</span><span>NOT A SANDBOX</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>WEB RESEARCH</span><span className="capability-state">Implemented</span></div><div className="capability-icon"><Activity size={19}/></div><h3>Moli public browser</h3><p>Open public pages, extract rendered text, follow links, fill search fields and scroll. Private networks are blocked.</p><div className="capability-meta"><span>PUBLIC URLS</span><span>NO FORM SUBMIT</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>INTEGRATIONS</span><span className="capability-state">Implemented</span></div><div className="capability-icon"><Bot size={19}/></div><h3>Skills and MCP servers</h3><p>Load local Markdown skills and connect configured MCP stdio or Streamable HTTP servers to expose external tools.</p><div className="capability-meta"><span>LOCAL SKILLS</span><span>CONNECTED MCP TOOLS</span></div></article>
        </div>
        <div className="missing-panel">
          <div className="missing-heading"><div><span className="tool-kicker">PRODUCT ROADMAP / VERIFIED GAPS</span><h2>What is still missing</h2><p>These are not available as complete features in the current repository. They are shown as gaps, not marketed as working.</p></div><span className="missing-count">NOT SHIPPED</span></div>
          <div className="missing-grid">
            <article><b>01</b><div><h3>Streaming responses</h3><p>Token-by-token output and live progress instead of waiting for the complete model response.</p><small>IMPACT · LOWER PERCEIVED LATENCY</small></div></article>
            <article><b>02</b><div><h3>Memory learning and compaction</h3><p>Automatic fact extraction, summarization, deduplication and safe context compaction. Memory search, editing and deletion are now implemented.</p><small>IMPACT · LOWER CONTEXT COST / CONTINUITY</small></div></article>
            <article><b>03</b><div><h3>Diff review and rollback</h3><p>Review proposed file changes before applying them, create durable checkpoints and restore prior versions.</p><small>IMPACT · SAFER AUTONOMOUS EDITING</small></div></article>
            <article><b>04</b><div><h3>Full browser / computer use</h3><p>Authenticated browser profiles, screenshots, controlled button/form actions and robust downloads.</p><small>IMPACT · END-TO-END WEB TASKS</small></div></article>
            <article><b>05</b><div><h3>Multi-agent orchestration</h3><p>Delegate independent tasks to helper agents, coordinate results and enforce shared budgets and permissions.</p><small>IMPACT · PARALLEL COMPLEX WORK</small></div></article>
            <article><b>06</b><div><h3>Model provider adapters</h3><p>Native Anthropic and Google Gemini adapters alongside the current OpenAI-compatible adapter.</p><small>IMPACT · PROVIDER CHOICE AND RESILIENCE</small></div></article>
            <article><b>07</b><div><h3>Evaluation and observability</h3><p>Repeatable agent benchmarks, browser end-to-end tests, traces, latency/token metrics and failure analysis.</p><small>IMPACT · MEASURABLE QUALITY AND SPEED</small></div></article>
            <article><b>08</b><div><h3>Production access controls</h3><p>Authentication, rate limiting, origin/CSRF protections and a reviewable approval flow for sensitive actions.</p><small>IMPACT · SAFE SHARED DEPLOYMENTS</small></div></article>
            <article><b>09</b><div><h3>Hooks and lifecycle automation</h3><p>Pre/post tool hooks and configurable task lifecycle actions for linting, policy checks and notifications.</p><small>IMPACT · REPEATABLE ENGINEERING WORKFLOWS</small></div></article>
          </div>
          <div className="roadmap-note"><ShieldCheck size={17}/><span><strong>Priority order:</strong> streaming + observability first, then durable checkpoints/diff review, memory learning, and stronger access controls before any public deployment.</span></div>
        </div>
      </section>}
      {page === 'settings' && <section className="panel-page settings-page">
        <div className="panel-heading"><div><div className="eyebrow">PERSONALIZE YOUR AGENT</div><h1>Rules & API key</h1><p>Set instructions Naaz should follow and manage the model key for this local workspace.</p></div></div>
        <div className="settings-grid">
          <article className="settings-card">
            <div className="settings-card-title"><ShieldCheck size={19}/><div><h2>Agent rules</h2><p>These are standing instructions in Naaz's system prompt. Naaz receives them on every chat and WebSocket agent run.</p></div></div>
            <label htmlFor="agent-rules">Your rules</label>
            <textarea id="agent-rules" className="settings-textarea" value={rules} onChange={event => setRules(event.target.value)} placeholder={"Example: Always inspect files before editing.\nKeep changes small and run tests after changes."} rows={9}/>
            <small className="field-help">Saved locally in .naaz/settings.json and applied to new agent runs immediately after saving. Do not add passwords or private information.</small>
          </article>
          <article className="settings-card">
            <div className="settings-card-title"><KeyRound size={19}/><div><h2>Model API key</h2><p>Add or replace the OpenRouter key without editing .env or restarting the server.</p></div></div>
            <div className="key-state"><span className={hasApiKey ? 'key-dot connected' : 'key-dot'}/>{hasApiKey ? 'API key configured' : 'API key not configured'}</div>
            <label htmlFor="model-api-key">OpenRouter API key</label>
            <input id="model-api-key" className="settings-input" type="password" autoComplete="new-password" value={apiKey} onChange={event => setApiKey(event.target.value)} placeholder={hasApiKey ? 'Enter a new key to replace the saved key' : 'Paste your OpenRouter API key'}/>
            <small className="field-help">The key is stored only in your local .naaz/settings.json file and is never sent back to the browser.</small>
          </article>
        </div>
          <article className="settings-card local-model-card">
            <div className="settings-card-title"><Cpu size={19}/><div><h2>Local model</h2><p>Start the local model runtime and connect Naaz automatically. For CPU-only or lower-memory machines, start with a small quantized model such as Qwen3 1.7B and an 8K context; larger models need more RAM and run slower.</p></div></div>
            <div className="key-state"><span className={modelMode==='local'?'key-dot connected':'key-dot'}/>{modelMode==='local'?'Local model active':'No local model selected'}</div>
            <label htmlFor="local-model-name">Installed model identifier</label>
            <input id="local-model-name" className="settings-input" value={localModelName} onChange={e=>setLocalModelName(e.target.value)} placeholder="qwen3-4b-instruct-2507-heretic-Q4_K_M"/>
            <label htmlFor="local-model-path">GGUF file path (optional)</label><input id="local-model-path" className="settings-input" value={localModelPath} onChange={e=>setLocalModelPath(e.target.value)} placeholder="C:\\Users\\YourName\\Downloads\\model.gguf"/><small className="field-help">Naaz automatically searches Downloads, Desktop, Documents, .lmstudio/models, models, AI and LLM. If the file is elsewhere, paste its full .gguf path here. Naaz imports a copy into LM Studio, loads it and connects the local API.</small>
            <div className="settings-actions"><button className="save-settings" onClick={()=>void connectLocalModel()} disabled={connectingLocalModel||!localModelName.trim()}><Power size={15}/>{connectingLocalModel?'Starting & connecting…':'Start & connect local model'}</button>{modelMode==='local'&&<button className="refresh-button" onClick={()=>{setModelMode('cloud');setSettingsStatus('Cloud mode selected. Save settings to apply it.');}}>Use cloud model</button>}</div>
            {localModelStatus&&<p className="settings-status" role="status">{localModelStatus}</p>}
          </article>
        <article className="settings-card update-card"><div className="settings-card-title"><Upload size={19}/><div><h2>Naaz Harness updates</h2><p>Check for a newer official GitHub release. Available updates download automatically.</p></div></div><div className="settings-actions"><button className="save-settings" onClick={()=>void checkForDesktopUpdates()} disabled={checkingUpdates}><RefreshCw size={15}/>{checkingUpdates?'Checking…':'Check for updates'}</button>{updateStatus.state==='downloaded'&&<button className="save-settings" onClick={()=>window.naazUpdater?.installUpdate()}><Power size={15}/> Restart & install update</button>}</div><p className="settings-status" role="status">{updateStatus.message}</p></article>
        <div className="settings-actions"><button className="save-settings" onClick={() => void saveSettings()} disabled={savingSettings}><Save size={16}/>{savingSettings ? 'Saving...' : 'Save settings'}</button>{settingsStatus && <span className="settings-status" role="status">{settingsStatus}</span>}</div>
      </section>}
      {page === 'skills' && <section className="panel-page"><div className="panel-heading"><div><div className="eyebrow">AGENT KNOWLEDGE</div><h1>Skills library</h1><p>Built-in skills are always active and locked. You can add custom playbooks without replacing Naaz core instructions.</p></div><div className="settings-actions"><button className="refresh-button" onClick={()=>void loadSkills()} disabled={skillsLoading}><RefreshCw size={15}/>{skillsLoading?'Loading...':'Refresh skills'}</button><label className="save-settings" htmlFor="skill-upload"><Upload size={15}/> Upload custom skill</label><input id="skill-upload" type="file" accept=".md,text/markdown" style={{display:'none'}} onChange={e=>{const file=e.target.files?.[0];void uploadSkill(file);e.currentTarget.value='';}}/></div></div><div className="skills-layout"><article className="settings-card"><h2>Add a custom skill</h2><label htmlFor="skill-name">Skill name</label><input id="skill-name" className="settings-input" value={skillName} onChange={e=>setSkillName(e.target.value)} placeholder="react-performance"/><label htmlFor="skill-content" style={{marginTop:14}}>Instructions (Markdown)</label><textarea id="skill-content" className="settings-textarea" value={skillContent} onChange={e=>setSkillContent(e.target.value)} rows={10} placeholder="# React performance&#10;&#10;When working on React apps..."/><div className="settings-actions"><button className="save-settings" disabled={!skillName.trim()||skillContent.trim().length<20} onClick={()=>void saveSkill()}><Save size={16}/> Install custom skill</button>{skillStatus&&<span className="settings-status">{skillStatus}</span>}</div></article><div className="skill-list"><h2>Active skills · {skills.length}</h2>{skillsLoading?<p className="muted">Loading installed skills…</p>:skills.length===0?<p className="muted">No skills installed yet.</p>:skills.map(x=><article className="skill-card" key={x.name}><div><b>{x.name}</b><p>{x.content.slice(0,160)}…</p></div>{x.locked?<span className="field-help">Built-in · Locked</span>:<button className="refresh-button" onClick={()=>void deleteSkill(x.name)}>Remove</button>}</article>)}</div></div><p className="field-help">Core skills ship with Naaz, load into every agent run, and cannot be replaced or removed through the app or skills API. Custom skills remain user-managed. Skill text is guidance and cannot override safety policy.</p></section>}
      {page === 'plugins' && <section className="panel-page"><div className="panel-heading"><div><div className="eyebrow">MODEL CONTEXT PROTOCOL</div><h1>MCP server connections</h1><p>Add your own MCP server or configure a ready-made integration.</p></div><div className="settings-actions"><button className="save-settings" onClick={()=>{setShowAddMcp(v=>!v);setCustomMcpStatus('');}}><Plus size={15}/> Add MCP server</button><button className="refresh-button" onClick={()=>void loadPlugins()}><RefreshCw size={15}/> Refresh</button></div></div>{showAddMcp&&<article className="settings-card" style={{marginBottom:20}}><h2>Add custom MCP server</h2><label>Server name</label><input className="settings-input" value={customMcpName} onChange={e=>setCustomMcpName(e.target.value)} placeholder="My MCP server"/><label>Server ID (optional)</label><input className="settings-input" value={customMcpId} onChange={e=>setCustomMcpId(e.target.value)} placeholder="my-mcp-server"/><label>Description</label><input className="settings-input" value={customMcpDescription} onChange={e=>setCustomMcpDescription(e.target.value)} placeholder="What this server does"/><label>Required environment variable names (one per line, optional)</label><textarea className="settings-textarea mcp-small" value={customMcpEnvKeys} onChange={e=>setCustomMcpEnvKeys(e.target.value)} placeholder="API_TOKEN&#10;ACCOUNT_ID"/><label>Transport</label><select className="settings-input" value={customMcpTransport} onChange={e=>setCustomMcpTransport(e.target.value as 'stdio'|'http')}><option value="stdio">Local process (stdio)</option><option value="http">Remote server (HTTP)</option></select>{customMcpTransport==='stdio'?<><label>Command</label><input className="settings-input" value={customMcpCommand} onChange={e=>setCustomMcpCommand(e.target.value)} placeholder="npx"/><label>Arguments (one per line)</label><textarea className="settings-textarea mcp-small" value={customMcpArgs} onChange={e=>setCustomMcpArgs(e.target.value)} placeholder="-y&#10;your-mcp-package"/></>:<><label>MCP server URL</label><input className="settings-input" value={customMcpUrl} onChange={e=>setCustomMcpUrl(e.target.value)} placeholder="https://example.com/mcp"/></>}<div className="settings-actions"><button className="save-settings" disabled={!customMcpName.trim()||(customMcpTransport==='stdio'&&!customMcpCommand.trim())||(customMcpTransport==='http'&&!customMcpUrl.trim())} onClick={()=>void addCustomMcp()}><Plus size={15}/> Add server</button><button className="refresh-button" onClick={()=>setShowAddMcp(false)}>Cancel</button>{customMcpStatus&&<span className="settings-status" role="status">{customMcpStatus}</span>}</div></article>}<div className="plugin-notice">These are saved MCP connection templates, not live sessions. Credentials are blank by default. Saving a configuration does not launch a server or grant account access.</div><div className="plugin-grid">{plugins.map(x=>{const c=pluginDrafts[x.id]??x.config;return <article className="plugin-card mcp-card" key={x.id}><div className="plugin-card-top"><span>{x.category}</span><span>{x.connected?'CONNECTED':x.configured?'CONFIG SAVED':'NOT CONFIGURED'}</span></div><h3>{x.name}</h3><p>{x.description}</p><label>Transport</label><select className="settings-input" value={c.transport} onChange={e=>updatePlugin(x.id,{transport:e.target.value as 'stdio'|'http'})}><option value="stdio">Local process (stdio)</option><option value="http">Remote server (HTTP)</option></select>{c.transport==='stdio'?<><label>Command</label><input className="settings-input" value={c.command} onChange={e=>updatePlugin(x.id,{command:e.target.value})} placeholder="npx"/><label>Arguments (one per line)</label><textarea className="settings-textarea mcp-small" value={c.args.join('\n')} onChange={e=>updatePlugin(x.id,{args:e.target.value.split('\n').filter(Boolean)})} placeholder="-y, package-name"/></>:<><label>MCP server URL</label><input className="settings-input" value={c.url} onChange={e=>updatePlugin(x.id,{url:e.target.value})} placeholder="https://your-mcp-server.example/mcp"/></>}<label>Account credentials (stored locally)</label>{[...new Set([...x.requiredEnv,...Object.keys(c.env)])].map(key=><div className="mcp-env-field" key={key}><span>{key}</span><input className="settings-input" type="password" autoComplete="new-password" value={c.env[key]??''} onChange={e=>updatePlugin(x.id,{env:{...c.env,[key]:e.target.value}})} placeholder={x.configuredEnvKeys.includes(key)?'Saved · enter a new value to replace':'Add later when connecting'}/></div>)}<small>Credentials are saved in the local .naaz folder and never returned by the API. Required: {x.requiredEnv.length?x.requiredEnv.join(', '):'None'}</small><div className="plugin-state">{x.connected?'Connected · '+x.connectedTools+' tools exposed to Naaz':x.configured?'Saved locally · awaiting connection':'Template ready · save to workspace'}</div><div className="settings-actions"><button className="save-settings" onClick={()=>void savePlugin(x.id)}><Save size={15}/> Save MCP server</button>{x.configured&&<button className="refresh-button" onClick={()=>void togglePluginConnection(x.id,x.connected)}>{x.connected?'Disconnect':'Connect'}</button>}{x.configured&&<button className="refresh-button" onClick={()=>void resetPlugin(x.id)} disabled={x.connected}>Remove</button>}</div>{pluginStatus[x.id]&&<p className="settings-status" role="status">{pluginStatus[x.id]}</p>}</article>})}</div></section>}
      {page === 'runs' && <section className="panel-page">
        <div className="panel-heading"><div><div className="eyebrow">ACTIVITY HISTORY</div><h1>Runs & events</h1><p>Review saved sessions and their agent lifecycle events.</p></div><button className="refresh-button" onClick={() => void loadSessions()}><RefreshCw size={15}/> Refresh</button></div>
        {panelError && <div className="panel-error" role="alert">{panelError}</div>}
        <section className="settings-card checkpoint-panel"><div className="settings-card-title"><Save size={18}/><div><h2>Durable workspace checkpoints</h2><p>Save selected files to local disk before risky edits. Restore returns those files to the saved state.</p></div></div><label>FILE PATHS · ONE PER LINE OR COMMA-SEPARATED</label><textarea className="settings-textarea" rows={3} value={checkpointFiles} onChange={e=>setCheckpointFiles(e.target.value)} placeholder="src/App.tsx&#10;package.json"/><label>LABEL</label><input className="settings-input" value={checkpointLabel} onChange={e=>setCheckpointLabel(e.target.value)} placeholder="Before refactoring"/><div className="settings-actions"><button className="save-settings" disabled={!checkpointFiles.trim()||checkpointLoading} onClick={()=>void createCheckpoint()}><Save size={15}/> Save checkpoint</button><button className="refresh-button" disabled={checkpointLoading} onClick={()=>void loadCheckpoints()}><RefreshCw size={14}/> Refresh</button></div>{checkpointStatus&&<p className="settings-status" role="status">{checkpointStatus}</p>}<div className="checkpoint-list">{checkpoints.map(item=><article className="checkpoint-item" key={item.id}><div><b>{item.label}</b><small>{new Date(item.createdAt).toLocaleString()} · {item.files.length} files</small><p>{item.files.join(', ')}</p></div><div className="settings-actions"><button className="refresh-button" disabled={checkpointLoading} onClick={()=>void previewCheckpoint(item.id)}>Review changes</button><button className="refresh-button" disabled={checkpointLoading} onClick={()=>void restoreCheckpoint(item.id)}>Restore</button></div>{checkpointPreviews[item.id]&&<div className="checkpoint-preview"><b>Change review · {checkpointPreviews[item.id].files.filter(file=>file.status!=='unchanged').length} changed files</b>{checkpointPreviews[item.id].files.map(file=><details key={file.path}><summary>{file.status.toUpperCase()} · {file.path}</summary><div className="checkpoint-diff-grid"><div><small>CHECKPOINT VERSION</small><pre>{file.before||'(file did not exist)'}</pre></div><div><small>CURRENT VERSION</small><pre>{file.after||'(file does not exist)'}</pre></div></div></details>)}</div>}</article>)}{!checkpoints.length&&<p className="muted">{checkpointLoading?'Loading checkpoints…':'No checkpoints saved yet.'}</p>}</div></section>
        <div className="runs-layout">
          <div className="session-list"><h3>Sessions</h3>{sessions.length === 0 ? <p className="muted">No saved sessions yet.</p> : sessions.map(item =>
            <button key={item.id} className={`session-item ${selectedSession === item.id ? 'selected' : ''}`} onClick={() => setSelectedSession(item.id)}>
              <b>{item.title || 'Untitled session'}</b><small>{new Date(item.updated_at).toLocaleString()}</small>
            </button>)}</div>
          <div className="event-list"><h3>Events</h3>{!selectedSession ? <p className="muted">Select a session to view its events.</p> : events.length === 0 ? <p className="muted">No events recorded for this session.</p> : events.map(event =>
            <article className="event-item" key={event.id}><div><b>{event.type}</b><small>{new Date(event.created_at).toLocaleString()}</small></div><pre>{event.payload}</pre></article>)}</div>
        </div>
      </section>}
    </main>
  </div>;
}
