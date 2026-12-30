const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('naazUpdater', {
  checkForUpdates: () => ipcRenderer.invoke('naaz:check-for-updates'),
  getVersion: () => ipcRenderer.invoke('naaz:get-version'),
  installUpdate: () => ipcRenderer.send('naaz:install-update'),
  onStatus: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('naaz:update-status', listener);
    return () => ipcRenderer.removeListener('naaz:update-status', listener);
  }
});
