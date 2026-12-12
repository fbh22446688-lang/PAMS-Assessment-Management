const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("renderer declares a restrictive Content Security Policy", () => {
  const html = read("index.html");
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /object-src 'none'/);
  assert.match(html, /base-uri 'none'/);
  assert.match(html, /connect-src 'none'/);
});

test("Electron renderer isolation and sandbox remain enabled", () => {
  const main = read(path.join("desktop", "main.js"));
  assert.match(main, /nodeIntegration:\s*false/);
  assert.match(main, /contextIsolation:\s*true/);
  assert.match(main, /sandbox:\s*true/);
  assert.match(main, /webSecurity:\s*true/);
});

test("unexpected navigation and new windows are denied", () => {
  const main = read(path.join("desktop", "main.js"));
  assert.match(main, /setWindowOpenHandler/);
  assert.match(main, /action:\s*"deny"/);
  assert.match(main, /will-navigate/);
  assert.match(main, /event\.preventDefault\(\)/);
});

test("all database IPC operations require a local authenticated top-level session",()=>{
  const main=read(path.join("desktop","main.js"));
  assert.match(main,/function requireSession\(event\)/);
  assert.match(main,/event\.senderFrame\?\.parent/);
  const handlers=[...main.matchAll(/ipcMain\.handle\("pams:(?!auth:)[^"]+"/g)].map(x=>x[0]);
  assert.ok(handlers.length>=12,"expected all database handlers to be guarded");
  for(const handler of handlers){
    const start=main.indexOf(handler),end=main.indexOf("\n  });",start);
    assert.ok(main.slice(start,end).includes("requireSession(event)"),"missing auth guard in "+handler);
  }
  assert.match(main,/ipcMain\.handle\("pams:auth:login"/);
  assert.match(main,/ipcMain\.handle\("pams:auth:setup"/);
});
