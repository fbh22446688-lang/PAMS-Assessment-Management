"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {initializeDatabase,createDatabaseBackup,validateDatabaseBackup,restoreDatabaseFromBackup}=require("../desktop/database");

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

test("SQLite restore swaps in a verified snapshot and retains the previous database",()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-restore-test-"));
  const dataFolder=path.join(folder,"data");
  const backupPath=path.join(folder,"PAMS-backup.sqlite");
  let db;
  try{
    db=initializeDatabase(dataFolder);
    assert.throws(()=>restoreDatabaseFromBackup(db,dataFolder,path.join(dataFolder,"pams.sqlite")),/CANNOT_RESTORE_ACTIVE_DATABASE/);
    createDatabaseBackup(db,backupPath);
    db.exec("CREATE TABLE post_backup_marker (value TEXT)");
    db.prepare("INSERT INTO post_backup_marker (value) VALUES (?)").run("must be rolled back");
    const result=restoreDatabaseFromBackup(db,dataFolder,backupPath);
    db=result.database;
    assert.equal(result.restored,true);
    assert.ok(result.previousBackupPath&&fs.existsSync(result.previousBackupPath));
    assert.equal(db.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name='post_backup_marker'").get(),undefined);
    assert.equal(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get().version,15);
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

test("desktop backup actions are admin-only and use native file dialogs",()=>{
 const main=fs.readFileSync(path.join(__dirname,"..","desktop","main.js"),"utf8");
 const preload=fs.readFileSync(path.join(__dirname,"..","desktop","preload.js"),"utf8");
 const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
 assert.match(main,/pams:backup:export[\s\S]*?requireAdmin\(event\)/);
 assert.match(main,/pams:backup:restore[\s\S]*?requireAdmin\(event\)/);
 assert.match(main,/restoreDatabaseFromBackup\(database,userDataPath,source\)/);
 assert.match(main,/BACKUP_DESTINATION_IS_ACTIVE_DATABASE/);
 assert.match(main,/canonicalDestination=fs\.existsSync\(destination\)\?fs\.realpathSync\(destination\)/);
 assert.match(main,/previousBackupKept:Boolean\(result\.previousBackupPath\)/);
 assert.match(preload,/exportDatabaseBackup/);
 assert.match(preload,/restoreDatabaseBackup/);
 assert.match(app,/backupData.*hidden=user\.role!=="admin"/);
 assert.match(app,/restoreData.*hidden=user\.role!=="admin"/);
});
