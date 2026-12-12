# PAMS — PCA Assessment Management System

نسخه نخست رابط کاربری سیستم مدیریت ارزیابی پس از ترخیص.

## اجرای نسخه نمایشی
- مخزن را باز کنید و فایل‌ها را دریافت کنید، یا GitHub Pages را برای شاخه `main` و مسیر `/ (root)` فعال کنید.
- فایل `index.html` را در مرورگر باز کنید.
- رابط به‌صورت پیش‌فرض دری و راست‌چین است و برای موبایل و کمپیوتر طراحی شده است.

## امکانات موجود در این مرحله
- داشبورد مدیریتی با کارت‌های آماری، نمودارها و فعالیت‌های اخیر (داده‌های نمونه).
- منوی ۱۲ بخشی سیستم.
- ماژول ثبت و مدیریت شرکت‌ها/واردکنندگان: ایجاد، جستجو، ویرایش و حذف رکوردها.
- ماژول مدیریت کارمندان: ثبت و ویرایش، جلوگیری از شماره پرسونل تکراری و فعال/غیرفعال‌سازی بدون حذف سوابق.
- ماژول گزارش‌ها: فیلتر وضعیت و جستجو، جمع‌بندی مبالغ تأییدشده/پرداخت‌شده/باقی‌مانده، خروجی CSV و چاپ.
- ماژول ثبت و مدیریت اظهارنامه‌ها: اتصال به شرکت ثبت‌شده، ثبت گمرک، تاریخ و وضعیت، جستجو، ویرایش و حذف.
- ثبت رویدادهای پایه این دو ماژول در گزارش محلی فعالیت‌ها.
- جلوگیری از تکرار شماره جواز / TIN شرکت و نمبر ثبت اظهارنامه.
- جلوگیری از حذف شرکت دارای اظهارنامه مرتبط و همگام‌سازی نام شرکت در اظهارنامه‌ها پس از ویرایش.
- نمایش تاریخچه فعالیت‌های ثبت و تغییر شرکت‌ها و اظهارنامه‌ها.
- جستجو و خروجی CSV از جدول پرونده‌های نمونه.
- فرم سنجش چندقلمی: تعیین تعداد اقلام، ثبت هر قلم، نگهداری موقت اقلام در صفحه، مرور خلاصه و محاسبه اختلاف ارزش اظهارشده و بررسی‌شده.
- تفکیک مفهومی تخلفات تأییدشده و تحت بررسی.

## مدیریت صلاحیت‌ها و کاربر فعال
- برای هر کارمند می‌توان صلاحیت‌های مستقل هر ماژول را تعیین کرد؛ صلاحیت مشاهده، ثبت، ویرایش، حذف، تأیید و نهایی‌سازی از هم جدا هستند.
- انتخاب همه یا حذف همه صلاحیت‌های یک بخش و نیز دادن/گرفتن تمام صلاحیت‌ها در فرم کارمند ممکن است.
- محدوده دسترسی کارمند قابل تنظیم است: پرونده‌های تخصیص‌یافته، یک گمرک، چند گمرک انتخابی یا تمام گمرک‌ها.
- نسخه مرورگر همچنان انتخاب کاربر آزمایشی و کنترل نمایشی دارد و برای داده رسمی امن نیست.
- نسخه دسکتاپ Electron اکنون صفحه ایجاد مدیر نخست/ورود با رمز عبور، هش scrypt، قفل موقت پس از پنج تلاش ناموفق و نشست محلی زمان‌دار دارد. تمام عملیات فعلی SQLite از IPC نیازمند نشست ورود هستند.
- ستون نقش کاربر ایجاد شده، اما مدیریت حساب‌های اضافی و اجرای صلاحیت‌های جزئی در main process هنوز تکمیل نشده است.

- بنیاد ثبت دستگاه‌های مورد اعتماد در SQLite: ثبت دستگاه در حالت انتظار، نگهداری چالش یک‌بارمصرف و دارای انقضا برای جلوگیری از بازپخش، تأیید با اثر انگشت کامل، لغو دسترسی و ثبت رویدادهای ممیزی. این قابلیت هنوز به رابط یا IPC وصل نیست و احراز هویت امن کامل نشده است.

## محدودیت‌های مهم نسخه نخست
نسخه مرورگر صرفاً نمونه‌سازی است و ورود امن ندارد. نسخه دسکتاپ Electron دارای پایه احراز هویت محلی است؛ اما مدیریت حساب‌های اضافی، اجرای نقش‌ها و صلاحیت‌های دقیق، حفاظت کلیدها و آزمون کامل امنیت هنوز تکمیل نشده‌اند. کنترل صلاحیت‌های نسخه مرورگر فقط نمایشی است و نباید برای اطلاعات رسمی یا محرمانه استفاده شود. کنترل صلاحیت‌های فعلی فقط در مرورگر و برای نمونه‌سازی است و نباید به‌عنوان امنیت واقعی یا مانع دستکاری داده‌ها تلقی شود. پیش‌نویس و تاریخچه سنجش، فهرست شرکت‌ها و اظهارنامه‌ها فقط در حافظه محلی همان مرورگر ذخیره می‌شوند. این ذخیره‌سازی برای کار گروهی یا اطلاعات رسمی و محرمانه مناسب نیست. اطلاعات داشبورد صرفاً نمایشی‌اند.

**هیچ فرمول، ضریب تعرفوی، جریمه یا قاعده حقوقی رسمی حدس زده نشده است.** برای پیاده‌سازی محاسبات واقعی باید جدول‌ها، کُدها، ضرایب و فرمول‌های مصوب که از سوی کاربر ارائه می‌شود عیناً مستند و تأیید شوند. اختلاف ارزش فعلاً فقط یک شاخص اطلاعاتی است و به‌معنای بدهی یا تخلف قطعی نیست.

## فایل‌ها
- `index.html` — ساختار صفحات و فرم سنجش
- `styles.css` — طراحی واکنش‌گرا
- `app.js` — تعاملات داشبورد و سنجش چندقلمی

## مرحله بعد
تکمیل قواعد و محاسبات رسمی بر اساس اسناد مرجع، سپس طراحی پایگاه داده و API و اتصال امن به رابط کاربری.

## هماهنگ‌سازی با مرجع تصویری کاربر
در مرحله بعدی، عنوان داشبورد و هشت شاخص اصلی بر اساس تصویر مرجع PAMS تنظیم شد:
- تعداد اظهارنامه‌های ثبت‌شده و بیرون‌نویس‌شده
- تعداد کل شرکت‌های ثبت‌شده و شرکت‌های متخلف
- تعداد کارمندان متخلف
- مجموع مبالغ تأییدشده، پرداخت‌شده و پرداخت‌نشده تخلف

نمودارهای داشبورد نیز به روند اظهارنامه‌ها، توزیع نوع تخلف و توزیع نمونه تخلفات به تفکیک ولایت نزدیک شده‌اند. ارقام و داده‌های نمایش‌داده‌شده صرفاً برای نمونه‌سازی رابط هستند و تا زمان اتصال به داده‌های واقعی، آمار رسمی محسوب نمی‌شوند.

فورم اسکن‌شده موجود به‌عنوان مرجع اولیه ساختار سنجش بررسی شد؛ کیفیت و وضوح آن برای استخراج مطمئن تمام کودها، ضرایب و معادلات رسمی کافی نیست. این موارد عمداً در نرم‌افزار حدس زده نشده‌اند.

## نگهداری پیش‌نویس سنجش در مرورگر
برای جلوگیری از گم‌شدن کار هنگام تازه‌سازی صفحه، مشخصات پرونده و اقلام ذخیره‌شده موقت در حافظه محلی مرورگر (localStorage) نگهداری می‌شوند. این داده‌ها فقط در همان مرورگر و همان دستگاه قابل دسترسی‌اند؛ پاک‌کردن اطلاعات سایت یا تغییر دستگاه ممکن است آن‌ها را از بین ببرد. این قابلیت جایگزین پایگاه داده مرکزی، نسخه پشتیبان یا ثبت رسمی نیست.


## ماژول‌های تخلفات و پرداخت‌ها
- ثبت موارد با پیوند به شرکت و اظهارنامه.
- تفکیک وضعیت‌های «تحت بررسی» و «تأییدشده»؛ مبلغ فقط برای مورد تأییدشده پذیرفته می‌شود.
- تغییر وضعیت همراه با ثبت رویداد در تاریخچه محلی.
- دفتر پرداخت متصل به مورد تأییدشده، پشتیبانی از پرداخت قسمی و محاسبه باقی‌مانده.
- جلوگیری از ثبت پرداخت بیشتر از باقی‌مانده؛ پرداخت‌های ثبت‌شده در رابط فعلی حذف یا ویرایش نمی‌شوند.
- تمام داده‌ها همچنان در localStorage همان مرورگر هستند و برای استفاده رسمی باید به سرور امن و پایگاه داده مرکزی منتقل شوند.


## کارکرد بدون سرور و اینترنت
- پس از دریافت کامل فایل‌های پروژه، رابط کاربری می‌تواند در همان کمپیوتر و مرورگر اجرا شود و برای ثبت و مشاهده داده‌های محلی به سرور نیاز ندارد.
- اطلاعات هر مرورگر/پروفایل جداگانه است؛ به‌صورت خودکار میان کمپیوترها یا میان مرورگرهای مختلف همگام نمی‌شود.
- دکمه‌های «پشتیبان‌گیری» و «بازیابی» در نوار بالا، تمام کلیدهای داده‌ای با پیشوند `pams_` را در یک فایل JSON صادر یا بازیابی می‌کنند.
- بازیابی، داده‌های محلی فعلی PAMS را جایگزین می‌کند؛ پیش از آن فایل پشتیبان جداگانه بگیرید.
- فایل پشتیبان ممکن است شامل اطلاعات محرمانه باشد؛ آن را رمزگذاری/محافظت کنید و در اختیار افراد غیرمجاز نگذارید.
- انتخاب کاربر و صلاحیت‌ها در این نسخه صرفاً کنترل محلی نمایشی است، نه ورود امن. هر شخصی که به پروفایل مرورگر یا فایل‌های برنامه دسترسی داشته باشد ممکن است بتواند محدودیت‌ها را دور بزند.
- برای استفاده چندکاربره روی یک کمپیوتر، نسخه دسکتاپ دارای ورود محلی است؛ اما تا تکمیل مدیریت کاربران و کنترل صلاحیت‌ها نباید برای داده محرمانه استفاده شود. بدون سرور، همگام‌سازی زنده بین چند دستگاه ممکن نیست.


## احراز هویت محلی دسکتاپ
جزئیات فنی و محدودیت‌ها در [سند احراز هویت کاربران](docs/USER-AUTHENTICATION.md) ثبت شده است. مدیر نخست در اولین اجرا ایجاد می‌شود؛ رمز عبور حداقل ۱۲ نویسه است. نشست پس از ۸ ساعت عدم فعالیت پایان می‌یابد. هنوز ایجاد کاربران اضافی و اجرای نقش‌ها/صلاحیت‌ها تکمیل نشده است.

## نسخه دسکتاپ آفلاین ویندوز
برای اجرای مستقل از مرورگر، پروژه اکنون تنظیمات ساخت نسخه دسکتاپ Electron را نیز دارد:
- فایل اجرایی با نام PAMS برای ویندوز ۶۴ بیتی ساخته می‌شود.
- پس از نصب، برنامه و داده‌های ذخیره‌شده محلی آن بدون سرور و بدون اتصال اینترنت اجرا می‌شوند.
- فایل‌های داده در پروفایل محلی برنامه روی همان حساب ویندوز نگهداری می‌شوند؛ برای انتقال یا محافظت از اطلاعات، از دکمه پشتیبان‌گیری استفاده کنید.
- برای ساخت فایل نصب، در GitHub به بخش Actions بروید، گردش کار **Build PAMS Windows installer** را انتخاب کنید و روی **Run workflow** بزنید. پس از پایان موفق، فایل نصب را از بخش Artifacts همان اجرای کار دریافت کنید.
- ساخت فایل نصب در GitHub Actions به اینترنت در زمان ساخت نیاز دارد؛ اما برنامه نصب‌شده هنگام استفاده روزمره به سرور یا اینترنت نیاز ندارد.
- این نسخه همچنان یک برنامه محلی روی یک کمپیوتر است. همگام‌سازی چند کمپیوتر بدون شبکه/سرور ممکن نیست.
- انتخاب کاربر و صلاحیت‌های داخل برنامه فعلاً کنترل محلی نمونه‌سازی است و جایگزین حساب‌های امن سیستم‌عامل یا کنترل دسترسی سروری نیست.


## تصمیم معماری چندکمپیوتری بدون سرور مرکزی (P2P)

برای نیاز چندکاربره آفلاین، تصمیم طراحی جدید در [سند معماری P2P](docs/P2P-OFFLINE-ARCHITECTURE.md) ثبت شده است:
- ارتباط مستقیم رمزگذاری‌شده میان برنامه‌های دسکتاپ PAMS در یک شبکه محلی؛ بدون هاست اینترنتی و بدون سرور مرکزی دائمی.
- هر کمپیوترِ دارای برنامه، یک همتای شبکه (peer) است و هنگام اجرای برنامه سرویس ارتباطی محلی خود را فعال می‌کند.
- نظارت زنده فقط رویدادهای داخل PAMS را نشان می‌دهد؛ نه تصویر صفحه، کلیدهای تایپ‌شده یا فعالیت خارج از برنامه.
- پیام خصوصی، گروهی، اعلان مدیر، انتقال فایل، صف آفلاین و همگام‌سازی تغییرات در مراحل بعدی پیاده‌سازی می‌شوند.
- برای اتصال دفاتر در شبکه‌های جدا، به مسیر شبکه امن مانند VPN نیاز است؛ P2P به‌تنهایی از موانع شبکه عبور نمی‌کند.

**وضعیت:** این مورد فعلاً تصمیم و مشخصات فنی است، نه قابلیت فعال در برنامه. نسخه فعلی هنوز همگام‌سازی زنده P2P، پیام‌رسان، احراز هویت چنددستگاهی یا انتقال امن فایل را پیاده‌سازی نکرده است. تا تکمیل و آزمایش امنیت، از نسخه فعلی برای داده‌های محرمانه و رسمی استفاده نشود.


## توسعه فهرست صلاحیت‌های کارمندان

در رابط مدیریت کارمندان، گروه‌های صلاحیت مستقل برای قابلیت‌های برنامه نیز تعریف شده‌اند:
- پیام‌رسان داخلی: مشاهده پیام‌رسان، پیام خصوصی/گروهی، ساخت و مدیریت گروه، اعلان عمومی، ارسال/دریافت ضمیمه و مدیریت پیام‌ها.
- نظارت فعالیت: مشاهده وضعیت آنلاین و رویدادهای زنده، تاریخچه، جزئیات رویدادها، خروجی گزارش و تنظیم اعلان‌ها.
- شبکه و همگام‌سازی: مشاهده همتاهای شبکه، جفت‌سازی و تأیید دستگاه، ارسال/دریافت تغییرات، حل تعارض و مدیریت پشتیبان.

این تغییر فقط فهرست و رابط تخصیص صلاحیت در نمونه محلی را گسترش می‌دهد؛ قابلیت‌های پیام‌رسان و P2P هنوز پیاده‌سازی نشده‌اند و این چک‌باکس‌ها هنوز کنترل امنیتی واقعی چندکاربره نیستند. اجرای واقعی هر صلاحیت باید در لایه امن برنامه و در هر عملیات بررسی شود.


## طرح اولیه پایگاه داده SQLite
- فایل `database/migrations/001_initial.sql` طرح نخست جداول محلی برای کارمندان، کاربران، صلاحیت‌ها، شرکت‌ها، اظهارنامه‌ها، اقلام سنجش، تخلفات، پرداخت‌ها، رویدادهای حسابرسی و پایه‌های P2P/پیام‌رسان را تعریف می‌کند.
- این فایل فعلاً migration طراحی‌شده است و هنوز توسط برنامه اجرا نمی‌شود؛ اتصال SQLite، رمزگذاری پایگاه داده، مدیریت کلیدها، مهاجرت داده‌های localStorage و آزمایش واقعی تراکنش‌ها در مراحل بعدی انجام می‌شود.
- مبالغ به صورت عدد صحیح در واحد خرد پول ذخیره می‌شوند تا خطای محاسبات اعشاری شناور ایجاد نشود. واحد پول باید همراه هر رکورد ثبت شود.
- جدول رویدادهای حسابرسی با trigger از ویرایش و حذف عادی محافظت می‌شود؛ این به‌تنهایی جایگزین حفاظت فایل پایگاه داده و کنترل دسترسی سیستم‌عامل نیست.
- برای استفاده عملیاتی، migration باید در یک SQLite واقعی اجرا و با داده آزمایشی، پشتیبان‌گیری/بازیابی و بررسی امنیتی تأیید شود.


## SQLite desktop integration (initial stage)
- Electron now initializes a local SQLite database at the current Windows user's PAMS application-data directory when the desktop app starts.
- The first SQL migration is applied inside a transaction and recorded in `schema_migrations`; SQLite foreign keys, WAL journaling, and a busy timeout are enabled.
- A narrow context-isolated preload bridge exposes database readiness/schema status only. The renderer does not receive raw SQL or direct database access.
- The migration folder is included in the packaged desktop build.
- **Current scope:** startup, schema migration, and a read-only database status IPC endpoint. Existing browser modules still use their current localStorage paths; their records have not yet been migrated to SQLite. Password hashing, database encryption/key management, and multi-device sync are not yet implemented. This stage must be runtime-tested on the target Electron/Windows build before operational use.


## مدیریت شرکت‌ها با SQLite در نسخه دسکتاپ
- در نسخه Electron، فهرست شرکت‌ها اکنون از جدول `companies` در پایگاه داده محلی SQLite خوانده می‌شود و عملیات ثبت، جستجو، ویرایش و حذف از طریق API محدود preload/IPC انجام می‌گیرد.
- شماره جواز و TIN دارای محدودیت یکتایی در SQLite هستند؛ حذف شرکتی که اظهارنامه مرتبط در پایگاه داده داشته باشد رد می‌شود.
- عملیات ثبت، ویرایش و حذف شرکت در جدول رویدادهای حسابرسی محلی ثبت می‌شوند.
- نسخه مرورگر مستقل همچنان مسیر localStorage قبلی را حفظ می‌کند. اطلاعات شرکت‌های قدیمی مرورگر هنوز به SQLite انتقال خودکار نشده‌اند؛ اظهارنامه‌ها نیز هنوز به SQLite متصل نیستند.
- گردش کار ساخت ویندوز اکنون پیش از ساخت installer دستور `npm test` را اجرا می‌کند. اجرای واقعی تست‌ها و بسته دسکتاپ باید از GitHub Actions تأیید شود.


## SQLite assessment records and evidence (initial integration)
- Electron desktop now applies migration 002 for local assessment snapshots and their evidence files. The assessment record and all evidence files are inserted in one SQLite transaction; a failure rolls back the complete save.
- Camera photos and uploaded documents are validated by MIME allowlist, limited to five files, 2 MiB per file and 3 MiB total, and stored as BLOBs with SHA-256 checksums. The explanatory note and item snapshot are stored with the same assessment.
- Desktop archive listing and evidence retrieval use narrow preload/IPC methods; the renderer does not receive SQL access. The standalone browser version continues to use its existing localStorage archive.
- This is local persistence, not synchronization between devices. The SQLite file and evidence BLOBs are not yet encrypted at rest; authentication, key management, access-control enforcement, and migration of older browser records remain future work. Do not use this build for confidential operational records until runtime and security testing is complete.
- The database migration, IPC and renderer paths have static test coverage. Actual Electron/Windows runtime tests and GitHub Actions results still need confirmation.


## Assessment links to declarations and companies (schema v3)
- SQLite migration 003 adds optional foreign-key links from finalized assessment snapshots to existing declarations and companies.
- On finalization, the desktop app matches the entered declaration number against the SQLite declaration register. It links the company only when the entered company name matches the company attached to that declaration. If the declaration is missing or the company name differs, the assessment is saved without a guessed link and the archive clearly shows that it is unlinked.
- The assessment archive now displays whether each record is linked to an existing declaration/company.
- At schema v3, browser-only declarations and companies were not yet migrated. Schema v4 now adds a SQLite declaration register and a desktop assessment picker; browser-only records still require manual re-entry or a future reviewed import process.


## SQLite declaration management (schema v4)
- Electron desktop applies migration 004 and stores declaration number, company link, customs-office label, date, status and notes in SQLite.
- The desktop declaration screen supports company selection, registration, search, editing and deletion through narrow validated IPC methods. Duplicate declaration numbers are rejected.
- Declarations linked to an assessment snapshot, formal assessment or violation cannot be deleted; this protects historical references.
- The desktop assessment form now offers a selector populated from registered SQLite declarations. Selecting a declaration fills its number and company name; those fields are read-only in the desktop build, and finalization requires a registered declaration selection.
- Browser-only declaration/company records are not automatically imported into SQLite. Add or re-enter them in the desktop register before using the desktop assessment selector.
- This integration has static source tests only so far. The SQLite migration, CRUD behavior, Electron packaging and Windows runtime still require execution and verification before operational use.


## Duty undercharge / overcharge comparison (initial domain and storage)
- A pure comparison engine now compares previously collected amounts against separately supplied approved fee calculations for each assessment item and fee.
- Each fee is classified as undercharged, overcharged, equal, or incomplete. Missing fee entries are not silently treated as zero.
- Currency is represented as integer AFN pul to avoid floating-point currency arithmetic.
- The engine does not invent tariff rates or tax bases. Each recalculation must be based on an approved, versioned rule table and supporting source.
- SQLite migration 005 adds immutable comparison snapshots linked to a saved assessment, including rule version and audit event. Narrow desktop IPC methods can save and list these snapshots.
- Results remain informational and pending authorized review; they do not automatically create a confirmed violation, debt, or payment obligation.
- The comparison engine and persistence APIs are not yet connected to the visible assessment screen. The tariff/TC table still requires validation, including the row 17 quantity/amount discrepancy (8 pairs × AFN 250 versus AFN 1,000 shown).


## Generic fee calculator primitives
- Exact integer-arithmetic functions are available for percentage and per-unit fee calculations.
- The caller must provide the approved tax base, rate, quantity/unit and rounding mode. The calculator does not infer or approve any of these.
- Explicit rounding modes are `exact`, `down`, `up`, and `half_up`; amounts are stored as AFN pul.
- These primitives are not yet connected to the assessment screen and must not be used for official calculations until the tariff/TC rules and all bases are validated and versioned.


## Assessment duty comparison screen
- The assessment page now includes a comparison workspace for saved assessments and each saved item.
- Users can enter fee code/name, previously collected amount, approved recalculated amount, approved basis, rate, source reference, and explanation for each fee.
- The comparison engine groups fee rows by assessment item and calculates undercharged, overcharged, equal, and net differences using integer AFN pul.
- In Electron, comparison snapshots are stored in SQLite and linked to the saved assessment; in browser mode they are stored locally in browser storage.
- The result is clearly marked as informational and pending authorized review. It does not create a violation, debt, or payment record.
- This interface accepts the approved recalculated fee amount as an input; it does not yet auto-derive it from a validated tariff/TC rules database. The approved fee rules and their legal bases must be entered/validated separately before automatic official calculation.


## Draft customs fee catalog
- The supplied fee table has been transcribed to `data/customs-fee-catalog.draft.json` for review only.
- All rows remain inactive and unapproved. The catalog is not connected to official calculations.
- Duplicate code 45 rows have separate internal IDs; blank rows remain incomplete.
- The 8-pair tire fee discrepancy (AFN 2,000 by unit multiplication versus AFN 1,000 shown) is explicitly blocked pending resolution.
- See `docs/CUSTOMS-FEE-CATALOG-REVIEW.md` for the approval gate and unresolved details.


## پایه پروتکل ارتباط همتا‌به‌همتا (P2P)
- ماژول آزمایشی `domain/peer-protocol.js` قالب نسخه‌دار رویدادها را تعریف می‌کند و امضای دیجیتال Ed25519 را بررسی می‌کند.
- پیام‌ها، ضمایم و تغییرات رکورد فقط در قالب داده رمز‌شده (ciphertext) پذیرفته می‌شوند؛ این ماژول خودش رمزگذاری یا انتقال شبکه را انجام نمی‌دهد.
- آزمایش‌های خودکار دستکاری پیام، امضای نادرست، پیام بدون رمزگذاری، قطعات ضمیمه نامعتبر و اندازه بیش از حد را بررسی می‌کنند.
- این فقط زیربنای پروتکل است؛ کشف دستگاه، جفت‌سازی امن، کلیدهای محافظت‌شده، رمزگذاری واقعی، اتصال شبکه، صف تحویل و احراز هویت کاربران هنوز پیاده‌سازی نشده‌اند.
- تا تکمیل و آزمایش این لایه‌ها، پیام‌رسان و همگام‌سازی چندکمپیوتری برای اطلاعات محرمانه قابل استفاده نیست.
- جزئیات در `docs/PEER-PROTOCOL.md` آمده است.

## پیام‌رسانی و ارتباط آفلاین P2P — وضعیت پیاده‌سازی
- قرارداد پیام‌های همتا به همتا و امضای رویدادها با Ed25519 در `domain/peer-protocol.js` پیاده‌سازی و آزمایش شده است.
- رمزنگاری متن پیام با AES-256-GCM در `domain/message-crypto.js` اضافه شده است؛ هر پیام nonce تصادفی جداگانه دارد و شناسه گفتگو نیز به داده احراز اصالت‌شده پیوند می‌خورد.
- آزمون‌ها دستکاری متن رمز‌شده، کلید نادرست، شناسه گفتگوی نادرست و محدودیت اندازه پیام را بررسی می‌کنند.
- **محدودیت مهم:** هنوز تبادل و نگهداری امن کلید مشترک، احراز هویت واقعی کاربران، جفت‌سازی دستگاه‌ها، سوکت شبکه، کشف همتا، ذخیره پیام‌ها و تحویل/رسید واقعی پیاده‌سازی نشده‌اند. بنابراین پیام‌رسان هنوز برای استفاده واقعی آماده نیست.
- جزئیات: `docs/PEER-PROTOCOL.md` و `docs/MESSAGE-ENCRYPTION.md`.

## جفت‌سازی دستگاه‌ها و توافق کلید — زیرساخت آزمایشی
- تولید هویت امضای Ed25519 و کلید تبادل X25519 برای هر دستگاه در `domain/device-pairing.js`.
- درخواست جفت‌سازی امضاشده، چالش تصادفی و اثرانگشت SHA-256 برای مقایسه دستی.
- پس از تأیید مستقل اثرانگشت، دو دستگاه می‌توانند کلید گفتگوی ۲۵۶ بیتی یکسان را با X25519 و HKDF-SHA-256 مشتق کنند.
- این کد هنوز کلید خصوصی را در حافظه امن سیستم‌عامل ذخیره نمی‌کند، فهرست دستگاه‌های مورد اعتماد ندارد و شبکه/رابط جفت‌سازی را اجرا نمی‌کند. امضای معتبر به‌تنهایی به معنی مجازبودن دستگاه در اداره نیست.
- جزئیات و محدودیت‌ها: `docs/DEVICE-PAIRING.md`.
