const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("node:path");
const { initializeDatabase, getDatabaseStatus, closeDatabase } = require("./database");

let database;

function registerDatabaseHandlers() {
  ipcMain.handle("pams:database-status", () => getDatabaseStatus(database));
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
