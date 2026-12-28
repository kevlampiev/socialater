import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('socialater', {
  info: () => ipcRenderer.invoke('app:info'),
  listPeople: () => ipcRenderer.invoke('people:list'),
  updatePerson: (id: number, patch: unknown) => ipcRenderer.invoke('people:update', id, patch),
  setBirthday: (id: number, day: number, month: number, year: number | null) => ipcRenderer.invoke('people:setBirthday', id, day, month, year),
  clearBirthday: (id: number) => ipcRenderer.invoke('people:clearBirthday', id),
  addChannel: (personId: number, type: string, value: string, label: string) => ipcRenderer.invoke('channel:add', personId, type, value, label),
  deleteChannel: (id: number) => ipcRenderer.invoke('channel:delete', id),
  addTouch: (personId: number, t: unknown) => ipcRenderer.invoke('touch:add', personId, t),
  today: () => ipcRenderer.invoke('today:get'),
  listGroups: () => ipcRenderer.invoke('groups:list'),
  addGroup: (name: string) => ipcRenderer.invoke('groups:add', name),
  renameGroup: (id: number, name: string) => ipcRenderer.invoke('groups:rename', id, name),
  deleteGroup: (id: number) => ipcRenderer.invoke('groups:delete', id)
});
