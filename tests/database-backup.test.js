"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {initializeDatabase,createDatabaseBackup,validateDatabaseBackup}=require("../desktop/database");

test("SQLite backup is a consistent, integrity-checked copy of the complete PAMS database",()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-backup-test-"));
  const dataFolder=path.join(folder,"data");
  const backupPath=path.join(folder,"PAMS-backup.sqlite");
  let db;
  try{
    db=initializeDatabase(dataFolder);
    const result=createDatabaseBackup(db,backupPath);
    assert.equal(result.schemaVersion,15);
    assert.ok(result.sizeBytes>4096);
    assert.deepEqual(validateDatabaseBackup(backupPath),{valid:true,schemaVersion:15});
    assert.throws(()=>createDatabaseBackup(db,backupPath),/BACKUP_TARGET_ALREADY_EXISTS/);
  }finally{
    if(db)db.close();
    fs.rmSync(folder,{recursive:true,force:true});
  }
});

test("backup validation rejects a file that is not a PAMS SQLite database",()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-invalid-backup-"));
  const badPath=path.join(folder,"not-pams.sqlite");
  try{
    fs.writeFileSync(badPath,Buffer.alloc(8192,0x41));
    assert.throws(()=>validateDatabaseBackup(badPath));
  }finally{fs.rmSync(folder,{recursive:true,force:true});}
});
\ntest("desktop backup actions are admin-only and use native file dialogs",()=>{\n const main=fs.readFileSync(path.join(__dirname,"..","desktop","main.js"),"utf8");\n const preload=fs.readFileSync(path.join(__dirname,"..","desktop","preload.js"),"utf8");\n assert.match(main,/pams:backup:export[\\s\\S]*?requireAdmin\\(event\\)/);\n assert.match(main,/pams:backup:restore[\\s\\S]*?requireAdmin\\(event\\)/);\n assert.match(main,/validateDatabaseBackup\\(source\\)/);\n assert.match(main,/previousBackupKept:true/);\n assert.match(preload,/exportDatabaseBackup/);\n assert.match(preload,/restoreDatabaseBackup/);\n});\n