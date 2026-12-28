import { app, BrowserWindow, shell } from 'electron';
import { buildServer } from '@naaz/server';
import fs from 'node:fs/promises';
import path from 'node:path';

let server:Awaited<ReturnType<typeof buildServer>>|undefined;
let mainWindow:BrowserWindow|undefined;

async function createWindow(){
  const userData=app.getPath('userData');
  const workspace=path.join(userData,'workspace');
  await fs.mkdir(workspace,{recursive:true});
  const webRoot=path.join(app.getAppPath(),'web');
  if(!server){
    server=await buildServer({root:workspace,databasePath:path.join(userData,'naaz.sqlite'),webRoot});
    await server.listen({port:0,host:'127.0.0.1'});
  }
  const address=server.server.address();
  if(!address||typeof address==='string')throw new Error('Naaz local server did not expose its listening port.');
  const origin='http://127.0.0.1:'+address.port;
  // Trust only this app instance's exact loopback origin; retain any configured trusted origins.
  const trustedOrigins=new Set((process.env.NAAZ_ALLOWED_ORIGINS??'').split(',').map(value=>value.trim()).filter(Boolean));
  trustedOrigins.add(origin);
  process.env.NAAZ_ALLOWED_ORIGINS=[...trustedOrigins].join(',');
  mainWindow=new BrowserWindow({
    width:1440,height:960,minWidth:900,minHeight:640,show:false,
    title:'Naaz Harness',
    webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}
  });
  mainWindow.once('ready-to-show',()=>mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(({url})=>{void shell.openExternal(url);return {action:'deny'};});
  mainWindow.webContents.on('will-navigate',(event,url)=>{
    if(!url.startsWith(origin+'/')&&url!==origin){event.preventDefault();void shell.openExternal(url);}
  });
  await mainWindow.loadURL(origin);
}

app.whenReady().then(createWindow).catch(error=>{
  console.error('Naaz Harness desktop startup failed:',error);
  app.quit();
});
app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)void createWindow();});
app.on('before-quit',()=>{if(server)void server.close();});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
