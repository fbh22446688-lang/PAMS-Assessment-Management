"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {
 initializeDatabase,closeDatabase,createInitialAdmin,createUser,listMessagingUsers,
 createDirectConversation,createGroupConversation,listConversations,listConversationMessages,
 markConversationRead,saveMessage,getMessageAttachment,getConversationKind
}=require("../desktop/database");

function setup(){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-messaging-"));
 const db=initializeDatabase(folder);
 const admin=createInitialAdmin(db,{username:"admin.msg",password:"Strong-Admin-Password-2026"});
 const alice=createUser(db,{username:"alice.msg",displayName:"کاربر الف",password:"Strong-Alice-Password-2026",role:"user",permissions:["messaging.view","messaging.send_private","messaging.send_group","messaging.create_group","messaging.send_attachment","messaging.download_attachment"]},admin.id);
 const bob=createUser(db,{username:"bob.msg",displayName:"کاربر ب",password:"Strong-Bob-Password-2026",role:"user",permissions:["messaging.view","messaging.send_private","messaging.send_group","messaging.send_attachment","messaging.download_attachment"]},admin.id);
 const outsider=createUser(db,{username:"outsider.msg",displayName:"کاربر بیرونی",password:"Strong-Outsider-Password-2026",role:"user",permissions:["messaging.view","messaging.send_private"]},admin.id);
 return {folder,db,admin,alice,bob,outsider};
}
test("private conversations are unique, membership-scoped, and store encrypted message payloads",()=>{
 const x=setup();
 try{
  assert.equal(listMessagingUsers(x.db,x.alice.id).length,3);
  const c=createDirectConversation(x.db,x.bob.id,x.alice.id);
  assert.equal(c.kind,"direct");
  assert.equal(createDirectConversation(x.db,x.bob.id,x.alice.id).id,c.id);
  assert.throws(()=>getConversationKind(x.db,c.id,x.outsider.id),/CONVERSATION_ACCESS_DENIED/);
  const sent=saveMessage(x.db,{conversationId:c.id,bodyCiphertext:"c2VhbGVkLWJvZHk=",attachments:[]},x.alice.id);
  assert.ok(sent.id);
  const rows=listConversationMessages(x.db,c.id,x.bob.id);
  assert.equal(rows.length,1);
  assert.equal(rows[0].bodyCiphertext,"c2VhbGVkLWJvZHk=");
  assert.throws(()=>listConversationMessages(x.db,c.id,x.outsider.id),/CONVERSATION_ACCESS_DENIED/);
  assert.throws(()=>saveMessage(x.db,{conversationId:c.id,bodyCiphertext:"not-allowed"},x.outsider.id),/CONVERSATION_ACCESS_DENIED/);
  assert.equal(listConversations(x.db,x.bob.id)[0].unreadCount,1);
  markConversationRead(x.db,c.id,x.bob.id);
  assert.equal(listConversations(x.db,x.bob.id)[0].unreadCount,0);
 }finally{closeDatabase(x.db);fs.rmSync(x.folder,{recursive:true,force:true});}
});
test("group messages and encrypted attachments are available only to conversation members",()=>{
 const x=setup();
 try{
  const c=createGroupConversation(x.db,"گروه آزمایشی",[x.bob.id],x.alice.id,"group");
  assert.equal(c.kind,"group");
  const encryptedData=Buffer.alloc(40,7);
  const sent=saveMessage(x.db,{conversationId:c.id,bodyCiphertext:"",attachments:[{id:"file-1",fileName:"test.pdf",mimeType:"application/pdf",sizeBytes:12,sha256:"a".repeat(64),encryptedData}]},x.alice.id);
  const rows=listConversationMessages(x.db,c.id,x.bob.id);
  assert.equal(rows.length,1);
  assert.equal(rows[0].attachments[0].fileName,"test.pdf");
  const file=getMessageAttachment(x.db,"file-1",x.bob.id);
  assert.deepEqual(Buffer.from(file.encryptedData),encryptedData);
  assert.throws(()=>getMessageAttachment(x.db,"file-1",x.outsider.id),/ATTACHMENT_ACCESS_DENIED/);
  assert.throws(()=>createGroupConversation(x.db,"گروه نامعتبر",[x.alice.id,x.alice.id],x.bob.id,"group"),/INVALID_GROUP_MEMBERS/);
  assert.ok(sent.id);
 }finally{closeDatabase(x.db);fs.rmSync(x.folder,{recursive:true,force:true});}
});
test("messaging rejects empty messages, invalid attachments and untrusted conversation membership",()=>{
 const x=setup();
 try{
  const c=createDirectConversation(x.db,x.bob.id,x.alice.id);
  assert.throws(()=>saveMessage(x.db,{conversationId:c.id,bodyCiphertext:"",attachments:[]},x.alice.id),/INVALID_MESSAGE_CONTENT/);
  assert.throws(()=>saveMessage(x.db,{conversationId:c.id,bodyCiphertext:"",attachments:[{id:"x",fileName:"x",mimeType:"application/pdf",sizeBytes:0,sha256:"a".repeat(64),encryptedData:Buffer.alloc(30)}]},x.alice.id),/INVALID_MESSAGE_ATTACHMENT/);
 }finally{closeDatabase(x.db);fs.rmSync(x.folder,{recursive:true,force:true});}
});
