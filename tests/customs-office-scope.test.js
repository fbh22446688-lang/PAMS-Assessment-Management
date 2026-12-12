"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {
 initializeDatabase,closeDatabase,createInitialAdmin,createUser,createCustomsOffice,setUserCustomsScope,
 saveCompany,saveDeclaration,listDeclarations,deleteDeclaration,listAssessmentRecords,getAssessmentRecord,
 searchAllRecords,saveAssessmentRecord,getUserCustomsOfficeIds
}=require("../desktop/database");

test("customs office scope limits declarations, assessments and global search; empty scope denies all",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-office-scope-"));let db;
 try{
  db=initializeDatabase(folder);
  const admin=createInitialAdmin(db,{username:"rootadmin",password:"Strong-Admin-Password-2026"});
  const user=createUser(db,{username:"staff.scope",displayName:"کارمند گمرک",password:"Staff-Scope-Password-2026",role:"user",permissions:["declarations.view","declarations.create","declarations.delete","assessment.view","assessment.create","dashboard.view"]},admin.id);
  const officeA=createCustomsOffice(db,{code:"KDH-A",name:"گمرک الف",province:"کندز"},admin.id);
  const officeB=createCustomsOffice(db,{code:"KDH-B",name:"گمرک ب",province:"تخار"},admin.id);
  const company=saveCompany(db,{name:"شرکت آزمایشی",license:"LIC-SCOPE-01",tin:"TIN-SCOPE-01"});
  const declA=saveDeclaration(db,{number:"DECL-SCOPE-A",companyId:company.id,customsOfficeId:officeA.id,date:"2026-12-12"});
  const declB=saveDeclaration(db,{number:"DECL-SCOPE-B",companyId:company.id,customsOfficeId:officeB.id,date:"2026-12-12"});
  setUserCustomsScope(db,user.id,[officeA.id],admin.id);
  assert.deepEqual(getUserCustomsOfficeIds(db,user.id),[officeA.id]);
  assert.deepEqual(listDeclarations(db,"",[officeA.id]).map(x=>x.id),[declA.id]);
  assert.throws(()=>saveDeclaration(db,{number:"DECL-DENIED",companyId:company.id,customsOfficeId:officeB.id},[officeA.id]),/CUSTOMS_OFFICE_ACCESS_DENIED/);
  assert.throws(()=>deleteDeclaration(db,declB.id,[officeA.id]),/CUSTOMS_OFFICE_ACCESS_DENIED/);
  assert.throws(()=>setUserCustomsScope(db,user.id,[officeB.id],"not-admin"),/ACTIVE_ADMIN_REQUIRED/);
  const now=new Date().toISOString();
  const insert=db.prepare("INSERT INTO pams_assessment_records (id,case_no,declaration_no,company_name,saved_at,saved_at_text,difference,item_count,items_json,attachment_note,declaration_id,company_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
  insert.run("assess-a","CASE-A","DECL-SCOPE-A",company.name,now,now,0,1,"[]","evidence note",declA.id,company.id);
  insert.run("assess-b","CASE-B","DECL-SCOPE-B",company.name,now,now,0,1,"[]","evidence note",declB.id,company.id);
  insert.run("assess-unlinked","CASE-U","UNKNOWN",company.name,now,now,0,1,"[]","evidence note",null,company.id);
  assert.deepEqual(listAssessmentRecords(db,[officeA.id]).map(x=>x.id),["assess-a"]);
  assert.equal(getAssessmentRecord(db,"assess-b",[officeA.id]),null);
  assert.equal(getAssessmentRecord(db,"assess-unlinked",[officeA.id]),null);
  const results=searchAllRecords(db,{query:"DECL-SCOPE",allowedPages:["declarations","assessment"],allowedOfficeIds:[officeA.id]});
  assert.ok(results.length>0);
  assert.ok(results.every(x=>x.record.customsOfficeId===officeA.id));
  assert.deepEqual(listDeclarations(db,"",[]),[]);
  assert.deepEqual(listAssessmentRecords(db,[]),[]);
  assert.equal(getAssessmentRecord(db,"assess-a",[]),null);
  const adminAll=listDeclarations(db,"",null);
  assert.equal(adminAll.length,2);
  assert.ok(declA&&declB);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});

test("scoped users cannot save unlinked assessment records or assign another office",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-office-scope-save-"));let db;
 try{
  db=initializeDatabase(folder);
  const admin=createInitialAdmin(db,{username:"rootadmin",password:"Strong-Admin-Password-2026"});
  const user=createUser(db,{username:"staff.save",displayName:"کارمند",password:"Staff-Save-Password-2026",role:"user",permissions:[]},admin.id);
  const office=createCustomsOffice(db,{code:"KDH-C",name:"گمرک سوم"},admin.id);
  setUserCustomsScope(db,user.id,[office.id],admin.id);
  assert.throws(()=>saveAssessmentRecord(db,{id:"assessment-unlinked",items:[{}],attachmentNote:"یادداشت",declarationNo:"ناموجود",companyName:"ناموجود",offenderEmployees:[{name:"الف",fatherName:"ب",personnelNo:"1",management:"مدیریت",department:"گمرک"}]},[office.id]),/CUSTOMS_OFFICE_ACCESS_DENIED/);
  assert.throws(()=>setUserCustomsScope(db,user.id,["unknown-office"],admin.id),/CUSTOMS_OFFICE_NOT_FOUND_OR_INACTIVE/);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});

test("registering an office links legacy declaration labels with the same name",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-office-backfill-"));let db;
 try{
  db=initializeDatabase(folder);
  const admin=createInitialAdmin(db,{username:"rootadmin",password:"Strong-Admin-Password-2026"});
  const company=saveCompany(db,{name:"شرکت قدیمی",license:"LIC-LEGACY-01",tin:"TIN-LEGACY-01"});
  const legacy=saveDeclaration(db,{number:"DECL-LEGACY",companyId:company.id,customs:"گمرک قدیمی"});
  assert.equal(legacy.customsOfficeId,null);
  const office=createCustomsOffice(db,{code:"OLD-01",name:"گمرک قدیمی"},admin.id);
  assert.equal(db.prepare("SELECT customs_office_id FROM declarations WHERE id=?").get(legacy.id).customs_office_id,office.id);
  assert.equal(listDeclarations(db,"",[office.id]).length,1);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});
