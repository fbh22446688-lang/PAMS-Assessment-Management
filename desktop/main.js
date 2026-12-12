const { app, BrowserWindow, shell, ipcMain, safeStorage, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { isTrustedAppUrl } = require("./trusted-renderer");
const { initializeDatabase, createDatabaseBackup, restoreDatabaseFromBackup, getDatabaseStatus, closeDatabase, getMessagingSecret, setMessagingSecret, getAppSecret, setAppSecret, registerPendingDevice, listTrustedDevices, listMessagingUsers, createDirectConversation, createGroupConversation, listConversations, listConversationMessages, markConversationRead, saveMessage, getMessageAttachment, getConversationKind, listCompanies, saveCompany, deleteCompany, listEmployees, getEmployee, saveEmployee, saveEmployeeAndSyncUserPermissions, setEmployeeActive, listPayments, savePayment, markPaymentReported, importLegacyEmployeePaymentRecords, listViolationRecords, getViolationRecord, saveViolationRecord, importLegacyViolationRecords, listCustomsOffices, createCustomsOffice, getUserCustomsOfficeIds, setUserCustomsScope, listDeclarations, saveDeclaration, deleteDeclaration, saveAssessmentRecord, listAssessmentRecords, listAssessmentViolationEntries, getAssessmentRecord, saveDutyComparisonSnapshot, listDutyComparisonSnapshots, searchAllRecords } = require("./database");
const { getAuthStatus, createInitialAdmin, authenticateUser, listUsers, createUser, updateUserPermissions, setUserRole, setUserActive, resetUserPassword, createPasswordRecoveryRequest, listPasswordRecoveryRequests, updatePasswordRecoveryRequest, listUserPermissions, userHasPermission, listTariffVersions, listEffectiveTariffs, saveTariffDraft, approveTariffVersion } = require("./database");
const { createSession, getSession, destroySession } = require("../domain/auth-session");
const { encryptMessage, decryptMessage, encryptBytes, decryptBytes } = require("../domain/message-crypto");
const { startLanDiscovery } = require("./lan-discovery");
const { createDeviceIdentity, createPairingRequest, serializeDeviceIdentity, restoreDeviceIdentity } = require("../domain/device-pairing");
const { calculateAssessmentFeeData } = require("../domain/excel-assessment-rules");

let database;
let lanDiscovery;
const sessions = new Map();
function assertLocalMainFrame(event) {
  const url=event?.senderFrame?.url||"";
  if(!isTrustedAppUrl(url, path.join(__dirname, "..", "index.html")) || event.senderFrame?.parent) throw new Error("UNTRUSTED_RENDERER");
}
function requireSession(event) {
  assertLocalMainFrame(event);
  const session=getSession(sessions,event.sender.id);
  if(!session) throw new Error("AUTHENTICATION_REQUIRED");
  const account=database.prepare("SELECT username,role,display_name,is_active FROM users WHERE id=?").get(session.id);
  if(!account || Number(account.is_active)!==1) { destroySession(sessions,event.sender.id); throw new Error("AUTHENTICATION_REQUIRED"); }
  session.username=account.username;session.role=account.role;session.displayName=account.display_name||account.username;
  session.permissions=listUserPermissions(database,session.id);
  sessions.set(event.sender.id,session);
  return session;
}
function auditDenied(session,permission) {
  database.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'authorization.denied','permission',?,'denied',?)")
    .run(crypto.randomUUID(),session.id,permission,JSON.stringify({permission}));
}
function revokeSessionsForUser(userId) { for(const [windowId,session] of sessions) if(session.id===userId) destroySession(sessions,windowId); }
function requirePermission(event,permission) {
  const session=requireSession(event);
  if(session.role==="admin" || userHasPermission(database,session.id,permission)) return session;
  auditDenied(session,permission);
  throw new Error("PERMISSION_DENIED");
}
function officeScope(session) { return session.role==="admin" ? null : getUserCustomsOfficeIds(database,session.id); }
function requireAdmin(event) {
  const session=requireSession(event);
  if(session.role==="admin") return session;
  auditDenied(session,"admin.required");
  throw new Error("ADMIN_REQUIRED");
}


function getLocalMessagingKey() {
  if(!safeStorage.isEncryptionAvailable())throw new Error("OS_ENCRYPTION_UNAVAILABLE");
  const saved=getMessagingSecret(database);
  if(saved){const keyText=safeStorage.decryptString(Buffer.from(saved,"base64"));const key=Buffer.from(keyText,"base64");if(key.length!==32)throw new Error("MESSAGING_KEY_INVALID");return key;}
  const key=crypto.randomBytes(32);
  setMessagingSecret(database,safeStorage.encryptString(key.toString("base64")));
  return key;
}

function getLocalDeviceIdentity() {
  if(!safeStorage.isEncryptionAvailable())throw new Error("OS_ENCRYPTION_UNAVAILABLE");
  const saved=getAppSecret(database,"local_device_identity_v1");
  if(saved){const serialized=safeStorage.decryptString(saved);return restoreDeviceIdentity(serialized);}
  const identity=createDeviceIdentity(crypto.randomUUID());
  const protectedValue=safeStorage.encryptString(serializeDeviceIdentity(identity));
  setAppSecret(database,"local_device_identity_v1",protectedValue);
  return identity;
}

function registerDatabaseHandlers() {
  ipcMain.handle("pams:backup:export", async (event) => {
    const actor=requireAdmin(event);
    const choice=await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender),{
      title:"ذخیره نسخه پشتیبان کامل PAMS",
      defaultPath:path.join(app.getPath("documents"),"PAMS-backup-"+new Date().toISOString().replace(/[:.]/g,"-")+".sqlite"),
      filters:[{name:"PAMS SQLite Backup",extensions:["sqlite"]}],
      showOverwriteConfirmation:true
    });
    if(choice.canceled||!choice.filePath)return {cancelled:true};
    const selectedPath=path.resolve(choice.filePath);
    let destination=selectedPath;
    const extensionAdded=path.extname(destination).toLowerCase()!==".sqlite";
    if(extensionAdded)destination+=".sqlite";
    if(extensionAdded&&fs.existsSync(destination))throw new Error("BACKUP_DESTINATION_ALREADY_EXISTS");
    const activeDatabasePath=path.join(app.getPath("userData"),"pams.sqlite");
    const canonicalDestination=fs.existsSync(destination)?fs.realpathSync(destination):path.join(fs.realpathSync(path.dirname(destination)),path.basename(destination));
    const canonicalActive=fs.realpathSync(activeDatabasePath);
    const destinationKey=process.platform==="win32"?canonicalDestination.toLowerCase():canonicalDestination;
    const activeKey=process.platform==="win32"?canonicalActive.toLowerCase():canonicalActive;
    if(destinationKey===activeKey)throw new Error("BACKUP_DESTINATION_IS_ACTIVE_DATABASE");
    const temporary=path.join(app.getPath("userData"),"pams-backup-"+crypto.randomUUID()+".sqlite");
    try{
      const backup=createDatabaseBackup(database,temporary);
      fs.copyFileSync(temporary,destination);
      const backupId=crypto.randomUUID();
      database.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'backup.exported','database_backup',?,'success',?)")
        .run(crypto.randomUUID(),actor.id,backupId,JSON.stringify({fileName:path.basename(destination),sizeBytes:backup.sizeBytes,schemaVersion:backup.schemaVersion}));
      return {cancelled:false,fileName:path.basename(destination),sizeBytes:backup.sizeBytes,schemaVersion:backup.schemaVersion};
    }finally{fs.rmSync(temporary,{force:true});}
  });

  ipcMain.handle("pams:backup:restore", async (event) => {
    const actor=requireAdmin(event);
    const choice=await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender),{
      title:"انتخاب نسخه پشتیبان PAMS",
      properties:["openFile"],
      filters:[{name:"PAMS SQLite Backup",extensions:["sqlite"]}]
    });
    if(choice.canceled||!choice.filePaths?.[0])return {cancelled:true};
    const source=path.resolve(choice.filePaths[0]);
    const userDataPath=app.getPath("userData");
    const result=restoreDatabaseFromBackup(database,userDataPath,source);
    database=result.database;
    if(!result.restored){
      if(!database)app.quit();
      throw result.error||new Error("DATABASE_RESTORE_FAILED");
    }
    for(const windowId of sessions.keys())destroySession(sessions,windowId);
    sessions.clear();
    const restoredActor=database.prepare("SELECT id FROM users WHERE id=? AND role='admin' AND is_active=1").get(actor.id);
    if(restoredActor)database.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'backup.restored','database_backup',?,'success',?)")
      .run(crypto.randomUUID(),actor.id,crypto.randomUUID(),JSON.stringify({schemaVersion:result.schemaVersion,sourceFileName:path.basename(source)}));
    return {cancelled:false,restored:true,schemaVersion:getDatabaseStatus(database).schemaVersion,previousBackupKept:Boolean(result.previousBackupPath)};
  });
  ipcMain.handle("pams:auth:status", (event) => {
    assertLocalMainFrame(event);
    return {...getAuthStatus(database),session:getSession(sessions,event.sender.id)};
  });
  ipcMain.handle("pams:auth:activity", (event) => { assertLocalMainFrame(event); return Boolean(getSession(sessions,event.sender.id)); });
  ipcMain.handle("pams:auth:password-recovery:submit", (event,input) => { assertLocalMainFrame(event); if(!input||typeof input!=="object"||Array.isArray(input)) throw new Error("INVALID_RECOVERY_DETAILS"); return createPasswordRecoveryRequest(database,input); });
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
  ipcMain.handle("pams:database-status", (event) => { requirePermission(event,"settings.view"); return getDatabaseStatus(database); });
  ipcMain.handle("pams:companies:list", (event, search) => {
    requirePermission(event,"companies.view");
    if (typeof search !== "string" || search.length > 120) throw new Error("Invalid search");
    return listCompanies(database, search);
  });
  ipcMain.handle("pams:companies:save", (event, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid company");
    requirePermission(event,input.id && database.prepare("SELECT 1 FROM companies WHERE id=?").get(input.id)?"companies.edit":"companies.create");
    for (const field of ["name","license","tin","phone","address"]) {
      if (input[field] !== undefined && (typeof input[field] !== "string" || input[field].length > 250)) throw new Error("Invalid company field");
    }
    if (input.id !== undefined && (typeof input.id !== "string" || input.id.length > 80)) throw new Error("Invalid company id");
    const company={id:input.id,name:String(input.name||"").trim(),license:String(input.license||"").trim(),tin:String(input.tin||"").trim(),phone:String(input.phone||"").trim(),address:String(input.address||"").trim()};
    if(!company.name) throw new Error("نام شرکت الزامی است.");
    return saveCompany(database,company);
  });
  ipcMain.handle("pams:companies:delete", (event,id) => {
    requirePermission(event,"companies.deactivate");
    if(typeof id!=="string"||id.length>80) throw new Error("Invalid company id");
    return deleteCompany(database,id);
  });

  ipcMain.handle("pams:customs-offices:list", (event) => {
    const session=requirePermission(event,"declarations.view");
    const offices=listCustomsOffices(database);
    if(session.role==="admin")return offices;
    const allowed=new Set(officeScope(session));
    return offices.filter(office=>allowed.has(office.id));
  });
  ipcMain.handle("pams:customs-offices:create", (event,input) => {
    const actor=requireAdmin(event);
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_CUSTOMS_OFFICE");
    return createCustomsOffice(database,input,actor.id);
  });
  ipcMain.handle("pams:users:customs-scope", (event,input) => {
    const actor=requireAdmin(event);
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_CUSTOMS_SCOPE");
    return setUserCustomsScope(database,input.userId,input.customsOfficeIds,actor.id);
  });
  ipcMain.handle("pams:declarations:list", (event,search) => {
    const session=requirePermission(event,"declarations.view");
    if(typeof search!=="string"||search.length>120)throw new Error("Invalid search");
    return listDeclarations(database,search,officeScope(session));
  });
  ipcMain.handle("pams:declarations:save", (event,input) => {
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Invalid declaration");
    const session=requirePermission(event,input.id&&database.prepare("SELECT 1 FROM declarations WHERE id=?").get(input.id)?"declarations.edit":"declarations.create");
    for(const field of ["number","companyId","customs","customsOfficeId","date","status","note"])if(input[field]!==undefined&&(typeof input[field]!=="string"||input[field].length>500))throw new Error("Invalid declaration field");
    if(input.id!==undefined&&(typeof input.id!=="string"||input.id.length>80))throw new Error("Invalid declaration id");
    const declaration={id:input.id,number:String(input.number||"").trim(),companyId:String(input.companyId||"").trim(),customsOfficeId:String(input.customsOfficeId||"").trim(),date:String(input.date||"").trim(),status:String(input.status||"ثبت‌شده").trim(),note:String(input.note||"").trim()};
    if(!declaration.number)throw new Error("نمبر ثبت اظهارنامه الزامی است.");
    if(!declaration.companyId)throw new Error("انتخاب شرکت الزامی است.");
    return saveDeclaration(database,declaration,officeScope(session));
  });
  ipcMain.handle("pams:declarations:delete", (event,id) => {
    const session=requirePermission(event,"declarations.delete");
    if(typeof id!=="string"||id.length>80)throw new Error("Invalid declaration id");
    return deleteDeclaration(database,id,officeScope(session));
  });

  ipcMain.handle("pams:legacy:import-employee-payments", (event,payload) => {
    const session=requirePermission(event,"users.permissions");
    if(session.role!=="admin")throw new Error("ADMIN_ONLY_LEGACY_IMPORT");
    return importLegacyEmployeePaymentRecords(database,payload,session.id);
  });
  ipcMain.handle("pams:legacy:import-violations", (event,records) => {
    const actor=requireAdmin(event);
    return importLegacyViolationRecords(database,records,actor.id);
  });
  ipcMain.handle("pams:violations:list", (event,purpose="module") => {
    if(!["module","reports"].includes(purpose))throw new Error("INVALID_VIOLATION_LIST_PURPOSE");
    const session=requirePermission(event,purpose==="reports"?"reports.view":"violations.view");
    return listViolationRecords(database,officeScope(session));
  });
  ipcMain.handle("pams:violations:save", (event,input) => {
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_VIOLATION");
    const session=requireSession(event),scope=officeScope(session);
    const existingAny=input.id?getViolationRecord(database,String(input.id)):null;
    const existing=existingAny&&scope!==null?getViolationRecord(database,String(input.id),scope):existingAny;
    if(existingAny&&!existing)throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
    if(existing){
      if(existing.status!==input.status)requirePermission(event,input.status==="تأییدشده"?"violations.confirm":"violations.review");
      if(input.status==="تأییدشده"&&String(existing.amount??"")!==String(input.amount??""))requirePermission(event,"violations.amount");
    }else{
      requirePermission(event,"violations.create");
      if(input.status==="تأییدشده")requirePermission(event,"violations.confirm");
      if(String(input.amount??"").trim())requirePermission(event,"violations.amount");
    }
    return saveViolationRecord(database,input,session.id,scope);
  });
  ipcMain.handle("pams:employees:list", (event,search="") => {
    requirePermission(event,"employees.view");
    if(typeof search!=="string"||search.length>120)throw new Error("INVALID_EMPLOYEE_SEARCH");
    return listEmployees(database,search);
  });
  ipcMain.handle("pams:employees:save", (event,input) => {
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_EMPLOYEE");
    const existing=input.id?getEmployee(database,input.id):null;
    const needsLinkedAccountAdmin=Boolean(input.linkedUserId||existing?.linkedUserId);
    const actor=needsLinkedAccountAdmin?requireAdmin(event):requirePermission(event,existing?"employees.edit":"employees.create");
    const next=Array.isArray(input.permissions)?input.permissions:[];
    if(JSON.stringify(next.slice().sort())!==JSON.stringify((existing?.permissions||[]).slice().sort()))requirePermission(event,"employees.permissions");
    return saveEmployeeAndSyncUserPermissions(database,input,actor.id);
  });
  ipcMain.handle("pams:employees:active", (event,input) => {
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_EMPLOYEE_STATUS");
    const existing=getEmployee(database,input.id);
    if(!existing)throw new Error("EMPLOYEE_NOT_FOUND");
    const actor=existing.linkedUserId?requireAdmin(event):requirePermission(event,"employees.deactivate");
    const result=setEmployeeActive(database,input.id,input.isActive,actor.id);
    if(!input.isActive&&existing.linkedUserId)revokeSessionsForUser(existing.linkedUserId);
    return result;
  });
  ipcMain.handle("pams:payments:list", (event,filter="all") => {
    requirePermission(event,"payments.view");
    return listPayments(database,filter);
  });
  ipcMain.handle("pams:payments:save", (event,input) => {
    requirePermission(event,"payments.create");
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_PAYMENT");
    return savePayment(database,input,requireSession(event).id);
  });
  ipcMain.handle("pams:payments:report", (event,id) => {
    requirePermission(event,"payments.create");
    return markPaymentReported(database,id,requireSession(event).id);
  });

  ipcMain.handle("pams:assessments:save", (event,input) => {
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Invalid assessment");
    const session=requireSession(event),scope=officeScope(session);
    const existing=input.id?getAssessmentRecord(database,input.id,scope):null;
    if(input.id&&scope!==null&&!existing)throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
    requirePermission(event,existing?"assessment.edit":"assessment.create");
    if(typeof input.id!=="string"||input.id.length>80)throw new Error("Invalid assessment id");
    if(!Array.isArray(input.items)||input.items.length<1||input.items.length>200)throw new Error("Invalid assessment items");
    if(input.attachments!==undefined&&(!Array.isArray(input.attachments)||input.attachments.length>5))throw new Error("Invalid assessment attachments");
    if(input.attachmentNote!==undefined&&(typeof input.attachmentNote!=="string"||input.attachmentNote.length>5000))throw new Error("Invalid assessment note");
    if(!Array.isArray(input.offenderEmployees) || input.offenderEmployees.length < 1 || input.offenderEmployees.length > 20)throw new Error("حداقل یک و حداکثر بیست کارمند متخلف باید ثبت شود.");
    for(const employee of input.offenderEmployees){if(!employee||typeof employee!=="object"||Array.isArray(employee))throw new Error("مشخصات کارمند متخلف نامعتبر است.");for(const field of ["name","fatherName","personnelNo","management","department"])if(typeof employee[field]!=="string"||!employee[field].trim()||employee[field].length>200)throw new Error("مشخصات کارمند متخلف ناقص یا نامعتبر است.");}
    const registerHeader=input.registerData&&typeof input.registerData==="object"&&!Array.isArray(input.registerData)?input.registerData:{};
    for(const [field,max] of [["tin",80],["declarationRegisteredAt",30],["t1RegisteredAt",30],["exitDate",30]])if(registerHeader[field]!==undefined&&(typeof registerHeader[field]!=="string"||registerHeader[field].length>max))throw new Error("INVALID_ASSESSMENT_REGISTER_HEADER_"+field.toUpperCase());
    const parentOffenderKeys=new Set(input.offenderEmployees.map(person=>[person.name,person.fatherName,person.personnelNo,person.management,person.department].join("\u001f")));
    const registerRows=input.itemRegisterRows;
    if(!Array.isArray(registerRows)||registerRows.length!==input.items.length)throw new Error("ASSESSMENT_REGISTER_ITEM_COUNT_MISMATCH");
    for(let index=0;index<registerRows.length;index++){
      const row=registerRows[index];
      if(!row||typeof row!=="object"||Array.isArray(row))throw new Error("INVALID_ASSESSMENT_REGISTER_ITEM_"+(index+1));
      for(const [field,max] of [["itemName",250],["goodsDescription",1000],["violationType",160],["paymentConfirmation",500],["remarks",2000]])if(row[field]!==undefined&&(typeof row[field]!=="string"||row[field].length>max))throw new Error("INVALID_ASSESSMENT_REGISTER_ITEM_"+(index+1)+"_"+field.toUpperCase());
      for(const field of ["writeOffUsd","writeOffAfn"])if(row[field]!==undefined&&row[field]!==""&&(typeof row[field]!=="string"||!/^\d{1,18}(?:\.\d{1,6})?$/.test(row[field])))throw new Error("INVALID_ASSESSMENT_REGISTER_AMOUNT_"+field.toUpperCase());
      if(!Array.isArray(row.offenderEmployees)||row.offenderEmployees.length<1||row.offenderEmployees.length>20)throw new Error("INVALID_ASSESSMENT_REGISTER_OFFENDERS");
      const itemOffenderKeys=new Set();for(const person of row.offenderEmployees){if(!person||typeof person!=="object"||Array.isArray(person))throw new Error("INVALID_ASSESSMENT_REGISTER_OFFENDER");for(const field of ["name","fatherName","personnelNo","management","department"])if(typeof person[field]!=="string"||!person[field].trim()||person[field].length>200)throw new Error("INVALID_ASSESSMENT_REGISTER_OFFENDER");const personKey=[person.name,person.fatherName,person.personnelNo,person.management,person.department].join("\u001f");if(!parentOffenderKeys.has(personKey))throw new Error("ASSESSMENT_REGISTER_OFFENDER_NOT_IN_CASE");if(itemOffenderKeys.has(personKey))throw new Error("DUPLICATE_ASSESSMENT_REGISTER_OFFENDER");itemOffenderKeys.add(personKey);}
    }
    if(!input.assessmentFeeData||typeof input.assessmentFeeData!=="object"||Array.isArray(input.assessmentFeeData))throw new Error("اطلاعات فیس‌ها الزامی است.");
    input.assessmentFeeData=calculateAssessmentFeeData(input.assessmentFeeData);
    return saveAssessmentRecord(database,input,scope);
  });
  ipcMain.handle("pams:assessments:list", (event) => {const session=requirePermission(event,"assessment.view");return listAssessmentRecords(database,officeScope(session));});
  ipcMain.handle("pams:offenders:employees", (event) => {const session=requirePermission(event,"employees.view");return listAssessmentViolationEntries(database,officeScope(session));});
  ipcMain.handle("pams:offenders:companies", (event) => {const session=requirePermission(event,"companies.view");return listAssessmentViolationEntries(database,officeScope(session));});
  ipcMain.handle("pams:search:all", (event,filters) => {
    const session=requirePermission(event,"dashboard.view");
    if(!filters||typeof filters!=="object"||Array.isArray(filters))throw new Error("Invalid search filters");
    const pagePermissions={companies:"companies.view",declarations:"declarations.view",assessment:"assessment.view",audit:"audit.view",employees:"employees.view",violations:"violations.view",payments:"payments.view"};
    const allowedPages=session.role==="admin"?Object.keys(pagePermissions):Object.entries(pagePermissions).filter(([,permission])=>userHasPermission(database,session.id,permission)).map(([page])=>page);
    const scope=officeScope(session);
    const scopedFilters={...filters,allowedPages};
    if(scope!==null)scopedFilters.allowedOfficeIds=scope;
    return searchAllRecords(database,scopedFilters);
  });
  ipcMain.handle("pams:duty-comparisons:save", (event,input) => { const session=requirePermission(event,"assessment.edit"); const scope=officeScope(session); const assessment=getAssessmentRecord(database,input?.assessmentId,scope); if(!assessment)throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED"); return saveDutyComparisonSnapshot(database,input); });
  ipcMain.handle("pams:duty-comparisons:list", (event,assessmentId) => { const session=requirePermission(event,"assessment.history"); if(!getAssessmentRecord(database,assessmentId,officeScope(session)))throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED"); return listDutyComparisonSnapshots(database,assessmentId); });

  ipcMain.handle("pams:sync:discovered", (event) => { requirePermission(event,"sync.view_peers"); return lanDiscovery?lanDiscovery.list():[]; });
  ipcMain.handle("pams:sync:pairing:local-request", (event) => {
    requirePermission(event,"sync.pair_device");
    const identity=getLocalDeviceIdentity();
    const request=createPairingRequest(identity);
    return {deviceId:identity.deviceId,fingerprint:identity.fingerprint,request};
  });
  ipcMain.handle("pams:sync:pairing:import-request", (event,input) => {
    const actor=requirePermission(event,"sync.pair_device");
    if(!input||typeof input!=="object"||Array.isArray(input)||typeof input.displayName!=="string"||typeof input.requestJson!=="string"||input.requestJson.length>12000)throw new Error("INVALID_PAIRING_IMPORT");
    let request;try{request=JSON.parse(input.requestJson);}catch{throw new Error("INVALID_PAIRING_JSON");}
    if(request?.deviceId===getLocalDeviceIdentity().deviceId)throw new Error("CANNOT_REGISTER_LOCAL_DEVICE_AS_PEER");
    const result=registerPendingDevice(database,request,input.displayName,actor.id);
    database.prepare("UPDATE devices SET paired_by=NULL WHERE id=?").run(result.deviceId);
    return {...result,importedBy:actor.id,approvalState:"waiting_for_secure_handshake"};
  });

  ipcMain.handle("pams:sync:trusted:list", (event) => { requirePermission(event,"sync.view_peers"); return listTrustedDevices(database); });

  ipcMain.handle("pams:messaging:users", (event) => {
    const session=requirePermission(event,"messaging.view");
    return listMessagingUsers(database,session.id);
  });
  ipcMain.handle("pams:messaging:conversations", (event) => {
    const session=requirePermission(event,"messaging.view");
    return listConversations(database,session.id);
  });
  ipcMain.handle("pams:messaging:direct:create", (event,targetUserId) => {
    const session=requirePermission(event,"messaging.send_private");
    return createDirectConversation(database,targetUserId,session.id);
  });
  ipcMain.handle("pams:messaging:group:create", (event,input) => {
    const session=requirePermission(event,"messaging.create_group");
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_GROUP_DETAILS");
    const kind=input.kind==="announcement"?"announcement":"group";
    requirePermission(event,kind==="announcement"?"messaging.send_announcement":"messaging.send_group");
    return createGroupConversation(database,input.title,input.memberIds,session.id,kind);
  });
  ipcMain.handle("pams:messaging:messages", (event,conversationId) => {
    const session=requirePermission(event,"messaging.view");
    const rows=listConversationMessages(database,conversationId,session.id,200);
    const key=getLocalMessagingKey();
    return rows.map(row=>({...row,body:row.bodyCiphertext?decryptMessage(row.bodyCiphertext,key,row.conversationId):"",bodyCiphertext:undefined}));
  });
  ipcMain.handle("pams:messaging:read", (event,conversationId) => {
    const session=requirePermission(event,"messaging.view");
    return markConversationRead(database,conversationId,session.id);
  });
  ipcMain.handle("pams:messaging:send", (event,input) => {
    const session=requireSession(event);
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_MESSAGE");
    if(typeof input.conversationId!=="string"||input.conversationId.length>80)throw new Error("INVALID_MESSAGE");
    const conversation=getConversationKind(database,input.conversationId,session.id);
    requirePermission(event,conversation.kind==="direct"?"messaging.send_private":"messaging.send_group");
    const body=String(input.body||"").trim();
    if(body.length>180*1024)throw new Error("MESSAGE_TOO_LARGE");
    const incoming=Array.isArray(input.attachments)?input.attachments:[];
    if(incoming.length>5)throw new Error("TOO_MANY_ATTACHMENTS");
    if(incoming.length)requirePermission(event,"messaging.send_attachment");
    const key=getLocalMessagingKey();
    const bodyCiphertext=body?encryptMessage(body,key,conversation.id):"";
    let total=0;
    const attachments=incoming.map(file=>{
      if(!file||typeof file!=="object"||typeof file.fileName!=="string"||typeof file.mimeType!=="string"||typeof file.dataBase64!=="string")throw new Error("INVALID_MESSAGE_ATTACHMENT");
      const fileName=path.basename(file.fileName).replace(/[\\/\\0-\\r\\n]/g,"_").slice(0,180);
      const allowed=new Set(["application/pdf","image/jpeg","image/png","image/webp","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
      if(!fileName||!allowed.has(file.mimeType))throw new Error("ATTACHMENT_TYPE_NOT_ALLOWED");
      if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.dataBase64))throw new Error("INVALID_ATTACHMENT_ENCODING");
      const data=Buffer.from(file.dataBase64,"base64");total+=data.length;
      if(!data.length||data.length>5*1024*1024||total>10*1024*1024)throw new Error("ATTACHMENT_SIZE_LIMIT");
      const id=crypto.randomUUID();
      return {id,fileName,mimeType:file.mimeType,sizeBytes:data.length,sha256:crypto.createHash("sha256").update(data).digest("hex"),encryptedData:encryptBytes(data,key,conversation.id,id)};
    });
    if(!body&&!attachments.length)throw new Error("EMPTY_MESSAGE");
    return saveMessage(database,{conversationId:conversation.id,bodyCiphertext,attachments},session.id);
  });
  ipcMain.handle("pams:messaging:attachment:download", (event,attachmentId) => {
    const session=requirePermission(event,"messaging.download_attachment");
    const file=getMessageAttachment(database,attachmentId,session.id);
    const data=decryptBytes(file.encryptedData,getLocalMessagingKey(),file.conversationId,file.id);
    if(crypto.createHash("sha256").update(data).digest("hex")!==file.sha256)throw new Error("ATTACHMENT_INTEGRITY_FAILED");
    return {fileName:file.fileName,mimeType:file.mimeType,dataBase64:data.toString("base64")};
  });

  ipcMain.handle("pams:tariffs:list", (event) => { requireAdmin(event); return listTariffVersions(database,true); });
  ipcMain.handle("pams:tariffs:effective", (event,asOfDate) => { requireAdmin(event); return listEffectiveTariffs(database,asOfDate); });
  ipcMain.handle("pams:tariffs:draft:save", (event,input) => { const actor=requireAdmin(event); if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_TARIFF_DRAFT"); return saveTariffDraft(database,input,actor.id); });
  ipcMain.handle("pams:tariffs:approve", (event,versionId) => { const actor=requireAdmin(event); return approveTariffVersion(database,versionId,actor.id); });
  ipcMain.handle("pams:users:list", (event) => { requireAdmin(event); return listUsers(database); });
  ipcMain.handle("pams:password-recovery:list", (event) => { requireAdmin(event); return listPasswordRecoveryRequests(database); });
  ipcMain.handle("pams:password-recovery:update", (event,input) => { const actor=requireAdmin(event); if(!input||typeof input!=="object"||Array.isArray(input)) throw new Error("INVALID_RECOVERY_STATUS"); return updatePasswordRecoveryRequest(database,input.requestId,input.status,input.note,actor.id); });
  ipcMain.handle("pams:users:create", (event, input) => { const actor=requireAdmin(event); if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_USER"); return createUser(database,input,actor.id); });
  ipcMain.handle("pams:users:permissions", (event, input) => { const actor=requireAdmin(event); if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_PERMISSION_LIST"); return updateUserPermissions(database,input.userId,input.permissions,actor.id); });
  ipcMain.handle("pams:users:role", (event, input) => { const actor=requireAdmin(event); if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_USER_ROLE"); return setUserRole(database,input.userId,input.role,actor.id); });
  ipcMain.handle("pams:users:active", (event, input) => { const actor=requireAdmin(event); if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_USER_STATUS"); const result=setUserActive(database,input.userId,input.isActive,actor.id); if(!result.isActive)revokeSessionsForUser(result.userId); return result; });
  ipcMain.handle("pams:users:password-reset", (event, input) => { const actor=requireAdmin(event); if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_PASSWORD_RESET"); const result=resetUserPassword(database,input.userId,input.password,actor.id); revokeSessionsForUser(result.userId); return result; });
  ipcMain.handle("pams:assessments:get", (event,id) => {
    const session=requirePermission(event,"assessment.view");
    if(typeof id!=="string"||id.length>80)throw new Error("Invalid assessment id");
    return getAssessmentRecord(database,id,officeScope(session));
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
    if (isTrustedAppUrl(url, path.join(__dirname, "..", "index.html"))) return;
    event.preventDefault();
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  try {
    database = initializeDatabase(app.getPath("userData"));
    lanDiscovery = startLanDiscovery({deviceName:"PAMS"});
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
  if (lanDiscovery) lanDiscovery.close();
  if (database) closeDatabase(database);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
