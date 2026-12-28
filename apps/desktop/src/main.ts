import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import * as core from '@socialater/core';

let win: BrowserWindow | null = null;
let db: core.DB | null = null;

function getDb(): core.DB {
  if (!db) db = core.openDb(core.defaultDbPath());
  return db;
}

function registerIpc(): void {
  ipcMain.handle('app:info', () => ({ dbPath: core.defaultDbPath(), version: app.getVersion() }));
  ipcMain.handle('people:list', () => core.listPeople(getDb()));
  ipcMain.handle('people:update', (_e, id: number, patch: core.PersonPatch) => core.updatePerson(getDb(), id, patch));
  ipcMain.handle('people:setBirthday', (_e, id: number, day: number, month: number, year: number | null) =>
    core.setBirthday(getDb(), id, day, month, year));
  ipcMain.handle('people:clearBirthday', (_e, id: number) => core.clearBirthday(getDb(), id));
  ipcMain.handle('channel:add', (_e, personId: number, type: string, value: string, label: string) =>
    core.addChannel(getDb(), personId, type, value, label));
  ipcMain.handle('channel:delete', (_e, id: number) => core.deleteChannel(getDb(), id));
  ipcMain.handle('touch:add', (_e, personId: number, t: { channel?: string; direction?: 'out' | 'in'; summary?: string }) =>
    core.addTouch(getDb(), personId, t));
  ipcMain.handle('today:get', () => core.today(getDb()));
  // группы — редактируемые пользователем
  ipcMain.handle('groups:list', () => core.listGroups(getDb()));
  ipcMain.handle('groups:add', (_e, name: string) => core.addGroup(getDb(), name));
  ipcMain.handle('groups:rename', (_e, id: number, name: string) => core.renameGroup(getDb(), id, name));
  ipcMain.handle('groups:delete', (_e, id: number) => core.deleteGroup(getDb(), id));
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1280,
    height: 840,
    title: 'Socialater',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  const devUrl = process.env.SOCIALATER_DEV_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(path.join(__dirname, '..', '..', 'ui', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
