const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("node:path");
const { initializeDatabase, getDatabaseStatus, closeDatabase, listCompanies, saveCompany, deleteCompany, listDeclarations, saveDeclaration, deleteDeclaration, saveAssessmentRecord, listAssessmentRecords, getAssessmentRecord, saveDutyComparisonSnapshot, listDutyComparisonSnapshots, searchAllRecords } = require("./database");

let database;

function registerDatabaseHandlers() {
  ipcMain.handle("pams:database-status", () => getDatabaseStatus(database));
  ipcMain.handle("pams:companies:list", (_event, search) => {
    if (typeof search !== "string" || search.length > 120) throw new Error("Invalid search");
    return listCompanies(database, search);
  });
  ipcMain.handle("pams:companies:save", (_event, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid company");
    for (const field of ["name","license","tin","phone","address"]) {
      if (input[field] !== undefined && (typeof input[field] !== "string" || input[field].length > 250)) throw new Error("Invalid company field");
    }
    if (input.id !== undefined && (typeof input.id !== "string" || input.id.length > 80)) throw new Error("Invalid company id");
    const company={id:input.id,name:String(input.name||"").trim(),license:String(input.license||"").trim(),tin:String(input.tin||"").trim(),phone:String(input.phone||"").trim(),address:String(input.address||"").trim()};
    if(!company.name) throw new Error("نام شرکت الزامی است.");
    return saveCompany(database,company);
  });
  ipcMain.handle("pams:companies:delete", (_event,id) => {
    if(typeof id!=="string"||id.length>80) throw new Error("Invalid company id");
    return deleteCompany(database,id);
  });

  ipcMain.handle("pams:declarations:list", (_event, search) => {
    if (typeof search !== "string" || search.length > 120) throw new Error("Invalid search");
    return listDeclarations(database, search);
  });
  ipcMain.handle("pams:declarations:save", (_event, input) => {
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
  ipcMain.handle("pams:declarations:delete", (_event, id) => {
    if (typeof id !== "string" || id.length > 80) throw new Error("Invalid declaration id");
    return deleteDeclaration(database, id);
  });
  ipcMain.handle("pams:assessments:save", (_event, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid assessment");
    if (typeof input.id !== "string" || input.id.length > 80) throw new Error("Invalid assessment id");
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) throw new Error("Invalid assessment items");
    if (input.attachments !== undefined && (!Array.isArray(input.attachments) || input.attachments.length > 5)) throw new Error("Invalid assessment attachments");
    if (input.attachmentNote !== undefined && (typeof input.attachmentNote !== "string" || input.attachmentNote.length > 5000)) throw new Error("Invalid assessment note");
    if (!Array.isArray(input.offenderEmployees) || input.offenderEmployees.length < 1 || input.offenderEmployees.length > 20) throw new Error("حداقل یک و حداکثر بیست کارمند متخلف باید ثبت شود.");
    for (const employee of input.offenderEmployees) { if (!employee || typeof employee !== "object" || Array.isArray(employee)) throw new Error("مشخصات کارمند متخلف نامعتبر است."); for (const field of ["name","fatherName","personnelNo","management","department"]) if (typeof employee[field] !== "string" || !employee[field].trim() || employee[field].length > 200) throw new Error("مشخصات کارمند متخلف ناقص یا نامعتبر است."); }
    return saveAssessmentRecord(database, input);
  });
  ipcMain.handle("pams:assessments:list", () => listAssessmentRecords(database));
  ipcMain.handle("pams:search:all", (_event, filters) => { if(!filters||typeof filters!=="object"||Array.isArray(filters)) throw new Error("Invalid search filters"); return searchAllRecords(database, filters); });
  ipcMain.handle("pams:duty-comparisons:save", (_event, input) => saveDutyComparisonSnapshot(database, input));
  ipcMain.handle("pams:duty-comparisons:list", (_event, assessmentId) => listDutyComparisonSnapshots(database, assessmentId));
  ipcMain.handle("pams:assessments:get", (_event, id) => {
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
