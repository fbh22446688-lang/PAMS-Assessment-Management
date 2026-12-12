const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { verifyPairingRequest } = require("../domain/device-pairing");
const { validateUsername, validatePassword, hashPassword, verifyPassword } = require("../domain/password-auth");
const { PERMISSIONS, PERMISSION_KEYS } = require("../domain/permission-catalog");

const MIGRATION_VERSION = 19;
const MIGRATION_DIR = path.join(__dirname, "..", "database", "migrations");

function applyMigration(db, version, name, filename) {
  const applied = db.prepare("SELECT 1 AS found FROM schema_migrations WHERE version = ?").get(version);
  if (applied) return;
  const sql = fs.readFileSync(path.join(MIGRATION_DIR, filename), "utf8");
  db.exec("BEGIN IMMEDIATE;");
  try {
    db.exec(sql);
    db.prepare("INSERT INTO schema_migrations (version, name) VALUES (?, ?)").run(version, name);
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

function initializeDatabase(userDataPath) {
  fs.mkdirSync(userDataPath, { recursive: true });
  const databasePath = path.join(userDataPath, "pams.sqlite");
  const db = new DatabaseSync(databasePath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  try {
    const initialSql = fs.readFileSync(path.join(MIGRATION_DIR, "001_initial.sql"), "utf8");
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.exec(initialSql);
      db.prepare("INSERT OR IGNORE INTO schema_migrations (version, name) VALUES (?, ?)").run(1, "001_initial");
      db.exec("COMMIT;");
    } catch (error) {
      db.exec("ROLLBACK;");
      throw error;
    }
    applyMigration(db, 2, "002_assessment_evidence", "002_assessment_evidence.sql");
    applyMigration(db, 3, "003_assessment_declaration_links", "003_assessment_declaration_links.sql");
    applyMigration(db, 4, "004_declaration_office_label", "004_declaration_office_label.sql");
    applyMigration(db, 5, "005_duty_comparison_snapshots", "005_duty_comparison_snapshots.sql");
    applyMigration(db, 6, "006_assessment_employee_subject", "006_assessment_employee_subject.sql");
    applyMigration(db, 7, "007_device_trust_registry", "007_device_trust_registry.sql");
    applyMigration(db, 8, "008_user_authentication", "008_user_authentication.sql");
    applyMigration(db, 9, "009_user_display_name", "009_user_display_name.sql");
    applyMigration(db, 10, "010_password_recovery_requests", "010_password_recovery_requests.sql");
    applyMigration(db, 11, "011_customs_office_scope", "011_customs_office_scope.sql");
    applyMigration(db, 12, "012_local_messaging", "012_local_messaging.sql");
    applyMigration(db, 13, "013_assessment_fee_data", "013_assessment_fee_data.sql");
    applyMigration(db, 14, "014_tariff_versions", "014_tariff_versions.sql");
    applyMigration(db, 15, "015_assessment_register_rows", "015_assessment_register_rows.sql");
    applyMigration(db, 16, "016_assessment_unpaid_amounts", "016_assessment_unpaid_amounts.sql");
    applyMigration(db, 17, "017_employee_payment_records", "017_employee_payment_records.sql");
    applyMigration(db, 18, "018_employee_user_link", "018_employee_user_link.sql");
    applyMigration(db, 19, "019_violation_records", "019_violation_records.sql");
    seedPermissionCatalog(db);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

function listCompanies(db, search = "") {
  const term = String(search || "").trim();
  return db.prepare("SELECT id, name, license_number AS license, tin, phone, address, created_at AS createdAt, updated_at AS updatedAt FROM companies WHERE (? = '' OR name LIKE ? OR license_number LIKE ? OR tin LIKE ?) ORDER BY name COLLATE NOCASE").all(term, "%" + term + "%", "%" + term + "%", "%" + term + "%");
}
function saveCompany(db, input) {
  const id = input.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const existing = db.prepare("SELECT id FROM companies WHERE id = ?").get(id);
  if (existing) {
    db.prepare("UPDATE companies SET name=?, license_number=?, tin=?, phone=?, address=?, updated_at=? WHERE id=?").run(input.name,input.license||null,input.tin||null,input.phone||null,input.address||null,now,id);
  } else {
    db.prepare("INSERT INTO companies (id,name,license_number,tin,phone,address,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)").run(id,input.name,input.license||null,input.tin||null,input.phone||null,input.address||null,now,now);
  }
  db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'company',?,'success',?)").run(crypto.randomUUID(),existing?"company.update":"company.create",id,JSON.stringify({name:input.name}));
  return db.prepare("SELECT id,name,license_number AS license,tin,phone,address,created_at AS createdAt,updated_at AS updatedAt FROM companies WHERE id=?").get(id);
}
function deleteCompany(db, id) {
  if (db.prepare("SELECT 1 AS found FROM declarations WHERE company_id=? LIMIT 1").get(id)) {
    const error = new Error("COMPANY_HAS_DECLARATIONS"); error.code = "COMPANY_HAS_DECLARATIONS"; throw error;
  }
  const result=db.prepare("DELETE FROM companies WHERE id=?").run(id);
  if(Number(result.changes)>0) db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome) VALUES (?,'company.delete','company',?,'success')").run(crypto.randomUUID(),id);
  return Number(result.changes)>0;
}


function listCustomsOffices(db, includeInactive = false) {
  return db.prepare("SELECT id,office_code AS code,name,province,is_active AS isActive FROM customs_offices WHERE (?=1 OR is_active=1) ORDER BY name COLLATE NOCASE").all(includeInactive?1:0).map(x=>({...x,isActive:Number(x.isActive)===1}));
}
function createCustomsOffice(db,input,actorId) {
  requireAdminActor(db,actorId);
  const code=String(input?.code||"").trim(),name=String(input?.name||"").trim(),province=String(input?.province||"").trim();
  if(code.length<2||code.length>40||name.length<2||name.length>160||province.length>100)throw new Error("INVALID_CUSTOMS_OFFICE");
  const id=crypto.randomUUID();
  db.prepare("INSERT INTO customs_offices (id,office_code,name,province,is_active) VALUES (?,?,?,?,1)").run(id,code,name,province||null);
  db.prepare("UPDATE declarations SET customs_office_id=? WHERE customs_office_id IS NULL AND lower(trim(customs_office_name))=lower(trim(?))").run(id,name);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'customs_office.created','customs_office',?,'success',?)").run(crypto.randomUUID(),actorId,id,JSON.stringify({code,name,province}));
  return {id,code,name,province,isActive:true};
}
function getUserCustomsOfficeIds(db,userId) {
  return db.prepare("SELECT customs_office_id AS id FROM user_customs_scope WHERE user_id=? ORDER BY customs_office_id").all(userId).map(x=>x.id);
}
function setUserCustomsScope(db,userId,officeIds,actorId) {
  requireAdminActor(db,actorId);
  if(typeof userId!=="string"||!userId||!Array.isArray(officeIds)||officeIds.length>500||officeIds.some(x=>typeof x!=="string"||!x)||new Set(officeIds).size!==officeIds.length)throw new Error("INVALID_CUSTOMS_SCOPE");
  const target=db.prepare("SELECT id,role FROM users WHERE id=?").get(userId); if(!target)throw new Error("USER_NOT_FOUND"); if(target.role==="admin")throw new Error("ADMIN_SCOPE_IMPLICIT");
  const offices=officeIds.length?db.prepare("SELECT id FROM customs_offices WHERE is_active=1 AND id IN ("+officeIds.map(()=>"?").join(",")+")").all(...officeIds).map(x=>x.id):[];
  if(offices.length!==officeIds.length)throw new Error("CUSTOMS_OFFICE_NOT_FOUND_OR_INACTIVE");
  const previous=getUserCustomsOfficeIds(db,userId); db.exec("BEGIN IMMEDIATE;");
  try { db.prepare("DELETE FROM user_customs_scope WHERE user_id=?").run(userId); const insert=db.prepare("INSERT INTO user_customs_scope (user_id,customs_office_id) VALUES (?,?)"); for(const officeId of offices)insert.run(userId,officeId);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.customs_scope.updated','user',?,'success',?)").run(crypto.randomUUID(),actorId,userId,JSON.stringify({oldOfficeIds:previous,newOfficeIds:offices})); db.exec("COMMIT;");
  } catch(error) { db.exec("ROLLBACK;"); throw error; } return {userId,customsOfficeIds:offices};
}
function listDeclarations(db,search="",allowedOfficeIds=null) {
  const term=String(search||"").trim(); if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.length)return [];
  const scopeSql=Array.isArray(allowedOfficeIds)?" AND d.customs_office_id IN ("+allowedOfficeIds.map(()=>"?").join(",")+")":"";
  const args=[term,"%"+term+"%","%"+term+"%","%"+term+"%"]; if(Array.isArray(allowedOfficeIds))args.push(...allowedOfficeIds);
  const sql="SELECT d.id,d.declaration_number AS number,d.company_id AS companyId,c.name AS companyName,COALESCE(co.name,d.customs_office_name) AS customs,d.customs_office_id AS customsOfficeId,d.declaration_date AS date,d.status,d.notes AS note,d.created_at AS createdAt,d.updated_at AS updatedAt FROM declarations d JOIN companies c ON c.id=d.company_id LEFT JOIN customs_offices co ON co.id=d.customs_office_id WHERE (?='' OR d.declaration_number LIKE ? OR c.name LIKE ? OR COALESCE(co.name,d.customs_office_name) LIKE ?)"+scopeSql+" ORDER BY d.created_at DESC";
  return db.prepare(sql).all(...args);
}
function saveDeclaration(db,input,allowedOfficeIds=null) {
  const id=input.id||crypto.randomUUID(),now=new Date().toISOString(); const existing=db.prepare("SELECT id,customs_office_id AS officeId FROM declarations WHERE id=?").get(id);
  if(existing&&Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.includes(existing.officeId))throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
  const officeId=String(input.customsOfficeId||"").trim(); if(!officeId&&Array.isArray(allowedOfficeIds))throw new Error("DECLARATION_CUSTOMS_OFFICE_REQUIRED"); if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.includes(officeId))throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
  const office=officeId?db.prepare("SELECT id,name FROM customs_offices WHERE id=? AND is_active=1").get(officeId):null; if(officeId&&!office)throw new Error("CUSTOMS_OFFICE_NOT_FOUND_OR_INACTIVE"); const officeName=office?.name||String(input.customs||"").trim()||null;
  const company=db.prepare("SELECT id,name FROM companies WHERE id=?").get(input.companyId); if(!company)throw new Error("DECLARATION_COMPANY_NOT_FOUND");
  const duplicate=db.prepare("SELECT id FROM declarations WHERE declaration_number=? COLLATE NOCASE AND id<>?").get(input.number,id); if(duplicate)throw new Error("DECLARATION_NUMBER_EXISTS");
  if(existing)db.prepare("UPDATE declarations SET declaration_number=?,company_id=?,customs_office_id=?,customs_office_name=?,declaration_date=?,status=?,notes=?,updated_at=? WHERE id=?").run(input.number,input.companyId,officeId||null,officeName,input.date||null,input.status||"ثبت‌شده",input.note||null,now,id);
  else db.prepare("INSERT INTO declarations (id,declaration_number,company_id,customs_office_id,customs_office_name,declaration_date,status,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id,input.number,input.companyId,officeId||null,officeName,input.date||null,input.status||"ثبت‌شده",input.note||null,now,now);
  db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'declaration',?,'success',?)").run(crypto.randomUUID(),existing?"declaration.update":"declaration.create",id,JSON.stringify({number:input.number,companyId:input.companyId,customsOfficeId:officeId}));
  return listDeclarations(db,input.number,allowedOfficeIds).find(row=>row.id===id)||null;
}
function deleteDeclaration(db,id,allowedOfficeIds=null) {
  const row=db.prepare("SELECT customs_office_id AS officeId FROM declarations WHERE id=?").get(id); if(!row)return false; if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.includes(row.officeId))throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
  const linkedAssessment=db.prepare("SELECT 1 AS found FROM pams_assessment_records WHERE declaration_id=? LIMIT 1").get(id); const linkedFormalAssessment=db.prepare("SELECT 1 AS found FROM assessments WHERE declaration_id=? LIMIT 1").get(id); const linkedViolation=db.prepare("SELECT 1 AS found FROM violations WHERE declaration_id=? LIMIT 1").get(id);
  if(linkedAssessment||linkedFormalAssessment||linkedViolation){const error=new Error("DECLARATION_HAS_LINKED_RECORDS");error.code="DECLARATION_HAS_LINKED_RECORDS";throw error;}
  const result=db.prepare("DELETE FROM declarations WHERE id=?").run(id); if(Number(result.changes)>0)db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome) VALUES (?,'declaration.delete','declaration',?,'success')").run(crypto.randomUUID(),id); return Number(result.changes)>0;
}
const ALLOWED_MIME = new Set(["image/jpeg","image/png","image/webp","application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
function parseEvidenceFile(file) {
  if (!file || typeof file !== "object" || typeof file.dataUrl !== "string") throw new Error("INVALID_EVIDENCE_FILE");
  const match = /^data:([a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(file.dataUrl);
  if (!match || !ALLOWED_MIME.has(match[1])) throw new Error("UNSUPPORTED_EVIDENCE_TYPE");
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > 2 * 1024 * 1024) throw new Error("EVIDENCE_FILE_SIZE_LIMIT");
  const filename = path.basename(String(file.name || "evidence")).replace(/[\r\n\0]/g, "_").slice(0, 180);
  if (!filename) throw new Error("INVALID_EVIDENCE_FILENAME");
  return { id: crypto.randomUUID(), filename, mimeType: match[1], buffer, sha256: crypto.createHash("sha256").update(buffer).digest("hex") };
}
function findDeclarationLink(db, declarationNo, companyName) {
  const number = String(declarationNo || "").trim();
  if (!number) return { declarationId: null, companyId: null, status: "missing_declaration_number" };
  const found = db.prepare(`
    SELECT d.id AS declarationId, d.company_id AS companyId, c.name AS companyName
    FROM declarations d JOIN companies c ON c.id = d.company_id
    WHERE d.declaration_number = ? COLLATE NOCASE
  `).get(number);
  if (!found) return { declarationId: null, companyId: null, status: "declaration_not_found" };
  const enteredCompany = String(companyName || "").trim();
  if (enteredCompany && enteredCompany.localeCompare(found.companyName, undefined, { sensitivity: "accent" }) !== 0) {
    return { declarationId: null, companyId: null, status: "company_mismatch" };
  }
  return { declarationId: found.declarationId, companyId: found.companyId, status: "linked" };
}
function saveAssessmentRecord(db, input, allowedOfficeIds = null) {
  if (!input || typeof input !== "object" || !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 200) throw new Error("INVALID_ASSESSMENT");
  const note = String(input.attachmentNote || "").trim();
  const rawFiles = Array.isArray(input.attachments) ? input.attachments : [];
  if (rawFiles.length > 5) throw new Error("TOO_MANY_EVIDENCE_FILES");
  const files = rawFiles.map(parseEvidenceFile);
  const totalBytes = files.reduce((sum, file) => sum + file.buffer.length, 0);
  if (totalBytes > 3 * 1024 * 1024) throw new Error("TOTAL_EVIDENCE_SIZE_LIMIT");
  if (!files.length && !note) throw new Error("ASSESSMENT_EVIDENCE_REQUIRED");
  const id = String(input.id || crypto.randomUUID()).slice(0, 80);
  const savedAt = String(input.savedAt || new Date().toISOString()).slice(0, 40);
  const savedAtText = String(input.savedAtText || savedAt).slice(0, 100);
  const caseNo = String(input.caseNo || "").slice(0,120);
  const declarationNo = String(input.declarationNo || "").slice(0,120);
  const companyName = String(input.companyName || "").slice(0,200);
  const offenders=input.offenderEmployees;
  if(!Array.isArray(offenders)||offenders.length<1||offenders.length>20)throw new Error("OFFENDER_EMPLOYEE_REQUIRED");
  const employeeSubjects=offenders.map((offender,index)=>{if(!offender||typeof offender!=="object"||Array.isArray(offender))throw new Error("INVALID_OFFENDER_EMPLOYEE_"+(index+1));const person={};for(const field of ["name","fatherName","personnelNo","management","department"]){const value=String(offender[field]||"").trim();if(!value||value.length>200)throw new Error("INVALID_OFFENDER_EMPLOYEE_"+(index+1)+"_"+field.toUpperCase());person[field]=value;}return person;});
  const employeeSubjectJson=JSON.stringify(employeeSubjects);
  const itemsJson = JSON.stringify(input.items);
  const assessmentFeeJson = JSON.stringify(input.assessmentFeeData && typeof input.assessmentFeeData === "object" && !Array.isArray(input.assessmentFeeData) ? input.assessmentFeeData : {});
  const register = input.registerData && typeof input.registerData === "object" && !Array.isArray(input.registerData) ? input.registerData : {};
  const header = {tin:String(register.tin||"").trim().slice(0,80),declarationRegisteredAt:String(register.declarationRegisteredAt||"").slice(0,30),t1RegisteredAt:String(register.t1RegisteredAt||"").slice(0,30),exitDate:String(register.exitDate||"").slice(0,30),paymentConfirmation:String(register.paymentConfirmation||"").slice(0,500),remarks:String(register.remarks||"").slice(0,2000)};
  const registerRows = Array.isArray(input.itemRegisterRows) ? input.itemRegisterRows : input.items.map((item,index)=>({itemName:item.name||"",goodsDescription:item.name||"",violationType:item.violationType||"",offenderEmployees:item.offenderEmployees||[],writeOffUsd:item.writeOffUsd||"",writeOffAfn:item.writeOffAfn||"",paymentConfirmation:item.paymentConfirmation||"",unpaidAmounts:item.unpaidAmounts||"",remarks:item.remarks||item.note||""}));
  if(registerRows.length!==input.items.length)throw new Error("ASSESSMENT_REGISTER_ITEM_COUNT_MISMATCH");

  if (assessmentFeeJson.length > 100000) throw new Error("ASSESSMENT_FEE_DATA_TOO_LARGE");
  db.exec("BEGIN IMMEDIATE;");
  try {
    const link = findDeclarationLink(db, declarationNo, companyName);
    if(Array.isArray(allowedOfficeIds)&&(!link.declarationId||!db.prepare("SELECT 1 FROM declarations WHERE id=? AND customs_office_id IN ("+allowedOfficeIds.map(()=>"?").join(",")+")").get(link.declarationId,...allowedOfficeIds)))throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
    db.prepare("INSERT INTO pams_assessment_records (id,case_no,declaration_no,company_name,saved_at,saved_at_text,difference,item_count,items_json,attachment_note,declaration_id,company_id,offender_employee_json,assessment_fee_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id,caseNo,declarationNo,companyName,savedAt,savedAtText,Number(input.difference)||0,input.items.length,itemsJson,note,link.declarationId,link.companyId,employeeSubjectJson,assessmentFeeJson);
    db.prepare("UPDATE pams_assessment_records SET tin=?,declaration_registered_at=?,t1_registered_at=?,exit_date=?,payment_confirmation=?,remarks=? WHERE id=?").run(header.tin,header.declarationRegisteredAt,header.t1RegisteredAt,header.exitDate,header.paymentConfirmation,header.remarks,id);
    const insertRegisterRow=db.prepare("INSERT INTO pams_assessment_register_items (id,assessment_id,item_number,item_name,goods_description,violation_type,offender_employee_json,write_off_usd,write_off_afn,payment_confirmation,unpaid_amounts,remarks) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
    registerRows.forEach((row,index)=>insertRegisterRow.run(crypto.randomUUID(),id,index+1,String(row.itemName||input.items[index].name||"").slice(0,250),String(row.goodsDescription||input.items[index].name||"").slice(0,1000),String(row.violationType||"").slice(0,160),JSON.stringify(Array.isArray(row.offenderEmployees)?row.offenderEmployees:[]),String(row.writeOffUsd||"").slice(0,40),String(row.writeOffAfn||"").slice(0,40),String(row.paymentConfirmation||"").slice(0,500),String(row.unpaidAmounts||"").slice(0,500),String(row.remarks||"").slice(0,2000)));

    const insertFile = db.prepare("INSERT INTO pams_assessment_attachments (id,assessment_id,filename,mime_type,size_bytes,sha256,file_data) VALUES (?,?,?,?,?,?,?)");
    for (const file of files) insertFile.run(file.id,id,file.filename,file.mimeType,file.buffer.length,file.sha256,file.buffer);
    db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?, 'assessment.finalize', 'assessment', ?, 'success', ?)")
      .run(crypto.randomUUID(),id,JSON.stringify({itemCount:input.items.length,attachmentCount:files.length,noteProvided:Boolean(note),offenderEmployees:employeeSubjects,feeTotalAfn:Number(input.assessmentFeeData?.calculations?.totalAmountAfn||0),vehicleCount:Number(input.assessmentFeeData?.vehicleCount||0),soilType:input.assessmentFeeData?.soilType||"none",electronicSelection:input.assessmentFeeData?.electronicSelection||"none",landCalendarDays:input.assessmentFeeData?.t1CalendarDays??null,exemptDays:Number(input.assessmentFeeData?.exemptDays||0),chargeableDays:input.assessmentFeeData?.chargeableDays??null,linkStatus:link.status,declarationId:link.declarationId,companyId:link.companyId}));
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
  return getAssessmentRecord(db,id,allowedOfficeIds);
}
function listAssessmentRecords(db, allowedOfficeIds = null) {
  if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.length)return [];
  const scopeSql=Array.isArray(allowedOfficeIds)?" AND d.customs_office_id IN ("+allowedOfficeIds.map(()=>"?").join(",")+") AND d.customs_office_id IS NOT NULL":"";
  const sql="SELECT r.id,r.case_no AS caseNo,r.declaration_no AS declarationNo,r.company_name AS companyName,r.saved_at AS savedAt,r.saved_at_text AS savedAtText,r.difference,r.item_count AS itemCount,r.items_json AS itemsJson,r.attachment_note AS attachmentNote,r.offender_employee_json AS offenderEmployeeJson,r.assessment_fee_json AS assessmentFeeJson,r.tin,r.declaration_registered_at AS declarationRegisteredAt,r.t1_registered_at AS t1RegisteredAt,r.exit_date AS exitDate,r.payment_confirmation AS paymentConfirmation,r.remarks,r.declaration_id AS declarationId,r.company_id AS companyId,d.customs_office_id AS customsOfficeId,CASE WHEN r.declaration_id IS NOT NULL THEN 'linked' ELSE 'unlinked' END AS linkStatus,(SELECT COUNT(*) FROM pams_assessment_attachments f WHERE f.assessment_id=r.id) AS attachmentCount FROM pams_assessment_records r LEFT JOIN declarations d ON d.id=r.declaration_id WHERE 1=1"+scopeSql+" ORDER BY r.saved_at DESC";
  return db.prepare(sql).all(...(Array.isArray(allowedOfficeIds)?allowedOfficeIds:[])).map(row=>{try{row.offenderEmployees=JSON.parse(row.offenderEmployeeJson||"[]");if(!Array.isArray(row.offenderEmployees))row.offenderEmployees=row.offenderEmployees&&typeof row.offenderEmployees==="object"?[row.offenderEmployees]:[];}catch(e){row.offenderEmployees=[];}delete row.offenderEmployeeJson;try{row.assessmentFeeData=JSON.parse(row.assessmentFeeJson||"{}");}catch(e){row.assessmentFeeData={};}delete row.assessmentFeeJson;
   let legacyItems=[];try{legacyItems=JSON.parse(row.itemsJson||"[]");if(!Array.isArray(legacyItems))legacyItems=[];}catch(e){legacyItems=[];}delete row.itemsJson;row.items=legacyItems;
   row.registerItems=db.prepare("SELECT item_number AS itemNumber,item_name AS itemName,goods_description AS goodsDescription,violation_type AS violationType,offender_employee_json AS offenderEmployeeJson,write_off_usd AS writeOffUsd,write_off_afn AS writeOffAfn,payment_confirmation AS paymentConfirmation,unpaid_amounts AS unpaidAmounts,remarks FROM pams_assessment_register_items WHERE assessment_id=? ORDER BY item_number").all(row.id).map(item=>{try{item.offenderEmployees=JSON.parse(item.offenderEmployeeJson||"[]");}catch(e){item.offenderEmployees=[];}delete item.offenderEmployeeJson;return item;});
   if(!row.registerItems.length)row.registerItems=legacyItems.map((item,index)=>({itemNumber:index+1,itemName:item.name||"",goodsDescription:item.name||"",violationType:item.violationType||"",offenderEmployees:row.offenderEmployees,writeOffUsd:item.writeOffUsd||"",writeOffAfn:item.writeOffAfn||"",paymentConfirmation:item.paymentConfirmation||"",unpaidAmounts:item.unpaidAmounts||"",remarks:item.remarks||item.note||""}));
   return row;});
}
function getAssessmentRecord(db,id,allowedOfficeIds=null) {
  if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.length)return null;
  const scopeSql=Array.isArray(allowedOfficeIds)?" AND d.customs_office_id IN ("+allowedOfficeIds.map(()=>"?").join(",")+") AND d.customs_office_id IS NOT NULL":"";
  const sql="SELECT r.id,r.case_no AS caseNo,r.declaration_no AS declarationNo,r.company_name AS companyName,r.saved_at AS savedAt,r.saved_at_text AS savedAtText,r.difference,r.item_count AS itemCount,r.items_json AS itemsJson,r.attachment_note AS attachmentNote,r.offender_employee_json AS offenderEmployeeJson,r.assessment_fee_json AS assessmentFeeJson,r.tin,r.declaration_registered_at AS declarationRegisteredAt,r.t1_registered_at AS t1RegisteredAt,r.exit_date AS exitDate,r.payment_confirmation AS paymentConfirmation,r.remarks,r.declaration_id AS declarationId,r.company_id AS companyId,d.customs_office_id AS customsOfficeId,CASE WHEN r.declaration_id IS NOT NULL THEN 'linked' ELSE 'unlinked' END AS linkStatus FROM pams_assessment_records r LEFT JOIN declarations d ON d.id=r.declaration_id WHERE r.id=?"+scopeSql;
  const row=db.prepare(sql).get(id,...(Array.isArray(allowedOfficeIds)?allowedOfficeIds:[])); if(!row)return null;
  try{row.offenderEmployees=JSON.parse(row.offenderEmployeeJson||"[]");if(!Array.isArray(row.offenderEmployees))row.offenderEmployees=row.offenderEmployees&&typeof row.offenderEmployees==="object"?[row.offenderEmployees]:[];}catch(e){row.offenderEmployees=[];}delete row.offenderEmployeeJson;
  try{row.assessmentFeeData=JSON.parse(row.assessmentFeeJson||"{}");}catch(e){row.assessmentFeeData={};}delete row.assessmentFeeJson;
  const files=db.prepare("SELECT id,filename AS name,mime_type AS type,size_bytes AS size,sha256,file_data FROM pams_assessment_attachments WHERE assessment_id=? ORDER BY created_at,id").all(id);
  const items=JSON.parse(row.itemsJson);const registerItems=db.prepare("SELECT item_number AS itemNumber,item_name AS itemName,goods_description AS goodsDescription,violation_type AS violationType,offender_employee_json AS offenderEmployeeJson,write_off_usd AS writeOffUsd,write_off_afn AS writeOffAfn,payment_confirmation AS paymentConfirmation,unpaid_amounts AS unpaidAmounts,remarks FROM pams_assessment_register_items WHERE assessment_id=? ORDER BY item_number").all(id).map(x=>{try{x.offenderEmployees=JSON.parse(x.offenderEmployeeJson||"[]");}catch(e){x.offenderEmployees=[];}delete x.offenderEmployeeJson;return x;});
  if(!registerItems.length)registerItems.push(...items.map((item,index)=>({itemNumber:index+1,itemName:item.name||"",goodsDescription:item.name||"",violationType:item.violationType||"",offenderEmployees:row.offenderEmployees,writeOffUsd:item.writeOffUsd||"",writeOffAfn:item.writeOffAfn||"",paymentConfirmation:item.paymentConfirmation||"",unpaidAmounts:item.unpaidAmounts||"",remarks:item.remarks||item.note||""})));
  delete row.itemsJson;
  return {...row,registerItems,items,attachments:files.map(file=>({id:file.id,name:file.name,type:file.type,size:file.size,sha256:file.sha256,dataUrl:"data:"+file.type+";base64,"+Buffer.from(file.file_data).toString("base64")}))};
}

function saveDutyComparisonSnapshot(db, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("INVALID_COMPARISON");
  const id = String(input.id || crypto.randomUUID()).slice(0, 80);
  const assessmentId = String(input.assessmentId || "").slice(0, 80);
  const ruleVersion = String(input.ruleVersion || "").trim().slice(0, 100);
  const comparison = input.comparison;
  if (!assessmentId || !ruleVersion || !comparison || typeof comparison !== "object" || Array.isArray(comparison)) throw new Error("INVALID_COMPARISON");
  if (!["incomplete", "pending_authorized_review"].includes(comparison.status)) throw new Error("INVALID_COMPARISON_STATUS");
  const snapshot = JSON.stringify(comparison);
  if (snapshot.length > 1000000) throw new Error("COMPARISON_TOO_LARGE");
  db.prepare("INSERT INTO pams_duty_comparison_snapshots (id,assessment_id,rule_version,comparison_status,snapshot_json) VALUES (?,?,?,?,?)")
    .run(id, assessmentId, ruleVersion, comparison.status, snapshot);
  db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?, 'assessment.duty_comparison.snapshot', 'duty_comparison', ?, 'success', ?)")
    .run(crypto.randomUUID(), id, JSON.stringify({assessmentId,ruleVersion,status:comparison.status}));
  return {id,assessmentId,ruleVersion,status:comparison.status,created:true};
}
function listDutyComparisonSnapshots(db, assessmentId) {
  if (typeof assessmentId !== "string" || !assessmentId || assessmentId.length > 80) throw new Error("INVALID_ASSESSMENT_ID");
  return db.prepare("SELECT id,assessment_id AS assessmentId,rule_version AS ruleVersion,comparison_status AS status,snapshot_json AS snapshotJson,created_at AS createdAt FROM pams_duty_comparison_snapshots WHERE assessment_id=? ORDER BY created_at,id")
    .all(assessmentId).map(row => ({...row,comparison:JSON.parse(row.snapshotJson),snapshotJson:undefined}));
}


function searchAllRecords(db, filters = {}) {
  const digits=value=>String(value||"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const query=digits(filters.query).trim().slice(0,120).toLocaleLowerCase();
  const from=digits(filters.fromDate).trim().replaceAll("/","-").slice(0,20);
  const to=digits(filters.toDate).trim().replaceAll("/","-").slice(0,20);
  if(!query&&!from&&!to)return [];
  const rows=[];
  const allowedPages=Array.isArray(filters.allowedPages)?new Set(filters.allowedPages):null;
  const allowedOfficeIds=Array.isArray(filters.allowedOfficeIds)?new Set(filters.allowedOfficeIds):null;
  const add=(type,label,page,record,date,title,summary)=>{
    if(allowedPages&&!allowedPages.has(page))return;
    if(allowedOfficeIds&&["declarations","assessment","violations","payments","employees","audit"].includes(page)&&(!record.customsOfficeId||!allowedOfficeIds.has(record.customsOfficeId)))return;
    const text=JSON.stringify(record||{}).toLocaleLowerCase(),normalizedDate=String(date||"").slice(0,10);
    if(query&&!text.includes(query)&&!String(title||"").toLocaleLowerCase().includes(query)&&!String(summary||"").toLocaleLowerCase().includes(query))return;
    if((from||to)&&(!normalizedDate||(from&&normalizedDate<from)||(to&&normalizedDate>to)))return;
    rows.push({type,label,page,recordId:record.id||null,title:String(title||record.id||label),summary:String(summary||"").slice(0,260),date:date||"",record});
  };
  for(const r of db.prepare("SELECT id,name,license_number AS license,tin,phone,address,created_at AS createdAt,updated_at AS updatedAt FROM companies").all())add("company","شرکت","companies",r,r.updatedAt||r.createdAt,r.name,[r.license,r.tin,r.phone,r.address].filter(Boolean).join(" · "));
  for(const r of db.prepare("SELECT d.id,d.declaration_number AS number,d.customs_office_name AS customs,d.customs_office_id AS customsOfficeId,d.declaration_date AS date,d.status,d.notes AS note,d.created_at AS createdAt,c.name AS companyName FROM declarations d JOIN companies c ON c.id=d.company_id").all())add("declaration","اظهارنامه","declarations",r,r.date||r.createdAt,r.number,[r.companyName,r.customs,r.status,r.note].filter(Boolean).join(" · "));
  for(const r of db.prepare("SELECT r.id,r.case_no AS caseNo,r.declaration_no AS declarationNo,r.company_name AS companyName,r.saved_at AS savedAt,r.saved_at_text AS savedAtText,r.difference,r.item_count AS itemCount,r.items_json AS itemsJson,r.attachment_note AS attachmentNote,r.offender_employee_json AS offenderEmployeeJson,d.customs_office_id AS customsOfficeId FROM pams_assessment_records r LEFT JOIN declarations d ON d.id=r.declaration_id").all()){
    const record={...r};try{record.items=JSON.parse(record.itemsJson||"[]");}catch(e){}try{record.offenderEmployees=JSON.parse(record.offenderEmployeeJson||"[]");if(!Array.isArray(record.offenderEmployees))record.offenderEmployees=record.offenderEmployees&&typeof record.offenderEmployees==="object"?[record.offenderEmployees]:[];}catch(e){record.offenderEmployees=[];}delete record.itemsJson;delete record.offenderEmployeeJson;
    add("assessment","سنجش","assessment",record,r.savedAtText||r.savedAt,r.caseNo||r.declarationNo,[r.companyName,r.declarationNo,r.itemCount+" قلم","کارمندان متخلف: "+(record.offenderEmployees||[]).map(person=>[person.name,person.personnelNo,person.management,person.department].filter(Boolean).join(" / ")).join("؛ "),r.attachmentNote,JSON.stringify(record.items||[])].filter(Boolean).join(" · "));
  }
  for(const r of db.prepare("SELECT id,assessment_id AS assessmentId,rule_version AS ruleVersion,comparison_status AS status,snapshot_json AS snapshotJson,created_at AS createdAt FROM pams_duty_comparison_snapshots").all()){
    const record={...r};try{record.comparison=JSON.parse(record.snapshotJson||"{}");}catch(e){}delete record.snapshotJson;
    add("duty_comparison","مقایسه فیس","assessment",record,r.createdAt,r.id,"نسخه قواعد: "+r.ruleVersion+" · وضعیت: "+r.status);
  }

  for(const r of db.prepare("SELECT i.id,i.declaration_id AS declarationId,i.line_number AS lineNumber,i.item_code AS itemCode,i.description,i.declared_quantity AS quantity,i.declared_value_minor AS declaredValue,d.customs_office_id AS customsOfficeId,d.declaration_number AS declarationNo,d.declaration_date AS date,c.name AS companyName FROM declaration_items i JOIN declarations d ON d.id=i.declaration_id JOIN companies c ON c.id=d.company_id").all())add("declaration_item","قلم اظهارنامه","declarations",r,r.date,r.itemCode||r.description,[r.declarationNo,r.companyName,r.lineNumber,r.quantity,r.declaredValue].join(" · "));
  for(const r of db.prepare("SELECT a.id,a.status,a.formula_version AS formulaVersion,a.source_document_ref AS sourceRef,a.created_at AS createdAt,d.customs_office_id AS customsOfficeId,d.declaration_number AS declarationNo,c.name AS companyName FROM assessments a JOIN declarations d ON d.id=a.declaration_id JOIN companies c ON c.id=d.company_id").all())add("assessment","ارزیابی رسمی","assessment",r,r.createdAt,r.declarationNo,[r.companyName,r.status,r.formulaVersion,r.sourceRef].join(" · "));
  for(const r of db.prepare("SELECT i.id,i.assessment_id AS assessmentId,i.line_number AS lineNumber,i.input_snapshot AS inputSnapshot,i.calculation_result AS calculationResult,i.difference_minor AS difference,a.status,a.created_at AS createdAt,d.customs_office_id AS customsOfficeId,d.declaration_number AS declarationNo FROM assessment_items i JOIN assessments a ON a.id=i.assessment_id JOIN declarations d ON d.id=a.declaration_id").all())add("assessment","قلم سنجش رسمی","assessment",r,r.createdAt,r.declarationNo,[r.lineNumber,r.inputSnapshot,r.calculationResult,r.difference].join(" · "));
  for(const r of db.prepare("SELECT f.id,f.assessment_id AS assessmentId,f.filename AS filename,f.mime_type AS mimeType,f.size_bytes AS size,r.case_no AS caseNo,r.declaration_no AS declarationNo,r.saved_at AS savedAt,d.customs_office_id AS customsOfficeId FROM pams_assessment_attachments f JOIN pams_assessment_records r ON r.id=f.assessment_id LEFT JOIN declarations d ON d.id=r.declaration_id").all())add("assessment","ضمیمه سنجش","assessment",r,r.savedAt,r.filename,[r.caseNo,r.declarationNo,r.mimeType,r.size].join(" · "));
  for(const r of db.prepare("SELECT id,office_code AS code,name,province,is_active AS active,created_at AS createdAt FROM customs_offices").all())add("declaration","گمرک","declarations",r,r.createdAt,r.name,[r.code,r.province,r.active?"فعال":"غیرفعال"].join(" · "));

  for(const r of db.prepare("SELECT id,action,entity_type AS entityType,entity_id AS entityId,outcome,metadata_json AS metadata,occurred_at AS date FROM audit_events").all())add("audit","رویداد سیستم","audit",r,r.date,r.action,[r.entityType,r.entityId,r.outcome,r.metadata].filter(Boolean).join(" · "));
  for(const r of db.prepare("SELECT id,personnel_code AS code,full_name AS name,job_title AS role,customs_office_id AS customsOfficeId,is_active AS active,created_at AS createdAt,updated_at AS updatedAt FROM employees").all())add("employee","کارمند","employees",r,r.updatedAt||r.createdAt,r.name,[r.code,r.role,r.active?"فعال":"غیرفعال"].join(" · "));
  for(const r of db.prepare("SELECT v.id,v.status,v.amount_minor AS amount,v.currency_code AS currency,v.description,v.created_at AS createdAt,d.customs_office_id AS customsOfficeId,d.declaration_number AS declarationNo,c.name AS companyName FROM violations v JOIN declarations d ON d.id=v.declaration_id JOIN companies c ON c.id=d.company_id").all())add("violation","تخلف","violations",r,r.createdAt,r.description||r.id,[r.companyName,r.declarationNo,r.status,r.amount,r.currency].join(" · "));
  for(const r of db.prepare("SELECT p.id,p.amount_minor AS amount,p.currency_code AS currency,p.payment_reference AS reference,p.recorded_at AS date,v.id AS violationId,d.customs_office_id AS customsOfficeId FROM payments p JOIN violations v ON v.id=p.violation_id JOIN declarations d ON d.id=v.declaration_id").all())add("payment","پرداخت","payments",r,r.date,r.reference||r.id,[r.amount,r.currency,r.violationId].join(" · "));
  return rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,500);
}


function registerPendingDevice(db, request, displayName, actorId=null) {
  const verified = verifyPairingRequest(request);
  const label = String(displayName || "").trim();
  if (!label || label.length > 120) throw new Error("INVALID_DEVICE_DISPLAY_NAME");
  if(actorId!==null&&!db.prepare("SELECT 1 FROM users WHERE id=? AND is_active=1").get(actorId))throw new Error("ACTIVE_PAIRING_ACTOR_REQUIRED");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
  const challengeHash = crypto.createHash("sha256").update(verified.challenge).digest("hex");
  db.exec("BEGIN IMMEDIATE;");
  try {
    const sameId = db.prepare("SELECT id,public_key_fingerprint,status FROM devices WHERE id=?").get(verified.deviceId);
    const sameFingerprint = db.prepare("SELECT id FROM devices WHERE public_key_fingerprint=?").get(verified.fingerprint);
    if (sameId || sameFingerprint) throw new Error("DEVICE_ALREADY_REGISTERED");
    db.prepare("INSERT INTO devices (id,display_name,public_key_fingerprint,status,signing_public_key,exchange_public_key) VALUES (?,?,?,'pending',?,?)")
      .run(verified.deviceId,label,verified.fingerprint,verified.signingPublicKey,verified.exchangePublicKey);
    db.prepare("INSERT INTO device_pairing_challenges (device_id,challenge_hash,expires_at) VALUES (?,?,?)")
      .run(verified.deviceId,challengeHash,expiresAt);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'device.pairing.request','device',?,'success',?)")
      .run(crypto.randomUUID(),actorId,verified.deviceId,JSON.stringify({fingerprint:verified.fingerprint,expiresAt}));
    db.exec("COMMIT;");
  } catch (error) { db.exec("ROLLBACK;"); throw error; }
  return {deviceId:verified.deviceId,fingerprint:verified.fingerprint,status:"pending",challengeExpiresAt:expiresAt};
}
function consumeDeviceChallenge(db, deviceId, challenge) {
  if (typeof deviceId !== "string" || !deviceId || typeof challenge !== "string" || !challenge) throw new Error("INVALID_DEVICE_CHALLENGE");
  const challengeHash = crypto.createHash("sha256").update(challenge).digest("hex");
  const now = new Date().toISOString();
  const result = db.prepare("UPDATE device_pairing_challenges SET consumed_at=? WHERE device_id=? AND challenge_hash=? AND consumed_at IS NULL AND expires_at>? AND EXISTS (SELECT 1 FROM devices d WHERE d.id=device_pairing_challenges.device_id AND d.status='pending')")
    .run(now,deviceId,challengeHash,now);
  if (Number(result.changes) !== 1) throw new Error("DEVICE_CHALLENGE_INVALID_EXPIRED_OR_REPLAYED");
  db.prepare("UPDATE devices SET last_seen_at=? WHERE id=?").run(now,deviceId);
  return {deviceId,consumedAt:now};
}
function listTrustedDevices(db) {
  return db.prepare("SELECT id AS deviceId,display_name AS displayName,public_key_fingerprint AS fingerprint,status,paired_at AS pairedAt,last_seen_at AS lastSeenAt,created_at AS createdAt FROM devices ORDER BY created_at DESC").all();
}
function approveTrustedDevice(db, deviceId, expectedFingerprint, approverUserId) {
  if (typeof deviceId !== "string" || !deviceId || typeof expectedFingerprint !== "string" || !/^[A-F0-9]{4}(?:-[A-F0-9]{4}){15}$/.test(expectedFingerprint) || typeof approverUserId !== "string" || !approverUserId) throw new Error("INVALID_DEVICE_APPROVAL");
  const actor = db.prepare("SELECT id FROM users WHERE id=? AND is_active=1").get(approverUserId);
  if (!actor) throw new Error("ACTIVE_APPROVER_REQUIRED");
  const now = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = db.prepare("UPDATE devices SET status='paired',paired_by=?,paired_at=? WHERE id=? AND public_key_fingerprint=? AND status='pending' AND EXISTS (SELECT 1 FROM device_pairing_challenges c WHERE c.device_id=devices.id AND c.consumed_at IS NOT NULL)")
      .run(approverUserId,now,deviceId,expectedFingerprint);
    if (Number(result.changes) !== 1) throw new Error("DEVICE_NOT_PENDING_OR_FINGERPRINT_MISMATCH");
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'device.pairing.approve','device',?,'success',?)")
      .run(crypto.randomUUID(),approverUserId,deviceId,JSON.stringify({fingerprint:expectedFingerprint}));
    db.exec("COMMIT;");
  } catch (error) { db.exec("ROLLBACK;"); throw error; }
  return {deviceId,status:"paired",pairedAt:now};
}
function revokeTrustedDevice(db, deviceId, approverUserId, reason) {
  if (typeof deviceId !== "string" || !deviceId || typeof approverUserId !== "string" || !approverUserId) throw new Error("INVALID_DEVICE_REVOCATION");
  const note=String(reason||"").trim();
  if (!note || note.length>500) throw new Error("DEVICE_REVOCATION_REASON_REQUIRED");
  const actor=db.prepare("SELECT id FROM users WHERE id=? AND is_active=1").get(approverUserId);
  if(!actor) throw new Error("ACTIVE_APPROVER_REQUIRED");
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result=db.prepare("UPDATE devices SET status='revoked' WHERE id=? AND status IN ('pending','paired')").run(deviceId);
    if(Number(result.changes)!==1) throw new Error("DEVICE_NOT_REVOCABLE");
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'device.pairing.revoke','device',?,'success',?)")
      .run(crypto.randomUUID(),approverUserId,deviceId,JSON.stringify({reason:note}));
    db.exec("COMMIT;");
  } catch(error) { db.exec("ROLLBACK;"); throw error; }
  return {deviceId,status:"revoked"};
}



function seedPermissionCatalog(db) {
  const insert=db.prepare("INSERT OR IGNORE INTO permissions (permission_key,label,module) VALUES (?,?,?)");
  for(const permission of PERMISSIONS) insert.run(permission.key,permission.label,permission.module);
}
function requireAdminActor(db,actorId) {
  const actor=db.prepare("SELECT id FROM users WHERE id=? AND is_active=1 AND role='admin'").get(actorId);
  if(!actor) throw new Error("ACTIVE_ADMIN_REQUIRED");
  return actor;
}
function listTariffVersions(db, includeDrafts = true) {
  return db.prepare(`SELECT id,fee_code AS feeCode,label,unit,amount_pul AS amountPul,
    effective_from AS effectiveFrom,status,version_no AS versionNo,notes,
    created_by AS createdBy,approved_by AS approvedBy,created_at AS createdAt,approved_at AS approvedAt
    FROM tariff_versions WHERE (?=1 OR status='approved')
    ORDER BY fee_code,version_no DESC`).all(includeDrafts ? 1 : 0);
}
function listEffectiveTariffs(db, asOfDate) {
  const date=String(asOfDate||new Date().toISOString().slice(0,10));
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date)))throw new Error("INVALID_TARIFF_DATE");
  return db.prepare(`SELECT id,fee_code AS feeCode,label,unit,amount_pul AS amountPul,
    effective_from AS effectiveFrom,version_no AS versionNo
    FROM tariff_versions t WHERE status='approved' AND effective_from<=?
    AND version_no=(SELECT MAX(t2.version_no) FROM tariff_versions t2
      WHERE t2.fee_code=t.fee_code AND t2.status='approved' AND t2.effective_from<=?)
    ORDER BY fee_code`).all(date,date);
}
function saveTariffDraft(db,input,actorId) {
  requireAdminActor(db,actorId);
  const feeCode=String(input?.feeCode||"").trim().toUpperCase();
  const label=String(input?.label||"").trim(),unit=String(input?.unit||"").trim();
  const amountPul=input?.amountPul,effectiveFrom=String(input?.effectiveFrom||"");
  const notes=String(input?.notes||"").trim();
  if(!/^[A-Z0-9._-]{1,40}$/.test(feeCode)||label.length<2||label.length>160||unit.length<2||unit.length>60||
    !Number.isSafeInteger(amountPul)||amountPul<0||!/^(\d{4})-(\d{2})-(\d{2})$/.test(effectiveFrom)||
    Number.isNaN(Date.parse(effectiveFrom))||notes.length>1000)throw new Error("INVALID_TARIFF_DRAFT");
  const id=crypto.randomUUID(),now=new Date().toISOString();
  const versionNo=Number(db.prepare("SELECT COALESCE(MAX(version_no),0)+1 AS next FROM tariff_versions WHERE fee_code=?").get(feeCode).next);
  db.prepare("INSERT INTO tariff_versions (id,fee_code,label,unit,amount_pul,effective_from,status,version_no,notes,created_by,created_at) VALUES (?,?,?,?,?,?,'draft',?,?,?,?)")
    .run(id,feeCode,label,unit,amountPul,effectiveFrom,versionNo,notes||null,actorId,now);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'tariff.draft.created','tariff_version',?,'success',?)")
    .run(crypto.randomUUID(),actorId,id,JSON.stringify({feeCode,versionNo,effectiveFrom}));
  return listTariffVersions(db,true).find(item=>item.id===id);
}
function approveTariffVersion(db,versionId,actorId) {
  requireAdminActor(db,actorId);
  if(typeof versionId!=="string"||!versionId||versionId.length>80)throw new Error("INVALID_TARIFF_VERSION_ID");
  const now=new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const row=db.prepare("SELECT id,fee_code,version_no,status,effective_from FROM tariff_versions WHERE id=?").get(versionId);
    if(!row)throw new Error("TARIFF_VERSION_NOT_FOUND");
    if(row.status!=="draft")throw new Error("ONLY_DRAFT_TARIFF_CAN_BE_APPROVED");
    db.prepare("UPDATE tariff_versions SET status='approved',approved_by=?,approved_at=? WHERE id=? AND status='draft'").run(actorId,now,versionId);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'tariff.version.approved','tariff_version',?,'success',?)")
      .run(crypto.randomUUID(),actorId,versionId,JSON.stringify({feeCode:row.fee_code,versionNo:row.version_no,effectiveFrom:row.effective_from}));
    db.exec("COMMIT;");
  } catch(error) { db.exec("ROLLBACK;"); throw error; }
  return listTariffVersions(db,true).find(item=>item.id===versionId);
}
function listUsers(db) {
  const rows=db.prepare("SELECT id,username,COALESCE(display_name,username) AS displayName,role,is_active AS isActive,last_login_at AS lastLoginAt,created_at AS createdAt FROM users ORDER BY created_at").all();
  const permissions=db.prepare("SELECT permission_key FROM user_permissions WHERE user_id=? ORDER BY permission_key");
  return rows.map(user=>({...user,isActive:Number(user.isActive)===1,permissions:permissions.all(user.id).map(x=>x.permission_key),customsOfficeIds:getUserCustomsOfficeIds(db,user.id)}));
}
function createUser(db,input,actorId) {
  requireAdminActor(db,actorId);
  const username=validateUsername(input?.username);
  const password=validatePassword(input?.password);
  const displayName=String(input?.displayName||"").trim();
  const role=input?.role;
  if(displayName.length<2||displayName.length>120) throw new Error("INVALID_DISPLAY_NAME");
  if(!["manager","user"].includes(role)) throw new Error("INVALID_NEW_USER_ROLE");
  const keys=input?.permissions===undefined?[]:input.permissions;
  if(!Array.isArray(keys)||keys.length>PERMISSIONS.length||keys.some(key=>typeof key!=="string"||!PERMISSION_KEYS.has(key))||new Set(keys).size!==keys.length) throw new Error("INVALID_PERMISSION_LIST");
  const id=crypto.randomUUID(),now=new Date().toISOString(),passwordHash=hashPassword(password);
  db.exec("BEGIN IMMEDIATE;");
  try {
    db.prepare("INSERT INTO users (id,username,password_hash,is_active,role,password_updated_at,display_name,created_at) VALUES (?,?,?,1,?,?,?,?)")
      .run(id,username,passwordHash,role,now,displayName,now);
    const grant=db.prepare("INSERT INTO user_permissions (user_id,permission_key,granted_by) VALUES (?,?,?)");
    for(const key of keys) grant.run(id,key,actorId);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.created','user',?,'success',?)")
      .run(crypto.randomUUID(),actorId,id,JSON.stringify({username,displayName,role,permissionCount:keys.length}));
    db.exec("COMMIT;");
  } catch(error) { db.exec("ROLLBACK;"); throw error; }
  return {id,username,displayName,role,isActive:true,permissions:keys};
}
function updateUserPermissions(db,targetId,keys,actorId) {
  requireAdminActor(db,actorId);
  if(typeof targetId!=="string"||!targetId||!Array.isArray(keys)||keys.length>PERMISSIONS.length||keys.some(key=>typeof key!=="string"||!PERMISSION_KEYS.has(key))||new Set(keys).size!==keys.length) throw new Error("INVALID_PERMISSION_LIST");
  const target=db.prepare("SELECT id,role FROM users WHERE id=?").get(targetId);
  if(!target) throw new Error("USER_NOT_FOUND");
  if(target.role==="admin") throw new Error("ADMIN_PERMISSIONS_IMMUTABLE");
  const old=db.prepare("SELECT permission_key FROM user_permissions WHERE user_id=? ORDER BY permission_key").all(targetId).map(x=>x.permission_key);
  db.exec("BEGIN IMMEDIATE;");
  try {
    db.prepare("DELETE FROM user_permissions WHERE user_id=?").run(targetId);
    const grant=db.prepare("INSERT INTO user_permissions (user_id,permission_key,granted_by) VALUES (?,?,?)");
    for(const key of keys)grant.run(targetId,key,actorId);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.permissions.updated','user',?,'success',?)")
      .run(crypto.randomUUID(),actorId,targetId,JSON.stringify({oldPermissions:old,newPermissions:keys}));
    db.exec("COMMIT;");
  } catch(error) { db.exec("ROLLBACK;"); throw error; }
  return {userId:targetId,permissions:keys};
}
function setUserRole(db,targetId,role,actorId) {
  requireAdminActor(db,actorId);
  if(typeof targetId!=="string"||!["manager","user"].includes(role)) throw new Error("INVALID_USER_ROLE");
  const target=db.prepare("SELECT id,role FROM users WHERE id=?").get(targetId);
  if(!target) throw new Error("USER_NOT_FOUND");
  if(target.role==="admin") throw new Error("ADMIN_ROLE_IMMUTABLE");
  db.prepare("UPDATE users SET role=? WHERE id=?").run(role,targetId);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.role.updated','user',?,'success',?)")
    .run(crypto.randomUUID(),actorId,targetId,JSON.stringify({oldRole:target.role,newRole:role}));
  return {userId:targetId,role};
}
function setUserActive(db,targetId,isActive,actorId) {
  requireAdminActor(db,actorId);
  if(typeof targetId!=="string"||typeof isActive!=="boolean") throw new Error("INVALID_USER_STATUS");
  if(targetId===actorId&&!isActive) throw new Error("CANNOT_DEACTIVATE_SELF");
  const target=db.prepare("SELECT id,role,is_active FROM users WHERE id=?").get(targetId);
  if(!target) throw new Error("USER_NOT_FOUND");
  if(target.role==="admin"&&!isActive){
    const activeAdmins=Number(db.prepare("SELECT COUNT(*) AS count FROM users WHERE role='admin' AND is_active=1").get().count);
    if(activeAdmins<=1)throw new Error("LAST_ACTIVE_ADMIN_REQUIRED");
  }
  db.prepare("UPDATE users SET is_active=? WHERE id=?").run(isActive?1:0,targetId);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.status.updated','user',?,'success',?)")
    .run(crypto.randomUUID(),actorId,targetId,JSON.stringify({oldIsActive:Number(target.is_active)===1,newIsActive:isActive}));
  return {userId:targetId,isActive};
}
function resetUserPassword(db,targetId,newPassword,actorId) {
  requireAdminActor(db,actorId);
  if(typeof targetId!=="string"||!targetId||targetId===actorId) throw new Error("INVALID_PASSWORD_RESET_TARGET");
  const target=db.prepare("SELECT id FROM users WHERE id=?").get(targetId);
  if(!target)throw new Error("USER_NOT_FOUND");
  const passwordHash=hashPassword(newPassword),now=new Date().toISOString();
  db.prepare("UPDATE users SET password_hash=?,password_updated_at=?,failed_login_count=0,locked_until=NULL WHERE id=?").run(passwordHash,now,targetId);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.password.reset','user',?,'success','{}')")
    .run(crypto.randomUUID(),actorId,targetId);
  return {userId:targetId,passwordResetAt:now};
}
function createPasswordRecoveryRequest(db,input) {
  const username=String(input?.username||"").trim();
  try { validateUsername(username); } catch { throw new Error("INVALID_RECOVERY_USERNAME"); }
  const fields=["fullName","fatherName","personnelNo","management","customsOffice"];
  const values={};
  for(const field of fields){
    const value=String(input?.[field]||"").trim();
    if(value.length<2||value.length>160) throw new Error("INVALID_RECOVERY_DETAILS");
    values[field]=value;
  }
  const open=db.prepare("SELECT id FROM password_recovery_requests WHERE username=? COLLATE NOCASE AND status IN ('pending','reviewed') LIMIT 1").get(username);
  if(open) return {id:open.id,alreadyPending:true};
  const id=crypto.randomUUID(),now=new Date().toISOString();
  db.prepare("INSERT INTO password_recovery_requests (id,username,full_name,father_name,personnel_no,management,customs_office,status,created_at) VALUES (?,?,?,?,?,?,?,'pending',?)")
    .run(id,username,values.fullName,values.fatherName,values.personnelNo,values.management,values.customsOffice,now);
  db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,'auth.password_recovery.requested','password_recovery_request',?,'success',?)")
    .run(crypto.randomUUID(),id,JSON.stringify({username}));
  return {id,alreadyPending:false};
}
function listPasswordRecoveryRequests(db) {
  return db.prepare("SELECT id,username,full_name AS fullName,father_name AS fatherName,personnel_no AS personnelNo,management,customs_office AS customsOffice,status,created_at AS createdAt,reviewed_at AS reviewedAt,admin_note AS adminNote FROM password_recovery_requests ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'reviewed' THEN 1 ELSE 2 END,created_at DESC").all();
}
function updatePasswordRecoveryRequest(db,requestId,status,note,actorId) {
  requireAdminActor(db,actorId);
  if(typeof requestId!=="string"||!requestId||!["reviewed","issued","rejected"].includes(status)) throw new Error("INVALID_RECOVERY_STATUS");
  const current=db.prepare("SELECT id,status FROM password_recovery_requests WHERE id=?").get(requestId);
  if(!current) throw new Error("RECOVERY_REQUEST_NOT_FOUND");
  if(current.status==="issued"||current.status==="rejected") throw new Error("RECOVERY_REQUEST_CLOSED");
  const cleanNote=String(note||"").trim();
  if(cleanNote.length>500) throw new Error("INVALID_RECOVERY_NOTE");
  const now=new Date().toISOString();
  db.prepare("UPDATE password_recovery_requests SET status=?,reviewed_at=?,reviewed_by=?,admin_note=? WHERE id=?")
    .run(status,now,actorId,cleanNote||null,requestId);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,?,?,?,'success',?)")
    .run(crypto.randomUUID(),actorId,"auth.password_recovery."+status,"password_recovery_request",requestId,JSON.stringify({note:cleanNote}));
  return {id:requestId,status,reviewedAt:now};
}
function listUserPermissions(db,userId) {
  return db.prepare("SELECT permission_key FROM user_permissions WHERE user_id=? ORDER BY permission_key").all(userId).map(x=>x.permission_key);
}
function userHasPermission(db,userId,permissionKey) {
  if(!PERMISSION_KEYS.has(permissionKey))return false;
  return !!db.prepare("SELECT 1 AS granted FROM user_permissions WHERE user_id=? AND permission_key=?").get(userId,permissionKey);
}
function getAuthStatus(db) {
  const row=db.prepare("SELECT COUNT(*) AS count FROM users").get();
  return {needsSetup:Number(row.count)===0,userCount:Number(row.count)};
}
function createInitialAdmin(db,input) {
  const username=validateUsername(input?.username);
  const password=validatePassword(input?.password);
  const passwordHash=hashPassword(password);
  const id=crypto.randomUUID(),now=new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const count=Number(db.prepare("SELECT COUNT(*) AS count FROM users").get().count);
    if(count!==0) throw new Error("INITIAL_ADMIN_ALREADY_EXISTS");
    db.prepare("INSERT INTO users (id,username,password_hash,is_active,role,password_updated_at,created_at) VALUES (?,?,?,1,'admin',?,?)")
      .run(id,username,passwordHash,now,now);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'auth.initial_admin.created','user',?,'success',?)")
      .run(crypto.randomUUID(),id,id,JSON.stringify({username,role:"admin"}));
    db.exec("COMMIT;");
  } catch(error) { db.exec("ROLLBACK;"); throw error; }
  return {id,username,role:"admin",displayName:username,permissions:[]};
}
function authenticateUser(db,rawUsername,password) {
  let username;
  try { username=validateUsername(rawUsername); } catch { verifyPassword(typeof password==="string"?password:"",null); throw new Error("INVALID_CREDENTIALS"); }
  if(typeof password!=="string" || password.length>128 || password.includes("\u0000")) { verifyPassword("",null); throw new Error("INVALID_CREDENTIALS"); }
  const user=db.prepare("SELECT id,username,password_hash,is_active,role,display_name,failed_login_count,locked_until FROM users WHERE username=? COLLATE NOCASE").get(username);
  if(!user) { verifyPassword(password,null); throw new Error("INVALID_CREDENTIALS"); }
  const now=Date.now();
  if(user.locked_until && Date.parse(user.locked_until)>now) throw new Error("ACCOUNT_TEMPORARILY_LOCKED");
  const valid=verifyPassword(password,user.password_hash);
  if(!valid || Number(user.is_active)!==1) {
    const failures=Math.min(100,Number(user.failed_login_count||0)+1);
    const lockedUntil=failures>=5?new Date(now+15*60*1000).toISOString():null;
    db.prepare("UPDATE users SET failed_login_count=?,locked_until=? WHERE id=?").run(failures,lockedUntil,user.id);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'auth.login.failed','user',?,'failure',?)")
      .run(crypto.randomUUID(),user.id,user.id,JSON.stringify({failedAttempts:failures,locked:!!lockedUntil}));
    throw new Error(lockedUntil?"ACCOUNT_TEMPORARILY_LOCKED":"INVALID_CREDENTIALS");
  }
  const timestamp=new Date().toISOString();
  db.prepare("UPDATE users SET failed_login_count=0,locked_until=NULL,last_login_at=? WHERE id=?").run(timestamp,user.id);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'auth.login.success','user',?,'success',?)")
    .run(crypto.randomUUID(),user.id,user.id,JSON.stringify({role:user.role}));
  const permissions=db.prepare("SELECT permission_key FROM user_permissions WHERE user_id=? ORDER BY permission_key").all(user.id).map(x=>x.permission_key);
  return {id:user.id,username:user.username,role:user.role,displayName:user.display_name||user.username,permissions};
}
function getDatabaseStatus(db) {
  if (!db) return { ready: false, schemaVersion: 0, database: "SQLite" };
  const row = db.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations").get();
  const tableCount = db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").get();
  return { ready: true, schemaVersion: Number(row.version), tableCount: Number(tableCount.count), database: "SQLite" };
}
function closeDatabase(db) { db.close(); }

function createDatabaseBackup(db,targetPath) {
  if(!db||typeof targetPath!=="string"||!path.isAbsolute(targetPath))throw new Error("INVALID_BACKUP_TARGET");
  if(fs.existsSync(targetPath))throw new Error("BACKUP_TARGET_ALREADY_EXISTS");
  const escaped=targetPath.replace(/'/g,"''");
  db.exec("VACUUM INTO '"+escaped+"'");
  const validation=validateDatabaseBackup(targetPath);
  const stat=fs.statSync(targetPath);
  return {path:targetPath,sizeBytes:stat.size,schemaVersion:validation.schemaVersion};
}
function validateDatabaseBackup(filePath) {
  if(typeof filePath!=="string"||!path.isAbsolute(filePath)||!fs.existsSync(filePath))throw new Error("BACKUP_FILE_NOT_FOUND");
  const stat=fs.statSync(filePath);
  if(!stat.isFile()||stat.size<4096||stat.size>5*1024*1024*1024)throw new Error("INVALID_BACKUP_FILE_SIZE");
  const backup=new DatabaseSync(filePath);
  try{
    const integrity=backup.prepare("PRAGMA integrity_check").get();
    if(!integrity||integrity.integrity_check!=="ok")throw new Error("BACKUP_INTEGRITY_CHECK_FAILED");
    const required=["schema_migrations","users","pams_assessment_records","companies","declarations","pams_employees","pams_payments"];
    for(const table of required)if(!backup.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?").get(table))throw new Error("BACKUP_SCHEMA_INVALID");
    const row=backup.prepare("SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations").get();
    const schemaVersion=Number(row.version);
    if(!Number.isInteger(schemaVersion)||schemaVersion<1||schemaVersion>MIGRATION_VERSION)throw new Error("BACKUP_SCHEMA_VERSION_UNSUPPORTED");
    return {valid:true,schemaVersion};
  }finally{backup.close();}
}

function restoreDatabaseFromBackup(currentDb,userDataPath,sourcePath) {
  if(typeof userDataPath!=="string"||!path.isAbsolute(userDataPath)||typeof sourcePath!=="string")throw new Error("INVALID_BACKUP_RESTORE_PATH");
  const source=path.resolve(sourcePath),databasePath=path.join(userDataPath,"pams.sqlite");
  const validation=validateDatabaseBackup(source);
  const canonicalSource=fs.realpathSync(source);
  const canonicalDatabase=fs.existsSync(databasePath)?fs.realpathSync(databasePath):path.resolve(databasePath);
  const normalizedSource=process.platform==="win32"?canonicalSource.toLowerCase():canonicalSource;
  const normalizedDatabase=process.platform==="win32"?canonicalDatabase.toLowerCase():canonicalDatabase;
  if(normalizedSource===normalizedDatabase)throw new Error("CANNOT_RESTORE_ACTIVE_DATABASE");
  fs.mkdirSync(userDataPath,{recursive:true});
  const staged=path.join(userDataPath,"pams-restore-"+crypto.randomUUID()+".sqlite");
  const previous=path.join(userDataPath,"pams-before-restore-"+new Date().toISOString().replace(/[:.]/g,"-")+"-"+crypto.randomUUID().slice(0,8)+".sqlite");
  fs.copyFileSync(source,staged);
  if(currentDb)closeDatabase(currentDb);
  fs.rmSync(databasePath+"-wal",{force:true});fs.rmSync(databasePath+"-shm",{force:true});
  let previousMoved=false,newDatabaseInstalled=false,restoredDb=null;
  try{
    if(fs.existsSync(databasePath)){fs.renameSync(databasePath,previous);previousMoved=true;}
    fs.renameSync(staged,databasePath);newDatabaseInstalled=true;
    restoredDb=initializeDatabase(userDataPath);
    return {restored:true,database:restoredDb,schemaVersion:validation.schemaVersion,previousBackupPath:previousMoved?previous:null};
  }catch(error){
    if(restoredDb){closeDatabase(restoredDb);restoredDb=null;}
    if(newDatabaseInstalled&&fs.existsSync(databasePath))fs.rmSync(databasePath,{force:true});
    fs.rmSync(databasePath+"-wal",{force:true});fs.rmSync(databasePath+"-shm",{force:true});
    if(previousMoved&&fs.existsSync(previous))fs.renameSync(previous,databasePath);
    let recoveredDb=null;
    try{recoveredDb=initializeDatabase(userDataPath);}catch(recoveryError){error.recoveryError=recoveryError;}
    return {restored:false,database:recoveredDb,error,schemaVersion:validation.schemaVersion,previousBackupPath:previousMoved?previous:null};
  }finally{fs.rmSync(staged,{force:true});}
}


function getAppSecret(db,secretName) {
  if(typeof secretName!=="string"||!/^[a-z0-9_]{1,80}$/.test(secretName))throw new Error("INVALID_APP_SECRET_NAME");
  const row=db.prepare("SELECT encrypted_value FROM app_secrets WHERE secret_name=?").get(secretName);
  return row?Buffer.from(row.encrypted_value):null;
}
function setAppSecret(db,secretName,encryptedValue) {
  if(typeof secretName!=="string"||!/^[a-z0-9_]{1,80}$/.test(secretName)||!Buffer.isBuffer(encryptedValue)||encryptedValue.length<16||encryptedValue.length>8192)throw new Error("INVALID_APP_SECRET");
  db.prepare("INSERT INTO app_secrets (secret_name,encrypted_value,updated_at) VALUES (?,?,?) ON CONFLICT(secret_name) DO UPDATE SET encrypted_value=excluded.encrypted_value,updated_at=excluded.updated_at").run(secretName,encryptedValue,new Date().toISOString());
}
function getMessagingSecret(db) {
  const row=getAppSecret(db,"messaging_master_key");return row?row.toString("base64"):null;
}
function setMessagingSecret(db,encryptedValue) { setAppSecret(db,"messaging_master_key",encryptedValue); }
function listMessagingUsers(db,actorId) {
  return db.prepare("SELECT id,username,COALESCE(display_name,username) AS displayName,role FROM users WHERE is_active=1 AND id<>? ORDER BY display_name COLLATE NOCASE,username").all(actorId);
}
function assertConversationMember(db,conversationId,userId) {
  const row=db.prepare("SELECT c.id,c.kind,c.title FROM conversations c JOIN conversation_members m ON m.conversation_id=c.id WHERE c.id=? AND m.user_id=?").get(conversationId,userId);
  if(!row)throw new Error("CONVERSATION_ACCESS_DENIED");
  return row;
}
function createDirectConversation(db,targetUserId,actorId) {
  if(typeof targetUserId!=="string"||!targetUserId||targetUserId===actorId)throw new Error("INVALID_DIRECT_RECIPIENT");
  const target=db.prepare("SELECT id FROM users WHERE id=? AND is_active=1").get(targetUserId);if(!target)throw new Error("RECIPIENT_NOT_AVAILABLE");
  const existing=db.prepare("SELECT c.id FROM conversations c JOIN conversation_members a ON a.conversation_id=c.id AND a.user_id=? JOIN conversation_members b ON b.conversation_id=c.id AND b.user_id=? WHERE c.kind='direct' AND (SELECT COUNT(*) FROM conversation_members m WHERE m.conversation_id=c.id)=2 LIMIT 1").get(actorId,targetUserId);
  if(existing)return {id:existing.id,kind:"direct",existing:true};
  const id=crypto.randomUUID(),now=new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try{
    db.prepare("INSERT INTO conversations (id,kind,title,created_by,created_at,updated_at) VALUES (?,'direct',NULL,?,?,?)").run(id,actorId,now,now);
    const add=db.prepare("INSERT INTO conversation_members (conversation_id,user_id,member_role,added_by,joined_at) VALUES (?,?,?, ?,?)");
    add.run(id,actorId,"owner",actorId,now);add.run(id,targetUserId,"member",actorId,now);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'messaging.conversation.created','conversation',?,'success',?)").run(crypto.randomUUID(),actorId,id,JSON.stringify({kind:"direct",recipientId:targetUserId}));
    db.exec("COMMIT;");
  }catch(error){db.exec("ROLLBACK;");throw error;}
  return {id,kind:"direct",existing:false};
}
function createGroupConversation(db,title,memberIds,actorId,kind="group") {
  const cleanTitle=String(title||"").trim();
  if(cleanTitle.length<2||cleanTitle.length>120||!Array.isArray(memberIds)||memberIds.length<1||memberIds.length>99||memberIds.some(x=>typeof x!=="string"||!x))throw new Error("INVALID_GROUP_DETAILS");
  if(!["group","announcement"].includes(kind))throw new Error("INVALID_CONVERSATION_KIND");
  const ids=[...new Set([actorId,...memberIds])];if(ids.length<2||ids.length>100||ids.length!==memberIds.length+1)throw new Error("INVALID_GROUP_MEMBERS");
  const active=db.prepare("SELECT id FROM users WHERE is_active=1 AND id IN ("+ids.map(()=>"?").join(",")+")").all(...ids).map(x=>x.id);
  if(active.length!==ids.length)throw new Error("GROUP_MEMBER_NOT_AVAILABLE");
  const id=crypto.randomUUID(),now=new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try{
    db.prepare("INSERT INTO conversations (id,kind,title,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?)").run(id,kind,cleanTitle,actorId,now,now);
    const add=db.prepare("INSERT INTO conversation_members (conversation_id,user_id,member_role,added_by,joined_at) VALUES (?,?,?,?,?)");
    for(const uid of ids)add.run(id,uid,uid===actorId?"owner":"member",actorId,now);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'messaging.conversation.created','conversation',?,'success',?)").run(crypto.randomUUID(),actorId,id,JSON.stringify({kind,title:cleanTitle,memberCount:ids.length}));
    db.exec("COMMIT;");
  }catch(error){db.exec("ROLLBACK;");throw error;}
  return {id,kind,title:cleanTitle};
}
function listConversations(db,userId) {
  return db.prepare("SELECT c.id,c.kind,c.title,c.created_at AS createdAt,c.updated_at AS updatedAt,(SELECT COUNT(*) FROM conversation_members m WHERE m.conversation_id=c.id) AS memberCount,(SELECT MAX(x.created_at) FROM messages x WHERE x.conversation_id=c.id AND x.deleted_at IS NULL) AS lastMessageAt,(SELECT COUNT(*) FROM messages x WHERE x.conversation_id=c.id AND x.sender_id<>? AND x.deleted_at IS NULL AND (m.last_read_at IS NULL OR x.created_at>m.last_read_at)) AS unreadCount,(SELECT COALESCE(u.display_name,u.username) FROM messages x JOIN users u ON u.id=x.sender_id WHERE x.conversation_id=c.id AND x.deleted_at IS NULL ORDER BY x.created_at DESC LIMIT 1) AS lastSender,(SELECT COALESCE(u.display_name,u.username) FROM conversation_members peer JOIN users u ON u.id=peer.user_id WHERE peer.conversation_id=c.id AND peer.user_id<>? LIMIT 1) AS peerName FROM conversations c JOIN conversation_members m ON m.conversation_id=c.id AND m.user_id=? WHERE 1=1 ORDER BY COALESCE(lastMessageAt,c.updated_at) DESC").all(userId,userId,userId);
}
function listConversationMessages(db,conversationId,userId,limit=200) {
  assertConversationMember(db,conversationId,userId);
  const safeLimit=Math.max(1,Math.min(500,Number.isInteger(limit)?limit:200));
  const rows=db.prepare("SELECT m.id,m.conversation_id AS conversationId,m.sender_id AS senderId,COALESCE(u.display_name,u.username) AS senderName,m.body_ciphertext AS bodyCiphertext,m.created_at AS createdAt,m.edited_at AS editedAt FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=? AND m.deleted_at IS NULL ORDER BY m.created_at DESC,m.id DESC LIMIT ?").all(conversationId,safeLimit).reverse();
  const attachments=db.prepare("SELECT id,message_id AS messageId,file_name AS fileName,mime_type AS mimeType,size_bytes AS sizeBytes,sha256 FROM message_attachments WHERE message_id=? ORDER BY created_at,id");
  return rows.map(row=>({...row,attachments:attachments.all(row.id)}));
}
function markConversationRead(db,conversationId,userId) {
  assertConversationMember(db,conversationId,userId);
  const now=new Date().toISOString();
  db.prepare("UPDATE conversation_members SET last_read_at=? WHERE conversation_id=? AND user_id=?").run(now,conversationId,userId);
  return {conversationId,lastReadAt:now};
}
function saveMessage(db,input,actorId) {
  const conversation=assertConversationMember(db,input?.conversationId,actorId);
  const bodyCiphertext=String(input?.bodyCiphertext||"");
  const attachments=Array.isArray(input?.attachments)?input.attachments:[];
  if(bodyCiphertext.length>300000||attachments.length>5||(!bodyCiphertext&&attachments.length===0))throw new Error("INVALID_MESSAGE_CONTENT");
  if(attachments.some(a=>!a||typeof a!=="object"||typeof a.id!=="string"||typeof a.fileName!=="string"||a.fileName.length<1||a.fileName.length>180||typeof a.mimeType!=="string"||a.mimeType.length>100||!Number.isInteger(a.sizeBytes)||a.sizeBytes<1||a.sizeBytes>5242880||typeof a.sha256!=="string"||!/^[a-f0-9]{64}$/i.test(a.sha256)||!Buffer.isBuffer(a.encryptedData)||a.encryptedData.length<29||a.encryptedData.length>5242908))throw new Error("INVALID_MESSAGE_ATTACHMENT");
  const id=crypto.randomUUID(),now=new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try{
    db.prepare("INSERT INTO messages (id,conversation_id,sender_user_id,sender_id,body_ciphertext,created_at) VALUES (?,?,?,?,?,?)").run(id,conversation.id,actorId,actorId,bodyCiphertext,now);
    const add=db.prepare("INSERT INTO message_attachments (id,message_id,file_name,mime_type,size_bytes,sha256,encrypted_data,created_at) VALUES (?,?,?,?,?,?,?,?)");
    for(const a of attachments)add.run(a.id,id,a.fileName,a.mimeType,a.sizeBytes,a.sha256,a.encryptedData,now);
    db.prepare("UPDATE conversations SET updated_at=? WHERE id=?").run(now,conversation.id);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'messaging.message.sent','message',?,'success',?)").run(crypto.randomUUID(),actorId,id,JSON.stringify({conversationId:conversation.id,attachmentCount:attachments.length}));
    db.exec("COMMIT;");
  }catch(error){db.exec("ROLLBACK;");throw error;}
  return {id,conversationId:conversation.id,senderId:actorId,createdAt:now,attachmentCount:attachments.length};
}
function getMessageAttachment(db,attachmentId,userId) {
  const row=db.prepare("SELECT a.id,a.message_id AS messageId,a.file_name AS fileName,a.mime_type AS mimeType,a.size_bytes AS sizeBytes,a.sha256,a.encrypted_data AS encryptedData,m.conversation_id AS conversationId FROM message_attachments a JOIN messages m ON m.id=a.message_id JOIN conversation_members cm ON cm.conversation_id=m.conversation_id AND cm.user_id=? WHERE a.id=? AND m.deleted_at IS NULL").get(userId,attachmentId);
  if(!row)throw new Error("ATTACHMENT_ACCESS_DENIED");
  return row;
}
function getConversationKind(db,conversationId,userId) { return assertConversationMember(db,conversationId,userId); }


function listAssessmentViolationEntries(db, allowedOfficeIds = null) {
  const assessments = listAssessmentRecords(db, allowedOfficeIds);
  const toAmount = value => {
    const normalized = String(value ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/[٬،,\s]/g, "").replace(/[٫]/g, ".");
    const amount = Number(normalized);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  };
  const entries = [];
  for (const assessment of assessments) {
    const items = Array.isArray(assessment.registerItems) ? assessment.registerItems : [];
    for (const item of items) {
      const people = Array.isArray(item.offenderEmployees) ? item.offenderEmployees : [];
      const amountAfn = toAmount(item.writeOffAfn);
      const hasViolation = Boolean(String(item.violationType || "").trim() || people.length || amountAfn > 0);
      if (!hasViolation) continue;
      entries.push({
        assessmentId: assessment.id,
        caseNo: assessment.caseNo || "",
        declarationNo: assessment.declarationNo || "",
        date: assessment.declarationRegisteredAt || "",
        declarationRegistrationDate: assessment.declarationRegisteredAt || "",
        companyId: assessment.companyId || "",
        companyName: assessment.companyName || "",
        tin: assessment.tin || "",
        itemNumber: item.itemNumber || 0,
        itemName: item.itemName || "",
        violationType: item.violationType || "",
        amountAfn,
        offenderEmployees: people.map(person => ({
          name: String(person.name || ""),
          fatherName: String(person.fatherName || ""),
          personnelNo: String(person.personnelNo || ""),
          management: String(person.management || ""),
          department: String(person.department || "")
        }))
      });
    }
  }
  return entries;
}


function employeeRow(row) {
  if(!row)return null;
  let permissions=[];try{permissions=JSON.parse(row.permissionsJson||"[]");}catch{}
  return {...row,permissions:Array.isArray(permissions)?permissions:[]};
}
function getEmployee(db,id) {
  return employeeRow(db.prepare("SELECT id,full_name AS name,personnel_no AS code,unit_name AS unit,job_title AS role,phone,status,permissions_json AS permissionsJson,scope_mode AS scope,customs_scope_text AS customs,linked_user_id AS linkedUserId,created_at AS createdAt,updated_at AS updatedAt FROM pams_employees WHERE id=?").get(id));
}
function listEmployees(db,search="") {
  const term=String(search||"").trim();
  const rows=db.prepare("SELECT id,full_name AS name,personnel_no AS code,unit_name AS unit,job_title AS role,phone,status,permissions_json AS permissionsJson,scope_mode AS scope,customs_scope_text AS customs,linked_user_id AS linkedUserId,created_at AS createdAt,updated_at AS updatedAt FROM pams_employees WHERE (?='' OR full_name LIKE ? OR personnel_no LIKE ? OR unit_name LIKE ?) ORDER BY full_name COLLATE NOCASE").all(term,"%"+term+"%","%"+term+"%","%"+term+"%");
  return rows.map(employeeRow);
}
function saveEmployee(db,input,actorId) {
  const id=input.id||crypto.randomUUID(),now=new Date().toISOString();
  const name=String(input.name||"").trim(),code=String(input.code||"").trim(),unit=String(input.unit||"").trim();
  const role=String(input.role||"").trim(),phone=String(input.phone||"").trim(),status=input.status||"فعال";
  const scope=input.scope||"assigned",customs=String(input.customs||"").trim(),linkedUserId=input.linkedUserId?String(input.linkedUserId):null;
  const permissions=input.permissions===undefined?[]:input.permissions;
  if(name.length<2||name.length>180||!code||code.length>80||!unit||unit.length>180||role.length>180||phone.length>60||!["فعال","غیرفعال"].includes(status)||!["assigned","one","selected","all"].includes(scope))throw new Error("INVALID_EMPLOYEE");
  if(!Array.isArray(permissions)||permissions.length>300||permissions.some(x=>typeof x!=="string"||!x.trim()||x.length>120)||new Set(permissions).size!==permissions.length)throw new Error("INVALID_EMPLOYEE_PERMISSIONS");
  const existing=db.prepare("SELECT id,linked_user_id AS linkedUserId FROM pams_employees WHERE id=?").get(id);
  if(linkedUserId){const linked=db.prepare("SELECT id,role,is_active FROM users WHERE id=?").get(linkedUserId);const retainedInactive=existing?.linkedUserId===linkedUserId;if(!linked||(Number(linked.is_active)!==1&&!retainedInactive)||linked.role==="admin")throw new Error("INVALID_LINKED_USER");}
  const serialized=JSON.stringify(permissions);
  if(existing){
    db.prepare("UPDATE pams_employees SET full_name=?,personnel_no=?,unit_name=?,job_title=?,phone=?,status=?,permissions_json=?,scope_mode=?,customs_scope_text=?,linked_user_id=?,updated_at=?,updated_by=? WHERE id=?")
      .run(name,code,unit,role||null,phone||null,status,serialized,scope,customs,linkedUserId,now,actorId,id);
  }else{
    db.prepare("INSERT INTO pams_employees (id,full_name,personnel_no,unit_name,job_title,phone,status,permissions_json,scope_mode,customs_scope_text,linked_user_id,created_at,updated_at,created_by,updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id,name,code,unit,role||null,phone||null,status,serialized,scope,customs,linkedUserId,now,now,actorId,actorId);
  }
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,?,?,?,'success',?)")
    .run(crypto.randomUUID(),actorId,existing?"employee.updated":"employee.created","employee",id,JSON.stringify({personnelNo:code,status,permissionCount:permissions.length}));
  return getEmployee(db,id);
}

function saveEmployeeAndSyncUserPermissions(db,input,actorId) {
  db.exec("BEGIN IMMEDIATE;");
  try {
    const employee=saveEmployee(db,input,actorId);
    if(employee.linkedUserId){
      const keys=employee.permissions||[];
      if(keys.some(key=>!PERMISSION_KEYS.has(key)))throw new Error("INVALID_EMPLOYEE_PERMISSION_KEY");
      const target=db.prepare("SELECT id,role FROM users WHERE id=?").get(employee.linkedUserId);
      if(!target||target.role==="admin")throw new Error("INVALID_LINKED_USER");
      const old=db.prepare("SELECT permission_key FROM user_permissions WHERE user_id=? ORDER BY permission_key").all(target.id).map(row=>row.permission_key);
      db.prepare("DELETE FROM user_permissions WHERE user_id=?").run(target.id);
      const grant=db.prepare("INSERT INTO user_permissions (user_id,permission_key,granted_by) VALUES (?,?,?)");
      for(const key of keys)grant.run(target.id,key,actorId);
      db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.permissions.updated','user',?,'success',?)")
        .run(crypto.randomUUID(),actorId,target.id,JSON.stringify({source:"employee_directory",employeeId:employee.id,oldPermissions:old,newPermissions:keys}));
    }
    db.exec("COMMIT;");
    return employee;
  } catch(error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

function setEmployeeActive(db,id,isActive,actorId) {
  if(typeof id!=="string"||!id||typeof isActive!=="boolean")throw new Error("INVALID_EMPLOYEE_STATUS");
  const existing=db.prepare("SELECT linked_user_id AS linkedUserId FROM pams_employees WHERE id=?").get(id);
  if(!existing)throw new Error("EMPLOYEE_NOT_FOUND");
  const now=new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try{
    db.prepare("UPDATE pams_employees SET status=?,updated_at=?,updated_by=? WHERE id=?")
      .run(isActive?"فعال":"غیرفعال",now,actorId,id);
    db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome) VALUES (?,?,?,'employee',?,'success')")
      .run(crypto.randomUUID(),actorId,isActive?"employee.activated":"employee.deactivated",id);
    if(!isActive&&existing.linkedUserId){
      const result=db.prepare("UPDATE users SET is_active=0 WHERE id=? AND is_active=1").run(existing.linkedUserId);
      if(Number(result.changes)){
        db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'user.status.updated','user',?,'success',?)")
          .run(crypto.randomUUID(),actorId,existing.linkedUserId,JSON.stringify({source:"employee_deactivated",employeeId:id,newIsActive:false}));
      }
    }
    db.exec("COMMIT;");
  }catch(error){db.exec("ROLLBACK;");throw error;}
  return getEmployee(db,id);
}
function violationRow(row) {
  if(!row)return null;
  return {...row,amount:row.amount===""? "":Number(row.amount)};
}
function getViolationRecord(db,id,allowedOfficeIds=null) {
  if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.length)return null;
  const row=db.prepare("SELECT id,company_id AS companyId,company_name AS companyName,declaration_id AS declarationId,declaration_no AS declarationNo,violation_type AS type,status,amount,record_date AS date,note,customs_office_id AS customsOfficeId,created_at AS createdAt,updated_at AS updatedAt FROM pams_violation_records WHERE id=?").get(id);
  if(!row)return null;
  if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.includes(row.customsOfficeId))return null;
  return violationRow(row);
}
function listViolationRecords(db,allowedOfficeIds=null) {
  if(Array.isArray(allowedOfficeIds)&&!allowedOfficeIds.length)return [];
  const where=Array.isArray(allowedOfficeIds)?"WHERE customs_office_id IN ("+allowedOfficeIds.map(()=>"?").join(",")+")":"";
  return db.prepare("SELECT id,company_id AS companyId,company_name AS companyName,declaration_id AS declarationId,declaration_no AS declarationNo,violation_type AS type,status,amount,record_date AS date,note,customs_office_id AS customsOfficeId,created_at AS createdAt,updated_at AS updatedAt FROM pams_violation_records "+where+" ORDER BY created_at DESC").all(...(Array.isArray(allowedOfficeIds)?allowedOfficeIds:[])).map(violationRow);
}
function saveViolationRecord(db,input,actorId,allowedOfficeIds=null) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("INVALID_VIOLATION");
  const id=String(input.id||"").trim(),companyId=String(input.companyId||"").trim(),companyName=String(input.companyName||"").trim();
  const declarationId=String(input.declarationId||"").trim(),declarationNo=String(input.declarationNo||"").trim(),type=String(input.type||"").trim();
  const status=String(input.status||"تحت بررسی"),amount=String(input.amount??"").trim(),date=String(input.date||"").trim(),note=String(input.note||"").trim();
  if(!id||id.length>100||!companyId||companyId.length>100||!companyName||companyName.length>250||declarationId.length>100||declarationNo.length>120||type.length<2||type.length>250||!["تحت بررسی","تأییدشده"].includes(status)||amount.length>40||date.length>40||note.length>5000)throw new Error("INVALID_VIOLATION");
  if(status!=="تأییدشده"&&amount)throw new Error("AMOUNT_REQUIRES_CONFIRMED_VIOLATION");
  if(amount&&(!Number.isFinite(Number(amount))||Number(amount)<0))throw new Error("INVALID_VIOLATION_AMOUNT");
  const company=db.prepare("SELECT id,name FROM companies WHERE id=?").get(companyId);
  if(!company)throw new Error("VIOLATION_COMPANY_NOT_FOUND");
  let declaration=null;
  if(declarationId){
    declaration=db.prepare("SELECT d.id,d.declaration_number AS number,d.company_id AS companyId,d.customs_office_id AS customsOfficeId FROM declarations d WHERE d.id=?").get(declarationId);
    if(!declaration||declaration.companyId!==companyId)throw new Error("VIOLATION_DECLARATION_COMPANY_MISMATCH");
    if(declarationNo&&declarationNo!==declaration.number)throw new Error("VIOLATION_DECLARATION_NUMBER_MISMATCH");
  }
  if(Array.isArray(allowedOfficeIds)&&(!declaration||!allowedOfficeIds.includes(declaration.customsOfficeId)))throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
  const existing=db.prepare("SELECT id,created_at AS createdAt FROM pams_violation_records WHERE id=?").get(id);
  const now=new Date().toISOString(),officeId=declaration?.customsOfficeId||null;
  if(existing){
    const visible=getViolationRecord(db,id,allowedOfficeIds);if(!visible)throw new Error("CUSTOMS_OFFICE_ACCESS_DENIED");
    db.prepare("UPDATE pams_violation_records SET company_id=?,company_name=?,declaration_id=?,declaration_no=?,violation_type=?,status=?,amount=?,record_date=?,note=?,customs_office_id=?,updated_at=? WHERE id=?")
      .run(companyId,company.name,declaration?.id||"",declaration?.number||"",type,status,amount,date,note,officeId,now,id);
  }else{
    db.prepare("INSERT INTO pams_violation_records (id,company_id,company_name,declaration_id,declaration_no,violation_type,status,amount,record_date,note,customs_office_id,created_at,updated_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id,companyId,company.name,declaration?.id||"",declaration?.number||"",type,status,amount,date,note,officeId,now,now,actorId);
  }
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,?,'violation',?,'success',?)")
    .run(crypto.randomUUID(),actorId,existing?"violation.updated":"violation.created",id,JSON.stringify({companyId,declarationId:declaration?.id||null,status,amount}));
  return getViolationRecord(db,id,allowedOfficeIds);
}
function importLegacyViolationRecords(db,records,actorId) {
  if(!Array.isArray(records)||records.length>20000)throw new Error("INVALID_LEGACY_VIOLATIONS");
  db.exec("BEGIN IMMEDIATE;");
  try{
    const existing=new Set(db.prepare("SELECT id FROM pams_violation_records").all().map(x=>x.id));
    let imported=0,skipped=0;
    for(const item of records){
      if(!item||typeof item!=="object"||Array.isArray(item))throw new Error("INVALID_LEGACY_VIOLATION");
      const id=String(item.id||"").trim();
      if(!id)throw new Error("LEGACY_VIOLATION_MISSING_ID");
      if(existing.has(id)){skipped++;continue;}
      const companyId=String(item.companyId||"").trim(),company=db.prepare("SELECT id,name FROM companies WHERE id=?").get(companyId);
      const declarationId=String(item.declarationId||"").trim();
      const declaration=declarationId?db.prepare("SELECT id,declaration_number AS number,company_id AS companyId,customs_office_id AS customsOfficeId FROM declarations WHERE id=?").get(declarationId):null;
      const type=String(item.type||"").trim(),status=item.status==="تأییدشده"?"تأییدشده":"تحت بررسی";
      const amount=status==="تأییدشده"?String(item.amount??"").trim():"";
      if(type.length<2||type.length>250||amount.length>40||(amount&&(!Number.isFinite(Number(amount))||Number(amount)<0)))throw new Error("INVALID_LEGACY_VIOLATION_DATA");
      const now=String(item.createdAt||new Date().toISOString());
      const validDeclaration=declaration&&declaration.companyId===companyId?declaration:null;
      db.prepare("INSERT INTO pams_violation_records (id,company_id,company_name,declaration_id,declaration_no,violation_type,status,amount,record_date,note,customs_office_id,created_at,updated_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(id,company?company.id:companyId,String(item.companyName||company?.name||"نامشخص").slice(0,250),validDeclaration?.id||"",String(item.declarationNo||validDeclaration?.number||"").slice(0,120),type,status,amount,String(item.date||"").slice(0,40),String(item.note||"").slice(0,5000),validDeclaration?.customsOfficeId||null,now,String(item.updatedAt||now),actorId);
      existing.add(id);imported++;
    }
    if(imported>0)db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,outcome,metadata_json) VALUES (?,?,'legacy.violations.imported','migration','success',?)")
      .run(crypto.randomUUID(),actorId,JSON.stringify({imported,skipped}));
    db.exec("COMMIT;");return {imported,skipped};
  }catch(error){db.exec("ROLLBACK;");throw error;}
}

function paymentRow(row) {
  if(!row)return null;
  return {...row,amount:Number(row.amount),reportedToCenter:Number(row.reportedToCenter)===1};
}
function listPayments(db,filter="all") {
  if(!["all","pending","reported"].includes(filter))throw new Error("INVALID_PAYMENT_FILTER");
  const where=filter==="pending"?"WHERE reported_to_center=0":filter==="reported"?"WHERE reported_to_center=1":"";
  return db.prepare("SELECT id,violation_id AS violationId,company_name AS companyName,violation_title AS violationTitle,amount,payment_date AS date,receipt_reference AS reference,note,created_at AS createdAt,reported_to_center AS reportedToCenter,reported_to_center_at AS reportedToCenterAt FROM pams_payments "+where+" ORDER BY created_at DESC").all().map(paymentRow);
}
function savePayment(db,input,actorId) {
  const id=String(input.id||"").trim(),violationId=String(input.violationId||"").trim();
  const companyName=String(input.companyName||"").trim(),violationTitle=String(input.violationTitle||"").trim();
  const amount=Number(input.amount),date=String(input.date||"").trim(),reference=String(input.reference||"").trim(),note=String(input.note||"").trim();
  if(!id||id.length>100||!violationId||violationId.length>100||!companyName||companyName.length>250||!violationTitle||violationTitle.length>250||!Number.isFinite(amount)||amount<=0||String(input.amount).length>40||date.length>40||reference.length>180||note.length>2000)throw new Error("INVALID_PAYMENT");
  if(db.prepare("SELECT 1 FROM pams_payments WHERE id=?").get(id))throw new Error("PAYMENT_ALREADY_EXISTS");
  const now=new Date().toISOString();
  db.prepare("INSERT INTO pams_payments (id,violation_id,company_name,violation_title,amount,payment_date,receipt_reference,note,created_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(id,violationId,companyName,violationTitle,String(input.amount),date,reference,note,now,actorId);
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'payment.created','payment',?,'success',?)")
    .run(crypto.randomUUID(),actorId,id,JSON.stringify({violationId,amount:String(input.amount)}));
  return paymentRow(db.prepare("SELECT id,violation_id AS violationId,company_name AS companyName,violation_title AS violationTitle,amount,payment_date AS date,receipt_reference AS reference,note,created_at AS createdAt,reported_to_center AS reportedToCenter,reported_to_center_at AS reportedToCenterAt FROM pams_payments WHERE id=?").get(id));
}
function markPaymentReported(db,id,actorId) {
  if(typeof id!=="string"||!id||id.length>100)throw new Error("INVALID_PAYMENT_ID");
  const now=new Date().toISOString();
  const result=db.prepare("UPDATE pams_payments SET reported_to_center=1,reported_to_center_at=? WHERE id=? AND reported_to_center=0").run(now,id);
  if(!Number(result.changes)){
    const existing=db.prepare("SELECT reported_to_center AS reportedToCenter FROM pams_payments WHERE id=?").get(id);
    if(!existing)throw new Error("PAYMENT_NOT_FOUND");
    throw new Error("PAYMENT_ALREADY_REPORTED");
  }
  db.prepare("INSERT INTO audit_events (id,actor_user_id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'payment.reported_to_center','payment',?,'success',?)")
    .run(crypto.randomUUID(),actorId,id,JSON.stringify({reportedAt:now}));
  return paymentRow(db.prepare("SELECT id,violation_id AS violationId,company_name AS companyName,violation_title AS violationTitle,amount,payment_date AS date,receipt_reference AS reference,note,created_at AS createdAt,reported_to_center AS reportedToCenter,reported_to_center_at AS reportedToCenterAt FROM pams_payments WHERE id=?").get(id));
}


function importLegacyEmployeePaymentRecords(db,payload,actorId) {
  if(!payload||typeof payload!=="object"||Array.isArray(payload))throw new Error("INVALID_LEGACY_IMPORT");
  const employees=payload.employees===undefined?[]:payload.employees;
  const payments=payload.payments===undefined?[]:payload.payments;
  if(!Array.isArray(employees)||!Array.isArray(payments)||employees.length>5000||payments.length>20000)throw new Error("INVALID_LEGACY_IMPORT_SIZE");
  db.exec("BEGIN IMMEDIATE;");
  try{
    const result=(()=>{
    let employeesImported=0,employeesSkipped=0,paymentsImported=0,paymentsSkipped=0;
    const employeeIds=new Set(db.prepare("SELECT id FROM pams_employees").all().map(x=>x.id));
    const employeeCodes=new Set(db.prepare("SELECT personnel_no AS code FROM pams_employees").all().map(x=>String(x.code).toLowerCase()));
    for(const item of employees){
      if(!item||typeof item!=="object"||Array.isArray(item))throw new Error("INVALID_LEGACY_EMPLOYEE");
      const id=String(item.id||"").trim(),code=String(item.code||"").trim();
      if(!id||!code)throw new Error("LEGACY_EMPLOYEE_MISSING_ID_OR_CODE");
      if(employeeIds.has(id)||employeeCodes.has(code.toLowerCase())){employeesSkipped++;continue;}
      saveEmployee(db,{id,name:item.name,code,unit:item.unit,role:item.role,phone:item.phone,status:item.status||"فعال",permissions:Array.isArray(item.permissions)?item.permissions:[],scope:item.scope||"assigned",customs:item.customs||""},actorId);
      employeeIds.add(id);employeeCodes.add(code.toLowerCase());employeesImported++;
    }
    const paymentIds=new Set(db.prepare("SELECT id FROM pams_payments").all().map(x=>x.id));
    for(const item of payments){
      if(!item||typeof item!=="object"||Array.isArray(item))throw new Error("INVALID_LEGACY_PAYMENT");
      const id=String(item.id||"").trim();
      if(!id)throw new Error("LEGACY_PAYMENT_MISSING_ID");
      if(paymentIds.has(id)){paymentsSkipped++;continue;}
      savePayment(db,{id,violationId:item.violationId,companyName:item.companyName,violationTitle:item.violationTitle,amount:item.amount,date:item.date||"",reference:item.reference||"",note:item.note||""},actorId);
      if(item.reportedToCenter||item.reportedToCenterAt){
        const reportedAt=String(item.reportedToCenterAt||item.createdAt||new Date().toISOString());
        db.prepare("UPDATE pams_payments SET reported_to_center=1,reported_to_center_at=? WHERE id=?").run(reportedAt,id);
      }
      if(item.createdAt)db.prepare("UPDATE pams_payments SET created_at=? WHERE id=?").run(String(item.createdAt),id);
      paymentIds.add(id);paymentsImported++;
    }
    return {employeesImported,employeesSkipped,paymentsImported,paymentsSkipped};
    })();
    db.exec("COMMIT;");
    return result;
  }catch(error){db.exec("ROLLBACK;");throw error;}
}

module.exports = { initializeDatabase, createDatabaseBackup, validateDatabaseBackup, restoreDatabaseFromBackup, listTariffVersions, listEffectiveTariffs, saveTariffDraft, approveTariffVersion, getDatabaseStatus, closeDatabase, getAppSecret, setAppSecret, getMessagingSecret, setMessagingSecret, listMessagingUsers, createDirectConversation, createGroupConversation, listConversations, listConversationMessages, markConversationRead, saveMessage, getMessageAttachment, getConversationKind, listCompanies, saveCompany, deleteCompany, listEmployees, getEmployee, saveEmployee, saveEmployeeAndSyncUserPermissions, setEmployeeActive, listPayments, savePayment, markPaymentReported, importLegacyEmployeePaymentRecords, listViolationRecords, getViolationRecord, saveViolationRecord, importLegacyViolationRecords, listCustomsOffices, createCustomsOffice, getUserCustomsOfficeIds, setUserCustomsScope, listDeclarations, saveDeclaration, deleteDeclaration, saveAssessmentRecord, listAssessmentRecords, listAssessmentViolationEntries, getAssessmentRecord, saveDutyComparisonSnapshot, listDutyComparisonSnapshots, searchAllRecords, registerPendingDevice, consumeDeviceChallenge, listTrustedDevices, approveTrustedDevice, revokeTrustedDevice, getAuthStatus, createInitialAdmin, authenticateUser, listUsers, createUser, updateUserPermissions, setUserRole, setUserActive, resetUserPassword, createPasswordRecoveryRequest, listPasswordRecoveryRequests, updatePasswordRecoveryRequest, listUserPermissions, userHasPermission };
