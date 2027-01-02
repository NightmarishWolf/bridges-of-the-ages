const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('BridgesApp', { load: n => ipcRenderer.sendSync('load', n), save: t => ipcRenderer.sendSync('save', t), ready: () => ipcRenderer.send('ready'), copy: t => ipcRenderer.send('copy', t), paste: () => ipcRenderer.send('paste') });
