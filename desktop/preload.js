const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("pamsDesktop", Object.freeze({
  getAuthStatus: () => ipcRenderer.invoke("pams:auth:status"),
  setupAdmin: (credentials) => ipcRenderer.invoke("pams:auth:setup", credentials),
  login: (credentials) => ipcRenderer.invoke("pams:auth:login", credentials),
  logout: () => ipcRenderer.invoke("pams:auth:logout"),
  getDatabaseStatus: () => ipcRenderer.invoke("pams:database-status"),
  listCompanies: (search) => ipcRenderer.invoke("pams:companies:list", search),
  saveCompany: (company) => ipcRenderer.invoke("pams:companies:save", company),
  deleteCompany: (id) => ipcRenderer.invoke("pams:companies:delete", id),
  listDeclarations: (search) => ipcRenderer.invoke("pams:declarations:list", search),
  saveDeclaration: (declaration) => ipcRenderer.invoke("pams:declarations:save", declaration),
  deleteDeclaration: (id) => ipcRenderer.invoke("pams:declarations:delete", id),
  saveAssessment: (record) => ipcRenderer.invoke("pams:assessments:save", record),
  listAssessments: () => ipcRenderer.invoke("pams:assessments:list"),
  getAssessment: (id) => ipcRenderer.invoke("pams:assessments:get", id),
  saveDutyComparison: (snapshot) => ipcRenderer.invoke("pams:duty-comparisons:save", snapshot),
  listDutyComparisons: (assessmentId) => ipcRenderer.invoke("pams:duty-comparisons:list", assessmentId),
  searchAllRecords: (filters) => ipcRenderer.invoke("pams:search:all", filters)
}));
