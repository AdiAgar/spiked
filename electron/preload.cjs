const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('spike', {
  platform: process.platform,
  snapshot: () => ipcRenderer.invoke('tasks:snapshot'),
  createTask: (payload) => ipcRenderer.invoke('tasks:create', payload),
  completeTask: (id) => ipcRenderer.invoke('tasks:complete', id),
  restoreTask: (id) => ipcRenderer.invoke('tasks:restore', id),
  deleteTask: (id) => ipcRenderer.invoke('tasks:delete', id),
  clearSpike: () => ipcRenderer.invoke('tasks:clear-spike'),
  updateTask: (id, patch) => ipcRenderer.invoke('tasks:update', id, patch),
  moveTask: (id, x, y) => ipcRenderer.invoke('tasks:move', id, x, y),
  toggleItem: (id, itemId, done) => ipcRenderer.invoke('tasks:toggle-item', id, itemId, done),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  onSettings: (cb) => {
    const fn = (_e, s) => cb(s);
    ipcRenderer.on('settings:changed', fn);
    return () => ipcRenderer.removeListener('settings:changed', fn);
  },
  onLayoutReset: (cb) => {
    const fn = () => cb();
    ipcRenderer.on('layout:reset', fn);
    return () => ipcRenderer.removeListener('layout:reset', fn);
  },
  onAbout: (cb) => {
    const fn = () => cb();
    ipcRenderer.on('about:open', fn);
    return () => ipcRenderer.removeListener('about:open', fn);
  },
  getShortcuts: () => ipcRenderer.invoke('shortcuts:get'),
  setShortcut: (name, accel) => ipcRenderer.invoke('shortcuts:set', name, accel),
  resetShortcuts: () => ipcRenderer.invoke('shortcuts:reset'),
  pauseShortcuts: (on) => ipcRenderer.invoke('shortcuts:pause', on),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  onShortcuts: (cb) => {
    const fn = () => cb();
    ipcRenderer.on('shortcuts:open', fn);
    return () => ipcRenderer.removeListener('shortcuts:open', fn);
  },
  setClickThrough: (on) => ipcRenderer.send('win:click-through', on),
  setShape: (rects) => ipcRenderer.send('win:shape', rects),
  minimize: () => ipcRenderer.send('win:minimize'),
  hide: () => ipcRenderer.send('win:hide'),
});
