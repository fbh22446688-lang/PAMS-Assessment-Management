const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("node:path");
const { initializeDatabase, getDatabaseStatus, closeDatabase, listCompanies, saveCompany, deleteCompany, listDeclarations, saveDeclaration, deleteDeclaration, saveAssessmentRecord, listAssessmentRecords, getAssessmentRecord, saveDutyComparisonSnapshot, listDutyComparisonSnapshots, searchAllRecords } = require("./database");
const { getAuthStatus, createInitialAdmin, authenticateUser } = require("./database");
const { createSession, getSession, destroySession } = require("../domain/auth-session");

let database;
const sessions = new Map();
function assertLocalMainFrame(event) {
  const url=event?.senderFrame?.url||"";
  if(!url.startsWith("file://") || !url.includes("index.html") || event.senderFrame?.parent) throw new Error("UNTRUSTED_RENDERER");
}
function requireSession(event) {
  assertLocalMainFrame(event);
  const session=getSession(sessions,event.sender.id);
  if(!session) throw new Error("AUTHENTICATION_REQUIRED");
  return session;
}

function registerDatabaseHandlers() {
  ipcMain.handle("pams:auth:status", (event) => {
    assertLocalMainFrame(event);
    return {...getAuthStatus(database),session:getSession(sessions,event.sender.id)};
  });
  ipcMain.handle("pams:auth:setup", (event, input) => {
    assertLocalMainFrame(event);
    if(!input || typeof input!=="object" || Array.isArray(input)) throw new Error("INVALID_SETUP");
    const user=createInitialAdmin(database,input);
    return createSession(sessions,event.sender.id,user);
  });
  ipcMain.handle("pams:auth:login", (event, input) => {
    assertLocalMainFrame(event);
    if(!input || typeof input!=="object" || Array.isArray(input)) throw new Error("INVALID_LOGIN");
    const user=authenticateUser(database,input.username,input.password);
    return createSession(sessions,event.sender.id,user);
  });
  ipcMain.handle("pams:auth:logout", (event) => {
    assertLocalMainFrame(event);
    destroySession(sessions,event.sender.id);
    return {success:true};
  });
  ipcMain.handle("pams:database-status", (event) => { requireSession(event); return getDatabaseStatus(database); });
  ipcMain.handle("pams:companies:list", (event, search) => {
    requireSession(event);
    if (typeof search !== "string" || search.length > 120) throw new Error("Invalid search");
    return listCompanies(database, search);
  });
  ipcMain.handle("pams:companies:save", (event, input) => {
    requireSession(event);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid company");
    for (const field of ["name","license","tin","phone","address"]) {
      if (input[field] !== undefined && (typeof input[field] !== "string" || input[field].length > 250)) throw new Error("Invalid company field");
    }
    if (input.id !== undefined && (typeof input.id !== "string" || input.id.length > 80)) throw new Error("Invalid company id");
    const company={id:input.id,name:String(input.name||"").trim(),license:String(input.license||"").trim(),tin:String(input.tin||"").trim(),phone:String(input.phone||"").trim(),address:String(input.address||"").trim()};
    if(!company.name) throw new Error("نام شرکت الزامی است.");
    return saveCompany(database,company);
  });
  ipcMain.handle("pams:companies:delete", (event,id) => {
    requireSession(event);
    if(typeof id!=="string"||id.length>80) throw new Error("Invalid company id");
    return deleteCompany(database,id);
  });

  ipcMain.handle("pams:declarations:list", (event, search) => {
    requireSession(event);
    if (typeof search !== "string" || search.length > 120) throw new Error("Invalid search");
    return listDeclarations(database, search);
  });
  ipcMain.handle("pams:declarations:save", (event, input) => {
    requireSession(event);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid declaration");
    for (const field of ["number","companyId","customs","date","status","note"]) {
      if (input[field] !== undefined && (typeof input[field] !== "string" || input[field].length > 500)) throw new Error("Invalid declaration field");
    }
    if (input.id !== undefined && (typeof input.id !== "string" || input.id.length > 80)) throw new Error("Invalid declaration id");
    const declaration = {
      id: input.id, number: String(input.number || "").trim(),
      companyId: String(input.companyId || "").trim(),
      customs: String(input.customs || "").trim(), date: String(input.date || "").trim(),
      status: String(input.status || "ثبت‌شده").trim(), note: String(input.note || "").trim()
    };
    if (!declaration.number) throw new Error("شماره اظهارنامه الزامی است.");
    if (!declaration.companyId) throw new Error("انتخاب شرکت الزامی است.");
    return saveDeclaration(database, declaration);
  });
  ipcMain.handle("pams:declarations:delete", (event, id) => {
    requireSession(event);
    if (typeof id !== "string" || id.length > 80) throw new Error("Invalid declaration id");
    return deleteDeclaration(database, id);
  });
  ipcMain.handle("pams:assessments:save", (event, input) => {
    requireSession(event);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid assessment");
    if (typeof input.id !== "string" || input.id.length > 80) throw new Error("Invalid assessment id");
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) throw new Error("Invalid assessment items");
    if (input.attachments !== undefined && (!Array.isArray(input.attachments) || input.attachments.length > 5)) throw new Error("Invalid assessment attachments");
    if (input.attachmentNote !== undefined && (typeof input.attachmentNote !== "string" || input.attachmentNote.length > 5000)) throw new Error("Invalid assessment note");
    if (!Array.isArray(input.offenderEmployees) || input.offenderEmployees.length < 1 || input.offenderEmployees.length > 20) throw new Error("حداقل یک و حداکثر بیست کارمند متخلف باید ثبت شود.");
    for (const employee of input.offenderEmployees) { if (!employee || typeof employee !== "object" || Array.isArray(employee)) throw new Error("مشخصات کارمند متخلف نامعتبر است."); for (const field of ["name","fatherName","personnelNo","management","department"]) if (typeof employee[field] !== "string" || !employee[field].trim() || employee[field].length > 200) throw new Error("مشخصات کارمند متخلف ناقص یا نامعتبر است."); }
    return saveAssessmentRecord(database, input);
  });
  ipcMain.handle("pams:assessments:list", (event) => { requireSession(event); return listAssessmentRecords(database); });
  ipcMain.handle("pams:search:all", (event, filters) => { requireSession(event); if(!filters||typeof filters!=="object"||Array.isArray(filters)) throw new Error("Invalid search filters"); return searchAllRecords(database, filters); });
  ipcMain.handle("pams:duty-comparisons:save", (event, input) => { requireSession(event); return saveDutyComparisonSnapshot(database, input); });
  ipcMain.handle("pams:duty-comparisons:list", (event, assessmentId) => { requireSession(event); return listDutyComparisonSnapshots(database, assessmentId); });
  ipcMain.handle("pams:assessments:get", (event, id) => {
    requireSession(event);
    if (typeof id !== "string" || id.length > 80) throw new Error("Invalid assessment id");
    return getAssessmentRecord(database, id);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 680,
    show: false,
    backgroundColor: "#f4f6f9",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  });

  win.once("ready-to-show", () => win.show());
  win.loadFile(path.join(__dirname, "..", "index.html"));

  win.webContents.on("did-start-navigation", (_event, _url, _isInPlace, isMainFrame) => { if(isMainFrame) destroySession(sessions,win.webContents.id); });
  win.webContents.on("destroyed", () => destroySession(sessions,win.webContents.id));

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file://") && url.includes("index.html")) return;
    if (url === win.webContents.getURL()) return;
    event.preventDefault();
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  try {
    database = initializeDatabase(app.getPath("userData"));
    registerDatabaseHandlers();
    createWindow();
  } catch (error) {
    console.error("PAMS database initialization failed:", error);
    app.quit();
    return;
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  if (database) closeDatabase(database);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
