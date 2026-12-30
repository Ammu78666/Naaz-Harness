import { contextBridge, ipcRenderer } from 'electron';

type UpdateStatus = { state:'checking'|'available'|'not-available'|'downloading'|'downloaded'|'error'; message:string; version?:string };

contextBridge.exposeInMainWorld('naazUpdater', {
  checkForUpdates: () => ipcRenderer.invoke('naaz:check-for-updates'),
  getVersion: () => ipcRenderer.invoke('naaz:get-version'),
  installUpdate: () => ipcRenderer.send('naaz:install-update'),
  onStatus: (callback: (status: UpdateStatus) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: UpdateStatus) => callback(status);
    ipcRenderer.on('naaz:update-status', listener);
    return () => ipcRenderer.removeListener('naaz:update-status', listener);
  }
});
