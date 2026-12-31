'use strict';

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { createStorage } = require('./storage.js');

let mainWindow = null;
let storage = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 1100,
    minHeight: 760,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#F5F7FB',
    title: 'Календарь заметок',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  storage = createStorage(path.join(app.getPath('userData'), 'calendar-notes.json'));

  ipcMain.handle('storage:load', async () => storage.load());
  ipcMain.handle('storage:save', async (_event, data) => storage.save(data));

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
