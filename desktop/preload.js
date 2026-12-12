const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("pamsDesktop", Object.freeze({
  getDatabaseStatus: () => ipcRenderer.invoke("pams:database-status"),
  listCompanies: (search) => ipcRenderer.invoke("pams:companies:list", search),
  saveCompany: (company) => ipcRenderer.invoke("pams:companies:save", company),
  deleteCompany: (id) => ipcRenderer.invoke("pams:companies:delete", id),
  saveAssessment: (record) => ipcRenderer.invoke("pams:assessments:save", record),
  listAssessments: () => ipcRenderer.invoke("pams:assessments:list"),
  getAssessment: (id) => ipcRenderer.invoke("pams:assessments:get", id)
}));
