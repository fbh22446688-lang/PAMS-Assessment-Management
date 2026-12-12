"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
for(const file of ["app.js","desktop/main.js","desktop/preload.js","desktop/database.js","domain/permission-catalog.js"]){
 test(file+" parses without syntax errors",()=>{
  const source=fs.readFileSync(path.join(root,file),"utf8");
  assert.doesNotThrow(()=>new vm.Script(source,{filename:file}));
 });
}
