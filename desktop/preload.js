const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pamsDesktop", Object.freeze({
  getDatabaseStatus: () => ipcRenderer.invoke("pams:database-status")
}));
