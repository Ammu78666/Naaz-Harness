import { spawn, type ChildProcess } from 'node:child_process';
import { createServer, isIP } from 'node:net';
import { chromium, type Browser, type Page } from 'playwright-core';
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { safePath } from '@naaz/safety';

const MAX_TEXT = 20000;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function validateBrowserUrl(value: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('A valid absolute URL is required.'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Moli only navigates to HTTP and HTTPS URLs.');
  if (url.username || url.password) throw new Error('URLs containing credentials are not allowed.');
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) throw new Error('Local and private network destinations are blocked.');
  if (isIP(host) === 4) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 0 || parts[0] === 10 || parts[0] === 127 || (parts[0] === 169 && parts[1] === 254) ||
      (parts[0] === 172 && parts[1]! >= 16 && parts[1]! <= 31) || (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 100 && parts[1]! >= 64 && parts[1]! <= 127)) throw new Error('Private and link-local IP destinations are blocked.');
  }
  if (isIP(host) === 6 && (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80'))) {
    throw new Error('Private and link-local IP destinations are blocked.');
  }
  return url.toString();
}

function executableCandidates(): string[] {
  const configured = process.env.NAAZ_MOLI_PATH?.trim();
  const candidates = configured ? [configured] : [];
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) candidates.push(process.env.LOCALAPPDATA + '\\Moli\\bin\\moli.exe');
  candidates.push('moli');
  return candidates;
}

async function reservePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') { server.close(); throw new Error('Could not reserve a local browser port.'); }
  const port = address.port;
  await new Promise<void>(resolve => server.close(() => resolve()));
  return port;
}

export function validateBrowserProfileName(name:string):string {
  const normalized=name.trim();
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/.test(normalized))throw new Error('Profile names must contain 1–40 letters, numbers, underscores or hyphens.');
  return normalized;
}

export class MoliBrowser {
  constructor(readonly root:string='.'){}
  private process: ChildProcess | undefined;
  private browser: Browser | undefined;
  private page: Page | undefined;
  private starting: Promise<void> | undefined;

  private async start(): Promise<void> {
    if (this.browser?.isConnected()) return;
    if (this.starting) return this.starting;
    this.starting = this.startProcess();
    try { await this.starting; } finally { this.starting = undefined; }
  }

  private async startProcess(): Promise<void> {
    const port = await reservePort();
    let lastError = '';
    for (const executable of executableCandidates()) {
      const child = spawn(executable, ['serve', '--host', '127.0.0.1', '--port', String(port), '--block-private-networks'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
      let stderr = '';
      let spawnError = '';
      child.on('error', error => { spawnError = error.message; });
      child.stderr?.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-4000); });
      const readyUntil = Date.now() + 20000;
      let ready = false;
      while (Date.now() < readyUntil) {
        if (spawnError) { lastError = spawnError; break; }
        if (child.exitCode !== null) { lastError = stderr || 'Moli exited with code ' + child.exitCode + '.'; break; }
        try {
          const response = await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(1000) });
          if (response.ok) { ready = true; break; }
        } catch { /* server is still starting */ }
        await wait(200);
      }
      if (ready) {
        this.process = child;
        try {
          this.browser = await chromium.connectOverCDP('http://127.0.0.1:' + port);
          const context = this.browser.contexts()[0] ?? await this.browser.newContext();
          this.page = context.pages()[0] ?? await context.newPage();
          return;
        } catch (error) {
          child.kill();
          this.process = undefined;
          lastError = error instanceof Error ? error.message : String(error);
        }
      } else {
        child.kill();
        lastError ||= stderr || 'Moli did not start within 20 seconds.';
      }
    }
    throw new Error('Could not start Moli. Install it from https://github.com/lexmount/moli or set NAAZ_MOLI_PATH. ' + lastError);
  }

  private async currentPage(): Promise<Page> {
    await this.start();
    if (!this.page || this.page.isClosed()) {
      const context = this.browser!.contexts()[0] ?? await this.browser!.newContext();
      this.page = await context.newPage();
    }
    return this.page;
  }

  async open(input: { url: string }) {
    const url = validateBrowserUrl(input.url);
    const page = await this.currentPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const result = await page.evaluate(() => ({ title: document.title, text: document.body?.innerText ?? '' }));
    return { url: page.url(), title: result.title, text: result.text.slice(0, MAX_TEXT), truncated: result.text.length > MAX_TEXT, browser: 'Moli' };
  }

  async read() {
    const page = await this.currentPage();
    const result = await page.evaluate(() => ({ title: document.title, text: document.body?.innerText ?? '' }));
    return { url: page.url(), title: result.title, text: result.text.slice(0, MAX_TEXT), truncated: result.text.length > MAX_TEXT, browser: 'Moli' };
  }

  private validateProfileName(name:string):string { return validateBrowserProfileName(name); }

  private async profileKey():Promise<Buffer>{
    const directory=path.join(this.root,'.naaz');
    const filename=path.join(directory,'browser-profile.key');
    await fs.mkdir(directory,{recursive:true});
    try{
      const key=await fs.readFile(filename);
      if(key.length!==32)throw new Error('Browser profile encryption key is invalid. Existing encrypted profiles cannot be read.');
      return key;
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;
      const key=randomBytes(32);
      try{await fs.writeFile(filename,key,{flag:'wx',mode:0o600});await fs.chmod(filename,0o600);return key;}
      catch(writeError){if((writeError as NodeJS.ErrnoException).code==='EEXIST')return this.profileKey();throw writeError;}
    }
  }

  async saveProfile(input:{name:string}){
    const name=this.validateProfileName(input.name);await this.start();
    const context=this.browser!.contexts()[0];if(!context)throw new Error('Browser context is unavailable.');
    const state=await context.storageState({indexedDB:true});
    const key=await this.profileKey();const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key,iv);
    const encrypted=Buffer.concat([cipher.update(JSON.stringify(state),'utf8'),cipher.final()]);
    const payload=Buffer.concat([Buffer.from('NAAZ1'),iv,cipher.getAuthTag(),encrypted]);
    const directory=path.join(this.root,'.naaz','browser-profiles');await fs.mkdir(directory,{recursive:true});
    const target=path.join(directory,name+'.json.enc');const temp=target+'.'+randomBytes(6).toString('hex')+'.tmp';
    try{await fs.writeFile(temp,payload,{flag:'wx',mode:0o600});await fs.chmod(temp,0o600);try{await fs.rename(temp,target);}catch(error){const code=(error as NodeJS.ErrnoException).code;if(code!=='EEXIST'&&code!=='EPERM')throw error;await fs.rm(target,{force:true});await fs.rename(temp,target);}}
    catch(error){await fs.rm(temp,{force:true});throw error;}
    return {saved:true,name,encrypted:true,includesCookies:true,includesLocalStorage:true};
  }

  async loadProfile(input:{name:string}){
    const name=this.validateProfileName(input.name);const directory=path.join(this.root,'.naaz','browser-profiles');
    const payload=await fs.readFile(path.join(directory,name+'.json.enc'));
    if(payload.length<33||payload.subarray(0,5).toString()!=='NAAZ1')throw new Error('Browser profile file is invalid or unsupported.');
    const key=await this.profileKey();const iv=payload.subarray(5,17);const tag=payload.subarray(17,33);const decipher=createDecipheriv('aes-256-gcm',key,iv);decipher.setAuthTag(tag);
    let state:{cookies?:unknown[];origins?:Array<{origin:string;localStorage?:Array<{name:string;value:string}>}>};
    try{state=JSON.parse(Buffer.concat([decipher.update(payload.subarray(33)),decipher.final()]).toString('utf8')) as typeof state;}
    catch{throw new Error('Could not decrypt browser profile. The local encryption key may have changed.');}
    await this.start();const context=this.browser!.contexts()[0];if(!context)throw new Error('Browser context is unavailable.');
    if(state.cookies?.length)await context.addCookies(state.cookies as Parameters<typeof context.addCookies>[0]);
    const origins=state.origins??[];
    await context.addInitScript((storedOrigins:Array<{origin:string;localStorage?:Array<{name:string;value:string}>}>)=>{
      const stored=storedOrigins.find(item=>item.origin===window.location.origin);
      for(const entry of stored?.localStorage??[])try{window.localStorage.setItem(entry.name,entry.value);}catch{/* Storage can be unavailable on restricted origins. */}
    },origins);
    return {loaded:true,name,cookies:state.cookies?.length??0,origins:origins.length};
  }

  async listProfiles(){
    const directory=path.join(this.root,'.naaz','browser-profiles');
    try{return (await fs.readdir(directory)).filter(file=>/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}\.json\.enc$/.test(file)).map(file=>file.slice(0,-9));}
    catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return [];throw error;}
  }

  async deleteProfile(input:{name:string}){
    const name=this.validateProfileName(input.name);const target=path.join(this.root,'.naaz','browser-profiles',name+'.json.enc');
    await fs.rm(target);return {deleted:true,name};
  }

  async fill(input:{selector:string;value:string}){
    if(!input.selector.trim()||input.selector.length>500)throw new Error('A CSS selector of at most 500 characters is required.');
    if(input.value.length>5000)throw new Error('Browser field values are limited to 5,000 characters.');
    const page=await this.currentPage();const locator=page.locator(input.selector).first();
    const kind=await locator.evaluate(element=>{
      if(!element.isConnected||!element.getClientRects().length||element.hasAttribute('disabled')||element.closest('[inert]'))return 'blocked';
      if(element instanceof HTMLTextAreaElement)return 'textarea';
      if(element instanceof HTMLSelectElement)return 'select';
      if(element instanceof HTMLInputElement&&['text','search','email','url','tel','number','date','time'].includes(element.type))return 'input';
      return 'blocked';
    });
    if(kind==='blocked')throw new Error('Only visible enabled text inputs, textareas and selects can be filled; password, file, hidden and choice controls are blocked.');
    if(kind==='select')await locator.selectOption(input.value,{timeout:15000});
    else await locator.fill(input.value,{timeout:15000});
    return {filled:true,selector:input.selector,...await this.read()};
  }

  async pressKey(input:{key:string}){
    const allowed=new Set(['Enter','Tab','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown','Space']);
    if(!allowed.has(input.key))throw new Error('That keyboard key is not allowed by the browser interaction policy.');
    const page=await this.currentPage();await page.keyboard.press(input.key==='Space'?' ':input.key);
    return this.read();
  }

  async click(input:{selector:string}){
    if(!input.selector.trim()||input.selector.length>500)throw new Error('A CSS selector of at most 500 characters is required.');
    const page=await this.currentPage();const locator=page.locator(input.selector).first();
    const allowed=await locator.evaluate(element=>{
      if(!element.isConnected||!element.getClientRects().length)return false;
      if(element instanceof HTMLInputElement&&['password','file','hidden'].includes(element.type))return false;
      return !element.hasAttribute('disabled')&&!element.closest('[inert]');
    });
    if(!allowed)throw new Error('The selected control is not visible or is disabled.');
    await locator.click({timeout:15000});
    await page.waitForLoadState('domcontentloaded',{timeout:5000}).catch(()=>undefined);
    return this.read();
  }

  async clickLink(input: { selector: string }) {
    if (!input.selector.trim() || input.selector.length > 500) throw new Error('A CSS selector of at most 500 characters is required.');
    const page = await this.currentPage();
    const locator = page.locator(input.selector).first();
    const href = await locator.evaluate(element => {
      if (!(element instanceof HTMLAnchorElement)) throw new Error('Only links can be followed; buttons and form controls are not clickable.');
      const url = new URL(element.href);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS links can be followed.');
      return url.toString();
    });
    await page.goto(validateBrowserUrl(href), { waitUntil: 'domcontentloaded', timeout: 30000 });
    return this.read();
  }

  async typeSearch(input: { selector: string; text: string }) {
    if (!input.selector.trim() || input.selector.length > 500) throw new Error('A CSS selector of at most 500 characters is required.');
    if (input.text.length > 1000) throw new Error('Search text is limited to 1000 characters.');
    const page = await this.currentPage();
    const locator = page.locator(input.selector).first();
    const allowed = await locator.evaluate(element => {
      if (!(element instanceof HTMLInputElement)) return false;
      if (['password', 'hidden', 'file', 'submit', 'button', 'checkbox', 'radio'].includes(element.type)) return false;
      const hint = [element.type, element.name, element.id, element.placeholder, element.getAttribute('aria-label')].join(' ').toLowerCase();
      return element.type === 'search' || /search|query|keyword/.test(hint);
    });
    if (!allowed) throw new Error('Text entry is restricted to visible search/query inputs. Form submission is not performed.');
    await locator.fill(input.text);
    return { url: page.url(), filled: true, submitted: false };
  }

  async download(input:{selector:string;path:string}) {
    if(!input.selector.trim()||input.selector.length>500)throw new Error('A CSS selector of at most 500 characters is required.');
    if(!input.path.trim()||input.path.length>500)throw new Error('A project-relative download path is required.');
    const page=await this.currentPage();
    const target=await safePath(this.root,input.path);
    await fs.mkdir(path.dirname(target),{recursive:true});
    try{await fs.access(target);throw new Error('The download target already exists; choose a new path.');}catch(error){if(error instanceof Error&&error.message.includes('already exists'))throw error;}
    const locator=page.locator(input.selector).first();
    const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),locator.click({timeout:15000})]);
    validateBrowserUrl(download.url());
    const source=await download.createReadStream();if(!source)throw new Error('The browser download stream is unavailable.');
    let bytes=0;const limiter=new Transform({transform(chunk:Buffer,_encoding,callback){bytes+=chunk.length;if(bytes>25*1024*1024)callback(new Error('Downloaded file exceeds the 25 MB limit.'));else callback(null,chunk);}});
    try{await pipeline(source,limiter,createWriteStream(target,{flags:'wx'}));}catch(error){await fs.rm(target,{force:true});throw error;}
    const stat=await fs.stat(target);
    return {path:input.path,filename:download.suggestedFilename(),bytes:stat.size,downloaded:true};
  }
  async submitForm(input:{formSelector:string;fields:Record<string,string>;submitSelector?:string}) {
    if(!input.formSelector.trim()||input.formSelector.length>500)throw new Error('A CSS form selector of at most 500 characters is required.');
    const entries=Object.entries(input.fields);if(!entries.length||entries.length>20)throw new Error('Provide between 1 and 20 form fields.');
    if(entries.some(([selector,value])=>!selector.trim()||selector.length>500||value.length>2000))throw new Error('Form selectors are limited to 500 characters and field values to 2,000 characters.');
    const page=await this.currentPage();
    const form=page.locator(input.formSelector).first();
    const details=await form.evaluate(element=>{
      if(!(element instanceof HTMLFormElement))throw new Error('The selected element is not a form.');
      const sensitive=Array.from(element.elements).some(control=>control instanceof HTMLInputElement&&['password','file'].includes(control.type));
      return {action:new URL(element.action||location.href,location.href).toString(),origin:location.origin,method:element.method.toUpperCase(),target:element.target,sensitive};
    });
    const action=validateBrowserUrl(details.action);
    if(new URL(action).origin!==details.origin)throw new Error('Cross-origin form submission is blocked.');
    if(!['GET','POST'].includes(details.method)||details.target&&details.target!=='_self'||details.sensitive)throw new Error('Only same-origin GET/POST forms without password or file inputs can be submitted.');
    for(const [selector,value] of entries){
      const locator=form.locator(selector).first();
      const kind=await locator.evaluate(element=>{
        if(element instanceof HTMLInputElement){if(['text','search','email','url','tel','number'].includes(element.type)&&!element.disabled&&!element.readOnly&&element.getClientRects().length)return 'input';return 'blocked';}
        if(element instanceof HTMLTextAreaElement&&!element.disabled&&!element.readOnly&&element.getClientRects().length)return 'textarea';
        if(element instanceof HTMLSelectElement&&!element.disabled&&element.getClientRects().length)return 'select';
        return 'blocked';
      });
      if(kind==='blocked')throw new Error('Form filling is restricted to visible text inputs, textareas and selects.');
      if(kind==='select')await locator.selectOption(value);else await locator.fill(value);
    }
    if(input.submitSelector){
      const submit=form.locator(input.submitSelector).first();
      const allowed=await submit.evaluate(element=>element instanceof HTMLButtonElement?element.type==='submit':element instanceof HTMLInputElement&&element.type==='submit');
      if(!allowed)throw new Error('The submit selector must identify a submit button inside the selected form.');
      await submit.click();
    }else await form.evaluate(element=>(element as HTMLFormElement).requestSubmit());
    await page.waitForLoadState('domcontentloaded',{timeout:15000}).catch(()=>undefined);
    return this.read();
  }
  async scroll(input: { direction: 'up' | 'down'; pixels: number }) {
    const page = await this.currentPage();
    const pixels = Math.min(2000, Math.max(1, input.pixels));
    await page.evaluate(({ direction, pixels }) => window.scrollBy(0, direction === 'down' ? pixels : -pixels), { direction: input.direction, pixels });
    return { url: page.url(), direction: input.direction, pixels };
  }

  async screenshot(input: { fullPage?: boolean } = {}) {
    const page = await this.currentPage();
    const image = await page.screenshot({ type: 'png', fullPage: input.fullPage ?? false, animations: 'disabled', timeout: 15000 });
    if (image.byteLength > 3 * 1024 * 1024) throw new Error('Screenshot exceeds the 3 MB response limit. Scroll to a smaller viewport or capture the visible page.');
    return { url: page.url(), mimeType: 'image/png', base64: image.toString('base64'), bytes: image.byteLength, fullPage: input.fullPage ?? false };
  }

  async close() {
    try { await this.browser?.close(); } catch { /* process is stopped below */ }
    this.browser = undefined;
    this.page = undefined;
    const child = this.process;
    this.process = undefined;
    if (child && child.exitCode === null) {
      child.kill();
      await Promise.race([new Promise<void>(resolve => child.once('exit', () => resolve())), wait(2000)]);
    }
    return { closed: true, browser: 'Moli' };
  }

  async dispose() { await this.close(); }
}
