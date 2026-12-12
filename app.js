const $ = (id) => document.getElementById(id);
const demoRecords = [];
const modules = {
 declarations:["مدیریت اسناد گمرکی","ثبت و پیگیری اظهارنامه‌ها، ضمایم، تاریخچه تغییرات و ارتباط هر سند با پرونده ارزیابی."],
 companies:["شرکت‌ها و واردکنندگان","مدیریت مشخصات شرکت، شماره جواز، سوابق اسناد و ارزیابی‌های مرتبط."],
 violations:["تخلفات و موارد تحت بررسی","ثبت موارد با دو وضعیت تأییدشده و تحت بررسی."],
 payments:["پرداخت‌ها و عواید","ثبت مبالغ تثبیت‌شده، پرداخت‌شده و پرداخت‌نشده با حفظ کامل سوابق پرداخت."],
 employees:["مدیریت کارمندان","تعریف کارمندان، واحدها، مسئولیت‌ها و تخصیص پرونده‌ها."],
 reports:["گزارش‌ها و آمار","گزارش‌گیری بر اساس تاریخ، گمرک، شرکت، کارمند، وضعیت پرونده و مبالغ."],
 tasks:["وظایف و پیگیری","مدیریت مهلت‌ها، ارجاعات و کارهای در انتظار اقدام."],
 audit:["تاریخچه و نظارت","ثبت رویدادهای مهم، تغییرات اطلاعات، تصمیم‌ها و عملیات مالی؛ سوابق حساس حذف دائمی نمی‌شوند."],
 users:["کاربران و صلاحیت‌ها","مدیریت حساب‌ها، نقش‌ها و دسترسی‌ها بر اساس مسئولیت سازمانی."],
 messaging:["گفتگو با همکاران","گفتگوها، همکاران آنلاین و اطلاعیه‌های داخلی؛ پیام‌ها و ضمایم در همین کمپیوتر به شکل رمزگذاری‌شده ذخیره می‌شوند."],
 network:["شبکه و دستگاه‌ها","کشف کمپیوترهای PAMS در شبکه محلی و مشاهده دستگاه‌های مورد اعتماد."],
 settings:["تنظیمات سیستم","تنظیم زبان، تاریخ، واحد پول، ساختار اداری و پارامترهای مصوب."],
 dashboard:["داشبورد مدیریتی","نمای کلی فعالیت‌ها."]
};

const MASTER_KEYS={companies:"pams_companies_v1",declarations:"pams_declarations_v1",events:"pams_activity_log_v1"};
function readMaster(key){try{const v=JSON.parse(localStorage.getItem(MASTER_KEYS[key])||"[]");return Array.isArray(v)?v:[];}catch(e){return [];}}
function writeMaster(key,rows){localStorage.setItem(MASTER_KEYS[key],JSON.stringify(rows));}
function logMaster(action,detail){try{const a=JSON.parse(localStorage.getItem(MASTER_KEYS.events)||"[]");a.push({at:new Date().toLocaleString("fa-AF"),action,detail});localStorage.setItem(MASTER_KEYS.events,JSON.stringify(a.slice(-300)));}catch(e){console.warn("PAMS log write failed",e);}}
async function renderSQLiteCompanies(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root||!window.pamsDesktop?.listCompanies)return;
 root.dataset.module="companies";root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>ثبت شرکت / واردکننده</h3><p>اطلاعات شرکت‌ها در پایگاه داده SQLite همین کمپیوتر ذخیره می‌شود.</p></div><span class="tag success">پایگاه داده محلی</span></div>'+
 '<form id="sqliteCompanyForm"><div class="form-grid"><label>نام شرکت / واردکننده<input id="sqlite-company-name" maxlength="250" required></label><label>شماره جواز فعالیت<input id="sqlite-company-license" maxlength="250"></label><label>شماره تشخیصیه مالیاتی (TIN)<input id="sqlite-company-tin" maxlength="250"></label><label>شماره تماس<input id="sqlite-company-phone" maxlength="250"></label><label>آدرس / ولایت<input id="sqlite-company-address" maxlength="250"></label></div><div class="assessment-actions"><button type="button" class="outline-btn" id="sqlite-company-cancel" hidden>لغو ویرایش</button><button class="primary-btn" type="submit" id="sqlite-company-save">ثبت شرکت</button></div></form>'+
 '<div class="panel-title"><div><h3>فهرست شرکت‌ها</h3><p id="sqlite-company-count">در حال بارگذاری...</p></div><input class="search-input" id="sqlite-company-search" placeholder="جستجوی نام، جواز یا TIN"></div><div class="table-scroll"><table><thead><tr><th>نام شرکت</th><th>جواز</th><th>TIN</th><th>تماس</th><th>آدرس</th><th>عملیات</th></tr></thead><tbody id="sqlite-company-rows"></tbody></table></div><div class="notice">این بخش در نسخه دسکتاپ از SQLite استفاده می‌کند. نسخه مرورگر مستقل همچنان از ذخیره‌سازی محلی مرورگر استفاده خواهد کرد.</div>';
 let editId=null;const form=$("sqliteCompanyForm"),fields=["name","license","tin","phone","address"];
 async function draw(){try{const rows=await window.pamsDesktop.listCompanies($("sqlite-company-search").value);$("sqlite-company-count").textContent="تعداد شرکت‌ها: "+rows.length;$("sqlite-company-rows").innerHTML=rows.map(r=>'<tr><td>'+escapeHTML(r.name)+'</td><td>'+escapeHTML(r.license||"—")+'</td><td>'+escapeHTML(r.tin||"—")+'</td><td>'+escapeHTML(r.phone||"—")+'</td><td>'+escapeHTML(r.address||"—")+'</td><td><button type="button" class="text-btn" data-sqlite-edit="'+escapeHTML(r.id)+'">ویرایش</button><button type="button" class="text-btn" data-sqlite-delete="'+escapeHTML(r.id)+'">حذف</button></td></tr>').join("")||'<tr><td colspan="6" class="empty-cell">هنوز شرکتی ثبت نشده است.</td></tr>';}catch(error){$("sqlite-company-count").textContent="خواندن اطلاعات ناموفق بود.";}}
 function reset(){editId=null;form.reset();$("sqlite-company-save").textContent="ثبت شرکت";$("sqlite-company-cancel").hidden=true;}
 form.addEventListener("submit",async e=>{e.preventDefault();if(!requirePermission("companies."+(editId?"edit":"create"),"ثبت یا ویرایش شرکت"))return;const payload={id:editId||undefined};fields.forEach(k=>payload[k]=$("sqlite-company-"+k).value.trim());try{await window.pamsDesktop.saveCompany(payload);const wasEdit=Boolean(editId);reset();await draw();logMaster(wasEdit?"ویرایش شرکت":"ثبت شرکت",payload.name);}catch(error){const message=String(error?.message||"");if(message.includes("UNIQUE"))alert("شماره جواز یا TIN قبلاً ثبت شده است.");else alert(message.includes("نام شرکت")?message:"ذخیره شرکت انجام نشد. لطفاً اطلاعات را بررسی کنید.");}});
 $("sqlite-company-cancel").addEventListener("click",reset);$("sqlite-company-search").addEventListener("input",draw);
 $("sqlite-company-rows").addEventListener("click",async e=>{const edit=e.target.closest("[data-sqlite-edit]"),del=e.target.closest("[data-sqlite-delete]");if(edit){const rows=await window.pamsDesktop.listCompanies("");const row=rows.find(x=>x.id===edit.dataset.sqliteEdit);if(!row)return;editId=row.id;fields.forEach(k=>$("sqlite-company-"+k).value=row[k]||"");$("sqlite-company-save").textContent="ذخیره تغییرات";$("sqlite-company-cancel").hidden=false;form.scrollIntoView({behavior:"smooth",block:"start"});}if(del){if(!requirePermission("companies.deactivate","غیرفعال‌سازی شرکت"))return;if(readMaster("declarations").some(d=>d.companyId===del.dataset.sqliteDelete)){alert("این شرکت در یک یا چند اظهارنامه محلی استفاده شده است و حذف آن مجاز نیست.");return;}if(!confirm("آیا از حذف این شرکت مطمئن هستید؟"))return;try{await window.pamsDesktop.deleteCompany(del.dataset.sqliteDelete);await draw();}catch(error){alert(String(error?.message||"").includes("COMPANY_HAS_DECLARATIONS")?"این شرکت به اظهارنامه مرتبط است و حذف آن مجاز نیست.":"حذف شرکت انجام نشد.");}}});
 await draw();
 await renderCompanyOffenderReport();
}

async function renderSQLiteDeclarations(){
 const root=$("modulePage").querySelector(".module-placeholder");
 if(!root||!window.pamsDesktop?.listDeclarations||!window.pamsDesktop?.listCompanies)return;
 root.dataset.module="declarations";root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>ثبت اظهارنامه گمرکی</h3><p>اظهارنامه‌ها و ارتباط آن‌ها با شرکت‌ها در SQLite همین کمپیوتر نگهداری می‌شود.</p></div><span class="tag success">پایگاه داده محلی</span></div>'+
 '<form id="sqliteDeclarationForm"><div class="form-grid"><label>نمبر ثبت اظهارنامه<input id="sqlite-decl-number" maxlength="120" required></label><label>شرکت / واردکننده<select id="sqlite-decl-company" required><option value="">در حال بارگذاری شرکت‌ها...</option></select></label><label>گمرک مربوط<select id="sqlite-decl-customs" required><option value="">در حال بارگذاری گمرک‌ها...</option></select></label><label>تاریخ اظهارنامه<input id="sqlite-decl-date" maxlength="100" placeholder="مثلاً ۱۴۰۵/۰۹/۲۵"></label><label>وضعیت سند<select id="sqlite-decl-status"><option>ثبت‌شده</option><option>در حال بررسی</option><option>بیرون‌نویس‌شده</option><option>تکمیل‌شده</option></select></label></div><label class="wide-label">یادداشت<textarea id="sqlite-decl-note" rows="2" maxlength="2000"></textarea></label><div class="assessment-actions"><button type="button" class="outline-btn" id="sqlite-decl-cancel" hidden>لغو ویرایش</button><button class="primary-btn" type="submit" id="sqlite-decl-save">ثبت اظهارنامه</button></div></form>'+
 '<div class="panel-title"><div><h3>فهرست اظهارنامه‌ها</h3><p id="sqlite-decl-count">در حال بارگذاری...</p></div><input class="search-input" id="sqlite-decl-search" placeholder="جستجوی شماره، شرکت یا گمرک"></div><div class="table-scroll"><table><thead><tr><th>نمبر ثبت اظهارنامه</th><th>شرکت</th><th>گمرک</th><th>تاریخ</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody id="sqlite-decl-rows"></tbody></table></div><div class="notice">حذف اظهارنامه‌ای که به سنجش، ارزیابی رسمی یا تخلف مرتبط باشد، برای حفظ سوابق ممنوع است. داده‌های قدیمی نسخه مرورگر به‌صورت خودکار انتقال داده نمی‌شوند.</div>';
 const form=$("sqliteDeclarationForm"),companySelect=$("sqlite-decl-company"),officeSelect=$("sqlite-decl-customs");let editId=null;
 try{const [companies,offices]=await Promise.all([window.pamsDesktop.listCompanies(""),window.pamsDesktop.listCustomsOffices()]);officeSelect.innerHTML='<option value="">انتخاب گمرک</option>'+offices.map(o=>'<option value="'+escapeHTML(o.id)+'">'+escapeHTML(o.name)+(o.province?" — "+escapeHTML(o.province):"")+'</option>').join("");if(!offices.length)officeSelect.innerHTML='<option value="">برای حساب شما گمرکی تعیین نشده است</option>';companySelect.innerHTML='<option value="">انتخاب شرکت</option>'+companies.map(x=>'<option value="'+escapeHTML(x.id)+'">'+escapeHTML(x.name)+'</option>').join("");if(!companies.length)companySelect.innerHTML='<option value="">ابتدا یک شرکت ثبت کنید</option>';}catch(error){companySelect.innerHTML='<option value="">خواندن شرکت‌ها ناموفق بود</option>';}
 async function draw(){try{const rows=await window.pamsDesktop.listDeclarations($("sqlite-decl-search").value);$("sqlite-decl-count").textContent="تعداد اظهارنامه‌ها: "+rows.length;$("sqlite-decl-rows").innerHTML=rows.map(x=>'<tr><td>'+escapeHTML(x.number)+'</td><td>'+escapeHTML(x.companyName)+'</td><td>'+escapeHTML(x.customs||"—")+'</td><td>'+escapeHTML(x.date||"—")+'</td><td>'+escapeHTML(x.status||"—")+'</td><td><button type="button" class="text-btn" data-decl-edit="'+escapeHTML(x.id)+'">ویرایش</button><button type="button" class="text-btn" data-decl-delete="'+escapeHTML(x.id)+'">حذف</button></td></tr>').join("")||'<tr><td colspan="6" class="empty-cell">هنوز اظهارنامه‌ای ثبت نشده است.</td></tr>';}catch(error){$("sqlite-decl-count").textContent="خواندن اظهارنامه‌ها ناموفق بود.";}}
 function reset(){editId=null;form.reset();$("sqlite-decl-save").textContent="ثبت اظهارنامه";$("sqlite-decl-cancel").hidden=true;}
 form.addEventListener("submit",async e=>{e.preventDefault();if(!requirePermission("declarations."+(editId?"edit":"create"),"ثبت یا ویرایش اظهارنامه"))return;const payload={id:editId||undefined,number:$("sqlite-decl-number").value.trim(),companyId:companySelect.value,customsOfficeId:officeSelect.value,date:$("sqlite-decl-date").value.trim(),status:$("sqlite-decl-status").value,note:$("sqlite-decl-note").value.trim()};if(!payload.companyId){alert("ابتدا شرکت را انتخاب کنید.");return;}if(!payload.customsOfficeId){alert("گمرک مربوط را انتخاب کنید؛ اگر گمرکی نمایش داده نمی‌شود با مدیر سیستم تماس بگیرید.");return;}try{await window.pamsDesktop.saveDeclaration(payload);const wasEdit=Boolean(editId);reset();await draw();logMaster(wasEdit?"ویرایش اظهارنامه":"ثبت اظهارنامه",payload.number);}catch(error){const message=String(error?.message||"");alert(message.includes("DECLARATION_NUMBER_EXISTS")||message.includes("UNIQUE")?"این نمبر ثبت اظهارنامه قبلاً ثبت شده است.":message.includes("COMPANY_NOT_FOUND")?"شرکت انتخاب‌شده در پایگاه داده موجود نیست.":"ذخیره اظهارنامه انجام نشد؛ اطلاعات را بررسی کنید.");}});
 $("sqlite-decl-cancel").addEventListener("click",reset);$("sqlite-decl-search").addEventListener("input",draw);
 $("sqlite-decl-rows").addEventListener("click",async e=>{const edit=e.target.closest("[data-decl-edit]"),del=e.target.closest("[data-decl-delete]");if(edit){const rows=await window.pamsDesktop.listDeclarations("");const x=rows.find(v=>v.id===edit.dataset.declEdit);if(!x)return;editId=x.id;$("sqlite-decl-number").value=x.number;$("sqlite-decl-company").value=x.companyId;$("sqlite-decl-customs").value=x.customsOfficeId||"";$("sqlite-decl-date").value=x.date||"";$("sqlite-decl-status").value=x.status||"ثبت‌شده";$("sqlite-decl-note").value=x.note||"";$("sqlite-decl-save").textContent="ذخیره تغییرات";$("sqlite-decl-cancel").hidden=false;form.scrollIntoView({behavior:"smooth",block:"start"});}if(del){if(!requirePermission("declarations.delete","حذف اظهارنامه"))return;if(!confirm("آیا از حذف این اظهارنامه مطمئن هستید؟"))return;try{await window.pamsDesktop.deleteDeclaration(del.dataset.declDelete);await draw();}catch(error){alert(String(error?.message||"").includes("DECLARATION_HAS_LINKED_RECORDS")?"این اظهارنامه به سنجش، ارزیابی یا تخلف مرتبط است و حذف آن مجاز نیست.":"حذف اظهارنامه انجام نشد.");}}});
 await draw();
}

function renderMasterModule(key){
 if(key==="companies"&&window.pamsDesktop?.listCompanies){renderSQLiteCompanies();return;}
 if(key==="declarations"&&window.pamsDesktop?.listDeclarations){renderSQLiteDeclarations();return;}
 const root=$("modulePage").querySelector(".module-placeholder");
 if(!root)return;
 if(key!=="companies"&&key!=="declarations")return;
 const isCo=key==="companies";
 const title=isCo?"ثبت شرکت / واردکننده":"ثبت اظهارنامه گمرکی";
 const fields=isCo?[
  ["name","نام شرکت / واردکننده","text","نام کامل شرکت را وارد کنید"],
  ["license","شماره جواز فعالیت","text","شماره جواز"],
  ["tin","شماره تشخیصیه مالیاتی","text","TIN"],
  ["phone","شماره تماس","tel","شماره تماس"],
  ["address","آدرس / ولایت","text","آدرس شرکت"]
 ]:[
  ["number","نمبر ثبت اظهارنامه","text","نمبر ثبت اظهارنامه گمرکی"],
  ["company","شرکت / واردکننده","select",""],
  ["customs","گمرک مربوط","text","نام گمرک"],
  ["date","تاریخ اظهارنامه","text","مثلاً ۱۴۰۵/۰۹/۲۵"],
  ["status","وضعیت سند","selectStatus",""]
 ];
 const rows=readMaster(key);
 const fieldHTML=fields.map(([id,label,type,ph])=>{
  if(type==="select")return '<label>'+label+'<select id="master-'+id+'"><option value="">انتخاب شرکت</option>'+readMaster("companies").map(c=>'<option value="'+escapeHTML(c.id)+'">'+escapeHTML(c.name)+'</option>').join("")+'</select></label>';
  if(type==="selectStatus")return '<label>'+label+'<select id="master-'+id+'"><option>ثبت‌شده</option><option>در حال بررسی</option><option>بیرون‌نویس‌شده</option><option>تکمیل‌شده</option></select></label>';
  return '<label>'+label+'<input id="master-'+id+'" type="'+type+'" placeholder="'+ph+'"></label>';
 }).join("");
 root.className="panel module-placeholder master-module";
 root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>'+title+'</h3><p>اطلاعات در همین مرورگر ذخیره می‌شود؛ هنوز پایگاه داده مرکزی فعال نیست.</p></div><span class="tag warning">ذخیره محلی</span></div>'+
 '<form id="masterForm"><div class="form-grid">'+fieldHTML+'</div><label class="wide-label">یادداشت<textarea id="master-note" rows="2" placeholder="یادداشت اختیاری"></textarea></label><div class="assessment-actions"><button type="button" class="outline-btn" id="masterCancel" hidden>لغو ویرایش</button><button class="primary-btn" id="masterSave" type="submit">ثبت اطلاعات</button></div></form>'+
 '<div class="panel-title"><div><h3>فهرست ثبت‌شده</h3><p>تعداد رکوردها: '+rows.length+'</p></div><input class="search-input" id="masterSearch" placeholder="جستجو..."></div>'+
 '<div class="table-scroll"><table><thead><tr>'+(isCo?'<th>نام شرکت</th><th>جواز</th><th>TIN</th><th>تماس</th><th>آدرس</th>':'<th>اظهارنامه</th><th>شرکت</th><th>گمرک</th><th>تاریخ</th><th>وضعیت</th>')+'<th>عملیات</th></tr></thead><tbody id="masterRows"></tbody></table></div>'+
 '<div class="notice">توجه: این اطلاعات تنها در حافظه مرورگر و دستگاه فعلی ذخیره می‌شود. برای استفاده رسمی و مشترک میان کارمندان، بعداً باید پایگاه داده و ورود امن کاربران وصل شود.</div>';
 let editId=null;
 const form=$("masterForm");
 function draw(filter=""){
  const list=readMaster(key).filter(r=>JSON.stringify(r).toLowerCase().includes(filter.toLowerCase()));
  $("masterRows").innerHTML=list.map(r=>'<tr>'+(isCo?'<td>'+escapeHTML(r.name)+'</td><td>'+escapeHTML(r.license||"—")+'</td><td>'+escapeHTML(r.tin||"—")+'</td><td>'+escapeHTML(r.phone||"—")+'</td><td>'+escapeHTML(r.address||"—")+'</td>':'<td>'+escapeHTML(r.number)+'</td><td>'+escapeHTML(r.companyName||"—")+'</td><td>'+escapeHTML(r.customs||"—")+'</td><td>'+escapeHTML(r.date||"—")+'</td><td>'+escapeHTML(r.status||"—")+'</td>')+'<td><button type="button" class="text-btn" data-master-edit="'+escapeHTML(r.id)+'">ویرایش</button><button type="button" class="text-btn" data-master-delete="'+escapeHTML(r.id)+'">حذف</button></td></tr>').join("")||'<tr><td colspan="6" class="empty-cell">هنوز رکوردی ثبت نشده است.</td></tr>';
 }
 function reset(){editId=null;form.reset();$("masterSave").textContent="ثبت اطلاعات";$("masterCancel").hidden=true;}
 form.addEventListener("submit",async e=>{
  e.preventDefault();
  if(!requirePermission(key+"."+(editId?"edit":"create"),(editId?"ویرایش":"ثبت")+" اطلاعات"))return;
  const obj={id:editId||("PAMS-"+Date.now()),note:$("master-note").value.trim(),updatedAt:new Date().toISOString()};
  if(isCo){obj.name=$("master-name").value.trim();obj.license=$("master-license").value.trim();obj.tin=$("master-tin").value.trim();obj.phone=$("master-phone").value.trim();obj.address=$("master-address").value.trim();if(!obj.name){alert("نام شرکت الزامی است.");return;}}
  else{obj.number=$("master-number").value.trim();obj.companyId=$("master-company").value;const companyRows=window.pamsDesktop?.listCompanies?await window.pamsDesktop.listCompanies(""):readMaster("companies");obj.companyName=companyRows.find(c=>c.id===obj.companyId)?.name||"";obj.customs=$("master-customs").value.trim();obj.date=$("master-date").value.trim();obj.status=$("master-status").value;if(!obj.number){alert("نمبر ثبت اظهارنامه الزامی است.");return;}if(!obj.companyId){alert("ابتدا شرکت را انتخاب کنید. اگر فهرست خالی است، نخست شرکت را ثبت کنید.");return;}}
  const all=readMaster(key);
  const duplicate=all.find(x=>x.id!==editId&&(isCo
    ? ((obj.license&&x.license===obj.license)||(obj.tin&&x.tin===obj.tin))
    : x.number===obj.number));
  if(duplicate){alert(isCo?"شماره جواز یا TIN قبلاً برای شرکت دیگری ثبت شده است.":"این نمبر ثبت اظهارنامه قبلاً ثبت شده است.");return;}
  if(editId){const i=all.findIndex(x=>x.id===editId);if(i>=0)all[i]=obj;}else all.push(obj);
  try{
   writeMaster(key,all);
   if(isCo){
    const declarations=readMaster("declarations");
    let changed=false;
    declarations.forEach(d=>{if(d.companyId===obj.id&&d.companyName!==obj.name){d.companyName=obj.name;changed=true;}});
    if(changed)writeMaster("declarations",declarations);
   }
   logMaster(isCo?"ثبت/ویرایش شرکت":"ثبت/ویرایش اظهارنامه",isCo?obj.name:obj.number);
   reset();draw($("masterSearch").value);
   $("modulePage").querySelector(".panel-title p").textContent="اطلاعات ذخیره شد · تعداد رکوردها: "+all.length;
  }catch(err){alert("ذخیره‌سازی انجام نشد؛ فضای مرورگر را بررسی کنید.");}
 });
 if(!isCo&&window.pamsDesktop?.listCompanies){window.pamsDesktop.listCompanies("").then(list=>{$("master-company").innerHTML='<option value="">انتخاب شرکت</option>'+list.map(c=>'<option value="'+escapeHTML(c.id)+'">'+escapeHTML(c.name)+'</option>').join("");}).catch(()=>alert("فهرست شرکت‌ها از پایگاه داده خوانده نشد."));}
 $("masterCancel").addEventListener("click",reset);
 $("masterSearch").addEventListener("input",e=>draw(e.target.value));
 $("masterRows").addEventListener("click",e=>{
  const edit=e.target.closest("[data-master-edit]"),del=e.target.closest("[data-master-delete]");
  if(edit){const r=readMaster(key).find(x=>x.id===edit.dataset.masterEdit);if(!r)return;editId=r.id;
   if(isCo){["name","license","tin","phone","address"].forEach(k=>$("master-"+k).value=r[k]||"");}
   else{$("master-number").value=r.number;$("master-company").value=r.companyId;$("master-customs").value=r.customs||"";$("master-date").value=r.date||"";$("master-status").value=r.status||"ثبت‌شده";}
   $("master-note").value=r.note||"";$("masterSave").textContent="ذخیره تغییرات";$("masterCancel").hidden=false;form.scrollIntoView({behavior:"smooth",block:"start"});
  }
  if(del){
   if(!requirePermission(key+".delete","حذف رکورد"))return;
   const id=del.dataset.masterDelete;
   if(isCo&&readMaster("declarations").some(d=>d.companyId===id)){
    alert("این شرکت به یک یا چند اظهارنامه وصل است. برای حفظ سوابق، ابتدا اظهارنامه‌های مرتبط را بررسی کنید؛ حذف شرکت مجاز نیست.");
    return;
   }
   if(!confirm("آیا از حذف این رکورد مطمئن هستید؟"))return;
   const all=readMaster(key).filter(x=>x.id!==id);
   writeMaster(key,all);logMaster(isCo?"حذف شرکت":"حذف اظهارنامه",id);draw($("masterSearch").value);
  }
 });
 draw();
}



const PAMS_THEME_KEY="pams_theme_settings_v1";
const PAMS_PALETTES={
 navy:{name:"سرمه‌ای",primary:"#183653",deep:"#10243e",accent:"#4b78a8"},
 emerald:{name:"زمردی",primary:"#147a5b",deep:"#0b4c3b",accent:"#29a77b"},
 royal:{name:"آبی شاهی",primary:"#2457b8",deep:"#173b7a",accent:"#4d82e6"},
 turquoise:{name:"فیروزه‌ای",primary:"#138b91",deep:"#075b63",accent:"#31b8bd"},
 maroon:{name:"عنابی",primary:"#87364e",deep:"#552033",accent:"#b85b73"},
 gray:{name:"خاکستری",primary:"#566273",deep:"#303b49",accent:"#8995a5"}
};
function readThemeSettings(){try{return {...{mode:"light",palette:"navy"},...JSON.parse(localStorage.getItem(PAMS_THEME_KEY)||"{}")};}catch(e){return {mode:"light",palette:"navy"};}}
function applyThemeSettings(settings){
 const safe={mode:settings.mode==="dark"?"dark":"light",palette:PAMS_PALETTES[settings.palette]?settings.palette:"navy"};
 document.documentElement.dataset.theme=safe.mode;document.documentElement.dataset.palette=safe.palette;
 if(typeof dashboardRenderTrend==="function")dashboardRenderTrend();
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=safe.mode==="dark"?"#111a27":PAMS_PALETTES[safe.palette].deep;
 const quick=$("themeQuickToggle");if(quick){quick.textContent=safe.mode==="dark"?"☀":"☾";quick.title=safe.mode==="dark"?"رفتن به حالت روشن":"رفتن به حالت تاریک";quick.setAttribute("aria-label",quick.title);}
 try{localStorage.setItem(PAMS_THEME_KEY,JSON.stringify(safe));}catch(e){console.warn("Theme preference could not be saved",e);}
}


const PAMS_PERSIAN_DATE_FORMATTER=new Intl.DateTimeFormat("en-u-ca-persian",{year:"numeric",month:"numeric",day:"numeric",timeZone:"Asia/Kabul"});
const PAMS_PERSIAN_DATE_PARTS=new Intl.DateTimeFormat("fa-AF-u-ca-persian",{year:"numeric",month:"long",day:"numeric",weekday:"long",timeZone:"Asia/Kabul"});
const PAMS_WEEKDAY_FORMATTER=new Intl.DateTimeFormat("fa-AF",{weekday:"long",timeZone:"Asia/Kabul"});
let pamsClock24Hour=localStorage.getItem("pams_clock_24h_v1")==="true";
function pamsDateParts(date){
 const parts=PAMS_PERSIAN_DATE_FORMATTER.formatToParts(date),value={};
 for(const p of parts)if(["year","month","day"].includes(p.type))value[p.type]=Number(p.value);
 return value;
}
function pamsToAsciiDigits(value){return String(value).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));}
function pamsGregorianToJalali(date){return pamsDateParts(date);}
function pamsJalaliToGregorian(year,month,day){
 if(!Number.isInteger(year)||!Number.isInteger(month)||!Number.isInteger(day)||year<1200||year>1600||month<1||month>12||day<1||day>(month<=6?31:month<=11?30:30))return null;
 const start=Date.UTC(year+621,2,18);
 for(let offset=0;offset<370;offset++){
  const candidate=new Date(start+offset*86400000),p=pamsDateParts(candidate);
  if(p.year===year&&p.month===month&&p.day===day)return candidate;
 }
 return null;
}
function pamsDateInputValue(date){return [date.getUTCFullYear(),String(date.getUTCMonth()+1).padStart(2,"0"),String(date.getUTCDate()).padStart(2,"0")].join("-");}
function pamsUpdateClock(){
 const now=new Date(),digital=$("clockDigital");
 if(digital)digital.textContent=new Intl.DateTimeFormat("fa-AF",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:!pamsClock24Hour,timeZone:"Asia/Kabul"}).format(now);
 const date=$("clockDate");
 if(date){
  const jalali=PAMS_PERSIAN_DATE_PARTS.format(now);
  const gregorian=new Intl.DateTimeFormat("fa-AF",{year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Kabul"}).format(now);
  date.textContent=jalali+" · "+gregorian;date.title="روز هفته، تاریخ شمسی و تاریخ میلادی";
 }
 const parts=new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"numeric",second:"numeric",hour12:false,timeZone:"Asia/Kabul"}).formatToParts(now),n={};
 for(const p of parts)if(["hour","minute","second"].includes(p.type))n[p.type]=Number(p.value);
 const hour=(n.hour%12)*30+n.minute*.5,minute=n.minute*6+n.second*.1,second=n.second*6;
 [["clockHour",hour],["clockMinute",minute],["clockSecond",second]].forEach(([id,deg])=>{const el=$(id);if(el)el.style.transform="translateX(-50%) rotate("+deg+"deg)";});
}
function initializePamsClockCalendar(){
 const digital=$("clockDigital");
 if(digital)digital.addEventListener("click",()=>{pamsClock24Hour=!pamsClock24Hour;localStorage.setItem("pams_clock_24h_v1",String(pamsClock24Hour));pamsUpdateClock();});
 pamsUpdateClock();setInterval(pamsUpdateClock,1000);
 const modal=$("dualCalendarModal"),greg=$("calendarGregorian"),jalali=$("calendarJalali");
 const close=()=>{if(modal)modal.hidden=true;};
 const syncFromGregorian=()=>{
  if(!greg.value)return;
  const [y,m,d]=greg.value.split("-").map(Number),date=new Date(Date.UTC(y,m-1,d)),j=pamsGregorianToJalali(date);
  jalali.value=[j.year,String(j.month).padStart(2,"0"),String(j.day).padStart(2,"0")].join("/");
  $("calendarWeekday").textContent="روز هفته: "+PAMS_WEEKDAY_FORMATTER.format(date)+" · شمسی: "+PAMS_PERSIAN_DATE_PARTS.format(date);
 };
 const syncFromJalali=()=>{
  const match=pamsToAsciiDigits(jalali.value.trim()).match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})$/);
  if(!match){jalali.setCustomValidity("تاریخ را به شکل سال/ماه/روز وارد کنید.");return;}
  const date=pamsJalaliToGregorian(Number(match[1]),Number(match[2]),Number(match[3]));
  if(!date){jalali.setCustomValidity("تاریخ شمسی واردشده معتبر نیست.");return;}
  jalali.setCustomValidity("");greg.value=pamsDateInputValue(date);
  $("calendarWeekday").textContent="روز هفته: "+PAMS_WEEKDAY_FORMATTER.format(date)+" · میلادی: "+new Intl.DateTimeFormat("fa-AF",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"}).format(date);
 };
 if($("openDualCalendar"))$("openDualCalendar").addEventListener("click",()=>{modal.hidden=false;if(!greg.value){const now=new Date();greg.value=pamsDateInputValue(new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())));syncFromGregorian();}});
 if($("closeDualCalendar"))$("closeDualCalendar").addEventListener("click",close);
 if(modal)modal.addEventListener("click",e=>{if(e.target===modal)close();});
 if(greg)greg.addEventListener("change",syncFromGregorian);
 if(jalali){jalali.addEventListener("input",()=>jalali.setCustomValidity(""));jalali.addEventListener("change",syncFromJalali);jalali.addEventListener("keydown",e=>{if(e.key==="Enter"){syncFromJalali();if(!jalali.checkValidity())jalali.reportValidity();}});}
 if($("calendarToday"))$("calendarToday").addEventListener("click",()=>{const now=new Date();greg.value=pamsDateInputValue(new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())));syncFromGregorian();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&modal&&!modal.hidden)close();});
}
initializePamsClockCalendar();

async function renderTariffManager(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;
 if(!window.pamsDesktop?.listTariffVersions||desktopUserRole!=="admin"){root.innerHTML='<h2>مدیریت تعرفه‌ها</h2><p>این بخش فقط در نسخه دسکتاپ و برای مدیر سیستم فعال است.</p>';return;}
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>مدیریت تعرفه‌ها و فیس‌های مصوب</h3><p>تعرفه جدید ابتدا پیش‌نویس می‌شود؛ پس از بررسی و تأیید مدیر، در فهرست تعرفه‌های قابل استفاده قرار می‌گیرد.</p></div><span class="tag success">دسترسی مدیر</span></div>'+
 '<form id="tariffDraftForm"><div class="form-grid"><label>کود تعرفه / فیس<input id="tariff-code" required maxlength="40" pattern="[A-Za-z0-9._-]+" dir="ltr" placeholder="مثلاً SCALE"></label><label>عنوان تعرفه<input id="tariff-label" required minlength="2" maxlength="160"></label><label>واحد محاسبه<input id="tariff-unit" required minlength="2" maxlength="60" placeholder="مثلاً فی واسطه نقلیه"></label><label>مبلغ به افغانی<input id="tariff-amount" type="number" min="0" max="999999999" step="0.01" required></label><label>تاریخ تطبیق<input id="tariff-effective" type="date" required></label><label>یادداشت / منبع مصوبه<input id="tariff-notes" maxlength="1000" placeholder="شماره مکتوب یا توضیح منبع رسمی"></label></div><div class="assessment-actions"><button class="primary-btn" type="submit">ثبت پیش‌نویس تعرفه</button><button class="outline-btn" type="button" id="tariff-back">بازگشت به تنظیمات</button></div></form>'+
 '<div class="panel-title"><div><h3>نسخه‌ها و وضعیت تعرفه‌ها</h3><p id="tariff-count">در حال بارگذاری...</p></div><button class="outline-btn" type="button" id="tariff-refresh">تازه‌سازی</button></div><div class="table-scroll"><table><thead><tr><th>کود</th><th>عنوان</th><th>واحد</th><th>مبلغ (افغانی)</th><th>تاریخ تطبیق</th><th>نسخه</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody id="tariff-rows"></tbody></table></div>'+
 '<div class="notice">مبلغ‌ها با دقت پولی ذخیره می‌شوند. ثبت پیش‌نویس به معنی تعرفه رسمی نیست. تأیید فقط از طریق حساب مدیر انجام می‌شود. تا زمانی که منبع رسمی هر مبلغ بررسی نشده، آن را به‌عنوان تعرفه مصوب وارد نکنید.</div>';
 const esc=escapeHTML;
 async function draw(){const rows=await window.pamsDesktop.listTariffVersions();$("tariff-count").textContent="تعداد نسخه‌ها: "+rows.length;$("tariff-rows").innerHTML=rows.map(r=>'<tr><td dir="ltr">'+esc(r.feeCode)+'</td><td>'+esc(r.label)+'</td><td>'+esc(r.unit)+'</td><td>'+((Number(r.amountPul)||0)/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})+'</td><td>'+esc(r.effectiveFrom)+'</td><td>'+esc(r.versionNo)+'</td><td>'+(r.status==="approved"?'<span class="tag success">تأییدشده</span>':'<span class="tag warning">پیش‌نویس</span>')+'</td><td>'+(r.status==="draft"?'<button type="button" class="text-btn" data-tariff-approve="'+esc(r.id)+'">تأیید نسخه</button>':'—')+'</td></tr>').join("")||'<tr><td colspan="8" class="empty-cell">هنوز تعرفه‌ای ثبت نشده است.</td></tr>';}
 $("tariffDraftForm").addEventListener("submit",async e=>{e.preventDefault();const amount=Number($("tariff-amount").value);if(!Number.isFinite(amount)||amount<0||amount>999999999){alert("مبلغ واردشده معتبر نیست.");return;}const amountPul=Math.round(amount*100);if(!Number.isSafeInteger(amountPul)){alert("دقت مبلغ بیش از حد مجاز است.");return;}try{await window.pamsDesktop.saveTariffDraft({feeCode:$("tariff-code").value.trim().toUpperCase(),label:$("tariff-label").value.trim(),unit:$("tariff-unit").value.trim(),amountPul,effectiveFrom:$("tariff-effective").value,notes:$("tariff-notes").value.trim()});e.target.reset();await draw();alert("پیش‌نویس تعرفه ثبت شد؛ هنوز تعرفه مصوب نیست.");}catch(error){alert("ثبت پیش‌نویس ناموفق بود: "+String(error?.message||error));}});
 $("tariff-rows").addEventListener("click",async e=>{const b=e.target.closest("[data-tariff-approve]");if(!b)return;if(!confirm("آیا منبع رسمی و مبلغ این تعرفه را بررسی کرده‌اید؟ پس از تأیید، نسخه به‌عنوان تعرفه مصوب ثبت می‌شود."))return;try{await window.pamsDesktop.approveTariffVersion(b.dataset.tariffApprove);await draw();alert("نسخه تعرفه تأیید شد.");}catch(error){alert("تأیید تعرفه انجام نشد: "+String(error?.message||error));}});
 $("tariff-refresh").addEventListener("click",draw);$("tariff-back").addEventListener("click",renderSettings);
 try{await draw();}catch(error){$("tariff-count").textContent="بارگذاری ناموفق: "+String(error?.message||error);}
}

function renderSettings(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;
 const current=readThemeSettings();
 root.className="panel module-placeholder settings-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>تنظیمات ظاهر و رابط کاربری</h3><p>حالت نمایش و رنگ اصلی سیستم را مطابق سلیقه خود انتخاب کنید.</p></div><span class="tag info">قابل تغییر</span></div>'+
 '<section class="settings-section"><h3>حالت نمایش</h3><p>حالت روشن برای محیط‌های پرنور و حالت تاریک برای کاهش روشنایی صفحه.</p><div class="theme-mode-options">'+
 '<button type="button" class="theme-mode-card" data-theme-mode="light"><span class="theme-mode-icon">☀</span><b>روشن</b><small>پس‌زمینه روشن</small></button>'+
 '<button type="button" class="theme-mode-card" data-theme-mode="dark"><span class="theme-mode-icon">☾</span><b>تاریک</b><small>پس‌زمینه تیره</small></button></div></section>'+
 '<section class="settings-section"><h3>رنگ‌بندی سیستم</h3><p>یکی از شش رنگ اصلی را برای نوارها، دکمه‌ها و بخش‌های برجسته انتخاب کنید.</p><div class="palette-grid">'+Object.entries(PAMS_PALETTES).map(([id,p])=>'<button type="button" class="palette-option" data-theme-palette="'+id+'"><span class="palette-swatch" style="--swatch:'+p.primary+'"></span><b>'+p.name+'</b><small>'+({navy:"سرمه‌ای",emerald:"سبز زمردی",royal:"آبی سلطنتی",turquoise:"فیروزه‌ای",maroon:"عنابی",gray:"خاکستری"}[id])+'</small></button>').join("")+'</div></section>'+
 '<div class="settings-preview"><b>پیش‌نمایش رنگ انتخاب‌شده</b><div><button class="primary-btn" type="button">دکمه اصلی</button><button class="outline-btn" type="button">دکمه فرعی</button><span class="tag success">وضعیت موفق</span><span class="tag info">اطلاعات</span></div></div>'+
 '<div class="notice">تنظیمات ظاهر در همین دستگاه ذخیره می‌شود و با بستن و بازکردن برنامه باقی می‌ماند. این تغییرات فقط ظاهر برنامه را عوض می‌کند و به اطلاعات یا صلاحیت کاربران دست نمی‌زند.</div>'+
 '<section class="settings-section"><h3>تعرفه‌ها و فیس‌های رسمی</h3><p>تعرفه‌ها را به‌صورت نسخه‌دار ثبت کنید؛ فقط مدیر سیستم می‌تواند پیش‌نویس را تأیید کند.</p><button type="button" class="primary-btn" id="openTariffManager">بازکردن مدیریت تعرفه‌ها</button></section>';
 const tariffOpen=$("openTariffManager");if(tariffOpen)tariffOpen.addEventListener("click",renderTariffManager);
 root.querySelectorAll("[data-theme-mode]").forEach(b=>b.addEventListener("click",()=>{const next={...readThemeSettings(),mode:b.dataset.themeMode};applyThemeSettings(next);renderSettings();}));
 root.querySelectorAll("[data-theme-palette]").forEach(b=>b.addEventListener("click",()=>{const next={...readThemeSettings(),palette:b.dataset.themePalette};applyThemeSettings(next);renderSettings();}));
 root.querySelectorAll(".theme-mode-card").forEach(b=>b.classList.toggle("selected",b.dataset.themeMode===current.mode));
 root.querySelectorAll(".palette-option").forEach(b=>b.classList.toggle("selected",b.dataset.themePalette===current.palette));
}


async function renderUsers(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;
 if(!window.pamsDesktop?.listUsers){root.className="panel module-placeholder";root.innerHTML='<h2>مدیریت حساب‌های کاربری</h2><p>این قابلیت فقط در نسخه دسکتاپ PAMS فعال است. نسخه مرورگر حالت نمایشی دارد.</p>';return;}
 if(desktopUserRole!=="admin"){root.className="panel module-placeholder";root.innerHTML='<h2>دسترسی محدود</h2><p>مدیریت حساب‌ها فقط برای مدیر سیستم مجاز است.</p>';return;}
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>مدیریت حساب‌های کاربران</h3><p>ایجاد حساب، تعیین نقش، تنظیم صلاحیت‌ها و فعال/غیرفعال‌سازی کاربران.</p></div><span class="tag success">مدیریت در پایگاه داده دسکتاپ</span></div>'+
 '<form id="userCreateForm"><div class="form-grid">'+
 '<label>نام و تخلص کاربر<input id="u-display" required minlength="2" maxlength="120" placeholder="نام کامل کارمند"></label>'+
 '<label>نام کاربری<input id="u-username" required minlength="3" maxlength="40" pattern="[A-Za-z0-9][A-Za-z0-9._-]*" placeholder="مثلاً ahmad.khan" dir="ltr"></label>'+
 '<label>رمز عبور نخستین<input id="u-password" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>'+
 '<label>نقش کاربر<select id="u-role"><option value="user">کاربر</option><option value="manager">مدیر</option></select></label>'+
 '</div><div class="permission-toolbar"><h3>صلاحیت‌های اولیه</h3><button type="button" class="outline-btn" id="u-all">انتخاب همه</button><button type="button" class="text-btn" id="u-none">حذف انتخاب‌ها</button></div>'+
 '<div class="permission-groups" id="u-permission-groups">'+EMPLOYEE_PERMISSION_GROUPS.map(g=>'<section class="permission-group" data-user-group="'+g.id+'"><div class="permission-group-head"><b>'+g.name+'</b><label><input type="checkbox" data-user-group-all="'+g.id+'"> انتخاب همه</label></div><div class="permission-options">'+g.items.map(([action,label])=>'<label><input type="checkbox" class="u-permission" value="'+g.id+'.'+action+'"> '+label+'</label>').join("")+'</div></section>').join("")+'</div>'+
 '<div class="assessment-actions"><button class="primary-btn" type="submit" id="u-create">ایجاد حساب کاربری</button></div></form>'+
 '<div class="panel-title"><div><h3>فهرست حساب‌ها</h3><p id="u-count">در حال بارگذاری...</p></div><input id="u-search" class="search-input" placeholder="جستجوی نام یا نام کاربری"></div>'+
 '<div class="table-scroll"><table><thead><tr><th>نام کاربر</th><th>نام کاربری</th><th>نقش</th><th>صلاحیت‌ها</th><th>وضعیت</th><th>آخرین ورود</th><th>عملیات</th></tr></thead><tbody id="u-rows"></tbody></table></div>'+
 '<div class="panel-title"><div><h3>مدیریت گمرک‌ها</h3><p>گمرک‌ها را ثبت کنید و برای هر کاربر یک یا چند گمرک مجاز تعیین نمایید. کاربری که گمرک ندارد، به اسناد گمرکی دسترسی نخواهد داشت.</p></div></div>'+
 '<form id="officeCreateForm" class="form-grid"><label>کد گمرک<input id="office-code" required maxlength="40"></label><label>نام گمرک<input id="office-name" required maxlength="160"></label><label>ولایت<input id="office-province" maxlength="100"></label><div class="assessment-actions"><button class="primary-btn" type="submit">ثبت گمرک</button></div></form>'+
 '<div class="table-scroll"><table><thead><tr><th>کاربر</th><th>گمرک‌های مجاز (چند مورد انتخاب شود)</th><th>عملیات</th></tr></thead><tbody id="scope-rows"></tbody></table></div>'+
 '<div class="panel-title"><div><h3>درخواست‌های فراموشی رمز عبور</h3><p>مدیر سیستم هویت کارمند را بررسی می‌کند؛ رمز موقت باید جداگانه از بخش حساب‌ها تعیین و حضوری تحویل شود.</p></div></div><div class="table-scroll"><table><thead><tr><th>کارمند / نام کاربری</th><th>اسم ولد</th><th>شماره سوانح</th><th>مدیریت</th><th>گمرک</th><th>وضعیت</th><th>تاریخ</th><th>اقدام</th></tr></thead><tbody id="recovery-rows"><tr><td colspan="8">در حال بارگذاری...</td></tr></tbody></table></div>'+
 '<div class="notice">حساب مدیر اصلی قابل غیرفعال‌سازی یا تنزل نقش نیست. کاربران جدید با نقش «کاربر» یا «مدیر» ساخته می‌شوند؛ اعطای صلاحیت‌ها به‌صورت جداگانه ثبت می‌گردد.</div>';
 let users=[],offices=[];
 const tbody=$("u-rows");
 const messageFor=error=>({INVALID_USERNAME:"نام کاربری نامعتبر است.",PASSWORD_MUST_BE_12_TO_128_CHARACTERS:"رمز عبور باید ۱۲ تا ۱۲۸ نویسه باشد.",INVALID_DISPLAY_NAME:"نام کامل باید ۲ تا ۱۲۰ نویسه باشد.",INVALID_NEW_USER_ROLE:"نقش انتخاب‌شده مجاز نیست.",INVALID_PERMISSION_LIST:"فهرست صلاحیت‌ها نامعتبر است.",ACTIVE_ADMIN_REQUIRED:"این عملیات فقط با حساب فعال مدیر سیستم ممکن است.",ADMIN_REQUIRED:"فقط مدیر سیستم می‌تواند حساب‌ها را مدیریت کند.",USER_NOT_FOUND:"حساب کاربر پیدا نشد.",CANNOT_DEACTIVATE_SELF:"مدیر نمی‌تواند حساب خودش را غیرفعال کند.",ADMIN_ROLE_IMMUTABLE:"نقش مدیر اصلی قابل تغییر نیست."}[error.message]||"عملیات انجام نشد: "+(error.message||"خطای نامشخص"));
 async function drawRecoveryRequests(){
  const body=$("recovery-rows");if(!body)return;
  try{
   const requests=await window.pamsDesktop.listPasswordRecoveryRequests();
   body.innerHTML=requests.map(r=>'<tr><td>'+escapeHTML(r.fullName)+'<br><small>'+escapeHTML(r.username)+'</small></td><td>'+escapeHTML(r.fatherName)+'</td><td>'+escapeHTML(r.personnelNo)+'</td><td>'+escapeHTML(r.management)+'</td><td>'+escapeHTML(r.customsOffice)+'</td><td>'+({pending:"در انتظار بررسی",reviewed:"بررسی‌شده",issued:"رمز حضوری تحویل شد",rejected:"ردشده"}[r.status]||r.status)+'</td><td>'+escapeHTML(r.createdAt)+'</td><td>'+(["issued","rejected"].includes(r.status)?"بسته":'<div class="user-actions"><button type="button" class="text-btn" data-recovery-reviewed="'+escapeHTML(r.id)+'">ثبت بررسی</button><button type="button" class="text-btn" data-recovery-issued="'+escapeHTML(r.id)+'">ثبت تحویل حضوری</button><button type="button" class="text-btn" data-recovery-rejected="'+escapeHTML(r.id)+'">رد درخواست</button></div>')+'</td></tr>').join("")||'<tr><td colspan="8" class="empty-cell">درخواستی ثبت نشده است.</td></tr>';
  }catch(error){body.innerHTML='<tr><td colspan="8">خواندن درخواست‌ها ناموفق بود.</td></tr>';}
 }
 async function draw(){
  try{users=await window.pamsDesktop.listUsers();offices=await window.pamsDesktop.listCustomsOffices();const q=$("u-search").value.trim().toLowerCase();const filtered=users.filter(x=>(x.displayName+" "+x.username).toLowerCase().includes(q));$("u-count").textContent="تعداد حساب‌ها: "+users.length;
   tbody.innerHTML=filtered.map(x=>'<tr><td>'+escapeHTML(x.displayName)+'</td><td dir="ltr">'+escapeHTML(x.username)+'</td><td>'+ (x.role==="admin"?"مدیر اصلی":x.role==="manager"?"مدیر":"کاربر") +'</td><td>'+x.permissions.length+' مورد</td><td><span class="tag '+(x.isActive?"success":"warning")+'">'+(x.isActive?"فعال":"غیرفعال")+'</span></td><td>'+escapeHTML(x.lastLoginAt||"هرگز")+'</td><td>'+(x.role==="admin"?"حساب اصلی":'<div class="user-actions"><button type="button" class="text-btn" data-u-permissions="'+escapeHTML(x.id)+'">صلاحیت‌ها</button><select data-u-role="'+escapeHTML(x.id)+'"><option value="user" '+(x.role==="user"?"selected":"")+'>کاربر</option><option value="manager" '+(x.role==="manager"?"selected":"")+'>مدیر</option></select><button type="button" class="text-btn" data-u-role-save="'+escapeHTML(x.id)+'">ثبت نقش</button><button type="button" class="text-btn" data-u-active="'+escapeHTML(x.id)+'">'+(x.isActive?"غیرفعال‌سازی":"فعال‌سازی")+'</button><button type="button" class="text-btn" data-u-reset="'+escapeHTML(x.id)+'">رمز جدید</button></div>')+'</td></tr>').join("")||'<tr><td colspan="7" class="empty-cell">حسابی پیدا نشد.</td></tr>';
   $("scope-rows").innerHTML=users.filter(x=>x.role!=="admin").map(x=>'<tr><td>'+escapeHTML(x.displayName)+'</td><td><select multiple size="4" data-scope-select="'+escapeHTML(x.id)+'">'+offices.map(o=>'<option value="'+escapeHTML(o.id)+'" '+((x.customsOfficeIds||[]).includes(o.id)?"selected":"")+' >'+escapeHTML(o.name)+(o.province?" — "+escapeHTML(o.province):"")+'</option>').join("")+'</select></td><td><button type="button" class="primary-btn" data-scope-save="'+escapeHTML(x.id)+'">ذخیره گمرک‌ها</button></td></tr>').join("")||'<tr><td colspan="3">ابتدا حساب کاربری و گمرک ایجاد کنید.</td></tr>';
  }catch(error){$("u-count").textContent=messageFor(error);tbody.innerHTML='<tr><td colspan="7" class="empty-cell">خواندن حساب‌ها ناموفق بود.</td></tr>';}
  await drawRecoveryRequests();
 }
 const selected=()=>Array.from(root.querySelectorAll(".u-permission:checked")).map(x=>x.value);
 $("u-all").addEventListener("click",()=>root.querySelectorAll(".u-permission").forEach(x=>x.checked=true));
 $("u-none").addEventListener("click",()=>root.querySelectorAll(".u-permission").forEach(x=>x.checked=false));
 root.querySelectorAll("[data-user-group-all]").forEach(box=>box.addEventListener("change",()=>root.querySelectorAll('[data-user-group="'+box.dataset.userGroupAll+'"] .u-permission').forEach(x=>x.checked=box.checked)));
 $("userCreateForm").addEventListener("submit",async e=>{
  e.preventDefault();const btn=$("u-create");btn.disabled=true;
  try{await window.pamsDesktop.createUser({displayName:$("u-display").value.trim(),username:$("u-username").value.trim(),password:$("u-password").value,role:$("u-role").value,permissions:selected()});$("userCreateForm").reset();await draw();alert("حساب کاربری با موفقیت ایجاد شد.");}
  catch(error){alert(messageFor(error));}finally{btn.disabled=false;}
 });
 $("officeCreateForm").addEventListener("submit",async e=>{e.preventDefault();try{await window.pamsDesktop.createCustomsOffice({code:$("office-code").value.trim(),name:$("office-name").value.trim(),province:$("office-province").value.trim()});$("officeCreateForm").reset();await draw();alert("گمرک ثبت شد.");}catch(error){alert("ثبت گمرک انجام نشد؛ کد گمرک ممکن است تکراری باشد.");}});
 $("scope-rows").addEventListener("click",async e=>{const btn=e.target.closest("[data-scope-save]");if(!btn)return;const userId=btn.dataset.scopeSave,select=root.querySelector('[data-scope-select="'+userId+'"]');const customsOfficeIds=Array.from(select?.selectedOptions||[]).map(o=>o.value);try{await window.pamsDesktop.setUserCustomsScope({userId,customsOfficeIds});await draw();alert(customsOfficeIds.length?"محدوده گمرکی کاربر ذخیره شد.":"دسترسی این کاربر به اسناد تمام گمرک‌ها مسدود شد.");}catch(error){alert(messageFor(error));}});
 $("u-search").addEventListener("input",()=>draw());
 tbody.addEventListener("click",async e=>{
  const permissionBtn=e.target.closest("[data-u-permissions]"),activeBtn=e.target.closest("[data-u-active]"),roleBtn=e.target.closest("[data-u-role-save]"),resetBtn=e.target.closest("[data-u-reset]");
  if(permissionBtn){
   const user=users.find(x=>x.id===permissionBtn.dataset.uPermissions);if(!user)return;
   let modal=$("userPermissionModal");if(!modal){modal=document.createElement("div");modal.id="userPermissionModal";modal.className="user-permission-modal";document.body.appendChild(modal);}
   modal.innerHTML='<div class="user-permission-card"><div class="panel-title"><div><h3>صلاحیت‌های '+escapeHTML(user.displayName)+'</h3><p>هر دسترسی را جداگانه انتخاب کنید.</p></div><button type="button" class="outline-btn" data-u-modal-close>بستن</button></div><div class="permission-groups">'+EMPLOYEE_PERMISSION_GROUPS.map(g=>'<section class="permission-group" data-modal-group="'+g.id+'"><div class="permission-group-head"><b>'+g.name+'</b><label><input type="checkbox" data-modal-group-all="'+g.id+'"> انتخاب همه</label></div><div class="permission-options">'+g.items.map(([action,label])=>'<label><input type="checkbox" class="modal-u-permission" value="'+g.id+'.'+action+'" '+(user.permissions.includes(g.id+"."+action)?"checked":"")+'> '+label+'</label>').join("")+'</div></section>').join("")+'</div><div class="assessment-actions"><button type="button" class="primary-btn" id="u-save-permissions">ذخیره صلاحیت‌ها</button></div></div>';
   modal.hidden=false;modal.querySelector("[data-u-modal-close]").addEventListener("click",()=>modal.hidden=true);
   modal.querySelectorAll("[data-modal-group-all]").forEach(box=>box.addEventListener("change",()=>modal.querySelectorAll('[data-modal-group="'+box.dataset.modalGroupAll+'"] .modal-u-permission').forEach(x=>x.checked=box.checked)));
   modal.querySelector("#u-save-permissions").addEventListener("click",async()=>{const permissions=Array.from(modal.querySelectorAll(".modal-u-permission:checked")).map(x=>x.value);try{await window.pamsDesktop.setUserPermissions({userId:user.id,permissions});modal.hidden=true;await draw();alert("صلاحیت‌ها ذخیره شد.");}catch(error){alert(messageFor(error));}});
  }
  if(activeBtn){const user=users.find(x=>x.id===activeBtn.dataset.uActive);if(!user)return;try{await window.pamsDesktop.setUserActive({userId:user.id,isActive:!user.isActive});await draw();}catch(error){alert(messageFor(error));}}
  if(roleBtn){const user=users.find(x=>x.id===roleBtn.dataset.uRoleSave);const role=tbody.querySelector('[data-u-role="'+roleBtn.dataset.uRoleSave+'"]')?.value;if(!user||!role)return;try{await window.pamsDesktop.setUserRole({userId:user.id,role});await draw();}catch(error){alert(messageFor(error));}}
  if(resetBtn){const user=users.find(x=>x.id===resetBtn.dataset.uReset);if(!user)return;const password=prompt("رمز عبور جدید (حداقل ۱۲ نویسه):");if(password===null)return;try{await window.pamsDesktop.resetUserPassword({userId:user.id,password});alert("رمز عبور جدید ثبت شد. آن را از راه امن به کاربر برسانید.");}catch(error){alert(messageFor(error));}}
 });
 root.querySelector("#recovery-rows").addEventListener("click",async e=>{
  const button=e.target.closest("[data-recovery-reviewed],[data-recovery-issued],[data-recovery-rejected]");if(!button)return;
  const status=button.hasAttribute("data-recovery-reviewed")?"reviewed":button.hasAttribute("data-recovery-issued")?"issued":"rejected";
  if(status==="issued"&&!confirm("آیا رمز موقت را از بخش حساب‌ها تعیین کرده و به‌صورت حضوری به کارمند تحویل داده‌اید؟"))return;
  const requestId=button.dataset.recoveryReviewed||button.dataset.recoveryIssued||button.dataset.recoveryRejected;
  const note=prompt("یادداشت مدیر (اختیاری):")||"";
  try{await window.pamsDesktop.updatePasswordRecoveryRequest({requestId,status,note});await drawRecoveryRequests();}catch(error){alert(messageFor(error));}
 });
 await draw();
}

function renderGenericModule(key){
 const root=$("modulePage").querySelector(".module-placeholder");
 if(!root)return;
 const data=modules[key]||["ماژول","این بخش در حال آماده‌سازی است."];
 root.className="panel module-placeholder";
 root.removeAttribute("style");
 root.innerHTML='<div class="placeholder-icon">▧</div><h2>'+escapeHTML(data[0])+'</h2><p>'+escapeHTML(data[1])+'</p><div class="notice"><b>یادداشت توسعه:</b> داده‌های فعلی نمایشی‌اند. فرمول‌ها و ضرایب رسمی باید از اسناد مصوب شما وارد شوند؛ سیستم هیچ ضریب یا قاعده قانونی را حدس نمی‌زند.</div><button class="primary-btn" data-go="assessment">رفتن به سنجش چندقلمی</button>';
 root.querySelector("[data-go]").addEventListener("click",()=>showPage("assessment"));
}


const VIOLATION_KEY="pams_violations_v1";
let violationCache=null;
function readViolations(){
 if(Array.isArray(violationCache))return violationCache;
 try{const raw=JSON.parse(localStorage.getItem(VIOLATION_KEY)||"[]");if(!Array.isArray(raw))return [];const clean=raw.map(v=>({...v,status:v.status==="تأییدشده"?"تأییدشده":"تحت بررسی"}));if(JSON.stringify(clean)!==JSON.stringify(raw))localStorage.setItem(VIOLATION_KEY,JSON.stringify(clean));return clean;}catch(e){return [];}
}
async function loadViolationsFromStore(forReports=false){
 if(!window.pamsDesktop?.listViolations){violationCache=readViolations();return violationCache;}
 try{
  const legacy=readViolations();
  if(legacy.length&&desktopUserRole==="admin"&&window.pamsDesktop.importLegacyViolationRecords)await window.pamsDesktop.importLegacyViolationRecords(legacy);
  violationCache=await window.pamsDesktop.listViolations(forReports?"reports":"module");
 }catch(error){console.error("SQLite violations load failed",error);throw error;}
 return violationCache;
}
async function renderViolations(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;root.dataset.module="violations";
 try{await loadViolationsFromStore();}catch(error){root.innerHTML='<div class="notice">خواندن تخلفات از پایگاه داده انجام نشد: '+escapeHTML(error.message||"خطای نامشخص")+'</div>';return;}
 let companies=readMaster("companies"),declarations=readMaster("declarations");
 if(window.pamsDesktop?.listCompanies){
  try{companies=await window.pamsDesktop.listCompanies("");declarations=await window.pamsDesktop.listDeclarations("");}
  catch(error){root.innerHTML='<div class="notice">خواندن شرکت‌ها و اظهارنامه‌ها انجام نشد: '+escapeHTML(error.message||"خطای نامشخص")+'</div>';return;}
 }
 const rows=readViolations();
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>ثبت و مدیریت تخلفات</h3><p>هر مورد با شرکت، اظهارنامه، نوع و وضعیت مستقل ثبت می‌شود.</p></div><span class="tag '+(window.pamsDesktop?"success":"warning")+'">'+(window.pamsDesktop?"پایگاه داده SQLite":"ثبت محلی مرورگر")+'</span></div>'+
 '<form id="violationForm"><div class="form-grid">'+
 '<label>شرکت / واردکننده<select id="v-company"><option value="">انتخاب شرکت</option>'+companies.map(c=>'<option value="'+escapeHTML(c.id)+'">'+escapeHTML(c.name)+'</option>').join("")+'</select></label>'+
 '<label>اظهارنامه مرتبط<select id="v-declaration"><option value="">بدون انتخاب</option>'+declarations.map(d=>'<option value="'+escapeHTML(d.id)+'">'+escapeHTML(d.number)+' — '+escapeHTML(d.companyName||"")+'</option>').join("")+'</select></label>'+
 '<label>نوع / عنوان مورد<input id="v-type" required maxlength="250" placeholder="عنوان مورد یا تخلف"></label>'+
 '<label>وضعیت<select id="v-status"><option>تحت بررسی</option><option>تأییدشده</option></select></label>'+
 '<label>مبلغ مرتبط (در صورت تثبیت)<input id="v-amount" type="number" min="0" step="any" placeholder="فقط مبلغ تأییدشده"></label>'+
 '<label>تاریخ ثبت<input id="v-date" maxlength="40" placeholder="مثلاً ۱۴۰۵/۰۹/۲۵"></label></div>'+
 '<label class="wide-label">شرح و مستندات<textarea id="v-note" rows="2" maxlength="5000" placeholder="شرح واقعه، اسناد و دلیل وضعیت"></textarea></label>'+
 '<div class="assessment-actions"><button class="primary-btn" type="submit">ثبت مورد</button></div></form>'+
 '<div class="panel-title"><div><h3>فهرست موارد ثبت‌شده</h3><p>تعداد: '+rows.length+'</p></div><input class="search-input" id="v-search" placeholder="جستجو..."></div>'+
 '<div class="table-scroll"><table><thead><tr><th>شرکت</th><th>اظهارنامه</th><th>عنوان</th><th>وضعیت</th><th>مبلغ</th><th>تاریخ</th><th>عملیات</th></tr></thead><tbody id="v-rows"></tbody></table></div>'+
 '<div class="notice">مورد تحت بررسی به‌عنوان تخلف قطعی یا بدهی ثبت نمی‌شود. در حساب‌های محدود به گمرک، ثبت مورد باید به اظهارنامه همان گمرک وصل باشد.</div>';
 const form=$("violationForm");
 function draw(q=""){
  const data=readViolations().filter(v=>JSON.stringify(v).toLowerCase().includes(q.toLowerCase()));
  $("v-rows").innerHTML=data.map(v=>'<tr><td>'+escapeHTML(v.companyName||"—")+'</td><td>'+escapeHTML(v.declarationNo||"—")+'</td><td>'+escapeHTML(v.type)+'</td><td><span class="tag '+(v.status==="تأییدشده"?"success":"warning")+'">'+escapeHTML(v.status)+'</span></td><td>'+escapeHTML(v.status==="تأییدشده"?(v.amount||"—"):"—")+'</td><td>'+escapeHTML(v.date||"—")+'</td><td><button class="text-btn" data-v-status="'+escapeHTML(v.id)+'">تغییر وضعیت</button></td></tr>').join("")||'<tr><td colspan="7" class="empty-cell">موردی ثبت نشده است.</td></tr>';
 }
 form.addEventListener("submit",async e=>{
  e.preventDefault();
  if(!requirePermission("violations.create","ثبت مورد تخلف"))return;
  const companyId=$("v-company").value,declId=$("v-declaration").value;
  const company=companies.find(c=>c.id===companyId),decl=declarations.find(d=>d.id===declId);
  const status=$("v-status").value,amount=$("v-amount").value.trim();
  if(!company){alert("انتخاب شرکت الزامی است.");return;}
  if(decl&&decl.companyId!==companyId){alert("اظهارنامه انتخاب‌شده مربوط به این شرکت نیست.");return;}
  if(status!=="تأییدشده"&&amount){alert("مبلغ را تنها پس از تأیید مورد وارد کنید.");return;}
  const rec={id:"VIO-"+Date.now(),companyId,companyName:company.name,declarationId:declId,declarationNo:decl?.number||"",type:$("v-type").value.trim(),status,amount,date:$("v-date").value.trim(),note:$("v-note").value.trim(),createdAt:new Date().toISOString()};
  try{
   if(window.pamsDesktop?.saveViolation){await window.pamsDesktop.saveViolation(rec);violationCache=await window.pamsDesktop.listViolations();}
   else{const all=readViolations();all.push(rec);localStorage.setItem(VIOLATION_KEY,JSON.stringify(all));violationCache=all;}
   logMaster("ثبت مورد تخلف",rec.type+" / "+rec.companyName);form.reset();draw($("v-search").value);
  }catch(err){alert("ذخیره تخلف انجام نشد: "+(err.message||"خطای نامشخص"));}
 });
 $("v-search").addEventListener("input",e=>draw(e.target.value));
 $("v-rows").addEventListener("click",async e=>{
  const b=e.target.closest("[data-v-status]");if(!b)return;
  const all=readViolations(),v=all.find(x=>x.id===b.dataset.vStatus);if(!v)return;
  const next=prompt("وضعیت جدید را دقیقاً وارد کنید: تحت بررسی / تأییدشده",v.status);
  if(!next)return;
  if(!["تحت بررسی","تأییدشده"].includes(next)){alert("وضعیت واردشده معتبر نیست.");return;}
  if(!requirePermission(next==="تأییدشده"?"violations.confirm":"violations.review","تغییر وضعیت مورد"))return;
  if(next!=="تأییدشده")v.amount="";
  v.status=next;v.updatedAt=new Date().toISOString();
  try{
   if(window.pamsDesktop?.saveViolation){await window.pamsDesktop.saveViolation(v);violationCache=await window.pamsDesktop.listViolations();}
   else{localStorage.setItem(VIOLATION_KEY,JSON.stringify(all));violationCache=all;}
   logMaster("تغییر وضعیت مورد",v.id+" → "+next);draw($("v-search").value);
  }catch(err){alert("تغییر وضعیت ذخیره نشد: "+(err.message||"خطای نامشخص"));}
 });
 draw();
}



const PAYMENT_KEY="pams_payments_v1";
let paymentCache=null,employeeCache=null;
function readPayments(){if(Array.isArray(paymentCache))return paymentCache;try{const v=JSON.parse(localStorage.getItem(PAYMENT_KEY)||"[]");return Array.isArray(v)?v:[];}catch(e){return [];}}
function unreportedPayments(){return readPayments().filter(p=>!p.reportedToCenter&&!p.reportedToCenterAt);}
async function loadPaymentsFromStore(){
 if(!window.pamsDesktop?.listPayments){paymentCache=readPayments();return paymentCache;}
 try{
  if(window.pamsDesktop.importLegacyEmployeePaymentRecords){
   const legacy=readPayments();
   if(legacy.length&&desktopUserRole==="admin")await window.pamsDesktop.importLegacyEmployeePaymentRecords({employees:[],payments:legacy});
  }
  paymentCache=await window.pamsDesktop.listPayments("all");
 }catch(error){console.error("SQLite payments load failed",error);throw error;}
 return paymentCache;
}
async function loadEmployeesFromStore(){
 if(!window.pamsDesktop?.listEmployees){employeeCache=readEmployees();return employeeCache;}
 try{
  if(window.pamsDesktop.importLegacyEmployeePaymentRecords){
   const legacy=readEmployees();
   if(legacy.length&&desktopUserRole==="admin")await window.pamsDesktop.importLegacyEmployeePaymentRecords({employees:legacy,payments:[]});
  }
  employeeCache=await window.pamsDesktop.listEmployees();
 }catch(error){console.error("SQLite employees load failed",error);throw error;}
 return employeeCache;
}
async function refreshUnreportedRevenueDashboard(){
 try{await loadPaymentsFromStore();}catch(error){console.warn("Using cached payment list",error);}
 const card=$("unreportedRevenueCard"),amountNode=$("unreportedRevenueAmount"),countNode=$("unreportedRevenueCount"),rowsNode=$("unreportedRevenueRows");
 if(!card||!amountNode||!countNode||!rowsNode)return;
 const rows=unreportedPayments(),total=rows.reduce((sum,p)=>sum+Number(p.amount||0),0);
 amountNode.textContent=total.toLocaleString("fa-AF");
 countNode.textContent="تعداد پرداخت‌های راپور‌نشده: "+rows.length.toLocaleString("fa-AF");
 rowsNode.innerHTML=rows.slice().reverse().map(p=>'<tr><td>'+escapeHTML(p.companyName||"—")+'</td><td>'+escapeHTML(p.violationTitle||"—")+'</td><td>'+Number(p.amount||0).toLocaleString("fa-AF")+'</td><td>'+escapeHTML(p.date||"—")+'</td><td>'+escapeHTML(p.reference||"—")+'</td></tr>').join("")||'<tr><td colspan="5" class="empty-cell">پرداخت راپور‌نشده‌ای موجود نیست.</td></tr>';
}
async function renderPayments(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;root.dataset.module="payments";
 try{await loadPaymentsFromStore();}catch(error){root.innerHTML="<div class=\"notice\">خواندن دفتر پرداخت‌ها از دیتابیس ناموفق بود. لطفاً دوباره وارد سیستم شوید یا با مدیر سیستم تماس بگیرید.</div>";return;}
 const violations=readViolations().filter(v=>v.status==="تأییدشده"&&Number(v.amount)>0);
 const paidFor=id=>readPayments().filter(p=>p.violationId===id).reduce((n,p)=>n+Number(p.amount),0);
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>ثبت و پیگیری پرداخت‌ها</h3><p>پرداخت‌ها فقط به موارد تأییدشده وصل می‌شوند. راپور‌شدن به مرکز، پرداخت را حذف نمی‌کند و سابقه آن محفوظ می‌ماند.</p></div><span class="tag success">ذخیره در دیتابیس SQLite</span></div>'+
 '<form id="paymentForm"><div class="form-grid"><label>مورد تأییدشده<select id="p-violation"><option value="">انتخاب مورد</option>'+violations.map(v=>'<option value="'+escapeHTML(v.id)+'">'+escapeHTML(v.companyName+' — '+v.type+' — '+v.amount)+'</option>').join("")+'</select></label>'+
 '<label>مبلغ پرداخت<input id="p-amount" type="number" min="0.01" step="any" required placeholder="مبلغ"></label>'+
 '<label>تاریخ پرداخت<input id="p-date" placeholder="مثلاً ۱۴۰۵/۰۹/۲۵"></label><label>مرجع رسید / سند<input id="p-ref" placeholder="شماره رسید یا حواله"></label></div>'+
 '<label class="wide-label">یادداشت<textarea id="p-note" rows="2" placeholder="توضیحات اختیاری"></textarea></label><div class="assessment-actions"><button class="primary-btn" type="submit">ثبت پرداخت</button></div></form>'+
 '<div class="panel-title"><div><h3>وضعیت حساب موارد تأییدشده</h3></div></div><div class="table-scroll"><table><thead><tr><th>شرکت</th><th>عنوان مورد</th><th>مبلغ تثبیت‌شده</th><th>پرداخت‌شده</th><th>باقی‌مانده</th><th>وضعیت</th></tr></thead><tbody id="p-balances"></tbody></table></div>'+
 '<div class="panel-title"><div><h3>پرداخت‌های در انتظار راپور به مرکز</h3><p id="p-history-count"></p></div></div><div class="table-scroll"><table><thead><tr><th>شناسه پرداخت</th><th>مورد</th><th>مبلغ</th><th>تاریخ</th><th>مرجع رسید</th><th>عملیات</th></tr></thead><tbody id="p-history"></tbody></table></div>'+
 '<div class="notice">با انتخاب «به مرکز راپور داده شد»، پرداخت از این فهرست خارج می‌شود؛ اما در سوابق محفوظ می‌ماند. مجموع پرداخت‌های راپور‌نشده در کارت داشبورد نمایش داده می‌شود. پرداخت راپور‌شده همچنان در محاسبه مجموع پرداخت‌شده و باقی‌مانده حساب می‌شود.</div>';
 $("paymentForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!requirePermission("payments.create","ثبت پرداخت"))return;const id=$("p-violation").value,v=violations.find(x=>x.id===id),amount=Number($("p-amount").value);
  if(!v){alert("یک مورد تأییدشده را انتخاب کنید.");return;}
  if(!Number.isFinite(amount)||amount<=0){alert("مبلغ پرداخت باید بیشتر از صفر باشد.");return;}
  const remaining=Number(v.amount)-paidFor(id);
  if(amount>remaining){alert("مبلغ پرداخت از باقی‌مانده بیشتر است. باقی‌مانده: "+remaining.toLocaleString());return;}
  const record={id:"PAY-"+Date.now(),violationId:id,companyName:v.companyName,violationTitle:v.type,amount,date:$("p-date").value.trim(),reference:$("p-ref").value.trim(),note:$("p-note").value.trim(),createdAt:new Date().toISOString(),reportedToCenter:false,reportedToCenterAt:null};
  try{if(window.pamsDesktop?.savePayment){await window.pamsDesktop.savePayment(record);paymentCache=await window.pamsDesktop.listPayments("all");}else{const all=readPayments();all.push(record);localStorage.setItem(PAYMENT_KEY,JSON.stringify(all));paymentCache=all;}logMaster("ثبت پرداخت",record.id+" / "+record.amount);$("paymentForm").reset();draw();refreshUnreportedRevenueDashboard();}
  catch(err){alert("ذخیره پرداخت در دیتابیس انجام نشد: "+(err.message||"خطای نامشخص"));}
 });
 $("p-history").addEventListener("click",async e=>{
  const button=e.target.closest("[data-report-payment]");if(!button)return;
  if(!requirePermission("payments.create","ثبت راپور پرداخت به مرکز"))return;
  const id=button.dataset.reportPayment,record=readPayments().find(p=>p.id===id);
  if(!record||record.reportedToCenter||record.reportedToCenterAt)return;
  if(!confirm("آیا این پرداخت به مرکز راپور داده شده است؟ پس از تأیید، از فهرست پرداخت‌های در انتظار راپور خارج می‌شود؛ سابقه آن حذف نمی‌گردد."))return;
  try{if(window.pamsDesktop?.reportPaymentToCenter){await window.pamsDesktop.reportPaymentToCenter(id);paymentCache=await window.pamsDesktop.listPayments("all");}else{const all=readPayments().map(p=>p.id===id?{...p,reportedToCenter:true,reportedToCenterAt:new Date().toISOString()}:p);localStorage.setItem(PAYMENT_KEY,JSON.stringify(all));paymentCache=all;}logMaster("راپور پرداخت به مرکز",record.id+" / "+record.amount);draw();refreshUnreportedRevenueDashboard();}
  catch(err){alert("ثبت وضعیت راپور انجام نشد: "+(err.message||"خطای نامشخص"));}
 });
 function draw(){
  const current=readViolations().filter(v=>v.status==="تأییدشده"&&Number(v.amount)>0);
  $("p-balances").innerHTML=current.map(v=>{const paid=paidFor(v.id),due=Math.max(0,Number(v.amount)-paid);return '<tr><td>'+escapeHTML(v.companyName)+'</td><td>'+escapeHTML(v.type)+'</td><td>'+Number(v.amount).toLocaleString()+'</td><td>'+paid.toLocaleString()+'</td><td>'+due.toLocaleString()+'</td><td><span class="tag '+(due===0?"success":paid>0?"warning":"info")+'">'+(due===0?"تکمیل پرداخت":paid>0?"پرداخت قسمی":"پرداخت‌نشده")+'</span></td></tr>';}).join("")||'<tr><td colspan="6" class="empty-cell">مورد تأییدشده دارای مبلغ ثبت نشده است.</td></tr>';
  const pending=unreportedPayments().slice().reverse();
  $("p-history-count").textContent="تعداد پرداخت‌های راپور‌نشده: "+pending.length.toLocaleString("fa-AF");
  $("p-history").innerHTML=pending.map(p=>'<tr><td>'+escapeHTML(p.id)+'</td><td>'+escapeHTML(p.companyName+" — "+p.violationTitle)+'</td><td>'+Number(p.amount).toLocaleString()+'</td><td>'+escapeHTML(p.date||"—")+'</td><td>'+escapeHTML(p.reference||"—")+'</td><td><button type="button" class="text-btn" data-report-payment="'+escapeHTML(p.id)+'">به مرکز راپور داده شد</button></td></tr>').join("")||'<tr><td colspan="6" class="empty-cell">پرداخت در انتظار راپور موجود نیست.</td></tr>';
 }
 draw();refreshUnreportedRevenueDashboard();
}

function renderAuditModule(){
 const root=$("modulePage").querySelector(".module-placeholder");
 if(!root)return;
 const events=readMaster("events").slice().reverse();
 root.className="panel module-placeholder master-module";
 root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>تاریخچه فعالیت‌ها</h3><p>رویدادهای ثبت و تغییر اطلاعات در همین مرورگر</p></div><span class="tag info">'+events.length+' رویداد</span></div>'+
 '<div class="table-scroll"><table><thead><tr><th>زمان</th><th>عملیات</th><th>جزئیات</th></tr></thead><tbody id="auditRows"></tbody></table></div>'+
 '<div class="notice">این گزارش فعلاً رویدادهای ماژول شرکت‌ها و اظهارنامه‌ها را نشان می‌دهد. گزارش محلی است و جایگزین ثبت مرکزی و غیرقابل‌تغییر سازمانی نیست.</div>';
 $("auditRows").innerHTML=events.map(e=>'<tr><td>'+escapeHTML(e.at)+'</td><td>'+escapeHTML(e.action)+'</td><td>'+escapeHTML(e.detail)+'</td></tr>').join("")||'<tr><td colspan="3" class="empty-cell">هنوز رویدادی ثبت نشده است.</td></tr>';
}



let dashboardData={companies:[],declarations:[],assessments:[],violations:[],payments:[],employeeOffenders:[],companyOffenders:[]};
function dashboardDate(value){
 const raw=String(value||"");
 const date=new Date(raw);
 if(!Number.isNaN(date.getTime()))return date;
 const digits=raw.replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
 const match=digits.match(/(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})/);
 if(match){const candidate=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));if(candidate.getFullYear()===Number(match[1])&&candidate.getMonth()===Number(match[2])-1&&candidate.getDate()===Number(match[3]))return candidate;}
 return null;
}
function dashboardFormatDate(value){
 const date=dashboardDate(value);
 return date?new Intl.DateTimeFormat("fa-AF",{year:"numeric",month:"2-digit",day:"2-digit"}).format(date):String(value||"—");
}
function dashboardRenderViolationBreakdown(){
 const entries=dashboardData.assessments.flatMap(a=>(a.registerItems||[]).filter(item=>String(item.violationType||"").trim()).map(item=>({type:String(item.violationType).trim()})));
 const counts=new Map();entries.forEach(x=>counts.set(x.type,(counts.get(x.type)||0)+1));
 const total=entries.length,donut=$("dashboardViolationDonut"),number=$("dashboardViolationTotal"),legend=$("dashboardViolationLegend");
 const palette=["#d85c68","#d69a35","#3478c8","#159b78","#8068bd"];
 const ranked=[...counts.entries()].sort((a,b)=>b[1]-a[1]);
 const visible=ranked.slice(0,4),otherCount=ranked.slice(4).reduce((sum,item)=>sum+item[1],0);
 const segments=otherCount?[...visible,["سایر موارد",otherCount]]:visible;
 if(number)number.textContent=total.toLocaleString("fa-AF");
 if(donut){
  let offset=0;
  const stops=segments.map(([name,count],i)=>{const from=offset;offset+=total?count/total*100:0;return palette[i]+" "+from+"% "+offset+"%";});
  donut.style.background=total?"conic-gradient("+stops.join(",")+")":"conic-gradient(var(--chart-empty) 0% 100%)";
  donut.setAttribute("aria-label","توزیع "+total.toLocaleString("fa-AF")+" مورد تخلف در "+ranked.length.toLocaleString("fa-AF")+" نوع");
 }
 if(legend)legend.innerHTML=segments.map(([name,count],i)=>'<span><i class="dot" style="background:'+palette[i]+'"></i><span class="legend-name">'+escapeHTML(name)+'</span><b>'+count.toLocaleString("fa-AF")+'</b></span>').join("")||'<span class="legend-empty">هنوز نوع تخلفی در اقلام سنجش ثبت نشده است.</span>';
}
function dashboardRenderOfficeBreakdown(){
 const root=$("dashboardOfficeBars");if(!root)return;
 const counts=new Map();
 dashboardData.assessments.forEach(a=>{const name=String(a.customs||a.customsOfficeName||"").trim();if(name)counts.set(name,(counts.get(name)||0)+1);});
 const rows=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6),max=Math.max(1,...rows.map(x=>x[1]));
 root.innerHTML=rows.map(([name,count],index)=>'<div class="office-bar-row"><span title="'+escapeHTML(name)+'">'+escapeHTML(name)+'</span><div class="bar"><i class="office-bar-'+index+'" style="width:'+Math.max(3,count/max*100)+'%"></i></div><b>'+count.toLocaleString("fa-AF")+'</b></div>').join("")||'<div class="empty-cell">هنوز سنجشی با نام گمرک ثبت نشده است.</div>';
}
function dashboardRenderTrend(){
 const canvas=$("trendChart");if(!canvas)return;
 const ctx=canvas.getContext("2d"),w=canvas.clientWidth,h=canvas.clientHeight,dpr=window.devicePixelRatio||1;
 if(!w||!h)return;
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 const months=Number($("chartPeriod")?.value?.includes("۱۲")?12:6),now=new Date(),buckets=[];
 for(let n=months-1;n>=0;n--){const date=new Date(now.getFullYear(),now.getMonth()-n,1);buckets.push({key:date.getFullYear()+"-"+date.getMonth(),label:new Intl.DateTimeFormat("fa-AF",{month:"short"}).format(date),count:0});}
 dashboardData.assessments.forEach(a=>{const date=dashboardDate(a.savedAt||a.declarationRegisteredAt||a.savedAtText);if(!date)return;const key=date.getFullYear()+"-"+date.getMonth(),bucket=buckets.find(x=>x.key===key);if(bucket)bucket.count++;});
 const styles=getComputedStyle(document.documentElement);
 const grid=styles.getPropertyValue("--chart-grid").trim()||"#e7edf4";
 const label=styles.getPropertyValue("--chart-label").trim()||"#8292a5";
 const primary=styles.getPropertyValue("--chart-primary").trim()||"#2875c7";
 const max=Math.max(1,...buckets.map(x=>x.count)),pad={l:38,r:15,t:18,b:34},cw=Math.max(1,w-pad.l-pad.r),ch=Math.max(1,h-pad.t-pad.b);
 ctx.clearRect(0,0,w,h);ctx.font="11px Vazirmatn, Tahoma, sans-serif";ctx.textBaseline="middle";
 for(let i=0;i<4;i++){
  const y=pad.t+ch*i/3;
  ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.strokeStyle=grid;ctx.lineWidth=1;ctx.stroke();
  ctx.fillStyle=label;ctx.textAlign="right";ctx.fillText(Math.ceil(max*(3-i)/3).toLocaleString("fa-AF"),pad.l-9,y);
 }
 const pts=buckets.map((b,i)=>({x:buckets.length===1?pad.l+cw/2:pad.l+i*cw/(buckets.length-1),y:pad.t+ch-(b.count/max)*ch}));
 const fill=ctx.createLinearGradient(0,pad.t,0,h-pad.b);fill.addColorStop(0,primary+"35");fill.addColorStop(1,primary+"00");
 if(pts.length){
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineTo(pts[pts.length-1].x,h-pad.b);ctx.lineTo(pts[0].x,h-pad.b);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  ctx.save();ctx.shadowColor=primary+"35";ctx.shadowBlur=9;ctx.shadowOffsetY=3;
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=primary;ctx.lineWidth=3;ctx.lineJoin="round";ctx.lineCap="round";ctx.stroke();ctx.restore();
 }
 pts.forEach((p,i)=>{
  ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle=primary;ctx.fill();
  ctx.beginPath();ctx.arc(p.x,p.y,2.2,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();
  if(months===6||i%2===0||i===pts.length-1){ctx.fillStyle=label;ctx.textAlign="center";ctx.textBaseline="alphabetic";ctx.fillText(buckets[i].label,p.x,h-8);}
 });
}
async function refreshDashboardOverview(){
 const set=(id,value)=>{const node=$(id);if(node)node.textContent=Number(value||0).toLocaleString("fa-AF");};
 try{
  if(window.pamsDesktop?.listCompanies)dashboardData.companies=await window.pamsDesktop.listCompanies();
  if(window.pamsDesktop?.listDeclarations)dashboardData.declarations=await window.pamsDesktop.listDeclarations();
  if(window.pamsDesktop?.listAssessments)dashboardData.assessments=await window.pamsDesktop.listAssessments();
  if(window.pamsDesktop?.listEmployeeOffenderRecords)dashboardData.employeeOffenders=await window.pamsDesktop.listEmployeeOffenderRecords();
  if(window.pamsDesktop?.listCompanyOffenderRecords)dashboardData.companyOffenders=await window.pamsDesktop.listCompanyOffenderRecords();
 }catch(error){console.warn("Dashboard SQLite refresh failed",error);}
 dashboardData.violations=dashboardData.assessments.flatMap(assessment=>(assessment.registerItems||[]).filter(item=>String(item.violationType||"").trim()||(item.offenderEmployees||[]).length||dashboardParseAmount(item.writeOffAfn)>0).map(item=>({companyId:assessment.companyId||"",companyName:assessment.companyName||"",amountAfn:dashboardParseAmount(item.writeOffAfn),violationType:item.violationType||"",offenderEmployees:item.offenderEmployees||[]})));
 dashboardData.payments=readPayments();
 const confirmedEntries=dashboardData.violations.filter(v=>Number(v.amountAfn)>0);
 const totalConfirmed=confirmedEntries.reduce((sum,v)=>sum+Number(v.amountAfn||0),0);
 const paid=dashboardData.payments.reduce((sum,p)=>sum+Number(p.amount||0),0);
 const unpaidFromItems=dashboardData.assessments.reduce((sum,a)=>sum+(a.registerItems||[]).reduce((n,item)=>n+dashboardParseAmount(item.unpaidAmounts),0),0);
 const uniqueCompanies=new Set(dashboardData.violations.map(v=>v.companyId||v.companyName).filter(Boolean));
 const uniqueEmployees=new Set(dashboardData.violations.flatMap(v=>(v.offenderEmployees||[]).map(e=>e.personnelNo||[e.name,e.fatherName].filter(Boolean).join("|")).filter(Boolean)));
 set("dashDeclarations",dashboardData.declarations.length);
 set("dashAssessments",dashboardData.assessments.length);
 set("dashCompanies",dashboardData.companies.length);
 set("dashOffenderCompanies",dashboardData.companyOffenders.length||uniqueCompanies.size);
 set("dashOffenderEmployees",dashboardData.employeeOffenders.length||uniqueEmployees.size);
 set("dashConfirmedAmount",totalConfirmed);
 set("dashUnpaidAmount",unpaidFromItems);
 set("dashPaidAmount",paid);
 const events=dashboardData.assessments.slice(0,5).map(a=>({action:"ثبت سنجش",detail:(a.caseNo||"")+" · "+(a.companyName||"")+" · "+(a.declarationNo||""),at:dashboardFormatDate(a.savedAt||a.savedAtText)}));
 const list=$("dashboardActivityList");
 if(list)list.innerHTML=events.map((event,index)=>'<div class="activity"><i class="activity-icon '+(index%2?"green":"blue")+'">'+(index%2?"✓":"◷")+'</i><div><b>'+escapeHTML(event.action)+'</b><small>'+escapeHTML(event.detail)+' · '+escapeHTML(event.at)+'</small></div><span class="tag info">ثبت</span></div>').join("")||'<div class="empty-cell">هنوز سنجشی ثبت نشده است.</div>';
 dashboardRenderViolationBreakdown();dashboardRenderOfficeBreakdown();dashboardRenderTrend();renderRecords();
}
function dashboardParseAmount(value){
 const normalized=String(value??"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[٬،,\s]/g,"").replace(/[٫]/g,".");
 const amount=Number(normalized);return Number.isFinite(amount)&&amount>0?amount:0;
}


function renderRecords(query=""){
 const body=$("recordsBody");if(!body)return;
 const normalized=String(query||"").toLowerCase();
 const rows=dashboardData.assessments.filter(r=>[r.caseNo,r.declarationNo,r.companyName,r.savedAtText].join(" ").toLowerCase().includes(normalized)).slice(0,50);
 body.innerHTML=rows.map(r=>{
  const date=dashboardFormatDate(r.savedAt||r.savedAtText||r.declarationRegisteredAt);
  const amount=Number(r.difference||0);
  return '<tr><td class="case-id">'+escapeHTML(r.caseNo||"—")+'</td><td>'+escapeHTML(r.declarationNo||"—")+'</td><td>'+escapeHTML(r.companyName||"—")+'</td><td>'+escapeHTML(date)+'</td><td><span class="tag info">ثبت‌شده</span></td><td>'+ (Number.isFinite(amount)?amount.toLocaleString("fa-AF"):"—")+'</td></tr>';
 }).join("")||'<tr><td colspan="6" class="empty-cell">سنجشی مطابق جستجو در پایگاه داده موجود نیست.</td></tr>';
 $("recordCount").textContent="نمایش "+rows.length.toLocaleString("fa-AF")+" سنجش از "+dashboardData.assessments.length.toLocaleString("fa-AF")+" سنجش ثبت‌شده";
}

renderRecords();
$("tableSearch").addEventListener("input",e=>renderRecords(e.target.value));
$("chartPeriod")?.addEventListener("change",dashboardRenderTrend);
document.querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.page)));
document.querySelectorAll("[data-go]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.go)));

const GLOBAL_SEARCH_PAGES={company:"companies",declaration:"declarations",assessment:"assessment",duty_comparison:"assessment",violation:"violations",payment:"payments",employee:"employees",activity:"audit",audit:"audit"};
let globalSearchResults=[];
let globalSearchContextIndex=-1;
function normalizeSearchText(value){
 return String(value??"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).toLowerCase();
}
function searchRecordDate(record){
 for(const key of ["date","savedAt","saved_at","createdAt","created_at","updatedAt","updated_at","at","occurred_at","recordedAt","recorded_at"]){if(record&&record[key])return String(record[key]).slice(0,10);}
 return "";
}
function globalDateMatches(record,from,to){
 const date=normalizeSearchText(searchRecordDate(record)).replace(/[^0-9/.-]/g,"").replaceAll("/","-").slice(0,10);
 const norm=v=>normalizeSearchText(v).replace(/[^0-9/.-]/g,"").replaceAll("/","-").slice(0,10);
 if(!from&&!to)return true;if(!date)return false;
 const a=norm(from),b=norm(to);return (!a||date>=a)&&(!b||date<=b);
}
function flattenSearchRecord(value){
 if(value===null||value===undefined)return "";
 if(typeof value==="string"||typeof value==="number"||typeof value==="boolean")return String(value);
 if(Array.isArray(value))return value.map(flattenSearchRecord).join(" ");
 if(typeof value==="object")return Object.entries(value).filter(([k])=>!["dataUrl","file_data","buffer","sha256","permissions","password_hash"].includes(k)).map(([k,v])=>k+" "+flattenSearchRecord(v)).join(" ");
 return "";
}
function collectBrowserSearchResults(query,from,to){
 const found=[];
 const pages=[["pams_companies_v1","company","شرکت"],["pams_declarations_v1","declaration","اظهارنامه"],["pams_assessment_archive_v1","assessment","سنجش"],["pams_violations_v1","violation","تخلف"],["pams_payments_v1","payment","پرداخت"],["pams_employees_v1","employee","کارمند"],["pams_activity_log_v1","activity","تاریخچه"],["pams_duty_comparisons_v1","duty_comparison","مقایسه فیس"]];
 for(const [storageKey,type,label] of pages){
  let rows=[];try{const parsed=JSON.parse(localStorage.getItem(storageKey)||"[]");if(Array.isArray(parsed))rows=parsed;else if(storageKey==="pams_assessment_archive_v1"&&parsed&&typeof parsed==="object")rows=[parsed];}catch(e){}
  rows.forEach(record=>{
   const text=normalizeSearchText(flattenSearchRecord(record));
   if((!query||text.includes(query))&&globalDateMatches(record,from,to)){
    const title=record.name||record.number||record.caseNo||record.case_no||record.id||record.type||label;
    const date=searchRecordDate(record);
    found.push({type,label,title:String(title),summary:flattenSearchRecord(record).slice(0,260),date,record,page:GLOBAL_SEARCH_PAGES[type]||"dashboard",source:"browser"});
   }
  });
 }
 const draft=(()=>{try{return JSON.parse(localStorage.getItem("pams_assessment_draft_v1")||"null");}catch(e){return null;}})();
 if(draft&&Array.isArray(draft.items)){const text=normalizeSearchText(flattenSearchRecord(draft));if((!query||text.includes(query))&&globalDateMatches({updatedAt:draft.savedAt||""},from,to))found.push({type:"assessment",label:"سنجش موقت",title:draft.caseNo||draft.declarationNo||"پیش‌نویس سنجش",summary:flattenSearchRecord(draft).slice(0,260),date:draft.savedAt||"",record:draft,page:"assessment",source:"browser"});}
 return found;
}
function renderGlobalSearchResults(rows){
 $("globalSearchRows").innerHTML=rows.map((r,i)=>'<tr class="global-search-row" data-global-result="'+i+'" tabindex="0"><td><span class="tag info">'+escapeHTML(r.label)+'</span></td><td>'+escapeHTML(r.title)+'</td><td class="global-search-summary">'+escapeHTML(r.summary)+'</td><td>'+escapeHTML(r.date||"—")+'</td></tr>').join("")||'<tr><td colspan="4" class="empty-cell">با این معیارها نتیجه‌ای پیدا نشد.</td></tr>';
 $("globalSearchStatus").textContent="تعداد نتایج: "+rows.length.toLocaleString("fa-AF")+" · جستجو در داده‌های ذخیره‌شده این دستگاه";
}
async function runGlobalSearch(){
 const query=normalizeSearchText($("globalSearchQuery").value.trim()),from=$("globalSearchFrom").value.trim(),to=$("globalSearchTo").value.trim();
 if(!query&&!from&&!to){$("globalSearchStatus").textContent="لطفاً عبارت جستجو یا تاریخ شروع/ختم را وارد کنید.";return;}
 if(from&&to&&normalizeSearchText(from)>normalizeSearchText(to)){alert("تاریخ شروع نباید بعد از تاریخ ختم باشد.");return;}
 $("globalSearchStatus").textContent="در حال جستجو در تمام منابع اطلاعاتی...";
 let rows=collectBrowserSearchResults(query,from,to);
 if(window.pamsDesktop?.searchAllRecords){
  try{const dbRows=await window.pamsDesktop.searchAllRecords({query,fromDate:from,toDate:to});rows=rows.concat((dbRows||[]).map(r=>({...r,source:"sqlite"})));}
  catch(error){$("globalSearchStatus").textContent="جستجوی پایگاه داده محلی ناموفق بود؛ نتایج مرورگر نمایش داده می‌شود.";}
 }
 const unique=new Map();rows.forEach(r=>unique.set([r.type,r.recordId||r.record?.id||r.title,r.date].join("|"),r));
 globalSearchResults=Array.from(unique.values()).slice(0,500);renderGlobalSearchResults(globalSearchResults);
}
function closeGlobalSearchContext(){const menu=$("globalSearchContext");if(menu)menu.hidden=true;globalSearchContextIndex=-1;}
function openGlobalSearchRecord(index){
 const row=globalSearchResults[index];if(!row)return;closeGlobalSearchContext();
 showPage(row.page||GLOBAL_SEARCH_PAGES[row.type]||"dashboard");
 const detail=row.record||row.details||{};
 if(row.type==="assessment"&&row.source==="sqlite"&&row.recordId&&window.pamsDesktop?.getAssessment){
  window.pamsDesktop.getAssessment(row.recordId).then(full=>showGlobalRecordModal(row,full||detail)).catch(()=>showGlobalRecordModal(row,detail));
 }else showGlobalRecordModal(row,detail);
}
function showGlobalRecordModal(row,record){
 let modal=$("globalRecordModal");
 if(!modal){modal=document.createElement("div");modal.id="globalRecordModal";modal.className="global-record-modal";document.body.appendChild(modal);}
 const safe={...record};delete safe.attachments;delete safe.dataUrl;delete safe.file_data;
 modal.innerHTML='<div class="global-record-card" role="dialog" aria-modal="true"><div class="panel-title"><div><h3>فایل اصلی: '+escapeHTML(row.label)+' — '+escapeHTML(row.title)+'</h3><p>جزئیات رکورد اصلی ذخیره‌شده</p></div><button type="button" class="outline-btn" id="globalRecordClose">بستن</button></div><pre>'+escapeHTML((JSON.stringify(safe,null,2)||"{}").slice(0,24000))+'</pre><div class="assessment-actions"><button type="button" class="primary-btn" id="globalRecordGo">رفتن به بخش اصلی</button></div></div>';
 modal.hidden=false;$("globalRecordClose").addEventListener("click",()=>modal.hidden=true);
 $("globalRecordGo").addEventListener("click",()=>{modal.hidden=true;showPage(row.page||GLOBAL_SEARCH_PAGES[row.type]||"dashboard");});
}
function initializeGlobalSearch(){
 $("globalSearchButton").addEventListener("click",runGlobalSearch);
 $("globalSearchQuery").addEventListener("keydown",e=>{if(e.key==="Enter")runGlobalSearch();});
 ["globalSearchFrom","globalSearchTo"].forEach(id=>$(id).addEventListener("keydown",e=>{if(e.key==="Enter")runGlobalSearch();}));
 $("globalSearchRows").addEventListener("contextmenu",e=>{
  const tr=e.target.closest("[data-global-result]");if(!tr)return;e.preventDefault();globalSearchContextIndex=Number(tr.dataset.globalResult);
  const menu=$("globalSearchContext");menu.hidden=false;menu.style.top=Math.min(window.innerHeight-70,Math.max(8,e.clientY))+"px";menu.style.left=Math.min(window.innerWidth-230,Math.max(8,e.clientX))+"px";
 });
 $("globalSearchRows").addEventListener("dblclick",e=>{const tr=e.target.closest("[data-global-result]");if(tr)openGlobalSearchRecord(Number(tr.dataset.globalResult));});
 $("globalSearchRows").addEventListener("keydown",e=>{if(e.key==="Enter"){const tr=e.target.closest("[data-global-result]");if(tr)openGlobalSearchRecord(Number(tr.dataset.globalResult));}});
 $("globalSearchOpen").addEventListener("click",()=>openGlobalSearchRecord(globalSearchContextIndex));
 document.addEventListener("click",e=>{if(!e.target.closest("#globalSearchContext"))closeGlobalSearchContext();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeGlobalSearchContext();const modal=$("globalRecordModal");if(modal)modal.hidden=true;}});
}
initializeGlobalSearch();


const EMPLOYEE_KEY="pams_employees_v1";
function readEmployees(){if(Array.isArray(employeeCache))return employeeCache;try{const x=JSON.parse(localStorage.getItem(EMPLOYEE_KEY)||"[]");return Array.isArray(x)?x:[];}catch(e){return [];}}
const EMPLOYEE_PERMISSION_GROUPS=[
 {id:"dashboard",name:"داشبورد",items:[["view","مشاهده داشبورد"],["stats","مشاهده آمار مدیریتی"]]},
 {id:"declarations",name:"اسناد و اظهارنامه‌ها",items:[["view","مشاهده"],["create","ثبت جدید"],["edit","ویرایش"],["delete","حذف"],["approve","تأیید"]]},
 {id:"assessment",name:"سنجش و ارزیابی",items:[["view","مشاهده سنجش‌ها"],["create","ایجاد سنجش"],["temporary","ذخیره موقت اقلام"],["edit","ویرایش سنجش"],["finalize","نهایی‌سازی سنجش"],["history","مشاهده تاریخچه"]]},
 {id:"companies",name:"شرکت‌ها و واردکنندگان",items:[["view","مشاهده"],["create","ثبت شرکت"],["edit","ویرایش"],["deactivate","غیرفعال‌سازی"]]},
 {id:"violations",name:"تخلفات",items:[["view","مشاهده"],["create","ثبت مورد"],["review","تغییر وضعیت بررسی"],["confirm","تأیید مورد"],["amount","تعیین یا تغییر مبلغ تأییدشده"]]},
 {id:"payments",name:"پرداخت‌ها و عواید",items:[["view","مشاهده پرداخت‌ها"],["create","ثبت پرداخت"],["balance","مشاهده باقی‌مانده"],["reports","گزارش پرداخت‌ها"]]},
 {id:"employees",name:"کارمندان",items:[["view","مشاهده کارمندان"],["create","ثبت کارمند"],["edit","ویرایش مشخصات"],["permissions","تخصیص صلاحیت‌ها"],["deactivate","غیرفعال‌سازی"]]},
 {id:"reports",name:"گزارش‌ها",items:[["view","مشاهده گزارش‌ها"],["customs","گزارش گمرک مشخص"],["all","گزارش تمام گمرک‌ها"],["export","خروجی Excel/CSV"],["print","چاپ گزارش"]]},
 {id:"tasks",name:"وظایف و پیگیری",items:[["view","مشاهده وظایف"],["create","ایجاد وظیفه"],["assign","تخصیص پرونده"],["reassign","تغییر مسئول"],["close","بستن وظیفه"]]},
 {id:"audit",name:"تاریخچه و نظارت",items:[["view","مشاهده تاریخچه"],["changes","مشاهده تغییرات"],["payments","مشاهده رویدادهای مالی"],["users","مشاهده فعالیت کاربران"]]},
 {id:"users",name:"حساب‌ها و صلاحیت‌ها",items:[["view","مشاهده کاربران"],["create","ایجاد حساب"],["roles","تغییر نقش‌ها"],["permissions","تخصیص صلاحیت کاربران"],["deactivate","غیرفعال‌سازی حساب"]]},
 {id:"messaging",name:"پیام‌رسان داخلی",items:[["view","مشاهده پیام‌رسان"],["send_private","ارسال پیام خصوصی"],["send_group","ارسال پیام گروهی"],["create_group","ایجاد گروه"],["manage_group","مدیریت اعضای گروه"],["send_announcement","ارسال اعلان عمومی"],["send_attachment","ارسال فایل و ضمیمه"],["download_attachment","دریافت فایل و ضمیمه"],["edit_own","ویرایش پیام خود (در مهلت مجاز)"],["delete_own","حذف پیام خود (در مهلت مجاز)"],["moderate","مدیریت پیام‌ها طبق پالیسی"]]},
 {id:"activity",name:"نظارت بر فعالیت کارمندان",items:[["view_live","مشاهده وضعیت آنلاین و فعالیت زنده"],["view_history","مشاهده تاریخچه فعالیت"],["view_details","مشاهده جزئیات رویدادها"],["export","استخراج گزارش فعالیت"],["manage_alerts","تنظیم اعلان‌های نظارتی"]]},
 {id:"sync",name:"شبکه و همگام‌سازی",items:[["view_peers","مشاهده دستگاه‌های متصل"],["pair_device","جفت‌سازی دستگاه جدید"],["approve_device","تأیید اتصال دستگاه"],["sync_receive","دریافت تغییرات همگام‌شده"],["sync_send","ارسال تغییرات همگام‌شده"],["resolve_conflict","حل تعارض اطلاعات"],["manage_backup","مدیریت نسخه‌های پشتیبان"]]},
 {id:"settings",name:"تنظیمات سیستم",items:[["view","مشاهده تنظیمات"],["general","تغییر تنظیمات عمومی"],["units","مدیریت واحدها و گمرک‌ها"],["formulas","تغییر ضرایب و فرمول‌های مصوب"]]}
];
async function renderEmployees(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;root.dataset.module="employees";
 try{await loadEmployeesFromStore();}catch(error){root.innerHTML="<div class=\"notice\">خواندن دفتر کارمندان از دیتابیس ناموفق بود. لطفاً دوباره وارد سیستم شوید یا با مدیر سیستم تماس بگیرید.</div>";return;}
 const rows=readEmployees();
 let linkedAccounts=[];
 if(desktopUserRole==="admin"&&window.pamsDesktop?.listUsers){try{linkedAccounts=(await window.pamsDesktop.listUsers()).filter(user=>user.role!=="admin");}catch(error){console.warn("Login accounts could not be loaded for employee linking",error);}}
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>مدیریت کارمندان و صلاحیت‌ها</h3><p>برای هر کارمند می‌توان یک، چند یا تمام صلاحیت‌ها را جداگانه فعال یا غیرفعال کرد.</p></div><span class="tag success">ذخیره در دیتابیس SQLite</span></div>'+
 '<form id="employeeForm"><div class="form-grid">'+
 '<label>نام و تخلص<input id="e-name" required placeholder="نام کامل کارمند"></label>'+
 '<label>شماره پرسونل / ID<input id="e-code" required placeholder="شماره یکتای کارمند"></label>'+
 '<label>گمرک / واحد کاری<input id="e-unit" required placeholder="نام گمرک یا آمریت"></label>'+
 '<label>وظیفه / عنوان بست<input id="e-role" placeholder="عنوان وظیفه"></label>'+
 '<label>شماره تماس<input id="e-phone" type="tel" placeholder="اختیاری"></label>'+
 '<label>وضعیت فعالیت<select id="e-status"><option>فعال</option><option>غیرفعال</option></select></label>'+
 '<label>محدوده دسترسی<select id="e-scope"><option value="assigned">فقط پرونده‌های تخصیص‌یافته</option><option value="one">یک گمرک مشخص</option><option value="selected">چند گمرک انتخابی</option><option value="all">تمام گمرک‌ها</option></select></label>'+
 (desktopUserRole==="admin" ? '<label>اتصال به حساب ورود کارمند<select id="e-linked-user"><option value="">بدون اتصال به حساب ورود</option>'+linkedAccounts.map(user=>'<option value="'+escapeHTML(user.id)+'">'+escapeHTML(user.displayName+" ("+user.username+")"+(user.isActive?"":" — غیرفعال"))+'</option>').join("")+'</select></label>' : '')+
 '<label>نام گمرک / گمرک‌های مجاز<input id="e-customs" placeholder="برای یک یا چند گمرک، نام‌ها را با ویرگول جدا کنید"></label>'+
 '</div>'+
 '<div class="permission-toolbar"><h3>تعیین صلاحیت‌ها</h3><button type="button" class="outline-btn" id="e-all-perms">دادن تمام صلاحیت‌ها</button><button type="button" class="text-btn" id="e-no-perms">حذف تمام صلاحیت‌ها</button></div>'+
 '<p class="notice">هر صلاحیت مستقل است؛ مثلاً می‌توانید اجازه مشاهده و ثبت بدهید، اما ویرایش، حذف یا تأیید را ندهید.</p>'+
 '<div id="e-permission-groups" class="permission-groups">'+EMPLOYEE_PERMISSION_GROUPS.map(g=>'<section class="permission-group" data-perm-group="'+g.id+'"><div class="permission-group-head"><b>'+g.name+'</b><label><input type="checkbox" data-perm-select-group="'+g.id+'"> انتخاب همه این بخش</label></div><div class="permission-options">'+g.items.map(([action,label])=>'<label><input type="checkbox" class="e-permission" value="'+g.id+'.'+action+'"> '+label+'</label>').join("")+'</div></section>').join("")+'</div>'+
 '<div class="assessment-actions"><button class="primary-btn" type="submit" id="e-save">ثبت کارمند</button><button class="outline-btn" type="button" id="e-cancel" hidden>لغو ویرایش</button></div></form>'+
 '<div class="panel-title"><div><h3>فهرست کارمندان</h3><p>تعداد: '+rows.length+'</p></div><input class="search-input" id="e-search" placeholder="جستجو بر اساس نام، شماره یا واحد"></div>'+
 '<div class="table-scroll"><table><thead><tr><th>نام کارمند</th><th>شماره پرسونل</th><th>واحد کاری</th><th>وظیفه</th><th>صلاحیت‌ها</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody id="e-rows"></tbody></table></div>'+
 '<div class="notice">مشخصات و تنظیمات در SQLite ذخیره می‌شود. با اتصال کارمند به حساب ورود، همین صلاحیت‌ها به شکل واقعی روی حساب کاربری اعمال می‌شوند. قطع اتصال، صلاحیت‌های قبلی حساب را خودکار حذف نمی‌کند؛ آن‌ها را در مدیریت کاربران بررسی کنید.</div>';
 let editing=null;
 const form=$("employeeForm");
 const selectedPermissions=()=>Array.from(root.querySelectorAll(".e-permission:checked")).map(x=>x.value);
 function setPermissions(values){const set=new Set(values||[]);root.querySelectorAll(".e-permission").forEach(x=>x.checked=set.has(x.value));syncGroupChecks();}
 function syncGroupChecks(){EMPLOYEE_PERMISSION_GROUPS.forEach(g=>{const boxes=Array.from(root.querySelectorAll('[data-perm-group="'+g.id+'"] .e-permission'));const select=root.querySelector('[data-perm-select-group="'+g.id+'"]');if(select){select.checked=boxes.length>0&&boxes.every(x=>x.checked);select.indeterminate=boxes.some(x=>x.checked)&&!select.checked;}});}
 root.querySelectorAll(".e-permission").forEach(x=>x.addEventListener("change",syncGroupChecks));
 root.querySelectorAll("[data-perm-select-group]").forEach(x=>x.addEventListener("change",()=>{root.querySelectorAll('[data-perm-group="'+x.dataset.permSelectGroup+'"] .e-permission').forEach(b=>b.checked=x.checked);syncGroupChecks();}));
 $("e-all-perms").addEventListener("click",()=>{root.querySelectorAll(".e-permission").forEach(x=>x.checked=true);syncGroupChecks();});
 if($("e-linked-user"))$("e-linked-user").addEventListener("change",()=>{const user=linkedAccounts.find(item=>item.id===$("e-linked-user").value);if(user)setPermissions(user.permissions||[]);});
 $("e-no-perms").addEventListener("click",()=>setPermissions([]));
 function draw(q=""){
  const list=readEmployees().filter(x=>JSON.stringify(x).toLowerCase().includes(q.toLowerCase()));
  $("e-rows").innerHTML=list.map(x=>'<tr><td>'+escapeHTML(x.name)+'</td><td>'+escapeHTML(x.code)+'</td><td>'+escapeHTML(x.unit)+'</td><td>'+escapeHTML(x.role||"—")+'</td><td>'+((x.permissions||[]).length)+' مورد</td><td><span class="tag '+(x.status==="فعال"?"success":"info")+'">'+escapeHTML(x.status)+'</span></td><td><button class="text-btn" data-e-edit="'+escapeHTML(x.id)+'">ویرایش / صلاحیت‌ها</button><button class="text-btn" data-e-toggle="'+escapeHTML(x.id)+'">'+(x.status==="فعال"?"غیرفعال‌سازی":"فعال‌سازی")+'</button></td></tr>').join("")||'<tr><td colspan="7" class="empty-cell">کارمندی ثبت نشده است.</td></tr>';
  root.querySelectorAll("[data-e-edit]").forEach(b=>b.addEventListener("click",()=>{const x=readEmployees().find(v=>v.id===b.dataset.eEdit);if(!x)return;editing=x.id;$("e-name").value=x.name;$("e-code").value=x.code;$("e-unit").value=x.unit;$("e-role").value=x.role||"";$("e-phone").value=x.phone||"";$("e-status").value=x.status;$("e-scope").value=x.scope||"assigned";$("e-customs").value=x.customs||"";if($("e-linked-user"))$("e-linked-user").value=x.linkedUserId||"";setPermissions(x.permissions||[]);$("e-save").textContent="ذخیره تغییرات";$("e-cancel").hidden=false;form.scrollIntoView({behavior:"smooth",block:"start"});}));
  root.querySelectorAll("[data-e-toggle]").forEach(b=>b.addEventListener("click",async()=>{if(!requirePermission("employees.deactivate","تغییر وضعیت کارمند"))return;const x=readEmployees().find(v=>v.id===b.dataset.eToggle);if(!x)return;const isActive=x.status!=="فعال";try{if(window.pamsDesktop?.setEmployeeActive){await window.pamsDesktop.setEmployeeActive({id:x.id,isActive});employeeCache=await window.pamsDesktop.listEmployees();}else{employeeCache=readEmployees().map(v=>v.id===x.id?{...v,status:isActive?"فعال":"غیرفعال"}:v);localStorage.setItem(EMPLOYEE_KEY,JSON.stringify(employeeCache));}logMaster("تغییر وضعیت کارمند",x.code+" / "+(isActive?"فعال":"غیرفعال"));draw($("e-search").value);refreshOperatorControl();}catch(err){alert("تغییر وضعیت کارمند انجام نشد: "+(err.message||"خطای نامشخص"));}}));
 }
 function reset(){form.reset();editing=null;setPermissions([]);$("e-save").textContent="ثبت کارمند";$("e-cancel").hidden=true;}
 $("e-cancel").addEventListener("click",reset);
 form.addEventListener("submit",async e=>{
  e.preventDefault();
  if(!requirePermission(editing?"employees.edit":"employees.create",editing?"ویرایش کارمند":"ثبت کارمند"))return;
  const all=readEmployees(),code=$("e-code").value.trim();
  if(all.some(x=>String(x.code).toLowerCase()===code.toLowerCase()&&x.id!==editing)){alert("این شماره پرسونل قبلاً ثبت شده است.");return;}
  const previous=editing?all.find(x=>x.id===editing):null;
  const nextPermissions=selectedPermissions();
  if(JSON.stringify(nextPermissions.slice().sort())!==JSON.stringify((previous?.permissions||[]).slice().sort())&&!requirePermission("employees.permissions","تغییر صلاحیت‌های کارمند"))return;
  const item={...(previous||{}),id:editing||"EMP-"+Date.now(),name:$("e-name").value.trim(),code,unit:$("e-unit").value.trim(),role:$("e-role").value.trim(),phone:$("e-phone").value.trim(),status:$("e-status").value,permissions:nextPermissions,scope:$("e-scope").value,customs:$("e-customs").value.trim(),linkedUserId:$("e-linked-user")?($("e-linked-user").value||null):(previous?.linkedUserId||null),updatedAt:new Date().toISOString()};
  if(!editing)item.createdAt=item.updatedAt;
  try{if(window.pamsDesktop?.saveEmployee){await window.pamsDesktop.saveEmployee(item);employeeCache=await window.pamsDesktop.listEmployees();}else{const next=editing?all.map(x=>x.id===editing?item:x):[...all,item];localStorage.setItem(EMPLOYEE_KEY,JSON.stringify(next));employeeCache=next;}logMaster(editing?"ویرایش کارمند و صلاحیت‌ها":"ثبت کارمند و صلاحیت‌ها",item.code+" / "+item.name+" / "+item.permissions.length+" صلاحیت");reset();draw($("e-search").value);refreshOperatorControl();}
  catch(err){alert("ذخیره کارمند در دیتابیس انجام نشد: "+(err.message||"خطای نامشخص"));}
 });
 $("e-search").addEventListener("input",e=>draw(e.target.value));draw();syncGroupChecks();
 renderEmployeeOffenderReport();
}
async function renderReports(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;root.dataset.module="reports";
 try{await Promise.all([loadViolationsFromStore(true),loadPaymentsFromStore()]);}catch(error){root.innerHTML='<div class="notice">خواندن داده‌های گزارش انجام نشد: '+escapeHTML(error.message||"خطای نامشخص")+'</div>';return;}
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="22px";
 root.innerHTML='<div class="panel-title"><div><h3>گزارش‌ها و آمار</h3><p>گزارش بر اساس داده‌های ثبت‌شده</p></div><span class="tag '+(window.pamsDesktop?"success":"warning")+'">'+(window.pamsDesktop?"پایگاه داده SQLite":"گزارش محلی")+'</span></div>'+
 '<div class="form-grid"><label>جستجو در شرکت / عنوان<input id="r-search" placeholder="نام شرکت یا عنوان مورد"></label><label>وضعیت<select id="r-status"><option value="">همه وضعیت‌ها</option><option>تأییدشده</option><option>تحت بررسی</option></select></label></div>'+
 '<div class="assessment-actions"><button class="outline-btn" id="r-export">خروجی CSV گزارش</button><button class="primary-btn" id="r-print">چاپ گزارش</button></div>'+
 '<div class="stats-grid" id="r-stats"></div><div class="panel-title"><div><h3>گزارش تخلفات و پرداخت‌ها</h3><p>مبالغ بر اساس موارد تأییدشده و دفتر پرداخت محاسبه می‌شوند.</p></div></div>'+
 '<div class="table-scroll"><table id="r-table"><thead><tr><th>شرکت</th><th>عنوان مورد</th><th>وضعیت</th><th>مبلغ تأییدشده</th><th>پرداخت‌شده</th><th>باقی‌مانده</th><th>تاریخ</th></tr></thead><tbody id="r-rows"></tbody></table></div>'+
 '<div class="notice">این گزارش از اطلاعات محلی فعلی ساخته می‌شود. موارد تحت بررسی در جمع مبالغ تثبیت‌شده شامل نمی‌شوند. خروجی CSV با Excel قابل بازشدن است؛ چاپ از قابلیت چاپ مرورگر استفاده می‌کند.</div>';
 function dataset(){
  const q=$("r-search").value.trim().toLowerCase(),status=$("r-status").value,payments=readPayments();
  return readViolations().filter(v=>(!status||v.status===status)&&(!q||(String(v.companyName||"")+" "+String(v.type||"")).toLowerCase().includes(q))).map(v=>{const paid=v.status==="تأییدشده"?payments.filter(p=>p.violationId===v.id).reduce((n,p)=>n+Number(p.amount||0),0):0;const amount=v.status==="تأییدشده"?Number(v.amount||0):0;return {...v,reportAmount:amount,paid,remaining:Math.max(0,amount-paid)};});
 }
 function draw(){
  const rows=dataset(),confirmed=rows.filter(x=>x.status==="تأییدشده"),pending=rows.filter(x=>x.status==="تحت بررسی"),sum=(arr,k)=>arr.reduce((n,x)=>n+Number(x[k]||0),0);
  $("r-stats").innerHTML='<div class="stat-card"><span>کل موارد</span><b>'+rows.length.toLocaleString("fa-AF")+'</b></div><div class="stat-card"><span>تأییدشده</span><b>'+confirmed.length.toLocaleString("fa-AF")+'</b></div><div class="stat-card"><span>تحت بررسی</span><b>'+pending.length.toLocaleString("fa-AF")+'</b></div><div class="stat-card"><span>مبلغ تثبیت‌شده</span><b>'+sum(confirmed,"reportAmount").toLocaleString("fa-AF")+'</b></div><div class="stat-card"><span>پرداخت‌شده</span><b>'+sum(confirmed,"paid").toLocaleString("fa-AF")+'</b></div><div class="stat-card"><span>باقی‌مانده</span><b>'+sum(confirmed,"remaining").toLocaleString("fa-AF")+'</b></div>';
  $("r-rows").innerHTML=rows.map(x=>'<tr><td>'+escapeHTML(x.companyName||"—")+'</td><td>'+escapeHTML(x.type||"—")+'</td><td>'+escapeHTML(x.status)+'</td><td>'+x.reportAmount.toLocaleString("fa-AF")+'</td><td>'+x.paid.toLocaleString("fa-AF")+'</td><td>'+x.remaining.toLocaleString("fa-AF")+'</td><td>'+escapeHTML(x.date||"—")+'</td></tr>').join("")||'<tr><td colspan="7" class="empty-cell">با این فیلتر موردی پیدا نشد.</td></tr>';
 }
 $("r-search").addEventListener("input",draw);$("r-status").addEventListener("change",draw);
 $("r-export").addEventListener("click",()=>{if(!requirePermission("reports.export","خروجی گزارش"))return;const rows=dataset(),header=["شرکت","عنوان مورد","وضعیت","مبلغ تأییدشده","پرداخت‌شده","باقی‌مانده","تاریخ"],data=rows.map(x=>[x.companyName,x.type,x.status,x.reportAmount,x.paid,x.remaining,x.date||""]);const csv=[header,...data].map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\n");const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="PAMS-report.csv";a.click();URL.revokeObjectURL(url);});
 $("r-print").addEventListener("click",()=>{if(requirePermission("reports.print","چاپ گزارش"))window.print();});draw();
}


let desktopUserRole=null;
let desktopCurrentUserId=null;
let desktopUserPermissions=new Set();
const ACTIVE_OPERATOR_KEY="pams_active_operator_v1";
const PAGE_PERMISSION={dashboard:"dashboard.view",declarations:"declarations.view",assessment:"assessment.view",companies:"companies.view",violations:"violations.view",payments:"payments.view",employees:"employees.view",reports:"reports.view",tasks:"tasks.view",audit:"audit.view",users:"users.view",messaging:"messaging.view",network:"sync.view_peers",settings:"settings.view"};
function currentOperator(){const id=localStorage.getItem(ACTIVE_OPERATOR_KEY);return id?readEmployees().find(x=>x.id===id)||null:null;}
function hasPermission(permission){if(window.pamsDesktop){if(desktopUserRole==="admin")return true;return desktopUserPermissions.has(permission);}const user=currentOperator();if(!user)return true;if(user.status!=="فعال")return false;return Array.isArray(user.permissions)&&user.permissions.includes(permission);}
function requirePermission(permission,actionLabel="این عملیات"){if(hasPermission(permission))return true;const user=currentOperator();alert("دسترسی مجاز نیست. "+(user?"صلاحیت لازم برای "+actionLabel+" به حساب شما داده نشده است.":"کاربر فعال معتبر نیست."));logMaster("تلاش برای عملیات بدون صلاحیت",(user?.code||"unknown")+" / "+permission);return false;}
function refreshOperatorControl(){const select=$("activeOperator");if(!select)return;const active=localStorage.getItem(ACTIVE_OPERATOR_KEY)||"";const people=readEmployees();select.innerHTML='<option value="">مدیر سیستم (حالت آزمایشی)</option>'+people.map(x=>'<option value="'+escapeHTML(x.id)+'">'+escapeHTML(x.name)+' — '+escapeHTML(x.code)+(x.status==="فعال"?"":" (غیرفعال)")+'</option>').join("");select.value=people.some(x=>x.id===active)?active:"";if(active&&!select.value)localStorage.removeItem(ACTIVE_OPERATOR_KEY);}



async function renderNetwork(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;
 if(!window.pamsDesktop?.listDiscoveredPeers){root.className="panel module-placeholder";root.innerHTML="<h2>شبکه و دستگاه‌ها</h2><p>کشف شبکه فقط در نسخه دسکتاپ فعال است.</p>";return;}
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="20px";
 const canPair=hasPermission("sync.pair_device");
 root.innerHTML='<div class="panel-title"><div><h3>کشف دستگاه‌های PAMS در شبکه محلی</h3><p>این بخش فقط دستگاه‌های دارای PAMS را در شبکه محلی شناسایی می‌کند؛ دستگاه کشف‌شده هنوز تأییدشده یا قابل اعتماد نیست.</p></div><span class="tag warning">کشف محلی · بدون انتقال داده</span></div>'+
 '<section class="network-pairing"><h4>درخواست جفت‌سازی دستگاه</h4><p>برای شناسایی رمزنگاری‌شده دستگاه، درخواست عمومی این کمپیوتر را بسازید و از راه مطمئن به کمپیوتر مقابل منتقل کنید. کلید خصوصی از کمپیوتر خارج نمی‌شود.</p><button type="button" class="primary-btn" id="network-create-request" '+(canPair?"":"disabled")+'>ساخت درخواست این کمپیوتر</button><div id="network-local-fingerprint" class="muted"></div><textarea id="network-local-request" rows="5" readonly dir="ltr" placeholder="درخواست عمومی دستگاه اینجا نمایش می‌شود..."></textarea><button type="button" class="outline-btn" id="network-copy-request" disabled>کاپی درخواست</button>'+
 '<form id="network-import-form"><label>نام دستگاه مقابل<input id="network-peer-name" required maxlength="120" placeholder="مثلاً کمپیوتر گمرک کابل"></label><label>درخواست عمومی دستگاه مقابل (JSON)<textarea id="network-peer-request" required rows="5" dir="ltr" placeholder="درخواست JSON را اینجا درج کنید"></textarea></label><button type="submit" class="outline-btn" '+(canPair?"":"disabled")+'>ثبت دستگاه در حالت انتظار</button></form><small class="muted">ثبت درخواست به معنی تأیید نهایی نیست؛ دستگاه تا انجام دست‌دهی امن و بررسی اثرانگشت در حالت انتظار می‌ماند.</small></section>'+
 '<div class="network-toolbar"><div><b>دستگاه‌های نزدیک</b><small>کشف خودکار از طریق شبکه محلی (UDP)</small></div><button type="button" class="primary-btn" id="network-refresh">تازه‌سازی فهرست</button></div><div id="network-discovered" class="network-device-list"><div class="empty-cell">در حال جست‌وجوی دستگاه‌ها...</div></div>'+
 '<div class="network-divider"></div><div class="network-toolbar"><div><b>دستگاه‌های ثبت‌شده</b><small>دستگاه‌هایی که قبلاً در این نصب ثبت شده‌اند</small></div></div><div id="network-trusted" class="network-device-list"><div class="empty-cell">در حال بارگذاری...</div></div>'+
 '<div class="notice"><b>نکته امنیتی:</b> کشف شبکه به‌تنهایی هویت دستگاه را ثابت نمی‌کند. هیچ پیام، سند گمرکی یا اطلاعات کارمندان از طریق این مرحله ارسال نمی‌شود. برای اتصال واقعی، تأیید اثرانگشت دستگاه و کانال رمزگذاری‌شده لازم است.</div>';
 $("network-create-request").addEventListener("click",async()=>{try{const result=await window.pamsDesktop.createLocalPairingRequest();$("network-local-request").value=JSON.stringify(result.request,null,2);$("network-copy-request").disabled=false;$("network-local-fingerprint").textContent="شناسه: "+result.deviceId+" · اثرانگشت: "+result.fingerprint;}catch(e){alert("ساخت درخواست جفت‌سازی انجام نشد: "+String(e.message||e));}});
 $("network-copy-request").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("network-local-request").value);alert("درخواست کاپی شد.");}catch{const field=$("network-local-request");field.focus();field.select();alert("متن درخواست انتخاب شد؛ آن را کاپی کنید.");}});
 $("network-local-request").addEventListener("input",()=>{$("network-copy-request").disabled=!$("network-local-request").value;});
 $("network-import-form").addEventListener("submit",async e=>{e.preventDefault();try{const result=await window.pamsDesktop.importPeerPairingRequest({displayName:$("network-peer-name").value.trim(),requestJson:$("network-peer-request").value.trim()});alert("درخواست دستگاه ثبت شد و فعلاً در حالت انتظار است. اثرانگشت را از راه جداگانه بررسی کنید. تأیید و اتصال هنوز فعال نیست.");$("network-peer-request").value="";await refresh();}catch(error){alert("ثبت درخواست ناموفق بود: "+String(error.message||error));}});
 async function refresh(){
  const [peers,devices]=await Promise.all([window.pamsDesktop.listDiscoveredPeers(),window.pamsDesktop.listTrustedDevices()]);
  $("network-discovered").innerHTML=peers.map(p=>'<article class="network-device"><div><b>'+escapeHTML(p.deviceName)+'</b><small>نشانی شبکه: '+escapeHTML(p.address)+'</small><small>آخرین مشاهده: '+escapeHTML(new Date(p.lastSeenAt).toLocaleTimeString("fa-AF"))+'</small></div><span class="tag warning">تأییدنشده</span></article>').join("")||'<div class="empty-cell">در حال حاضر دستگاه دیگری از PAMS در شبکه محلی پیدا نشد.</div>';
  $("network-trusted").innerHTML=devices.map(d=>'<article class="network-device"><div><b>'+escapeHTML(d.displayName)+'</b><small>شناسه: '+escapeHTML(d.deviceId)+'</small><small dir="ltr">Fingerprint: '+escapeHTML(d.fingerprint)+'</small></div><span class="tag '+(d.status==="paired"?"success":d.status==="revoked"?"danger":"warning")+'">'+(d.status==="paired"?"جفت‌شده":d.status==="revoked"?"لغوشده":"در انتظار")+'</span></article>').join("")||'<div class="empty-cell">هنوز دستگاه مورد اعتمادی ثبت نشده است.</div>';
 }
 $("network-refresh").addEventListener("click",()=>refresh().catch(e=>alert("دریافت فهرست دستگاه‌ها ناموفق بود: "+String(e.message||e))));
 try{await refresh();}catch(e){$("network-discovered").textContent="دریافت دستگاه‌ها ناموفق بود: "+String(e.message||e);}
}

async function renderMessaging(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root)return;
 if(!window.pamsDesktop?.listConversations){root.className="panel module-placeholder";root.innerHTML="<h2>گفتگو با همکاران</h2><p>گفتگوها در نسخه دسکتاپ PAMS فعال است.</p>";return;}
 root.className="panel module-placeholder master-module";root.style.maxWidth="none";root.style.textAlign="right";root.style.padding="18px";
 const canPrivate=hasPermission("messaging.send_private"),canGroup=hasPermission("messaging.create_group")&&hasPermission("messaging.send_group"),canAttach=hasPermission("messaging.send_attachment"),canDownload=hasPermission("messaging.download_attachment");
 const statusKey="pams_messenger_presence_"+(desktopCurrentUserId||"local"),muteKey="pams_messenger_muted_"+(desktopCurrentUserId||"local");
 const statusOptions=[["available","آماده","green"],["busy","مشغول","red"],["meeting","در جلسه","yellow"],["out","بیرون از دفتر","steel"]];
 let savedStatus="available";try{savedStatus=localStorage.getItem(statusKey)||"available";}catch(e){}
 let muted=false;try{muted=localStorage.getItem(muteKey)==="true";}catch(e){}
 const statusLabel=()=>statusOptions.find(x=>x[0]===savedStatus)?.[1]||"آماده";
 root.innerHTML='<div class="messenger-topbar"><div class="messenger-brand"><span class="messenger-brand-icon">✉</span><div><h3>گفتگو با همکاران</h3><small>گفتگوها، همکاران آنلاین و اطلاعیه‌ها</small></div></div><div class="messenger-top-actions"><div class="messenger-status-menu" id="msg-status-menu"><button type="button" class="messenger-status-trigger" id="msg-status-trigger" aria-haspopup="true" aria-expanded="false"><i id="msg-presence-dot" class="presence-dot green"></i><span id="msg-presence-label">آماده</span><span class="messenger-status-chevron">▾</span></button><div class="messenger-status-options" id="msg-status-options" hidden><button type="button" class="messenger-status-option" data-presence="available"><i class="presence-dot green"></i>آماده</button><button type="button" class="messenger-status-option" data-presence="busy"><i class="presence-dot red"></i>مشغول</button><button type="button" class="messenger-status-option" data-presence="meeting"><i class="presence-dot yellow"></i>در جلسه</button><button type="button" class="messenger-status-option" data-presence="out"><i class="presence-dot steel"></i>بیرون از دفتر</button></div></div><button type="button" class="messenger-icon-btn '+(muted?"is-muted":"")+'" id="msg-mute" title="'+(muted?"فعال‌سازی صدا":"بی‌صدا کردن گفتگوها")+'" aria-label="بی‌صدا کردن گفتگوها">'+(muted?"🔕":"🔔")+'</button><button type="button" class="messenger-icon-btn messenger-exit" id="msg-exit" title="خروج از گفتگوها" aria-label="خروج از گفتگوها">↪</button></div></div>'+
 '<div class="messenger-tabs" role="tablist"><button type="button" class="messenger-tab active" data-msg-tab="chats">گفتگوها</button><button type="button" class="messenger-tab" data-msg-tab="online">آنلاین</button><button type="button" class="messenger-tab" data-msg-tab="announcements">اطلاعیه</button></div>'+
 '<div class="messenger-tab-panel active" data-msg-panel="chats"><div class="messenger-layout"><aside class="messenger-sidebar"><div class="messenger-new"><label>شروع گفت‌وگوی خصوصی<select id="msg-new-user"><option value="">انتخاب کارمند / مدیر</option></select></label><button type="button" class="primary-btn" id="msg-start-direct" '+(canPrivate?"":"disabled")+'>گفت‌وگوی جدید</button></div>'+
 (canGroup?'<div class="messenger-new"><label>نام گروه<input id="msg-group-title" maxlength="120" placeholder="نام گروه"></label><label>اعضای گروه<select id="msg-group-members" multiple size="4"></select></label><button type="button" class="outline-btn" id="msg-create-group">ایجاد گروه</button></div>':"")+
 '<div class="messenger-list-head"><b>گفتگوها</b><button type="button" class="text-btn" id="msg-refresh">تازه‌سازی</button></div><div id="msg-conversations" class="messenger-conversations">در حال بارگذاری...</div></aside>'+
 '<section class="messenger-chat"><div id="msg-chat-head" class="messenger-chat-head">یک گفتگو را انتخاب کنید</div><div id="msg-messages" class="messenger-messages"><div class="empty-cell">پیام‌ها در این قسمت نمایش داده می‌شوند.</div></div>'+
 '<form id="msg-send-form" class="messenger-compose" '+(canPrivate||hasPermission("messaging.send_group")?"":"hidden")+'><textarea id="msg-body" rows="2" maxlength="184320" placeholder="پیام خود را بنویسید..."></textarea><div class="messenger-compose-actions">'+(canAttach?'<label class="outline-btn msg-file-label">ضمیمه فایل<input id="msg-files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx,.xls,.xlsx" hidden></label>':"")+'<span id="msg-file-count" class="muted">بدون ضمیمه</span><button class="primary-btn" type="submit" id="msg-send" disabled>ارسال پیام</button></div></form></section></div></div>'+
 '<section class="messenger-tab-panel" data-msg-panel="online"><div class="messenger-section-heading"><h4>همکاران آنلاین</h4><span class="tag warning">وضعیت زنده هنوز همگام‌سازی نمی‌شود</span></div><div id="msg-online-list" class="messenger-people-list"><div class="empty-cell">در حال دریافت فهرست همکاران...</div></div><p class="notice">رنگ حالت حضور شما در همین کمپیوتر ذخیره می‌شود. نمایش آنلاین واقعی همکاران پس از فعال‌شدن ارتباط امن میان کمپیوترها تکمیل خواهد شد.</p></section>'+
 '<section class="messenger-tab-panel" data-msg-panel="announcements"><div class="messenger-section-heading"><h4>اطلاعیه‌ها</h4><span class="tag info">اطلاعیه‌های همکاران</span></div><div class="messenger-announcement-empty"><span>📢</span><b>اطلاعیه‌ای ثبت نشده است</b><p>اطلاعیه‌های رسمی مدیر و اداره در این قسمت نمایش داده خواهند شد.</p></div></section>';
 let users=[],conversations=[],currentId=null;
 const initialStatus=statusOptions.find(x=>x[0]===savedStatus)||statusOptions[0];$("msg-presence-dot").className="presence-dot "+initialStatus[2];$("msg-presence-label").textContent=initialStatus[1];
 $("msg-status-trigger").addEventListener("click",()=>{const options=$("msg-status-options"),open=options.hidden;options.hidden=!open;$("msg-status-trigger").setAttribute("aria-expanded",String(open));});
 $("msg-status-options").addEventListener("click",e=>{const option=e.target.closest("[data-presence]");if(!option)return;savedStatus=option.dataset.presence;try{localStorage.setItem(statusKey,savedStatus);}catch(err){}const selected=statusOptions.find(x=>x[0]===savedStatus)||statusOptions[0];$("msg-presence-dot").className="presence-dot "+selected[2];$("msg-presence-label").textContent=selected[1];$("msg-status-options").hidden=true;$("msg-status-trigger").setAttribute("aria-expanded","false");});
 root.addEventListener("click",e=>{const menu=$("msg-status-menu");if(menu&&!menu.contains(e.target)){$("msg-status-options").hidden=true;$("msg-status-trigger").setAttribute("aria-expanded","false");}});
 $("msg-mute").addEventListener("click",()=>{muted=!muted;try{localStorage.setItem(muteKey,String(muted));}catch(e){}$("msg-mute").textContent=muted?"🔕":"🔔";$("msg-mute").classList.toggle("is-muted",muted);$("msg-mute").title=muted?"فعال‌سازی صدا":"بی‌صدا کردن گفتگوها";});
 $("msg-exit").addEventListener("click",()=>showPage("dashboard"));
 root.querySelectorAll("[data-msg-tab]").forEach(tab=>tab.addEventListener("click",()=>{root.querySelectorAll("[data-msg-tab]").forEach(x=>x.classList.toggle("active",x===tab));root.querySelectorAll("[data-msg-panel]").forEach(x=>x.classList.toggle("active",x.dataset.msgPanel===tab.dataset.msgTab));}));
 async function loadUsers(){users=await window.pamsDesktop.listMessagingUsers();$("msg-new-user").innerHTML='<option value="">انتخاب کارمند / مدیر</option>'+users.map(u=>'<option value="'+escapeHTML(u.id)+'">'+escapeHTML(u.displayName)+' — '+escapeHTML(u.username)+'</option>').join("");const groupSelect=$("msg-group-members");if(groupSelect)groupSelect.innerHTML=users.map(u=>'<option value="'+escapeHTML(u.id)+'">'+escapeHTML(u.displayName)+'</option>').join("");$("msg-online-list").innerHTML=users.map(u=>'<article class="messenger-person"><span class="messenger-person-avatar">'+escapeHTML((u.displayName||"?").trim().slice(0,1))+'</span><div><b>'+escapeHTML(u.displayName)+'</b><small>'+escapeHTML(u.username||"")+'</small></div><span class="presence-unknown">وضعیت نامشخص</span></article>').join("")||'<div class="empty-cell">کارمندی ثبت نشده است.</div>';}
 async function loadConversations(){conversations=await window.pamsDesktop.listConversations();$("msg-conversations").innerHTML=conversations.map(c=>{const title=c.kind==="direct"?(c.peerName||"گفتگوی خصوصی"):(c.title||"گروه بدون نام");return '<button type="button" class="messenger-conversation '+(c.id===currentId?"active":"")+'" data-msg-open="'+escapeHTML(c.id)+'"><b>'+escapeHTML(title)+'</b><small>'+(c.kind==="group"?"گروهی":"خصوصی")+' · '+(c.lastMessageAt?escapeHTML(new Date(c.lastMessageAt).toLocaleString("fa-AF")):"بدون پیام")+'</small>'+(c.unreadCount?'<span class="tag info">'+c.unreadCount+' پیام جدید</span>':"")+'</button>';}).join("")||'<div class="empty-cell">هنوز گفتگویی ایجاد نشده است.</div>';}
 async function openChat(id){currentId=id;const c=conversations.find(x=>x.id===id);if(!c)return;$("msg-chat-head").textContent=(c.kind==="direct"?(c.peerName||"گفتگوی خصوصی"):(c.title||"گروه"))+" · "+(c.kind==="group"?"گروهی":"خصوصی");$("msg-messages").innerHTML='<div class="empty-cell">در حال دریافت پیام‌ها...</div>';const rows=await window.pamsDesktop.listMessages(id);$("msg-messages").innerHTML=rows.map(m=>'<article class="messenger-message '+(m.senderId===desktopCurrentUserId?"own":"")+'"><div class="messenger-message-meta"><b>'+escapeHTML(m.senderName)+'</b><small>'+escapeHTML(new Date(m.createdAt).toLocaleString("fa-AF"))+'</small></div>'+(m.body?'<div class="messenger-message-body">'+escapeHTML(m.body)+'</div>':"")+(m.attachments||[]).map(f=>'<div class="messenger-attachment"><span>'+escapeHTML(f.fileName)+' ('+Math.ceil(f.sizeBytes/1024)+' KB)</span>'+(canDownload?'<button type="button" class="text-btn" data-msg-download="'+escapeHTML(f.id)+'">دریافت</button>':"")+'</div>').join("")+'</article>').join("")||'<div class="empty-cell">هنوز پیامی ارسال نشده است.</div>';$("msg-messages").scrollTop=$("msg-messages").scrollHeight;await window.pamsDesktop.markConversationRead(id);await loadConversations();$("msg-send").disabled=!(canPrivate||hasPermission("messaging.send_group"));}
 $("msg-start-direct").addEventListener("click",async()=>{const target=$("msg-new-user").value;if(!target)return alert("یک کاربر را انتخاب کنید.");try{const c=await window.pamsDesktop.createDirectConversation(target);await loadConversations();await openChat(c.id);}catch(e){alert("ایجاد گفتگو انجام نشد: "+String(e.message||e));}});
 const groupButton=$("msg-create-group");if(groupButton)groupButton.addEventListener("click",async()=>{const title=$("msg-group-title").value.trim(),memberIds=Array.from($("msg-group-members").selectedOptions).map(x=>x.value);try{const c=await window.pamsDesktop.createGroupConversation({title,memberIds,kind:"group"});await loadConversations();await openChat(c.id);}catch(e){alert("ایجاد گروه انجام نشد: "+String(e.message||e));}});
 $("msg-refresh").addEventListener("click",async()=>{try{await loadConversations();if(currentId&&conversations.some(x=>x.id===currentId))await openChat(currentId);}catch(e){alert("تازه‌سازی پیام‌ها انجام نشد.");}});
 $("msg-conversations").addEventListener("click",e=>{const b=e.target.closest("[data-msg-open]");if(b)openChat(b.dataset.msgOpen).catch(err=>alert("بازکردن گفتگو ناموفق بود: "+String(err.message||err)));});
 const fileInput=$("msg-files");if(fileInput)fileInput.addEventListener("change",()=>{$("msg-file-count").textContent=fileInput.files.length?fileInput.files.length+" فایل انتخاب شد":"بدون ضمیمه";});
 $("msg-send-form").addEventListener("submit",async e=>{e.preventDefault();if(!currentId)return alert("ابتدا یک گفتگو را انتخاب کنید.");const body=$("msg-body").value.trim(),files=Array.from(fileInput?.files||[]);if(!body&&!files.length)return;try{const attachments=[];for(const file of files){if(file.size>5*1024*1024)throw new Error("حداکثر حجم هر فایل ۵ مگابایت است.");const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);});attachments.push({fileName:file.name,mimeType:file.type||"application/octet-stream",dataBase64:dataUrl.split(",")[1]||""});}await window.pamsDesktop.sendMessage({conversationId:currentId,body,attachments});$("msg-body").value="";if(fileInput)fileInput.value="";if($("msg-file-count"))$("msg-file-count").textContent="بدون ضمیمه";await loadConversations();await openChat(currentId);}catch(error){alert("ارسال پیام انجام نشد: "+String(error.message||error));}});
 $("msg-messages").addEventListener("click",async e=>{const b=e.target.closest("[data-msg-download]");if(!b)return;try{const f=await window.pamsDesktop.downloadMessageAttachment(b.dataset.msgDownload);const bytes=Uint8Array.from(atob(f.dataBase64),c=>c.charCodeAt(0));const blob=new Blob([bytes],{type:f.mimeType}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=f.fileName;a.click();URL.revokeObjectURL(url);}catch(error){alert("دریافت ضمیمه انجام نشد: "+String(error.message||error));}});
 try{await loadUsers();await loadConversations();}catch(error){$("msg-conversations").textContent="بارگذاری پیام‌رسان ناموفق بود: "+String(error.message||error);}
}

async function renderEmployeeOffenderReport(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root||!window.pamsDesktop?.listEmployeeOffenderRecords)return;
 let entries=[];try{entries=await window.pamsDesktop.listEmployeeOffenderRecords();}catch(error){root.insertAdjacentHTML("beforeend",'<div class="notice">گزارش کارمندان متخلف بارگذاری نشد: '+escapeHTML(error.message||"خطا")+'</div>');return;}
 const totalCount=entries.length,totalAmount=entries.reduce((n,entry)=>n+(Number(entry.amountAfn)||0),0);
 const section=document.createElement("section");section.className="panel master-module";section.style.cssText="margin-top:22px;padding:22px;text-align:right";
 section.innerHTML='<div class="panel-title"><div><h3>کارمندان متخلف — گزارش از دیتابیس سنجش‌ها</h3><p>هر قلم تخلف فقط یک ردیف دارد؛ مشخصات تمام کارمندان دخیل در همان قلم در یک خانه نمایش داده می‌شود.</p></div><span class="tag success">SQLite</span></div>'+
 '<div class="stats-grid"><div class="stat-card"><span>مجموع موارد تخلف</span><b>'+totalCount.toLocaleString("fa-AF")+'</b></div><div class="stat-card"><span>مجموع مبلغ تخلف (افغانی)</span><b>'+totalAmount.toLocaleString("fa-AF")+'</b></div></div>'+
 '<div class="form-grid"><label>جستجوی کارمند<input id="offender-employee-search" placeholder="نام، نام پدر یا شماره پرسونل"></label></div>'+
 '<div class="table-scroll"><table><thead><tr><th>کارمندان دخیل در این قلم (نام و مشخصات)</th><th>نمبر ثبت اظهارنامه</th><th>تاریخ</th><th>نوع تخلف</th><th>مبلغ (AFN)</th></tr></thead><tbody id="offender-employee-details"></tbody></table></div>'+
 '<div class="notice">اگر در یک قلم دو یا چند کارمند دخیل باشند، همه نام‌ها، نام پدر و شماره پرسونلی آنان در همان ردیف درج می‌شود؛ آن قلم در تعداد تخلفات و مجموع مبلغ فقط یک‌بار محاسبه می‌گردد.</div>';
 root.appendChild(section);
 const details=section.querySelector("#offender-employee-details"),search=section.querySelector("#offender-employee-search");
 function draw(q=""){
  const term=normalizeSearchText(q);
  const visible=entries.filter(entry=>normalizeSearchText((entry.offenderEmployees||[]).map(person=>[person.name,person.fatherName,person.personnelNo].join(" ")).join(" ")).includes(term));
  details.innerHTML=visible.map(entry=>{
   const people=(entry.offenderEmployees||[]).map(person=>[person.name||"—","نام پدر: "+(person.fatherName||"—"),"شماره پرسونل: "+(person.personnelNo||"—")].join("، ")).join("؛ ");
   return '<tr><td>'+escapeHTML(people||"—")+'</td><td>'+escapeHTML(entry.declarationNo||"—")+'</td><td>'+escapeHTML(entry.date||"—")+'</td><td>'+escapeHTML(entry.violationType||entry.itemName||"—")+'</td><td>'+Number(entry.amountAfn||0).toLocaleString("fa-AF")+'</td></tr>';
  }).join("")||'<tr><td colspan="5" class="empty-cell">هیچ کارمند متخلفی در سنجش‌های قابل دسترس ثبت نشده است.</td></tr>';
 }
 search.addEventListener("input",e=>draw(e.target.value));draw();
}
async function renderCompanyOffenderReport(){
 const root=$("modulePage").querySelector(".module-placeholder");if(!root||!window.pamsDesktop?.listCompanyOffenderRecords)return;
 let entries=[];try{entries=await window.pamsDesktop.listCompanyOffenderRecords();}catch(error){root.insertAdjacentHTML("beforeend",'<div class="notice">گزارش شرکت‌های متخلف بارگذاری نشد: '+escapeHTML(error.message||"خطا")+'</div>');return;}
 const totalCount=entries.length,totalAmount=entries.reduce((sum,entry)=>sum+(Number(entry.amountAfn)||0),0);
 const section=document.createElement("section");section.className="panel master-module";section.style.cssText="margin-top:22px;padding:22px;text-align:right";
 section.innerHTML='<div class="panel-title"><div><h3>شرکت‌های متخلف — گزارش مستقیم از دیتابیس سنجش‌ها</h3><p>هر ردیف یک مورد تخلف ثبت‌شده برای شرکت را نشان می‌دهد.</p></div><span class="tag success">SQLite</span></div>'+
 '<div class="stats-grid"><div class="stat-card"><span>مجموع تعداد تخلفات</span><b>'+totalCount.toLocaleString("fa-AF")+'</b></div><div class="stat-card"><span>مجموع مبلغ تخلف (افغانی)</span><b>'+totalAmount.toLocaleString("fa-AF")+'</b></div></div>'+
 '<div class="form-grid"><label>جستجوی شرکت یا اظهارنامه<input id="offender-company-search" placeholder="نام شرکت، TIN یا نمبر ثبت اظهارنامه"></label></div>'+
 '<div class="table-scroll"><table><thead><tr><th>شماره</th><th>اسم شرکت</th><th>شماره تشخیصیه (TIN)</th><th>نمبر ثبت اظهارنامه</th><th>تاریخ ثبت اظهارنامه</th><th>مبلغ تخلف (AFN)</th></tr></thead><tbody id="offender-company-details"></tbody></table></div>'+
 '<div class="notice">اطلاعات از سنجش‌های ذخیره‌شده در SQLite گرفته می‌شود. تاریخ فقط از تاریخ ثبت اظهارنامه خوانده می‌شود؛ اگر در سنجش ثبت نشده باشد، خالی نمایش داده می‌شود. مبلغ از مبلغ تخلف افغانی هر قلم گرفته می‌شود.</div>';
 root.appendChild(section);
 const details=section.querySelector("#offender-company-details"),search=section.querySelector("#offender-company-search");
 function draw(q=""){
  const term=normalizeSearchText(q);
  const visible=entries.filter(r=>normalizeSearchText([r.companyName,r.tin,r.declarationNo].join(" ")).includes(term));
  details.innerHTML=visible.map((r,index)=>'<tr><td>'+ (index+1).toLocaleString("fa-AF")+'</td><td>'+escapeHTML(r.companyName||"—")+'</td><td>'+escapeHTML(r.tin||"—")+'</td><td>'+escapeHTML(r.declarationNo||"—")+'</td><td>'+escapeHTML(r.declarationRegistrationDate||"—")+'</td><td>'+Number(r.amountAfn||0).toLocaleString("fa-AF")+'</td></tr>').join("")||'<tr><td colspan="6" class="empty-cell">هیچ شرکت متخلفی در سنجش‌های قابل دسترس ثبت نشده است.</td></tr>';
 }
 search.addEventListener("input",e=>draw(e.target.value));draw();
}

function showPage(key){
 if(key==="users"&&window.pamsDesktop&&desktopUserRole!=="admin"){alert("مدیریت حساب‌ها فقط برای مدیر سیستم مجاز است.");return;}
 const needed=PAGE_PERMISSION[key];if(needed&&!requirePermission(needed,"مشاهده این بخش"))return;
 document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===key));
 document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
 if(key==="dashboard"){$("dashboardPage").classList.add("active");$("pageTitle").textContent="داشبورد مدیریتی";refreshUnreportedRevenueDashboard();refreshDashboardOverview();}
 else if(key==="assessment"){$("assessmentPage").classList.add("active");$("pageTitle").textContent="سنجش و ارزیابی چندقلمی";}
 else{$("modulePage").classList.add("active");const data=modules[key]||["ماژول",""]; $("moduleTitle").textContent=data[0];$("moduleDescription").textContent=data[1];$("pageTitle").textContent=data[0];if(key==="settings")renderSettings();else if(key==="audit")renderAuditModule();else if(key==="violations")renderViolations();else if(key==="payments")renderPayments();else if(key==="employees")renderEmployees();else if(key==="users")renderUsers();else if(key==="messaging")renderMessaging();else if(key==="network")renderNetwork();else if(key==="reports")renderReports();else if(key==="companies"||key==="declarations")renderMasterModule(key);else renderGenericModule(key);}
 $("sidebar").classList.remove("open");window.scrollTo({top:0,behavior:"smooth"});
}
applyThemeSettings(readThemeSettings());
$("themeQuickToggle").addEventListener("click",()=>applyThemeSettings({...readThemeSettings(),mode:readThemeSettings().mode==="dark"?"light":"dark"}));
$("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
if($("activeOperator")){refreshOperatorControl();$("activeOperator").addEventListener("change",e=>{if(e.target.value){const person=readEmployees().find(x=>x.id===e.target.value);if(!person||person.status!=="فعال"){alert("این کارمند فعال نیست.");e.target.value="";return;}localStorage.setItem(ACTIVE_OPERATOR_KEY,e.target.value);}else localStorage.removeItem(ACTIVE_OPERATOR_KEY);showPage("dashboard");});}
$("langToggle").addEventListener("click",()=>{const en=document.documentElement.lang!=="en";document.documentElement.lang=en?"en":"fa";document.documentElement.dir=en?"ltr":"rtl";$("langToggle").textContent=en?"دری":"English";alert(en?"The interface shell is ready for English localization.":"رابط دری فعال است.");});
$("exportCsv").addEventListener("click",()=>{
 const header=["شماره پرونده","نمبر ثبت اظهارنامه","شرکت","تاریخ","وضعیت","مبلغ تثبیت‌شده"];
 const lines=[header,...dashboardData.assessments.map(r=>[r.caseNo||"",r.declarationNo||"",r.companyName||"",dashboardFormatDate(r.savedAt||r.savedAtText), "ثبت‌شده",r.difference||""])].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\n");
 const blob=new Blob(["\ufeff"+lines],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="PAMS-demo-records.csv";a.click();URL.revokeObjectURL(url);
});
function drawTrend(){
 const canvas=$("trendChart");if(!canvas)return;const ctx=canvas.getContext("2d");const w=canvas.clientWidth,h=canvas.clientHeight,dpr=window.devicePixelRatio||1;canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
 const vals=[28,42,35,58,49,73],labels=["سرطان","میزان","عقرب","قوس","جدی","دلو"],pad={l:14,r:14,t:15,b:28},cw=w-pad.l-pad.r,ch=h-pad.t-pad.b;
 ctx.font="10px Vazirmatn";ctx.textAlign="center";ctx.strokeStyle="#edf1f5";ctx.fillStyle="#8492a2";
 for(let i=0;i<4;i++){const y=pad.t+ch*i/3;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillText(String(80-i*20),pad.l-3,y-4);}
 const pts=vals.map((v,i)=>({x:pad.l+i*cw/(vals.length-1),y:pad.t+ch-(v/80)*ch}));
 const grad=ctx.createLinearGradient(0,pad.t,0,h-pad.b);grad.addColorStop(0,"rgba(57,120,199,.22)");grad.addColorStop(1,"rgba(57,120,199,0)");
 ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineTo(pts.at(-1).x,h-pad.b);ctx.lineTo(pts[0].x,h-pad.b);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
 ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle="#3978c7";ctx.lineWidth=2.5;ctx.stroke();
 pts.forEach((p,i)=>{ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#3978c7";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#8492a2";ctx.fillText(labels[i],p.x,h-7);});
}
window.addEventListener("resize",()=>{dashboardRenderTrend();});setTimeout(()=>{dashboardRenderTrend();refreshDashboardOverview();},80);
const DRAFT_KEY="pams_assessment_draft_v1";
const ARCHIVE_KEY="pams_assessment_archive_v1";
let draftItems=[];let currentItem=1;let editingIndex=-1;
let assessmentAttachments=[];let assessmentAttachmentNote="";
const assessmentFeeFieldIds=["assessmentVehicleCount","assessmentScaleFee","assessmentWireSealFee","assessmentSoilType","assessmentSoilFee","assessmentElectronicFormFee","assessmentElectronicAttachmentFee","assessmentElectronicIncludeForm","assessmentElectronicIncludeAttachment","assessmentT1StartDate","assessmentT1EndDate","assessmentExemptDays","assessmentLandBaseAfn","assessmentLandDailyRate","assessmentT1Count","assessmentT1ServiceFee","assessmentEducationAidFee","assessmentTirePairCount","assessmentTirePairFee","assessmentViolationType","assessmentProcessedTariffCode","assessmentProcessedTc","assessmentProcessedPercentage","assessmentProcessedPrice","assessmentReviewedTariffCode","assessmentReviewedTc","assessmentReviewedPercentage","assessmentReviewedPrice"];
function normalizeAssessmentDigits(value){return String(value??"").replace(/[۰-۹]/g,ch=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(ch))).replace(/[٠-٩]/g,ch=>String("٠١٢٣٤٥٦٧٨٩".indexOf(ch))).replace(/٫/g,".");}
function assessmentNumber(id){const raw=normalizeAssessmentDigits($(id)?.value??"").trim();if(raw==="")return 0;const value=Number(raw);if(!Number.isFinite(value)||value<0)throw new Error("مقدار عددی نامعتبر در "+id);return value;}
function collectAssessmentFeeData(){
 const raw={
  vehicleCount:assessmentNumber("assessmentVehicleCount"),
  scaleFeeAfn:assessmentNumber("assessmentScaleFee"),
  wireSealFeeAfn:assessmentNumber("assessmentWireSealFee"),
  soilType:$("assessmentSoilType").value,
  soilFeeAfn:assessmentNumber("assessmentSoilFee"),
  formFeeAfn:assessmentNumber("assessmentElectronicFormFee"),
  attachmentFeeAfn:assessmentNumber("assessmentElectronicAttachmentFee"),
  electronicSelection:$("assessmentElectronicIncludeForm").checked?($("assessmentElectronicIncludeAttachment").checked?"both":"form"):($("assessmentElectronicIncludeAttachment").checked?"attachment":"none"),
  t1StartDate:normalizeAssessmentDigits($("assessmentT1StartDate").value).replace(/-/g,"/"),
  t1EndDate:normalizeAssessmentDigits($("assessmentT1EndDate").value).replace(/-/g,"/"),
  exemptDays:assessmentNumber("assessmentExemptDays"),
  landBaseAfn:assessmentNumber("assessmentLandBaseAfn"),
  landDailyRatePercent:assessmentNumber("assessmentLandDailyRate"),
  t1Count:assessmentNumber("assessmentT1Count"),
  t1ServiceFeeAfn:assessmentNumber("assessmentT1ServiceFee"),
  educationAidFeeAfn:assessmentNumber("assessmentEducationAidFee"),
  tirePairCount:assessmentNumber("assessmentTirePairCount"),
  tirePairFeeAfn:assessmentNumber("assessmentTirePairFee"),
  violationType:$("assessmentViolationType").value,
  processedTariffCode:$("assessmentProcessedTariffCode").value,
  processedTc:$("assessmentProcessedTc").value,
  processedPercentage:$("assessmentProcessedPercentage").value===""?"":assessmentNumber("assessmentProcessedPercentage"),
  processedPrice:$("assessmentProcessedPrice").value===""?"":assessmentNumber("assessmentProcessedPrice"),
  reviewedTariffCode:$("assessmentReviewedTariffCode").value,
  reviewedTc:$("assessmentReviewedTc").value,
  reviewedPercentage:$("assessmentReviewedPercentage").value===""?"":assessmentNumber("assessmentReviewedPercentage"),
  reviewedPrice:$("assessmentReviewedPrice").value===""?"":assessmentNumber("assessmentReviewedPrice")
 };
 const rules=window.PAMSExcelAssessmentRules;
 if(!rules||typeof rules.calculateAssessmentFeeData!=="function")throw new Error("موتور محاسبات فیس بارگذاری نشده است.");
 return rules.calculateAssessmentFeeData(raw);
}
function renderHscTscComparison(){
 const type=$("assessmentViolationType")?.value||"none";const fields=$("assessmentHscTscFields");if(!fields)return;fields.hidden=type!=="hsc"&&type!=="tsc";
 const preview=$("assessmentHscTscPreview");if(!preview)return;if(fields.hidden){preview.textContent="این بخش برای نوع تخلف انتخاب‌شده لازم نیست.";return;}
 try{const rules=window.PAMSExcelAssessmentRules;if(!rules||typeof rules.calculateHscTscComparison!=="function")throw new Error("موتور مقایسه HSC/TSC بارگذاری نشده است.");const data=rules.calculateHscTscComparison({violationType:type,processedTariffCode:$("assessmentProcessedTariffCode").value,processedTc:$("assessmentProcessedTc").value,processedPercentage:$("assessmentProcessedPercentage").value,processedPrice:$("assessmentProcessedPrice").value,reviewedTariffCode:$("assessmentReviewedTariffCode").value,reviewedTc:$("assessmentReviewedTc").value,reviewedPercentage:$("assessmentReviewedPercentage").value,reviewedPrice:$("assessmentReviewedPrice").value});if(!data.applicable){preview.textContent="مقایسه فعال نیست.";return;}const d=data.differences;preview.textContent="اختلاف فیصدی (بررسی‌شده منهای ثبت‌شده): "+d.percentage.toLocaleString()+" | اختلاف قیمت: "+d.price.toLocaleString()+" | کود تعرفه: "+(d.tariffCodeMatch?"مطابق":"متفاوت")+" | TC: "+(d.tcMatch?"مطابق":"متفاوت");preview.dataset.valid="true";}
 catch(error){preview.textContent="برای تکمیل مقایسه، تمام خانه‌های دو طرف را پر کنید: "+error.message;preview.dataset.valid="false";}
}
function renderAssessmentFeePreview(){
 const root=$("assessmentFeePreview");if(!root)return;
 try{const data=collectAssessmentFeeData();const c=data.calculations;root.textContent="حق‌الوزن: "+(c.scale.totalAmountAfn).toLocaleString()+" | سیم سرغچ: "+c.wireSeal.totalAmountAfn.toLocaleString()+" | خاکپولی: "+c.soil.totalAmountAfn.toLocaleString()+" | فیس خدمات T1: "+c.t1Service.totalAmountAfn.toLocaleString()+" | کمک تعلیمی: "+c.educationAid.totalAmountAfn.toLocaleString()+" | تایر/اکسل: "+c.tirePairs.totalAmountAfn.toLocaleString()+" | فیس الکترونیک: "+(c.electronic.totalAmountPul/100).toLocaleString()+" | روزهای سپری‌شده: "+(data.t1CalendarDays??"—")+" | معاف: "+data.exemptDays+" | قابل محاسبه: "+(data.chargeableDays??"—")+" | رسم‌الارضیه: "+((c.land?.amountAfn)||0).toLocaleString()+" | مجموع: "+c.totalAmountAfn.toLocaleString()+" افغانی";root.dataset.valid="true";}
 catch(error){root.textContent="محاسبه تکمیل نشده: "+error.message;root.dataset.valid="false";renderHscTscComparison();}
}
function restoreAssessmentFeeData(saved){
 if(!saved)return;
 for(const id of assessmentFeeFieldIds){const el=$(id);if(!el||saved[id]===undefined)continue;if(el.type==="checkbox")el.checked=Boolean(saved[id]);else el.value=saved[id];}
 renderAssessmentFeePreview();renderHscTscComparison();
}
function readAssessmentFeeFields(){
 const out={};for(const id of assessmentFeeFieldIds){const el=$(id);if(el)out[id]=el.type==="checkbox"?el.checked:el.value;}return out;
}
function resetAssessmentFeeFields(){
 for(const id of assessmentFeeFieldIds){const el=$(id);if(!el)continue;if(el.type==="checkbox")el.checked=false;else if(id==="assessmentVehicleCount")el.value="1";else if(id==="assessmentSoilType"||id==="assessmentViolationType")el.value="none";else if(id==="assessmentT1StartDate"||id==="assessmentT1EndDate"||id.endsWith("TariffCode")||id.endsWith("Tc")||id.endsWith("Percentage")||id.endsWith("Price"))el.value="";else el.value="0";}
 renderAssessmentFeePreview();renderHscTscComparison();
}

const offenderEmployeeFields=[["name","اسم و تخلص","نام و تخلص کارمند"],["fatherName","ولد","نام پدر"],["personnelNo","نمبر سوانح","شماره سوانح / پرسونل"],["management","مدیریت مربوطه","نام مدیریت"],["department","بخش در مدیریت مربوطه","نام آمریت / بخش"]];
function renderOffenderEmployeeFields(saved=[]){const count=Math.max(1,Math.min(20,Number($("offenderEmployeeCount")?.value)||1));const list=Array.isArray(saved)?saved:(saved&&typeof saved==="object"?[saved]:[]);$("offenderEmployeeCount").value=String(count);$("offenderEmployeesContainer").innerHTML=Array.from({length:count},(_,i)=>{const person=list[i]||{};return '<section class="offender-employee-card"><h4>کارمند متخلف شماره '+(i+1)+'</h4><div class="form-grid">'+offenderEmployeeFields.map(([key,label,placeholder])=>'<label>'+label+'<input data-offender-field="'+key+'" maxlength="200" required placeholder="'+placeholder+'" value="'+escapeHTML(person[key]||"")+'"></label>').join("")+'</div></section>';}).join("");$("offenderEmployeesContainer").querySelectorAll("input").forEach(input=>input.addEventListener("input",()=>{renderItemOffenderSelection(selectedItemOffenderIndexes());persistDraft();}));renderItemOffenderSelection();}
function selectedItemOffenderIndexes(){const root=$("itemOffenderSelection");return root?Array.from(root.querySelectorAll("input[data-item-offender-index]:checked")).map(input=>Number(input.dataset.itemOffenderIndex)):[];}
function renderItemOffenderSelection(selectedIndexes=null){const root=$("itemOffenderSelection");if(!root)return;const people=collectOffenderEmployees();const selected=Array.isArray(selectedIndexes)?selectedIndexes:people.map((_,i)=>i);root.innerHTML=people.map((person,index)=>'<label class="item-offender-choice"><input type="checkbox" data-item-offender-index="'+index+'" '+(selected.includes(index)?"checked":"")+'><span>کارمند '+(index+1)+' — '+escapeHTML(person.name||"نام ثبت نشده")+' · '+escapeHTML(person.personnelNo||"بدون نمبر سوانح")+'</span></label>').join("")||'<p class="muted">ابتدا مشخصات کارمند متخلف را ثبت کنید.</p>';root.querySelectorAll("input").forEach(input=>input.addEventListener("change",persistDraft));}
function collectOffenderEmployees(){return Array.from($("offenderEmployeesContainer").querySelectorAll(".offender-employee-card")).map(card=>{const person={};card.querySelectorAll("input[data-offender-field]").forEach(input=>person[input.dataset.offenderField]=input.value.trim());return person;});}
function escapeHTML(value){
 return String(value??"").replace(/[&<>"']/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];});
}
function persistDraft(){
 try{localStorage.setItem(DRAFT_KEY,JSON.stringify({caseNo:$("caseNo").value,declarationNo:$("declarationNo").value,companyName:$("companyName").value,tin:$("assessmentTin").value,declarationRegisteredAt:$("declarationRegisteredAt").value,t1RegisteredAt:$("t1RegisteredAt").value,exitDate:$("assessmentExitDate").value,offenderEmployees:collectOffenderEmployees(),offenderEmployeeCount:$("offenderEmployeeCount").value,itemCount:$("itemCount").value,assessmentMode:$("assessmentMode").value,items:draftItems,attachments:assessmentAttachments,attachmentNote:$("assessmentAttachmentNote")?.value||assessmentAttachmentNote,assessmentFeeFields:readAssessmentFeeFields(),currentItemOffenderIndexes:selectedItemOffenderIndexes()}));}
 catch(err){console.warn("PAMS local draft save failed",err);}
}
function restoreDraft(){
 try{
  const saved=JSON.parse(localStorage.getItem(DRAFT_KEY)||"null");
  if(!saved||!Array.isArray(saved.items))return;
  $("caseNo").value=saved.caseNo||"";$("declarationNo").value=saved.declarationNo||"";
  $("companyName").value=saved.companyName||"";$("assessmentTin").value=saved.tin||"";$("declarationRegisteredAt").value=saved.declarationRegisteredAt||"";$("t1RegisteredAt").value=saved.t1RegisteredAt||saved.assessmentFeeFields?.assessmentT1StartDate||"";$("assessmentExitDate").value=saved.exitDate||saved.assessmentFeeFields?.assessmentT1EndDate||"";const savedOffenders=saved.offenderEmployees||(saved.offenderEmployee?[saved.offenderEmployee]:[]);$("offenderEmployeeCount").value=String(Math.max(1,Math.min(20,Number(saved.offenderEmployeeCount)||savedOffenders.length||1)));renderOffenderEmployeeFields(savedOffenders);$("assessmentMode").value=saved.assessmentMode||((Number(saved.itemCount)||1)>1?"multiple":"single");$("itemCount").value=String(Math.max(1,Math.min(200,Number(saved.itemCount)||1)));
  draftItems=saved.items;assessmentAttachments=Array.isArray(saved.attachments)?saved.attachments:[];assessmentAttachmentNote=saved.attachmentNote||"";if($("assessmentAttachmentNote"))$("assessmentAttachmentNote").value=assessmentAttachmentNote;restoreAssessmentFeeData(saved.assessmentFeeFields);currentItem=draftItems.length+1;renderItemOffenderSelection(Array.isArray(saved.currentItemOffenderIndexes)?saved.currentItemOffenderIndexes:null);
  $("itemProgress").textContent="قلم شماره "+currentItem+" از "+($("assessmentMode").value==="single"?1:Math.max(1,Number($("itemCount").value)||1));
 }catch(err){console.warn("PAMS local draft restore failed",err);}
}
function requiredItemValues(){return ["itemName","itemGoodsDescription","tariffCode","quantity","declaredValue","assessedValue"].every(id=>$(id).value.trim()!=="");}
function renderItems(){
 $("itemsBody").innerHTML=draftItems.length?draftItems.map((it,i)=>`<tr><td>${escapeHTML(it.name)}</td><td>${escapeHTML(it.tariff)}</td><td>${escapeHTML(it.quantity)}</td><td>${Number(it.declared).toLocaleString()}</td><td>${Number(it.assessed).toLocaleString()}</td><td>${(Number(it.assessed)-Number(it.declared)).toLocaleString()}</td><td><button class="text-btn" data-edit="${i}">ویرایش</button><button class="text-btn" data-remove="${i}">حذف از پیش‌نویس</button></td></tr>`).join(""):'<tr><td colspan="7" class="empty-cell">هنوز قلمی ذخیره نشده است.</td></tr>';
 $("temporaryCount").textContent=draftItems.length+" قلم ذخیره موقت";
 $("finishAssessment").disabled=draftItems.length===0;
 document.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>{if(!requirePermission("assessment.edit","ویرایش قلم سنجش"))return;const i=Number(b.dataset.edit),it=draftItems[i];if(!it)return;editingIndex=i;renderItemOffenderSelection(Array.isArray(it.offenderIndexes)?it.offenderIndexes:collectOffenderEmployees().map((_,index)=>index));$("itemName").value=it.name;$("itemGoodsDescription").value=it.goodsDescription||it.name||"";$("tariffCode").value=it.tariff;$("quantity").value=it.quantity;$("declaredValue").value=it.declared;$("assessedValue").value=it.assessed;$("approvedCoefficient").value=it.coefficient||"";$("itemNote").value=it.note||"";$("itemViolationType").value=it.violationType||"";$("itemWriteOffUsd").value=it.writeOffUsd||"";$("itemWriteOffAfn").value=it.writeOffAfn||"";$("itemPaymentConfirmation").value=it.paymentConfirmation||"";$("itemUnpaidAmounts").value=it.unpaidAmounts||"";$("itemRemarks").value=it.remarks||"";$("saveItem").textContent="ثبت تغییرات قلم";$("itemProgress").textContent="ویرایش قلم شماره "+(i+1);document.querySelector(".item-entry").scrollIntoView({behavior:"smooth",block:"start"});}));
 document.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{if(!requirePermission("assessment.edit","حذف قلم از پیش‌نویس"))return;const i=Number(b.dataset.remove);if(editingIndex===i)clearItem();draftItems.splice(i,1);if(editingIndex>i)editingIndex--;renderItems();persistDraft();}));
}
function clearItem(){renderItemOffenderSelection();["itemName","itemGoodsDescription","tariffCode","quantity","declaredValue","assessedValue","approvedCoefficient","itemNote","itemViolationType","itemWriteOffUsd","itemWriteOffAfn","itemPaymentConfirmation","itemUnpaidAmounts","itemRemarks"].forEach(id=>$(id).value="");editingIndex=-1;$("saveItem").textContent="ذخیره موقت قلم و ادامه ←";}
$("resetItem").addEventListener("click",clearItem);
$("saveItem").addEventListener("click",()=>{
 if(!requirePermission(editingIndex>=0?"assessment.edit":"assessment.temporary","ذخیره یا ویرایش قلم سنجش"))return;
 const total=selectedAssessmentTotal();
 if(!requiredItemValues()){alert("لطفاً شرح قلم، شرح کامل اجناس، کود تعرفه، مقدار و ارزش‌های اظهارشده و بررسی‌شده را تکمیل کنید.");return;}
 if(editingIndex<0&&draftItems.length>=total){alert("تعداد تعیین‌شده تکمیل شده است. برای تغییر تعداد، ابتدا تعداد اقلام را اصلاح کنید.");return;}
 const offenderIndexes=selectedItemOffenderIndexes();if(!offenderIndexes.length){alert("حداقل یک کارمند متخلف را برای این قلم انتخاب کنید.");return;}const item={name:$("itemName").value.trim(),goodsDescription:$("itemGoodsDescription").value.trim(),tariff:$("tariffCode").value.trim(),quantity:$("quantity").value,declared:$("declaredValue").value,assessed:$("assessedValue").value,coefficient:$("approvedCoefficient").value,note:$("itemNote").value,violationType:$("itemViolationType").value.trim(),writeOffUsd:$("itemWriteOffUsd").value,writeOffAfn:$("itemWriteOffAfn").value,paymentConfirmation:$("itemPaymentConfirmation").value.trim(),unpaidAmounts:$("itemUnpaidAmounts").value.trim(),remarks:$("itemRemarks").value.trim(),offenderIndexes};
 if(editingIndex>=0){draftItems[editingIndex]=item;}else{draftItems.push(item);}
 renderItems();persistDraft();clearItem();currentItem=draftItems.length+1;persistDraft();$("itemProgress").textContent="قلم شماره "+currentItem+" از "+total;
 if(draftItems.length===total){$("itemProgress").textContent="همه "+total+" قلم ثبت موقت شد؛ سنجش را مرور کنید.";}
});
function selectedAssessmentTotal(){return $("assessmentMode").value==="single"?1:Math.max(1,Math.min(200,Number($("itemCount").value)||1));}
function updateAssessmentMode(){
 const multiple=$("assessmentMode").value==="multiple";
 $("itemCountLabel").hidden=!multiple;
 $("itemCount").disabled=!multiple;
 if(!multiple&&draftItems.length>1){alert("برای تبدیل به سنجش تک‌قلمی، ابتدا اقلام اضافی را حذف کنید.");$("assessmentMode").value="multiple";return updateAssessmentMode();}
 const total=selectedAssessmentTotal();
 $("assessmentModeHint").textContent=multiple?"تعداد اقلام را از فهرست رنگی انتخاب کنید؛ هر قلم جداگانه ثبت می‌شود.":"در این حالت فقط یک قلم ثبت می‌شود.";
 $("itemProgress").textContent=draftItems.length>=total?"همه "+total+" قلم ثبت موقت شد؛ سنجش را مرور کنید.":"قلم شماره "+(draftItems.length+1)+" از "+total;
 persistDraft();
}
$("assessmentMode").addEventListener("change",updateAssessmentMode);
$("itemCount").addEventListener("change",()=>{let total=selectedAssessmentTotal();if(total<draftItems.length){total=draftItems.length;$("itemCount").value=String(total);alert("تعداد انتخابی نمی‌تواند از تعداد اقلام ذخیره‌شده کمتر باشد؛ تعداد به "+total+" تغییر کرد.");}$("itemProgress").textContent=draftItems.length>=total?"همه "+total+" قلم ثبت موقت شد؛ سنجش را مرور کنید.":"قلم شماره "+(draftItems.length+1)+" از "+total;persistDraft();});
updateAssessmentMode();
["caseNo","declarationNo","companyName","assessmentTin","declarationRegisteredAt","t1RegisteredAt","assessmentExitDate"].forEach(id=>$(id).addEventListener("input",persistDraft));
const registerDatePairs=[["t1RegisteredAt","assessmentT1StartDate"],["assessmentExitDate","assessmentT1EndDate"]];registerDatePairs.forEach(([headerId,feeId])=>{$(headerId).addEventListener("input",()=>{$(feeId).value=$(headerId).value;renderAssessmentFeePreview();persistDraft();});$(feeId).addEventListener("input",()=>{$(headerId).value=$(feeId).value;persistDraft();});});$("offenderEmployeeCount").addEventListener("change",()=>{const current=collectOffenderEmployees();$("offenderEmployeeCount").value=String(Math.max(1,Math.min(20,Number($("offenderEmployeeCount").value)||1)));renderOffenderEmployeeFields(current);persistDraft();});renderOffenderEmployeeFields();

function renderAssessmentAttachments(){
 const root=$("assessmentAttachmentList");if(!root)return;
 root.innerHTML=assessmentAttachments.length?assessmentAttachments.map((f,i)=>{
  const isImage=String(f.type||"").startsWith("image/")&&String(f.dataUrl||"").startsWith("data:image/");
  return '<div class="attachment-row">'+(isImage?'<img class="attachment-thumb" src="'+f.dataUrl+'" alt="پیش‌نمایش '+escapeHTML(f.name)+'">':'<span class="attachment-file-icon">📄</span>')+'<span class="attachment-name">'+escapeHTML(f.name)+' <small>('+Math.ceil(f.size/1024)+' KB)</small></span>'+(isImage?'<button type="button" class="text-btn" data-preview-assessment-attachment="'+i+'">نمایش</button>':'')+'<button type="button" class="text-btn" data-remove-assessment-attachment="'+i+'">حذف</button></div>';
 }).join(""):'<p class="muted">هنوز ضمیمه‌ای انتخاب نشده است.</p>';
 root.querySelectorAll("[data-remove-assessment-attachment]").forEach(btn=>btn.addEventListener("click",()=>{assessmentAttachments.splice(Number(btn.dataset.removeAssessmentAttachment),1);renderAssessmentAttachments();persistDraft();}));
 root.querySelectorAll("[data-preview-assessment-attachment]").forEach(btn=>btn.addEventListener("click",()=>showEvidence([assessmentAttachments[Number(btn.dataset.previewAssessmentAttachment)]],"پیش‌نمایش ضمیمه")));
}
async function addAssessmentFiles(fileList,input){
 const selected=Array.from(fileList||[]);
 for(const file of selected){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)&&!/\.(pdf|jpe?g|png|webp|docx?|xlsx?)$/i.test(file.name)){alert("نوع این فایل پشتیبانی نمی‌شود: "+file.name);continue;}
  if(file.size>2*1024*1024){alert("هر ضمیمه باید حداکثر ۲ مگابایت باشد: "+file.name);continue;}
  const usedBytes=assessmentAttachments.reduce((sum,x)=>sum+Number(x.size||0),0);
  if(usedBytes+file.size>3*1024*1024){alert("مجموع حجم ضمایم هر سنجش نباید از ۳ مگابایت بیشتر شود.");break;}
  if(assessmentAttachments.length>=5){alert("حداکثر ۵ ضمیمه برای هر سنجش مجاز است.");break;}
  if(assessmentAttachments.some(x=>x.name===file.name&&x.size===file.size)){continue;}
  const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);}).catch(()=>null);
  if(dataUrl)assessmentAttachments.push({name:file.name,type:file.type||"application/octet-stream",size:file.size,dataUrl});
 }
 if(input)input.value="";renderAssessmentAttachments();persistDraft();
}
$("assessmentAttachments").addEventListener("change",e=>addAssessmentFiles(e.target.files,e.target));
$("assessmentCamera").addEventListener("change",e=>addAssessmentFiles(e.target.files,e.target));
$("assessmentAttachmentNote").addEventListener("input",()=>{assessmentAttachmentNote=$("assessmentAttachmentNote").value;persistDraft();});
assessmentFeeFieldIds.forEach(id=>$(id)?.addEventListener("input",()=>{renderAssessmentFeePreview();persistDraft();}));assessmentFeeFieldIds.forEach(id=>$(id)?.addEventListener("change",()=>{renderAssessmentFeePreview();persistDraft();}));renderAssessmentFeePreview();$("assessmentViolationType")?.addEventListener("change",()=>{renderHscTscComparison();persistDraft();});renderHscTscComparison();

async function loadAssessmentDeclarationPicker(){
 const label=$("assessmentDeclarationPickerLabel"),select=$("assessmentDeclarationPicker");
 if(!label||!select||!window.pamsDesktop?.listDeclarations)return;
 label.hidden=false;$("declarationNo").readOnly=true;$("companyName").readOnly=true;
 try{
  const rows=await window.pamsDesktop.listDeclarations("");
  select.innerHTML='<option value="">انتخاب اظهارنامه از فهرست</option>'+rows.map(d=>'<option value="'+escapeHTML(d.id)+'">'+escapeHTML(d.number)+' — '+escapeHTML(d.companyName)+'</option>').join("");
  const prior=rows.find(d=>d.number=== $("declarationNo").value.trim());
  if(prior){select.value=prior.id;$("declarationNo").value=prior.number;$("companyName").value=prior.companyName;}
  else{$("declarationNo").value="";$("companyName").value="";}
  select.addEventListener("change",()=>{
   const chosen=rows.find(d=>d.id===select.value);
   $("declarationNo").value=chosen?.number||"";$("companyName").value=chosen?.companyName||"";
   persistDraft();
  });
  if(!rows.length)select.innerHTML='<option value="">ابتدا در بخش اظهارنامه‌ها یک اظهارنامه ثبت کنید</option>';
 }catch(error){select.innerHTML='<option value="">بارگذاری اظهارنامه‌ها ناموفق بود</option>';console.error(error);}
}

function readArchive(){
 try{const data=JSON.parse(localStorage.getItem(ARCHIVE_KEY)||"[]");return Array.isArray(data)?data:[];}
 catch(err){console.warn("PAMS archive read failed",err);return [];}
}
async function renderArchive(){
 const body=$("assessmentHistoryBody");
 if(!body)return;
 let records=[];
 const desktop=window.pamsDesktop&&typeof window.pamsDesktop.listAssessments==="function";
 try{if(desktop)records=await window.pamsDesktop.listAssessments();else records=readArchive().slice().reverse();}
 catch(err){body.innerHTML='<tr><td colspan="16" class="empty-cell">خواندن تاریخچه سنجش از پایگاه داده انجام نشد.</td></tr>';console.error(err);return;}
 const renderOffenders=people=>(Array.isArray(people)?people:[]).map(p=>[p.name,p.fatherName,p.personnelNo,p.management,p.department].filter(Boolean).join("، ")).join(" | ")||"—";
 body.innerHTML=records.length?records.map(r=>{
  const legacyItems=Array.isArray(r.items)?r.items:[];
  const items=Array.isArray(r.registerItems)&&r.registerItems.length?r.registerItems:
   Array.isArray(r.itemRegisterRows)&&r.itemRegisterRows.length?r.itemRegisterRows:
   legacyItems.map((item,index)=>({itemNumber:index+1,itemName:item.name,goodsDescription:item.goodsDescription||item.name,violationType:item.violationType,offenderEmployees:(Array.isArray(item.offenderIndexes)?item.offenderIndexes:(r.offenderEmployees||[]).map((_,i)=>i)).map(i=>(r.offenderEmployees||[])[i]).filter(Boolean),writeOffUsd:item.writeOffUsd,writeOffAfn:item.writeOffAfn,paymentConfirmation:item.paymentConfirmation,remarks:item.remarks||item.note}));
  const rows=items.length?items:[{}];
  return rows.map((item,index)=>{
   const parent=index===0?'<td rowspan="'+rows.length+'">'+escapeHTML(r.caseNo||r.id||"—")+'</td><td rowspan="'+rows.length+'">'+escapeHTML(r.companyName||"—")+'</td><td rowspan="'+rows.length+'">'+escapeHTML(r.tin||"—")+'</td><td rowspan="'+rows.length+'">'+escapeHTML(r.declarationNo||"—")+'</td><td rowspan="'+rows.length+'">'+escapeHTML(r.declarationRegisteredAt||"—")+'</td><td rowspan="'+rows.length+'">'+escapeHTML(r.t1RegisteredAt||"—")+'</td><td rowspan="'+rows.length+'">'+escapeHTML(r.exitDate||"—")+'</td>':"";
   const action=index===0?'<td rowspan="'+rows.length+'"><button type="button" class="text-btn" data-view-evidence="'+escapeHTML(r.id)+'">مشاهده ضمایم</button></td>':"";
   return '<tr class="'+(index===0?"assessment-register-parent":"assessment-register-child")+'">'+parent+
    '<td>'+escapeHTML(item.itemNumber??index+1)+'</td><td>'+escapeHTML(item.goodsDescription||item.itemName||item.name||"—")+'</td><td>'+escapeHTML(item.violationType||"—")+'</td><td>'+escapeHTML(renderOffenders(item.offenderEmployees||r.offenderEmployees))+'</td><td>'+escapeHTML(item.writeOffUsd||"—")+'</td><td>'+escapeHTML(item.writeOffAfn||"—")+'</td><td>'+escapeHTML(item.paymentConfirmation||"—")+'</td><td>'+escapeHTML(item.unpaidAmounts||"—")+'</td><td>'+escapeHTML(item.remarks||"—")+'</td>'+action+'</tr>';
  }).join("");
 }).join(""):'<tr><td colspan="17" class="empty-cell">هنوز سنجش نهایی‌شده‌ای در این پایگاه داده ثبت نشده است.</td></tr>';
 body.querySelectorAll("[data-view-evidence]").forEach(btn=>btn.addEventListener("click",async()=>{
  try{let record;if(desktop)record=await window.pamsDesktop.getAssessment(btn.dataset.viewEvidence);else record=records.find(r=>r.id===btn.dataset.viewEvidence);if(record)showEvidence(record.attachments||[],"ضمایم سنجش "+record.id,record.attachmentNote||"");}
  catch(err){alert("بازکردن ضمایم سنجش ممکن نشد.");console.error(err);}
 }));
}
function showEvidence(files,title,note=""){
 const modal=$("assessmentEvidenceModal"),content=$("evidenceModalBody");if(!modal||!content)return;
 $("evidenceModalTitle").textContent=title;
 const safeFiles=Array.isArray(files)?files:[];
 content.innerHTML=(note?'<div class="evidence-note"><b>یادداشت سنجش:</b><p>'+escapeHTML(note)+'</p></div>':"")+(safeFiles.length?safeFiles.map((f,i)=>{
  const image=String(f.type||"").startsWith("image/")&&String(f.dataUrl||"").startsWith("data:image/");
  return '<div class="evidence-view-row">'+(image?'<a href="'+f.dataUrl+'" target="_blank" rel="noopener"><img class="evidence-preview" src="'+f.dataUrl+'" alt="'+escapeHTML(f.name)+'"></a>':'<span class="attachment-file-icon">📄</span>')+'<span>'+escapeHTML(f.name||("ضمیمه "+(i+1)))+' <small>('+Math.ceil(Number(f.size||0)/1024)+' KB)</small></span></div>';
 }).join(""):'<p class="muted">برای این سنجش فایل ضمیمه ثبت نشده است.</p>');
 modal.hidden=false;
}
$("closeEvidenceModal")?.addEventListener("click",()=>{$("assessmentEvidenceModal").hidden=true;});
$("assessmentEvidenceModal")?.addEventListener("click",e=>{if(e.target.id==="assessmentEvidenceModal")e.currentTarget.hidden=true;});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("assessmentEvidenceModal"))$("assessmentEvidenceModal").hidden=true;});
$("finishAssessment").addEventListener("click",async()=>{
 if(!requirePermission("assessment.finalize","نهایی‌سازی سنجش"))return;
 const offenderEmployees=collectOffenderEmployees();
 const employeeLabels={name:"اسم و تخلص",fatherName:"ولد",personnelNo:"نمبر سوانح",management:"مدیریت مربوطه",department:"بخش در مدیریت مربوطه"};
 const missingEmployeeIndex=offenderEmployees.findIndex(person=>Object.keys(employeeLabels).some(key=>!person[key]));
 if(offenderEmployees.length<1||missingEmployeeIndex!==-1){alert("مشخصات حداقل یک کارمند متخلف و تمام خانه‌های افراد انتخاب‌شده را تکمیل کنید. کارمند شماره "+(missingEmployeeIndex+1)+" ناقص است.");$("offenderEmployeesContainer").querySelectorAll(".offender-employee-card")[Math.max(0,missingEmployeeIndex)]?.querySelector("input")?.focus();return;}
 if(window.pamsDesktop?.listDeclarations&&(!$("assessmentDeclarationPicker")?.value||!$("declarationNo").value.trim())){alert("در نسخه دسکتاپ، ابتدا یک اظهارنامه ثبت‌شده را از فهرست انتخاب کنید.");$("assessmentDeclarationPicker")?.focus();return;}
 assessmentAttachmentNote=$("assessmentAttachmentNote").value.trim();
 if(assessmentAttachments.length===0&&!assessmentAttachmentNote){alert("برای ثبت سنجش، حداقل یک ضمیمه بارگذاری کنید یا در بخش یادداشت علت نبود ضمایم را بنویسید.");$("assessmentAttachmentNote").focus();return;}
 const total=selectedAssessmentTotal();
 if(draftItems.length!==total){alert("تعداد اقلام ذخیره‌شده با تعداد تعیین‌شده برابر نیست. ابتدا همه اقلام را ثبت کنید.");return;}
 let assessmentFeeData;
 try{assessmentFeeData=collectAssessmentFeeData();}
 catch(error){alert("اطلاعات فیس‌ها یا T1 درست نیست: "+error.message);$("assessmentFeePreview")?.scrollIntoView({behavior:"smooth",block:"center"});return;}
 const diff=draftItems.reduce((s,x)=>s+Number(x.assessed)-Number(x.declared),0);
 const now=new Date();
 const record={id:"PAMS-"+now.getTime(),caseNo:$("caseNo").value.trim(),declarationNo:$("declarationNo").value.trim(),companyName:$("companyName").value.trim(),offenderEmployees:offenderEmployees.map(person=>({...person})),registerData:{tin:$("assessmentTin").value.trim(),declarationRegisteredAt:$("declarationRegisteredAt").value,t1RegisteredAt:$("t1RegisteredAt").value,exitDate:$("assessmentExitDate").value},itemRegisterRows:draftItems.map((item,index)=>({itemNumber:index+1,itemName:item.name,goodsDescription:item.goodsDescription||item.name,violationType:item.violationType,offenderEmployees:(Array.isArray(item.offenderIndexes)?item.offenderIndexes:offenderEmployees.map((_,i)=>i)).map(index=>offenderEmployees[index]).filter(Boolean).map(person=>({...person})),writeOffUsd:item.writeOffUsd,writeOffAfn:item.writeOffAfn,paymentConfirmation:item.paymentConfirmation,unpaidAmounts:item.unpaidAmounts||"",remarks:item.remarks||item.note||""})),savedAt:now.toISOString(),savedAtText:now.toLocaleString("fa-AF"),items:draftItems.map(x=>({...x})),assessmentFeeData,attachments:assessmentAttachments.map(x=>({...x})),attachmentNote:assessmentAttachmentNote,difference:diff};
 try{
  if(window.pamsDesktop&&typeof window.pamsDesktop.saveAssessment==="function"){
   await window.pamsDesktop.saveAssessment(record);
  }else{
   const archive=readArchive();archive.push(record);localStorage.setItem(ARCHIVE_KEY,JSON.stringify(archive));
  }
 }catch(err){alert("ذخیره سنجش انجام نشد. اطلاعات پیش‌نویس حفظ شده است. جزئیات: "+(err.message||err));return;}
 $("assessmentSummary").hidden=false;
 $("assessmentSummary").innerHTML=`<b>${window.pamsDesktop&&typeof window.pamsDesktop.saveAssessment==="function"?"سنجش در پایگاه داده محلی SQLite این دستگاه ثبت شد.":"سنجش در حافظه محلی مرورگر ثبت شد."}</b><br>شناسه آزمایشی: ${escapeHTML(record.id)}<br>پرونده: ${escapeHTML(record.caseNo||"تعیین نشده")}<br>اظهارنامه: ${escapeHTML(record.declarationNo||"تعیین نشده")}<br>شرکت: ${escapeHTML(record.companyName||"تعیین نشده")}<br>تعداد کارمندان متخلف: ${offenderEmployees.length}<br>${offenderEmployees.map((person,index)=>"کارمند "+(index+1)+": "+escapeHTML(person.name)+" ولد "+escapeHTML(person.fatherName)+" · نمبر سوانح: "+escapeHTML(person.personnelNo)+" · مدیریت: "+escapeHTML(person.management)+" · بخش: "+escapeHTML(person.department)).join("<br>")}<br>تعداد اقلام: ${draftItems.length}<br>مجموع فیس‌های واردشده: ${assessmentFeeData.calculations.totalAmountAfn.toLocaleString()} افغانی<br>مجموع اختلاف ارزش بررسی‌شده و اظهارشده: ${diff.toLocaleString()}<br><small>این ثبت محلی است و پایگاه داده مرکزی، نسخه پشتیبان یا سند رسمی محسوب نمی‌شود. اختلاف ارزش، محاسبه رسمی عوارض یا جریمه نیست.</small><br><button class="outline-btn" id="newAssessment">شروع سنجش جدید</button>`;
 draftItems=[];assessmentAttachments=[];assessmentAttachmentNote="";if($("assessmentAttachmentNote"))$("assessmentAttachmentNote").value="";if($("assessmentAttachments"))$("assessmentAttachments").value="";renderAssessmentAttachments();currentItem=1;clearItem();
 ["caseNo","declarationNo","companyName","assessmentTin","declarationRegisteredAt","t1RegisteredAt","assessmentExitDate"].forEach(id=>$(id).value="");$("offenderEmployeeCount").value="1";renderOffenderEmployeeFields();
 $("assessmentMode").value="single";$("itemCount").value="1";resetAssessmentFeeFields();updateAssessmentMode();localStorage.removeItem(DRAFT_KEY);
 $("itemProgress").textContent="قلم شماره ۱ از ۱";
 renderItems();renderArchive();
 $("newAssessment").addEventListener("click",()=>{$("assessmentSummary").hidden=true;window.scrollTo({top:0,behavior:"smooth"});});
 $("assessmentSummary").scrollIntoView({behavior:"smooth",block:"center"});
});
renderArchive();
restoreDraft();
updateAssessmentMode();
loadAssessmentDeclarationPicker();
renderItems();
renderAssessmentAttachments();

// پشتیبان‌گیری و بازیابی آفلاین تمام داده‌های محلی PAMS
const BACKUP_FORMAT = "PAMS_LOCAL_BACKUP";
function collectPamsData(){
 const data={};
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);
  if(key&&key.startsWith("pams_"))data[key]=localStorage.getItem(key);
 }
 return data;
}
async function downloadPamsBackup(){
 if(window.pamsDesktop?.exportDatabaseBackup){try{const result=await window.pamsDesktop.exportDatabaseBackup();if(result.cancelled)return;alert("نسخه پشتیبان کامل پایگاه داده PAMS ذخیره شد.\nنام فایل: "+result.fileName+"\nحجم: "+(result.sizeBytes/1024/1024).toFixed(2)+" MB\nنسخه ساختار: "+result.schemaVersion+"\nاین فایل SQLite در این نسخه رمزگذاری نشده و حاوی اطلاعات حساس است؛ آن را فقط در محل امن یا حافظه رمزگذاری‌شده نگهداری کنید. کلیدهای محافظت‌شده دستگاه نیز ممکن است در کمپیوتر دیگر قابل استفاده نباشند.");}catch(error){alert("ساخت نسخه پشتیبان پایگاه داده ناموفق بود: "+(error.message||error));}return;}
 const payload={format:BACKUP_FORMAT,version:1,createdAt:new Date().toISOString(),application:"PAMS",data:collectPamsData()};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 const stamp=new Date().toISOString().replace(/[:.]/g,"-");
 a.href=url;a.download="PAMS-backup-"+stamp+".json";a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 alert("فایل پشتیبان دانلود شد. آن را در جای امن مانند فلش یا هارد جداگانه نگهداری کنید.");
}
function restorePamsBackup(file){
 if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const payload=JSON.parse(String(reader.result||""));
   if(!payload||payload.format!==BACKUP_FORMAT||!payload.data||typeof payload.data!=="object"||Array.isArray(payload.data))throw new Error("invalid");
   const entries=Object.entries(payload.data);
   if(!entries.length||entries.some(([k,v])=>!k.startsWith("pams_")||typeof v!=="string"))throw new Error("invalid");
   // Validate every stored value before changing current data.
   for(const [,value] of entries)JSON.parse(value);
   if(!confirm("بازیابی پشتیبان، داده‌های فعلی PAMS را با اطلاعات داخل فایل جایگزین می‌کند. پیش از ادامه از اطلاعات فعلی پشتیبان بگیرید. ادامه می‌دهید؟"))return;
   const oldKeys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("pams_"))oldKeys.push(k);}
   oldKeys.forEach(k=>localStorage.removeItem(k));
   entries.forEach(([k,v])=>localStorage.setItem(k,v));
   alert("بازیابی انجام شد. برنامه دوباره بارگذاری می‌شود.");
   location.reload();
  }catch(err){alert("فایل پشتیبان معتبر نیست یا اطلاعات آن قابل خواندن نیست. هیچ داده‌ای بازیابی نشد.");}
 };
 reader.onerror=()=>alert("خواندن فایل پشتیبان ممکن نشد.");
 reader.readAsText(file);
}

const DUTY_COMPARISON_KEY="pams_duty_comparisons_v1";
let dutyComparisonLines=[];
let dutySelectedAssessment=null;
function dutyAfnToPul(value){
 const raw=String(value).trim();
 if(!/^\\d+(?:\\.\\d{1,2})?$/.test(raw))throw new Error("مبلغ باید عدد مثبت با حداکثر دو رقم اعشار باشد.");
 const parts=raw.split(".");
 const whole=BigInt(parts[0]);
 const fraction=BigInt(((parts[1]||"")+"00").slice(0,2));
 const pul=whole*100n+fraction;
 if(pul>BigInt(Number.MAX_SAFE_INTEGER))throw new Error("مبلغ از حد مجاز بزرگ‌تر است.");
 return Number(pul);
}
function dutyPulToAfn(value){return (Number(value||0)/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});}
function readDutyComparisons(){
 try{const rows=JSON.parse(localStorage.getItem(DUTY_COMPARISON_KEY)||"[]");return Array.isArray(rows)?rows:[];}catch(e){return [];}
}
async function getDutyAssessment(id){
 if(!id)return null;
 if(window.pamsDesktop?.getAssessment)return await window.pamsDesktop.getAssessment(id);
 return readArchive().find(x=>x.id===id)||null;
}
async function refreshDutyAssessmentOptions(){
 const select=$("dutyAssessmentSelect");if(!select)return;
 let records=[];
 try{records=window.pamsDesktop?.listAssessments?await window.pamsDesktop.listAssessments():readArchive().slice().reverse();}
 catch(error){select.innerHTML='<option value="">خواندن سنجش‌ها ناموفق بود</option>';return;}
 select.innerHTML='<option value="">انتخاب سنجش ثبت‌شده</option>'+records.map(r=>'<option value="'+escapeHTML(r.id)+'">'+escapeHTML(r.caseNo||r.id)+' — '+escapeHTML(r.declarationNo||"بدون اظهارنامه")+'</option>').join("");
}
function drawDutyComparisonLines(){
 const body=$("dutyComparisonLines");if(!body)return;
 body.innerHTML=dutyComparisonLines.length?dutyComparisonLines.map((x,i)=>'<tr class="'+(x.selected?'duty-fee-selected':'duty-fee-unselected')+'"><td><input type="checkbox" class="duty-fee-checkbox" data-duty-select="'+i+'" '+(x.selected?'checked':'')+' aria-label="انتخاب فیس '+escapeHTML(x.feeName)+'"></td><td>'+escapeHTML(x.itemLabel)+'</td><td>'+escapeHTML(x.feeCode)+'</td><td>'+escapeHTML(x.feeName)+'</td><td>'+dutyPulToAfn(x.collectedPul)+'</td><td>'+dutyPulToAfn(x.approvedPul)+'</td><td>'+ (x.approvedPul>x.collectedPul?'کم‌وصولی':x.approvedPul<x.collectedPul?'اضافه‌وصولی':'برابر') +'</td><td><button type="button" class="text-btn" data-duty-remove="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="8" class="empty-cell">هنوز فیس مقایسه‌ای اضافه نشده است.</td></tr>';
 const selected=dutyComparisonLines.filter(x=>x.selected).length;
 const master=$("dutySelectAllFees");if(master){master.checked=selected===dutyComparisonLines.length&&dutyComparisonLines.length>0;master.indeterminate=selected>0&&selected<dutyComparisonLines.length;master.disabled=!dutyComparisonLines.length;}
 const count=$("dutySelectedFeeCount");if(count)count.textContent=selected+" از "+dutyComparisonLines.length+" فیس انتخاب شده";
}
async function refreshDutyComparisonHistory(){
 const root=$("dutyComparisonHistory");if(!root)return;
 if(!dutySelectedAssessment){root.innerHTML='<p class="muted">برای نمایش سوابق، سنجش را انتخاب کنید.</p>';return;}
 let rows=[];
 try{rows=window.pamsDesktop?.listDutyComparisons?await window.pamsDesktop.listDutyComparisons(dutySelectedAssessment.id):readDutyComparisons().filter(x=>x.assessmentId===dutySelectedAssessment.id);}
 catch(error){root.innerHTML='<p class="muted">خواندن سوابق مقایسه ناموفق بود.</p>';return;}
 root.innerHTML=rows.length?rows.map(x=>'<div class="activity"><div><b>نسخه قواعد: '+escapeHTML(x.ruleVersion||"—")+'</b><small>'+escapeHTML(x.createdAt||"ذخیره‌شده محلی")+' · وضعیت: '+(x.status==="pending_authorized_review"?"در انتظار بررسی مسئول":"ناقص")+'</small></div><span class="tag warning">اطلاعاتی</span></div>').join(""):'<p class="muted">برای این سنجش هنوز مقایسه‌ای ذخیره نشده است.</p>';
}
async function initializeDutyComparisonUI(){
 const assessmentSelect=$("dutyAssessmentSelect");if(!assessmentSelect)return;
 await refreshDutyAssessmentOptions();
 assessmentSelect.addEventListener("change",async()=>{
  dutySelectedAssessment=await getDutyAssessment(assessmentSelect.value);
  dutyComparisonLines=[];
  const itemSelect=$("dutyItemSelect");
  const items=Array.isArray(dutySelectedAssessment?.items)?dutySelectedAssessment.items:[];
  itemSelect.innerHTML='<option value="">انتخاب قلم</option>'+items.map((item,i)=>'<option value="'+i+'">قلم '+(i+1)+' — '+escapeHTML(item.name||item.description||"بدون شرح")+' ('+escapeHTML(item.tariff||item.tariffCode||"بدون کود")+')</option>').join("");
  drawDutyComparisonLines();$("dutyComparisonResult").hidden=true;
  await refreshDutyComparisonHistory();
 });
 $("dutyAddLine")?.addEventListener("click",()=>{
  if(!dutySelectedAssessment){alert("ابتدا سنجش ثبت‌شده را انتخاب کنید.");return;}
  const itemIndex=Number($("dutyItemSelect").value);
  if(!$("dutyItemSelect").value||!dutySelectedAssessment.items?.[itemIndex]){alert("قلم مورد نظر را انتخاب کنید.");return;}
  const feeCode=$("dutyFeeCode").value.trim(),feeName=$("dutyFeeName").value.trim();
  if(!feeCode||!feeName||$("dutyCollected").value===""||$("dutyApproved").value===""){alert("کود، نام فیس و هر دو مبلغ وصول‌شده و محاسبه مصوب الزامی است.");return;}
  let collectedPul,approvedPul;
  try{collectedPul=dutyAfnToPul($("dutyCollected").value);approvedPul=dutyAfnToPul($("dutyApproved").value);}catch(e){alert(e.message);return;}
  const item=dutySelectedAssessment.items[itemIndex];
  dutyComparisonLines.push({
   itemId:"item-"+(itemIndex+1),itemLabel:"قلم "+(itemIndex+1)+" — "+String(item.name||item.description||""),
   tariffCode:String(item.tariff||item.tariffCode||""),description:String(item.name||item.description||""),
   feeId:"item-"+(itemIndex+1)+"-fee-"+(dutyComparisonLines.length+1),feeCode,feeName,collectedPul,approvedPul,selected:true,
   basis:$("dutyBasis").value.trim(),rate:$("dutyRate").value.trim(),sourceReference:$("dutySource").value.trim(),reason:$("dutyReason").value.trim()
  });
  ["dutyFeeCode","dutyFeeName","dutyCollected","dutyApproved","dutyBasis","dutyRate","dutySource","dutyReason"].forEach(id=>$(id).value="");
  drawDutyComparisonLines();
 });
 $("dutyComparisonLines")?.addEventListener("change",e=>{
  const box=e.target.closest("[data-duty-select]");if(!box)return;
  const line=dutyComparisonLines[Number(box.dataset.dutySelect)];if(!line)return;
  line.selected=box.checked;drawDutyComparisonLines();
 });
 $("dutySelectAllFees")?.addEventListener("change",e=>{
  dutyComparisonLines.forEach(line=>line.selected=e.target.checked);drawDutyComparisonLines();
 });
 $("dutyComparisonLines")?.addEventListener("click",e=>{
  const btn=e.target.closest("[data-duty-remove]");if(!btn)return;
  dutyComparisonLines.splice(Number(btn.dataset.dutyRemove),1);drawDutyComparisonLines();
 });
 $("dutyRunComparison")?.addEventListener("click",async()=>{
  if(!dutySelectedAssessment){alert("ابتدا سنجش را انتخاب کنید.");return;}
  const ruleVersion=$("dutyRuleVersion").value.trim();
  if(!ruleVersion){alert("نسخه جدول یا مرجع مصوب را وارد کنید.");$("dutyRuleVersion").focus();return;}
  if(!dutyComparisonLines.length){alert("حداقل یک فیس مقایسه‌ای اضافه کنید.");return;}
  const selectedDutyLines=dutyComparisonLines.filter(line=>line.selected);
  if(!selectedDutyLines.length){alert("حداقل یک فیس را برای محاسبه انتخاب کنید.");return;}
  if(!window.PAMSDutyComparison?.compareAssessmentItems){alert("موتور مقایسه بارگذاری نشده است.");return;}
  const groups=new Map();
  for(const line of selectedDutyLines){
   if(!groups.has(line.itemId))groups.set(line.itemId,{itemId:line.itemId,tariffCode:line.tariffCode,description:line.description,collectedLines:[],approvedLines:[]});
   const group=groups.get(line.itemId);
   const shared={feeId:line.feeId,feeCode:line.feeCode,feeName:line.feeName};
   group.collectedLines.push({...shared,amountPul:line.collectedPul});
   group.approvedLines.push({...shared,amountPul:line.approvedPul,basis:line.basis,rate:line.rate,sourceReference:line.sourceReference,reason:line.reason});
  }
  let comparison;
  try{comparison=window.PAMSDutyComparison.compareAssessmentItems([...groups.values()]);}
  catch(error){alert("محاسبه مقایسه ناموفق بود: "+(error.message||error));return;}
  const snapshot={id:"PAMS-CMP-"+Date.now(),assessmentId:dutySelectedAssessment.id,ruleVersion,comparison,createdAt:new Date().toISOString()};
  try{
   if(window.pamsDesktop?.saveDutyComparison)await window.pamsDesktop.saveDutyComparison(snapshot);
   else{const rows=readDutyComparisons();rows.push(snapshot);localStorage.setItem(DUTY_COMPARISON_KEY,JSON.stringify(rows));}
  }catch(error){alert("ذخیره مقایسه انجام نشد: "+(error.message||error));return;}
  const result=$("dutyComparisonResult");
  result.hidden=false;
  result.innerHTML='<b>نتیجه مقایسه — در انتظار بررسی مسئول</b><p>مجموع کم‌وصولی: '+dutyPulToAfn(comparison.underchargedPul)+' افغانی</p><p>مجموع اضافه‌وصولی: '+dutyPulToAfn(comparison.overchargedPul)+' افغانی</p><p>اختلاف خالص: '+dutyPulToAfn(comparison.netDifferencePul)+' افغانی</p><small>این نتیجه صرفاً اطلاعاتی است و تا تأیید مسئول صلاحیت‌دار، بدهی یا تخلف قطعی محسوب نمی‌شود.</small>';
  await refreshDutyComparisonHistory();
 });
}

if($("backupData"))$("backupData").addEventListener("click",downloadPamsBackup);
if($("restoreData")&&$("restoreFile")){
 $("restoreData").addEventListener("click",async()=>{
  if(window.pamsDesktop?.restoreDatabaseBackup){
   if(!confirm("بازیابی نسخه پشتیبان، تمام اطلاعات پایگاه داده فعلی را با اطلاعات فایل انتخابی جایگزین می‌کند. قبل از ادامه مطمئن شوید که از اطلاعات فعلی نسخه پشتیبان دارید. ادامه می‌دهید؟"))return;
   try{const result=await window.pamsDesktop.restoreDatabaseBackup();if(result.cancelled)return;alert("بازیابی پایگاه داده انجام شد. نسخه قبلی برای احتیاط نگهداری شده است. برنامه دوباره بارگذاری می‌شود؛ پس از آن دوباره وارد حساب خود شوید.");location.reload();}
   catch(error){alert("بازیابی پایگاه داده انجام نشد: "+(error.message||error));}
   return;
  }
  $("restoreFile").click();
 });
 $("restoreFile").addEventListener("change",e=>{restorePamsBackup(e.target.files?.[0]);e.target.value="";});
}

initializeDutyComparisonUI();


async function initializeDesktopAuthentication(){
 const gate=$("authGate"),shell=document.querySelector(".app-shell");
 if(!window.pamsDesktop?.getAuthStatus){if(gate)gate.hidden=true;shell?.classList.remove("auth-locked");return;}
 const title=$("authTitle"),description=$("authDescription"),confirmWrap=$("authConfirmWrap"),hint=$("authPasswordHint"),submit=$("authSubmit"),errorBox=$("authError");
 let setupRequired=false;
 let idleTimer=null;
 const idleMs=15*60*1000;
 function resetIdleTimer(){
  if(idleTimer)clearTimeout(idleTimer);
  if(gate.hidden){idleTimer=setTimeout(async()=>{try{await window.pamsDesktop.logout();}catch{} $("authIdentity").hidden=true;$("authLogout").hidden=true;showGate(false);errorBox.textContent="به‌دلیل ۱۵ دقیقه عدم فعالیت، به‌صورت خودکار از سیستم خارج شدید.";errorBox.hidden=false;},idleMs);}
 }
 function noteActivity(){if(gate.hidden){resetIdleTimer();window.pamsDesktop.recordActivity?.().catch(()=>{});}}
 function showGate(setup){
  setupRequired=!!setup;gate.hidden=false;shell?.classList.add("auth-locked");
  title.textContent=setupRequired?"ساخت مدیر نخست PAMS":"ورود به سیستم";
  description.textContent=setupRequired?"این پایگاه داده هنوز مدیر ندارد. حساب مدیر اصلی را ایجاد کنید.":"برای دسترسی به معلومات، نام کاربری و رمز عبور خود را وارد کنید.";
  confirmWrap.hidden=!setupRequired;hint.hidden=!setupRequired;
  $("forgotPasswordOpen").hidden=setupRequired;
  $("forgotPasswordForm").hidden=true;
  $("authForm").hidden=false;
  $("authPassword").autocomplete=setupRequired?"new-password":"current-password";
  $("authPasswordConfirm").required=setupRequired;
  $("authPassword").value="";$("authPasswordConfirm").value="";
  submit.textContent=setupRequired?"ایجاد حساب مدیر":"ورود";
  errorBox.hidden=true;
  setTimeout(()=>$("authUsername").focus(),50);
 }
 function enterApp(user){
  desktopUserRole=user.role;desktopCurrentUserId=user.id;desktopUserPermissions=new Set(user.permissions||[]);
  if($("backupData"))$("backupData").hidden=user.role!=="admin";if($("restoreData"))$("restoreData").hidden=user.role!=="admin";
  gate.hidden=true;shell?.classList.remove("auth-locked");
  const identity=$("authIdentity");identity.hidden=false;
  identity.textContent=(user.displayName||user.username)+" · "+({admin:"مدیر سیستم",manager:"مدیر",user:"کاربر"}[user.role]||user.role);
  $("authLogout").hidden=false;
  const demo=$("demoOperatorControl");if(demo)demo.hidden=true;
  refreshDutyAssessmentOptions().catch(()=>{});
  loadEmployeesFromStore().then(()=>refreshOperatorControl()).catch(error=>console.warn("Employee directory startup load failed",error));
  refreshDashboardOverview();refreshUnreportedRevenueDashboard();
  resetIdleTimer();
 }
 try{
  const state=await window.pamsDesktop.getAuthStatus();
  if(state.session)enterApp(state.session);else showGate(state.needsSetup);
 }catch(error){showGate(false);errorBox.hidden=false;errorBox.textContent="برقراری ارتباط با پایگاه داده ناموفق بود. برنامه را دوباره باز کنید.";}
 $("authForm").addEventListener("submit",async event=>{
  event.preventDefault();errorBox.hidden=true;
  const username=$("authUsername").value.trim(),password=$("authPassword").value;
  if(setupRequired&&password!==$("authPasswordConfirm").value){errorBox.textContent="رمز عبور و تکرار آن یکسان نیست.";errorBox.hidden=false;return;}
  submit.disabled=true;submit.textContent="لطفاً صبر کنید...";
  try{
   const user=setupRequired?await window.pamsDesktop.setupAdmin({username,password}):await window.pamsDesktop.login({username,password});
   enterApp(user);
  }catch(err){
   const messages={
    INVALID_USERNAME:"نام کاربری باید ۳ تا ۴۰ نویسه و شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.",
    PASSWORD_MUST_BE_12_TO_128_CHARACTERS:"رمز عبور باید حداقل ۱۲ و حداکثر ۱۲۸ نویسه داشته باشد.",
    INITIAL_ADMIN_ALREADY_EXISTS:"حساب مدیر قبلاً ایجاد شده است؛ اکنون وارد شوید.",
    INVALID_CREDENTIALS:"نام کاربری یا رمز عبور نادرست است.",
    ACCOUNT_TEMPORARILY_LOCKED:"به‌دلیل تلاش‌های ناموفق، حساب برای ۱۵ دقیقه قفل شده است.",
    AUTHENTICATION_REQUIRED:"نشست ورود پایان یافته است؛ دوباره وارد شوید."
   };
   errorBox.textContent=messages[err.message]||"عملیات ورود انجام نشد. معلومات را بررسی و دوباره تلاش کنید.";
   errorBox.hidden=false;
   if(err.message==="INITIAL_ADMIN_ALREADY_EXISTS")showGate(false);
  }finally{submit.disabled=false;submit.textContent=setupRequired?"ایجاد حساب مدیر":"ورود";}
 });

 $("forgotPasswordOpen").addEventListener("click",()=>{
  $("authForm").hidden=true;$("forgotPasswordOpen").hidden=true;$("forgotPasswordForm").hidden=false;
  $("recoveryError").hidden=true;$("recoveryUsername").value=$("authUsername").value.trim();
 });
 $("forgotPasswordBack").addEventListener("click",()=>{
  $("forgotPasswordForm").hidden=true;$("authForm").hidden=false;$("forgotPasswordOpen").hidden=false;
 });
 $("forgotPasswordForm").addEventListener("submit",async event=>{
  event.preventDefault();const btn=$("recoverySubmit"),box=$("recoveryError");box.hidden=true;btn.disabled=true;btn.textContent="در حال ثبت...";
  const input={username:$("recoveryUsername").value.trim(),fullName:$("recoveryFullName").value.trim(),fatherName:$("recoveryFatherName").value.trim(),personnelNo:$("recoveryPersonnelNo").value.trim(),management:$("recoveryManagement").value.trim(),customsOffice:$("recoveryCustoms").value.trim()};
  try{
   await window.pamsDesktop.submitPasswordRecovery(input);
   $("forgotPasswordForm").reset();$("forgotPasswordForm").hidden=true;$("authForm").hidden=false;$("forgotPasswordOpen").hidden=false;
   errorBox.textContent="درخواست شما ثبت شد. مدیر سیستم پس از بررسی، در صورت تأیید رمز موقت را حضوری تحویل می‌دهد.";errorBox.hidden=false;
  }catch(error){box.textContent="ثبت درخواست انجام نشد. لطفاً همه معلومات را بررسی کنید.";box.hidden=false;}
  finally{btn.disabled=false;btn.textContent="ثبت درخواست";}
 });
 document.addEventListener("pointerdown",noteActivity,true);
 document.addEventListener("keydown",noteActivity,true);
 document.addEventListener("wheel",noteActivity,{capture:true,passive:true});
 document.addEventListener("touchstart",noteActivity,{capture:true,passive:true});
 $("authLogout").addEventListener("click",async()=>{
  try{await window.pamsDesktop.logout();}catch{}
  if(idleTimer)clearTimeout(idleTimer);
  $("authIdentity").hidden=true;$("authLogout").hidden=true;
  showGate(false);
 });
}

initializeDesktopAuthentication();
