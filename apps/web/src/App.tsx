import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, PanelLeft, Plus, Send, ShieldCheck, TerminalSquare, ChevronRight, Activity, FolderOpen, RefreshCw, Settings, KeyRound, Save, Upload, Cpu, Power, BookOpen, Search, Trash2, Pencil, X } from 'lucide-react';

type Message = { role: 'user' | 'assistant'; content: string };
type Page = 'chat' | 'tools' | 'runs' | 'settings' | 'skills' | 'plugins' | 'memory' | 'hooks' | 'observability';
type LifecycleHook = {id:string;name:string;stage:string;url:string;enabled:number|boolean;created_at:string;updated_at:string};
type ObservabilityData = {since:string;generatedAt:string;metrics:{runs:number;failedRuns:number;modelRequests:number;toolCalls:number;failedTools:number;inputTokens:number;outputTokens:number;totalTokens:number;averageModelDurationMs:number|null;averageToolDurationMs:number|null;runFailureRate:number|null;toolFailureRate:number|null;estimatedCostUsd:number|null;pricingConfigured:boolean};daily:Array<{date:string;runs:number;failures:number;modelRequests:number;toolCalls:number;inputTokens:number;outputTokens:number}>};
type Session = { id: string; title: string; created_at: string; updated_at: string };
type RunEvent = { id: string; type: string; payload: string; created_at: string };
type Skill = {name:string;content:string};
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
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Connecting');
  const [session, setSession] = useState<string>();
  const [page, setPage] = useState<Page>('chat');
  const [collapsed, setCollapsed] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>();
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [panelError, setPanelError] = useState('');
  const [observability,setObservability]=useState<ObservabilityData>(); const [observabilityError,setObservabilityError]=useState('');
  const [lifecycleHooks,setLifecycleHooks]=useState<LifecycleHook[]>([]); const [hookName,setHookName]=useState(''); const [hookStage,setHookStage]=useState('afterRun'); const [hookUrl,setHookUrl]=useState(''); const [hookStatus,setHookStatus]=useState('');
  const [memoryRecords,setMemoryRecords]=useState<MemoryRecord[]>([]); const [memoryQuery,setMemoryQuery]=useState(''); const [memoryDraft,setMemoryDraft]=useState(''); const [editingMemory,setEditingMemory]=useState<string>(); const [memoryStatus,setMemoryStatus]=useState(''); const [memoryLoading,setMemoryLoading]=useState(false);
  const [checkpoints,setCheckpoints]=useState<Checkpoint[]>([]); const [checkpointPreviews,setCheckpointPreviews]=useState<Record<string,CheckpointPreview>>({}); const [checkpointFiles,setCheckpointFiles]=useState(''); const [checkpointLabel,setCheckpointLabel]=useState(''); const [checkpointStatus,setCheckpointStatus]=useState(''); const [checkpointLoading,setCheckpointLoading]=useState(false);
  const [rules, setRules] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [modelMode,setModelMode]=useState<'cloud'|'local'>('cloud'); const [localModelName,setLocalModelName]=useState('qwen3-4b-instruct-2507-heretic-Q4_K_M'); const [localModelPath,setLocalModelPath]=useState(''); const [localModelStatus,setLocalModelStatus]=useState(''); const [connectingLocalModel,setConnectingLocalModel]=useState(false);
  const [settingsStatus, setSettingsStatus] = useState('');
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

  useEffect(() => { void checkHealth(); void loadSettings(); }, []);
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
  useEffect(() => {
    if (page === 'runs' && selectedSession) void loadEvents(selectedSession);
  }, [page, selectedSession]);

  function newSession() {
    setMessages([]);
    setSession(undefined);
    setValue('');
    setPage('chat');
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
      const response=await fetch('/api/chat/stream',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:prompt,sessionId:session})});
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

  const title = page === 'chat' ? 'Project chat' : page === 'tools' ? 'Tools & terminal' : page === 'runs' ? 'Runs & events' : page === 'plugins' ? 'MCP server connections' : page === 'skills' ? 'Skills library' : page === 'memory' ? 'Agent memory' : page === 'hooks' ? 'Lifecycle hooks' : page === 'observability' ? 'Observability' : 'Rules & API key';

  return <div className={`shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">N</div>
        <div className="brand-copy"><b>naaz</b><small>HARNESS / LOCAL AGENT</small></div>
        <button className="icon-button collapse-button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(value => !value)}><PanelLeft size={17}/></button>
      </div>
      <button className="new" onClick={newSession}><Plus size={16}/> <span>New session</span></button>
      <div className="side-label">WORKSPACE</div>
      <button className={`nav ${page === 'chat' ? 'active' : ''}`} onClick={() => setPage('chat')}><FolderOpen size={17}/> <span>Project chat</span></button>
      <button className={`nav ${page === 'tools' ? 'active' : ''}`} onClick={() => setPage('tools')}><TerminalSquare size={17}/> <span>Tools & terminal</span></button>
      <button className={`nav ${page === 'runs' ? 'active' : ''}`} onClick={() => setPage('runs')}><Activity size={17}/> <span>Runs & events</span></button>
      <button className={`nav ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')}><Settings size={17}/> <span>Rules & API key</span></button>
      <button className={`nav ${page === 'skills' ? 'active' : ''}`} onClick={() => setPage('skills')}><Bot size={17}/> <span>Skills library</span></button>\n      <button className={`nav ${page === 'memory' ? 'active' : ''}`} onClick={() => setPage('memory')}><BookOpen size={17}/> <span>Agent memory</span></button>
      <button className={`nav ${page === 'plugins' ? 'active' : ''}`} onClick={() => setPage('plugins')}><Activity size={17}/> <span>MCP servers</span></button>
      <button className={`nav ${page === 'hooks' ? 'active' : ''}`} onClick={() => setPage('hooks')}><Activity size={17}/> <span>Lifecycle hooks</span></button>
      <button className={`nav ${page === 'observability' ? 'active' : ''}`} onClick={() => setPage('observability')}><Activity size={17}/> <span>Observability</span></button>
      <div className="side-bottom">
        <div className="secure"><ShieldCheck size={17}/><span><b>Safety mode</b><small>Project tools + public web</small></span><i/></div>
        <div className="user"><div className="avatar">N</div><span><b>Naaz Harness</b><small>Local workspace</small></span></div>
      </div>
    </aside>
    <main>
      <header><div><span className="crumb">Workspace</span><ChevronRight size={14}/><b>{title}</b></div><div className={`status ${status === 'Server offline' ? 'offline' : ''}`}><i/> {status}</div></header>
      {page === 'chat' && <>
        <section className="content">
          {messages.length === 0 ? <div className="welcome">
            <div className="hero-icon"><Bot size={34}/></div>
            <div className="eyebrow">PROJECT WORKSPACE</div>
            <h1>What are we<br/><em>working on?</em></h1>
            <p>Inspect the codebase, make project-scoped changes, run validation checks and use connected MCP tools from one workspace.</p>
            <div className="suggestions">
              <button onClick={() => setValue('Inspect this project and explain its architecture.')}><FolderOpen size={16}/> Explore my codebase</button>
              <button onClick={() => setValue('Find bugs and suggest the highest-priority fixes.')}><ShieldCheck size={16}/> Review for issues</button>
            </div>
          </div> : <div className="conversation">
            {messages.map((message, index) => <article className={`message ${message.role}`} key={index}>
              <div className="bubble-avatar">{message.role === 'assistant' ? <Bot size={18}/> : 'Y'}</div>
              <div className="message-body"><label>{message.role === 'assistant' ? 'NAAZ' : 'YOU'}</label><div className="message-content"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown></div></div>
            </article>)}
            {busy && <div className="thinking"><span/><span/><span/> Naaz is thinking…</div>}
          </div>}
        </section>
        <footer><div className="composer">
          <textarea value={value} onChange={event => setValue(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); }
          }} placeholder="Ask Naaz to inspect, explain, or build…" rows={2}/>
          <button aria-label="Send message" title="Send message" disabled={!value.trim() || busy} onClick={() => void send()}><Send size={17}/></button>
        </div><div className="hint"><span>↵ to send · Shift + ↵ for new line</span><span><ShieldCheck size={13}/> Project-scoped writes, safe checks, and Moli web research are agent-enabled</span></div></footer>
      </>}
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
            <div className="settings-card-title"><Cpu size={19}/><div><h2>Local model</h2><p>Start the local model runtime and connect Naaz automatically. Supports LM Studio and Ollama on this computer.</p></div></div>
            <div className="key-state"><span className={modelMode==='local'?'key-dot connected':'key-dot'}/>{modelMode==='local'?'Local model active':'No local model selected'}</div>
            <label htmlFor="local-model-name">Installed model identifier</label>
            <input id="local-model-name" className="settings-input" value={localModelName} onChange={e=>setLocalModelName(e.target.value)} placeholder="qwen3-4b-instruct-2507-heretic-Q4_K_M"/>
            <label htmlFor="local-model-path">GGUF file path (optional)</label><input id="local-model-path" className="settings-input" value={localModelPath} onChange={e=>setLocalModelPath(e.target.value)} placeholder="C:\\Users\\YourName\\Downloads\\model.gguf"/><small className="field-help">Naaz automatically searches Downloads, Desktop, Documents, .lmstudio/models, models, AI and LLM. If the file is elsewhere, paste its full .gguf path here. Naaz imports a copy into LM Studio, loads it and connects the local API.</small>
            <div className="settings-actions"><button className="save-settings" onClick={()=>void connectLocalModel()} disabled={connectingLocalModel||!localModelName.trim()}><Power size={15}/>{connectingLocalModel?'Starting & connecting…':'Start & connect local model'}</button>{modelMode==='local'&&<button className="refresh-button" onClick={()=>{setModelMode('cloud');setSettingsStatus('Cloud mode selected. Save settings to apply it.');}}>Use cloud model</button>}</div>
            {localModelStatus&&<p className="settings-status" role="status">{localModelStatus}</p>}
          </article>
        <div className="settings-actions"><button className="save-settings" onClick={() => void saveSettings()} disabled={savingSettings}><Save size={16}/>{savingSettings ? 'Saving...' : 'Save settings'}</button>{settingsStatus && <span className="settings-status" role="status">{settingsStatus}</span>}</div>
      </section>}
      {page === 'skills' && <section className="panel-page"><div className="panel-heading"><div><div className="eyebrow">AGENT KNOWLEDGE</div><h1>Skills library</h1><p>Install reusable Markdown playbooks. Naaz loads them into every relevant agent run.</p></div><div className="settings-actions"><button className="refresh-button" onClick={()=>void loadSkills()} disabled={skillsLoading}><RefreshCw size={15}/>{skillsLoading?'Loading...':'Refresh skills'}</button><label className="save-settings" htmlFor="skill-upload"><Upload size={15}/> Upload skill</label><input id="skill-upload" type="file" accept=".md,text/markdown" style={{display:'none'}} onChange={e=>{const file=e.target.files?.[0];void uploadSkill(file);e.currentTarget.value='';}}/></div></div><div className="skills-layout"><article className="settings-card"><h2>Install a skill</h2><label htmlFor="skill-name">Skill name</label><input id="skill-name" className="settings-input" value={skillName} onChange={e=>setSkillName(e.target.value)} placeholder="react-performance"/><label htmlFor="skill-content" style={{marginTop:14}}>Instructions (Markdown)</label><textarea id="skill-content" className="settings-textarea" value={skillContent} onChange={e=>setSkillContent(e.target.value)} rows={10} placeholder="# React performance&#10;&#10;When working on React apps..."/><div className="settings-actions"><button className="save-settings" disabled={!skillName.trim()||skillContent.trim().length<20} onClick={()=>void saveSkill()}><Save size={16}/> Install skill</button>{skillStatus&&<span className="settings-status">{skillStatus}</span>}</div></article><div className="skill-list"><h2>Installed skills · {skills.length}</h2>{skillsLoading?<p className="muted">Loading installed skills…</p>:skills.length===0?<p className="muted">No skills installed yet.</p>:skills.map(x=><article className="skill-card" key={x.name}><div><b>{x.name}</b><p>{x.content.slice(0,160)}…</p></div><button className="refresh-button" onClick={()=>void deleteSkill(x.name)}>Remove</button></article>)}</div></div><p className="field-help">Naaz is instructed to research official docs and save reusable Markdown skills when it discovers a genuine knowledge gap. Skills are guidance, not executable code.</p></section>}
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
            <div className="settings-card-title"><Cpu size={19}/><div><h2>Local model</h2><p>Start the local model runtime and connect Naaz automatically. Supports LM Studio and Ollama on this computer.</p></div></div>
            <div className="key-state"><span className={modelMode==='local'?'key-dot connected':'key-dot'}/>{modelMode==='local'?'Local model active':'No local model selected'}</div>
            <label htmlFor="local-model-name">Installed model identifier</label>
            <input id="local-model-name" className="settings-input" value={localModelName} onChange={e=>setLocalModelName(e.target.value)} placeholder="qwen3-4b-instruct-2507-heretic-Q4_K_M"/>
            <label htmlFor="local-model-path">GGUF file path (optional)</label><input id="local-model-path" className="settings-input" value={localModelPath} onChange={e=>setLocalModelPath(e.target.value)} placeholder="C:\\Users\\YourName\\Downloads\\model.gguf"/><small className="field-help">Naaz automatically searches Downloads, Desktop, Documents, .lmstudio/models, models, AI and LLM. If the file is elsewhere, paste its full .gguf path here. Naaz imports a copy into LM Studio, loads it and connects the local API.</small>
            <div className="settings-actions"><button className="save-settings" onClick={()=>void connectLocalModel()} disabled={connectingLocalModel||!localModelName.trim()}><Power size={15}/>{connectingLocalModel?'Starting & connecting…':'Start & connect local model'}</button>{modelMode==='local'&&<button className="refresh-button" onClick={()=>{setModelMode('cloud');setSettingsStatus('Cloud mode selected. Save settings to apply it.');}}>Use cloud model</button>}</div>
            {localModelStatus&&<p className="settings-status" role="status">{localModelStatus}</p>}
          </article>
        <div className="settings-actions"><button className="save-settings" onClick={() => void saveSettings()} disabled={savingSettings}><Save size={16}/>{savingSettings ? 'Saving...' : 'Save settings'}</button>{settingsStatus && <span className="settings-status" role="status">{settingsStatus}</span>}</div>
      </section>}
      {page === 'skills' && <section className="panel-page"><div className="panel-heading"><div><div className="eyebrow">AGENT KNOWLEDGE</div><h1>Skills library</h1><p>Install reusable Markdown playbooks. Naaz loads them into every relevant agent run.</p></div><div className="settings-actions"><button className="refresh-button" onClick={()=>void loadSkills()} disabled={skillsLoading}><RefreshCw size={15}/>{skillsLoading?'Loading...':'Refresh skills'}</button><label className="save-settings" htmlFor="skill-upload"><Upload size={15}/> Upload skill</label><input id="skill-upload" type="file" accept=".md,text/markdown" style={{display:'none'}} onChange={e=>{const file=e.target.files?.[0];void uploadSkill(file);e.currentTarget.value='';}}/></div></div><div className="skills-layout"><article className="settings-card"><h2>Install a skill</h2><label htmlFor="skill-name">Skill name</label><input id="skill-name" className="settings-input" value={skillName} onChange={e=>setSkillName(e.target.value)} placeholder="react-performance"/><label htmlFor="skill-content" style={{marginTop:14}}>Instructions (Markdown)</label><textarea id="skill-content" className="settings-textarea" value={skillContent} onChange={e=>setSkillContent(e.target.value)} rows={10} placeholder="# React performance&#10;&#10;When working on React apps..."/><div className="settings-actions"><button className="save-settings" disabled={!skillName.trim()||skillContent.trim().length<20} onClick={()=>void saveSkill()}><Save size={16}/> Install skill</button>{skillStatus&&<span className="settings-status">{skillStatus}</span>}</div></article><div className="skill-list"><h2>Installed skills · {skills.length}</h2>{skillsLoading?<p className="muted">Loading installed skills…</p>:skills.length===0?<p className="muted">No skills installed yet.</p>:skills.map(x=><article className="skill-card" key={x.name}><div><b>{x.name}</b><p>{x.content.slice(0,160)}…</p></div><button className="refresh-button" onClick={()=>void deleteSkill(x.name)}>Remove</button></article>)}</div></div><p className="field-help">Naaz is instructed to research official docs and save reusable Markdown skills when it discovers a genuine knowledge gap. Skills are guidance, not executable code.</p></section>}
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
