const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
 ping: () => ipcRenderer.invoke('ping'),
 itemsList: () => ipcRenderer.invoke('items:list'),
 itemsCreate: (data) => ipcRenderer.invoke('items:create', data),
 itemsUpdate: (id, data) => ipcRenderer.invoke('items:update', id, data),
 itemsDelete: (id) => ipcRenderer.invoke('items:delete', id),
 historyList: () => ipcRenderer.invoke('history:list'),
 historyCreate: (action) => ipcRenderer.invoke('history:create', action),
 ordersCreate: (data) => ipcRenderer.invoke('orders:create', data)
});
