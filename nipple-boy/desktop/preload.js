'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  save: (name, data) => ipcRenderer.invoke('save', name, data),
  busy: v => ipcRenderer.send('busy', v),
  onMenu: f => ipcRenderer.on('menu', (e, id) => f(id)),
});
