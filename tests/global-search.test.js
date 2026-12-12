const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("dashboard exposes global search with keyword and date filters", () => {
  const html = read("index.html");
  const app = read("app.js");
  for (const id of ["globalSearchQuery", "globalSearchFrom", "globalSearchTo", "globalSearchButton", "globalSearchRows"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(app, /collectBrowserSearchResults/);
  assert.match(app, /pams_assessment_draft_v1/);
  assert.match(app, /globalDateMatches/);
});

test("global search reaches SQLite through a narrow preload IPC method", () => {
  const preload = read(path.join("desktop", "preload.js"));
  const main = read(path.join("desktop", "main.js"));
  const database = read(path.join("desktop", "database.js"));
  assert.match(preload, /searchAllRecords: \(filters\) => ipcRenderer\.invoke\("pams:search:all", filters\)/);
  assert.match(main, /ipcMain\.handle\("pams:search:all"/);
  assert.match(main, /searchAllRecords \} = require\("\.\/database"\)/);
  assert.match(database, /function searchAllRecords\(db, filters = \{\}\)/);
  assert.match(database, /کارمندان متخلف:/);
  assert.match(database, /record\.offenderEmployees/);
  for (const table of ["companies", "declarations", "pams_assessment_records", "pams_duty_comparison_snapshots", "audit_events", "employees", "violations", "payments"]) {
    assert.ok(database.includes('FROM ' + table) || database.includes('FROM ' + table + ' '), "missing search source " + table);
  }
});

test("search results offer a right-click original-record action", () => {
  const html = read("index.html");
  const app = read("app.js");
  assert.match(html, /globalSearchContext/);
  assert.match(html, /باز کردن فایل اصلی/);
  assert.match(app, /addEventListener\("contextmenu"/);
  assert.match(app, /openGlobalSearchRecord/);
  assert.match(app, /globalRecordModal/);
});

test("global search filters records by the caller's permitted modules",()=>{
 const database=read(path.join("desktop","database.js"));
 const main=read(path.join("desktop","main.js"));
 assert.match(database,/allowedPages=Array\.isArray\(filters\.allowedPages\)\?new Set\(filters\.allowedPages\):null/);
 assert.match(database,/if\(allowedPages&&!allowedPages\.has\(page\)\)return/);
 assert.match(main,/const allowedPages=session\.role==="admin"\?Object\.keys\(pagePermissions\):Object\.entries\(pagePermissions\)/);
 assert.match(main,/const scopedFilters=\{\.\.\.filters,allowedPages\}/);
 assert.match(main,/scopedFilters\.allowedOfficeIds=scope/);
 assert.match(main,/searchAllRecords\(database,scopedFilters\)/);
});
