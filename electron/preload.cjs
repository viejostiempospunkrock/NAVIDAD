const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('navidad', {
  closeApp: () => ipcRenderer.send('navidad:close-app'),
  setFullscreen: (value) => ipcRenderer.send('navidad:set-fullscreen', Boolean(value)),
  getFullscreen: () => ipcRenderer.invoke('navidad:get-fullscreen'),
  onFullscreenChange: (callback) => {
    const listener = (_event, value) => callback(Boolean(value));
    ipcRenderer.on('navidad:fullscreen-change', listener);
    return () => ipcRenderer.removeListener('navidad:fullscreen-change', listener);
  }
});
