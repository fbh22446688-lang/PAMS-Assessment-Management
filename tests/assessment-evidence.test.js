const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const app=fs.readFileSync(path.join(root,"app.js"),"utf8");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");

test("assessment requires evidence attachment or explanatory note before finalization",()=>{
 assert.match(app,/assessmentAttachments\.length===0&&!assessmentAttachmentNote/);
 assert.match(app,/برای ثبت سنجش، حداقل یک ضمیمه بارگذاری کنید/);
 assert.match(app,/attachments:assessmentAttachments\.map/);
 assert.match(app,/attachmentNote:assessmentAttachmentNote/);
});
test("assessment evidence controls support multiple files and note",()=>{
 assert.match(html,/id="assessmentAttachments" type="file" multiple/);
 assert.match(html,/id="assessmentAttachmentNote"/);
 assert.match(app,/حداکثر ۵ ضمیمه/);
 assert.match(app,/حداکثر ۲ مگابایت/);
 assert.match(app,/مجموع حجم ضمایم هر سنجش نباید از ۳ مگابایت/);
});
test("assessment attachments and note are included in recoverable draft",()=>{
 assert.match(app,/attachments:assessmentAttachments,attachmentNote:/);
 assert.match(app,/saved\.attachments\)\?saved\.attachments:\[\]/);
});

test("mobile camera capture feeds the same assessment attachment collection",()=>{
 assert.match(html,/id="assessmentCamera" type="file" accept="image\/\*" capture="environment"/);
 assert.match(app,/\$\("assessmentCamera"\)\.addEventListener\("change",e=>addAssessmentFiles/);
});
test("assessment evidence can be previewed before finalization and opened from archive",()=>{
 assert.match(app,/data-preview-assessment-attachment/);
 assert.match(app,/function showEvidence\(/);
 assert.match(app,/data-view-evidence/);
 assert.match(html,/id="assessmentEvidenceModal"/);
});
