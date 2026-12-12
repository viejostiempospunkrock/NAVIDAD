const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');

let mainWindow;
ipcMain.on('navidad:close-app', () => app.quit());
ipcMain.on('navidad:set-fullscreen', (_event, value) => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setFullScreen(Boolean(value));
});
ipcMain.handle('navidad:get-fullscreen', () => Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen()));

async function waitForServer(url, attempts = 40) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('El servidor local de NAVIDAD no respondió.');
}

app.whenReady().then(async () => {
  try {
    const portableDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
    const dataDir = path.join(portableDir, 'NAVIDAD-data');
    fs.mkdirSync(dataDir, { recursive: true });
    process.env.NAVIDAD_DATA_DIR = dataDir;
    process.env.PORT = '3001';

    // El servidor Express y Socket.IO se ejecutan dentro de la aplicación.
    const serverEntry = path.join(app.getAppPath(), 'server', 'index.js');
    await import(pathToFileURL(serverEntry).href);
    await waitForServer('http://127.0.0.1:3001/api/health');

    mainWindow = new BrowserWindow({
      width: 1440,
      height: 960,
      fullscreen: true,
      minWidth: 980,
      minHeight: 700,
      title: 'NAVIDAD · Trivia familiar',
      backgroundColor: '#101018',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    mainWindow.on('enter-full-screen', () => mainWindow?.webContents.send('navidad:fullscreen-change', true));
    mainWindow.on('leave-full-screen', () => mainWindow?.webContents.send('navidad:fullscreen-change', false));
    await mainWindow.loadURL('http://127.0.0.1:3001');
    mainWindow.webContents.send('navidad:fullscreen-change', mainWindow.isFullScreen());
    mainWindow.on('closed', () => { mainWindow = null; });
  } catch (error) {
    dialog.showErrorBox('No se pudo iniciar NAVIDAD', error.message || String(error));
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
