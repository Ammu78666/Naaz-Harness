import { app, BrowserWindow, shell, ipcMain } from 'electron';
import updaterPackage from 'electron-updater';
const { autoUpdater } = updaterPackage;
import { buildServer } from '@naaz/server';
import fs from 'node:fs/promises';
import path from 'node:path';

let server:Awaited<ReturnType<typeof buildServer>>|undefined;
let mainWindow:BrowserWindow|undefined;

autoUpdater.autoDownload=true;
autoUpdater.autoInstallOnAppQuit=true;
autoUpdater.on('checking-for-update',()=>mainWindow?.webContents.send('naaz:update-status',{state:'checking',message:'Checking for updates…'}));
autoUpdater.on('update-available',info=>mainWindow?.webContents.send('naaz:update-status',{state:'available',version:info.version,message:'Version '+info.version+' found. Downloading…'}));
autoUpdater.on('update-not-available',info=>mainWindow?.webContents.send('naaz:update-status',{state:'not-available',version:info.version,message:'Naaz Harness is up to date. Installed version: '+app.getVersion()+'. Latest published version: '+info.version+'.'}));
autoUpdater.on('download-progress',progress=>mainWindow?.webContents.send('naaz:update-status',{state:'downloading',message:'Downloading update: '+Math.round(progress.percent)+'%'}));
autoUpdater.on('update-downloaded',info=>mainWindow?.webContents.send('naaz:update-status',{state:'downloaded',version:info.version,message:'Update '+info.version+' downloaded. Restart to install.'}));
autoUpdater.on('error',error=>mainWindow?.webContents.send('naaz:update-status',{state:'error',message:'Update failed: '+error.message}));
ipcMain.handle('naaz:check-for-updates',async()=>{if(!app.isPackaged)throw new Error('Install the packaged desktop app to use automatic updates.');try{return await autoUpdater.checkForUpdates();}catch(error){const message=error instanceof Error?error.message:'Unknown update error';mainWindow?.webContents.send('naaz:update-status',{state:'error',message:'Could not check GitHub Releases: '+message});throw error;}});
ipcMain.handle('naaz:get-version',()=>app.getVersion());
ipcMain.on('naaz:install-update',()=>autoUpdater.quitAndInstall());

async function createWindow(){
  const userData=app.getPath('userData');
  const workspace=path.join(userData,'workspace');
  await fs.mkdir(workspace,{recursive:true});
  const webRoot=path.join(app.getAppPath(),'web');
  if(!server){
    const skillsRoot=app.isPackaged?path.join(process.resourcesPath,'skills'):path.resolve(app.getAppPath(),'../../skills');
    server=await buildServer({root:workspace,databasePath:path.join(userData,'naaz.sqlite'),webRoot,skillsRoot});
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
    webPreferences:{preload:path.join(app.getAppPath(),'dist','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}
  });
  mainWindow.once('ready-to-show',()=>mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(({url})=>{void shell.openExternal(url);return {action:'deny'};});
  mainWindow.webContents.on('will-navigate',(event,url)=>{
    if(!url.startsWith(origin+'/')&&url!==origin){event.preventDefault();void shell.openExternal(url);}
  });
  await mainWindow.loadURL(origin);
}

app.whenReady().then(createWindow).then(()=>{
  if(app.isPackaged){
    const check=()=>{void autoUpdater.checkForUpdates().catch(error=>console.warn('Naaz update check failed:',error));};
    const startupCheck=setTimeout(check,8000);startupCheck.unref();
    const periodicCheck=setInterval(check,6*60*60*1000);periodicCheck.unref();
  }
}).catch(error=>{
  console.error('Naaz Harness desktop startup failed:',error);
  app.quit();
});
app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)void createWindow();});
app.on('before-quit',()=>{if(server)void server.close();});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
