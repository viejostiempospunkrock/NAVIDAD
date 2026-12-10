const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('navidad', {
  closeApp: () => ipcRenderer.send('navidad:close-app')
});
