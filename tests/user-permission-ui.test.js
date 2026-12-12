"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
const app=fs.readFileSync(path.join(root,"app.js"),"utf8");
const catalog=fs.readFileSync(path.join(root,"domain","permission-catalog.js"),"utf8");
test("desktop user editor renders every catalog permission exactly once",()=>{
 const match=app.match(/const EMPLOYEE_PERMISSION_GROUPS=(\[[\s\S]*?\]);/);
 assert.ok(match,"user editor permission groups must be defined");
 const uiGroups=JSON.parse(JSON.stringify(vm.runInNewContext(match[1])));
 const source=catalog.match(/const PERMISSIONS=Object\.freeze\(PERMISSION_GROUPS\.flatMap\(group=>group\.items\.map\(item=>Object\.freeze\(\{key:item\.key,module:group\.id,label:item\.label\}\)\)\)\);/);
 assert.ok(source,"permission catalog format changed; update UI parity test");
 const normalizedCatalog=catalog.replace(/\r\n/g,"\n");
 const sourceGroups=normalizedCatalog.slice(normalizedCatalog.indexOf("const PERMISSION_GROUPS=")+ "const PERMISSION_GROUPS=".length,normalizedCatalog.indexOf(";\nconst PERMISSIONS"));
 const groups=JSON.parse(sourceGroups);
 const uiKeys=uiGroups.flatMap(g=>g.items.map(([action])=>g.id+"."+action)).sort();
 const catalogKeys=groups.flatMap(g=>g.items.map(x=>x.key)).sort();
 assert.deepEqual(uiKeys,catalogKeys);
 assert.equal(new Set(uiKeys).size,uiKeys.length);
});

test("company deactivation UI uses the exact catalog permission enforced by main process",()=>{
 assert.match(app,/requirePermission\("companies\.deactivate"/);
 assert.doesNotMatch(app,/requirePermission\("companies\.delete"/);
 assert.match(catalog,/"key":\s*"companies\.deactivate"/);
});
