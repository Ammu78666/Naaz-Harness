import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, PanelLeft, Plus, Send, ShieldCheck, TerminalSquare, ChevronRight, Activity, FolderOpen, RefreshCw, Settings, KeyRound, Save, Upload, Cpu, Power } from 'lucide-react';

type Message = { role: 'user' | 'assistant'; content: string };
type Page = 'chat' | 'tools' | 'runs' | 'settings' | 'skills' | 'plugins';
type Session = { id: string; title: string; created_at: string; updated_at: string };
type RunEvent = { id: string; type: string; payload: string; created_at: string };
type Skill = {name:string;content:string};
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
  }, [page]);
  useEffect(() => {
    if (page === 'runs') void loadSessions();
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
    const prompt = value.trim();
    if (!prompt || busy) return;
    setValue('');
    setMessages(current => [...current, { role: 'user', content: prompt }]);
    setBusy(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: prompt, sessionId: session })
      });
      const data = await readJson<{ sessionId?: string; messages?: string[]; error?: string }>(response);
      if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
      if (data.sessionId) setSession(data.sessionId);
      const answer = data.messages?.at(-1) ?? 'Completed.';
      setMessages(current => [...current, { role: 'assistant', content: answer }]);
    } catch (error) {
      setMessages(current => [...current, {
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
      }]);
    } finally {
      setBusy(false);
    }
  }

  const title = page === 'chat' ? 'Project chat' : page === 'tools' ? 'Tools & terminal' : page === 'runs' ? 'Runs & events' : page === 'plugins' ? 'MCP server connections' : page === 'skills' ? 'Skills library' : 'Rules & API key';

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
      <button className={`nav ${page === 'skills' ? 'active' : ''}`} onClick={() => setPage('skills')}><Bot size={17}/> <span>Skills library</span></button>
      <button className={`nav ${page === 'plugins' ? 'active' : ''}`} onClick={() => setPage('plugins')}><Activity size={17}/> <span>MCP servers</span></button>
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
            <div className="eyebrow">YOUR LOCAL AI ENGINEERING PARTNER</div>
            <h1>Build something<br/><em>remarkable.</em></h1>
            <p>Naaz can inspect and change your project, run safe checks, and research public websites with its Moli headless browser.</p>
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
      {page === 'tools' && <section className="panel-page tools-page">
        <div className="panel-heading"><div><div className="eyebrow">NAAZ AGENT / CAPABILITY REGISTRY</div><h1>Tools & terminal</h1><p>The working set Naaz uses to understand a project, make scoped changes, verify results and research public information.</p></div><div className="tool-registry-mark"><span className="registry-led"/><span>LOCAL TOOL REGISTRY</span><b>ACTIVE</b></div></div>
        <div className="tool-overview">
          <div className="tool-overview-copy"><div className="tool-kicker">AGENT OPERATING LOOP</div><h2>From project context<br/><em>to verified changes.</em></h2><p>Naaz combines workspace access, controlled execution and browser research. Each capability has a defined boundary.</p><div className="tool-overview-foot"><span><i/> WORKSPACE SCOPED</span><span>POLICY CONTROLLED</span></div></div>
          <div className="agent-flow" aria-label="Agent workflow">
            <div className="flow-heading"><span>EXECUTION SEQUENCE</span><span>01 — 04</span></div>
            <div className="flow-step"><b>01</b><span><strong>Inspect</strong><small>Read files and map the project</small></span><FolderOpen size={18}/></div>
            <div className="flow-connector"/>
            <div className="flow-step"><b>02</b><span><strong>Locate</strong><small>Search code and relevant text</small></span><Activity size={18}/></div>
            <div className="flow-connector"/>
            <div className="flow-step"><b>03</b><span><strong>Modify</strong><small>Create or edit project files</small></span><ShieldCheck size={18}/></div>
            <div className="flow-connector"/>
            <div className="flow-step"><b>04</b><span><strong>Verify</strong><small>Run approved validation commands</small></span><TerminalSquare size={18}/></div>
          </div>
        </div>
        <div className="tool-section-heading"><div><span className="tool-kicker">AVAILABLE IN THIS WORKSPACE</span><h2>Capability modules</h2></div><span className="tool-count">06 MODULES / 04 GROUPS</span></div>
        <div className="capability-grid">
          <article className="capability-card capability-featured"><div className="capability-top"><span>01 / WORKSPACE</span><span className="capability-state"><i/> AVAILABLE</span></div><div className="capability-icon"><FolderOpen size={22}/></div><h3>Read & inspect files</h3><p>Read UTF-8 files from the configured project root to understand source code, configuration and documentation.</p><div className="capability-meta"><span>READ ACCESS</span><span>PROJECT ROOT ONLY</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>02 / WORKSPACE</span><span className="capability-state"><i/> AVAILABLE</span></div><div className="capability-icon"><FolderOpen size={22}/></div><h3>Browse project files</h3><p>List project files while excluding dependency and build folders.</p><div className="capability-meta"><span>FILE DISCOVERY</span><span>FILTERED RESULTS</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>03 / SEARCH</span><span className="capability-state"><i/> AVAILABLE</span></div><div className="capability-icon"><Activity size={22}/></div><h3>Search source text</h3><p>Find matching text across project files to trace symbols, settings and implementation details.</p><div className="capability-meta"><span>CODE SEARCH</span><span>PROJECT ROOT ONLY</span></div></article>
          <article className="capability-card capability-restricted"><div className="capability-top"><span>04 / EXECUTION</span><span className="capability-state amber"><i/> RESTRICTED</span></div><div className="capability-icon"><TerminalSquare size={22}/></div><h3>Validation commands</h3><p>Run a fixed allowlist of safe validation commands. Unrestricted shell access is disabled.</p><div className="capability-meta"><span>ALLOWLIST ONLY</span><span>NO OPEN SHELL</span></div></article>
          <article className="capability-card"><div className="capability-top"><span>05 / WORKSPACE</span><span className="capability-state"><i/> AVAILABLE</span></div><div className="capability-icon"><ShieldCheck size={22}/></div><h3>Scoped file editing</h3><p>Create and edit files inside the configured project folder. Changes stay within the workspace boundary.</p><div className="capability-meta"><span>READ / WRITE</span><span>PROJECT SCOPED</span></div></article>
          <article className="capability-card capability-browser"><div className="capability-top"><span>06 / RESEARCH</span><span className="capability-state"><i/> AVAILABLE</span></div><div className="capability-icon"><Activity size={22}/></div><h3>Moli web browser</h3><p>Open public websites, read rendered page text, follow links, fill search inputs without submitting forms, and scroll. Private networks are blocked.</p><div className="capability-meta"><span>HEADLESS BROWSER</span><span>PUBLIC WEB ONLY</span></div></article>
        </div>
        <div className="tool-security-strip"><ShieldCheck size={18}/><div><b>Boundaries are intentional.</b><span>Workspace file access stays project-scoped, command execution is allowlisted, and browser access blocks private networks.</span></div><span className="security-stamp">NAAZ / POLICY</span></div>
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
