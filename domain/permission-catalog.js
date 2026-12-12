"use strict";
const PERMISSION_GROUPS=[
  {
    "id": "dashboard",
    "name": "داشبورد",
    "items": [
      {
        "key": "dashboard.view",
        "label": "مشاهده داشبورد"
      },
      {
        "key": "dashboard.stats",
        "label": "مشاهده آمار مدیریتی"
      }
    ]
  },
  {
    "id": "declarations",
    "name": "اسناد و اظهارنامه‌ها",
    "items": [
      {
        "key": "declarations.view",
        "label": "مشاهده"
      },
      {
        "key": "declarations.create",
        "label": "ثبت جدید"
      },
      {
        "key": "declarations.edit",
        "label": "ویرایش"
      },
      {
        "key": "declarations.delete",
        "label": "حذف"
      },
      {
        "key": "declarations.approve",
        "label": "تأیید"
      }
    ]
  },
  {
    "id": "assessment",
    "name": "سنجش و ارزیابی",
    "items": [
      {
        "key": "assessment.view",
        "label": "مشاهده سنجش‌ها"
      },
      {
        "key": "assessment.create",
        "label": "ایجاد سنجش"
      },
      {
        "key": "assessment.temporary",
        "label": "ذخیره موقت اقلام"
      },
      {
        "key": "assessment.edit",
        "label": "ویرایش سنجش"
      },
      {
        "key": "assessment.finalize",
        "label": "نهایی‌سازی سنجش"
      },
      {
        "key": "assessment.history",
        "label": "مشاهده تاریخچه"
      }
    ]
  },
  {
    "id": "companies",
    "name": "شرکت‌ها و واردکنندگان",
    "items": [
      {
        "key": "companies.view",
        "label": "مشاهده"
      },
      {
        "key": "companies.create",
        "label": "ثبت شرکت"
      },
      {
        "key": "companies.edit",
        "label": "ویرایش"
      },
      {
        "key": "companies.deactivate",
        "label": "غیرفعال‌سازی"
      }
    ]
  },
  {
    "id": "violations",
    "name": "تخلفات",
    "items": [
      {
        "key": "violations.view",
        "label": "مشاهده"
      },
      {
        "key": "violations.create",
        "label": "ثبت مورد"
      },
      {
        "key": "violations.review",
        "label": "تغییر وضعیت بررسی"
      },
      {
        "key": "violations.confirm",
        "label": "تأیید مورد"
      },
      {
        "key": "violations.amount",
        "label": "تعیین یا تغییر مبلغ تأییدشده"
      }
    ]
  },
  {
    "id": "payments",
    "name": "پرداخت‌ها و عواید",
    "items": [
      {
        "key": "payments.view",
        "label": "مشاهده پرداخت‌ها"
      },
      {
        "key": "payments.create",
        "label": "ثبت پرداخت"
      },
      {
        "key": "payments.balance",
        "label": "مشاهده باقی‌مانده"
      },
      {
        "key": "payments.reports",
        "label": "گزارش پرداخت‌ها"
      }
    ]
  },
  {
    "id": "employees",
    "name": "کارمندان",
    "items": [
      {
        "key": "employees.view",
        "label": "مشاهده کارمندان"
      },
      {
        "key": "employees.create",
        "label": "ثبت کارمند"
      },
      {
        "key": "employees.edit",
        "label": "ویرایش مشخصات"
      },
      {
        "key": "employees.permissions",
        "label": "تخصیص صلاحیت‌ها"
      },
      {
        "key": "employees.deactivate",
        "label": "غیرفعال‌سازی"
      }
    ]
  },
  {
    "id": "reports",
    "name": "گزارش‌ها",
    "items": [
      {
        "key": "reports.view",
        "label": "مشاهده گزارش‌ها"
      },
      {
        "key": "reports.customs",
        "label": "گزارش گمرک مشخص"
      },
      {
        "key": "reports.all",
        "label": "گزارش تمام گمرک‌ها"
      },
      {
        "key": "reports.export",
        "label": "خروجی Excel/CSV"
      },
      {
        "key": "reports.print",
        "label": "چاپ گزارش"
      }
    ]
  },
  {
    "id": "tasks",
    "name": "وظایف و پیگیری",
    "items": [
      {
        "key": "tasks.view",
        "label": "مشاهده وظایف"
      },
      {
        "key": "tasks.create",
        "label": "ایجاد وظیفه"
      },
      {
        "key": "tasks.assign",
        "label": "تخصیص پرونده"
      },
      {
        "key": "tasks.reassign",
        "label": "تغییر مسئول"
      },
      {
        "key": "tasks.close",
        "label": "بستن وظیفه"
      }
    ]
  },
  {
    "id": "audit",
    "name": "تاریخچه و نظارت",
    "items": [
      {
        "key": "audit.view",
        "label": "مشاهده تاریخچه"
      },
      {
        "key": "audit.changes",
        "label": "مشاهده تغییرات"
      },
      {
        "key": "audit.payments",
        "label": "مشاهده رویدادهای مالی"
      },
      {
        "key": "audit.users",
        "label": "مشاهده فعالیت کاربران"
      }
    ]
  },
  {
    "id": "users",
    "name": "حساب‌ها و صلاحیت‌ها",
    "items": [
      {
        "key": "users.view",
        "label": "مشاهده کاربران"
      },
      {
        "key": "users.create",
        "label": "ایجاد حساب"
      },
      {
        "key": "users.roles",
        "label": "تغییر نقش‌ها"
      },
      {
        "key": "users.permissions",
        "label": "تخصیص صلاحیت کاربران"
      },
      {
        "key": "users.deactivate",
        "label": "غیرفعال‌سازی حساب"
      }
    ]
  },
  {
    "id": "messaging",
    "name": "پیام‌رسان داخلی",
    "items": [
      {
        "key": "messaging.view",
        "label": "مشاهده پیام‌رسان"
      },
      {
        "key": "messaging.send_private",
        "label": "ارسال پیام خصوصی"
      },
      {
        "key": "messaging.send_group",
        "label": "ارسال پیام گروهی"
      },
      {
        "key": "messaging.create_group",
        "label": "ایجاد گروه"
      },
      {
        "key": "messaging.manage_group",
        "label": "مدیریت اعضای گروه"
      },
      {
        "key": "messaging.send_announcement",
        "label": "ارسال اعلان عمومی"
      },
      {
        "key": "messaging.send_attachment",
        "label": "ارسال فایل و ضمیمه"
      },
      {
        "key": "messaging.download_attachment",
        "label": "دریافت فایل و ضمیمه"
      },
      {
        "key": "messaging.edit_own",
        "label": "ویرایش پیام خود (در مهلت مجاز)"
      },
      {
        "key": "messaging.delete_own",
        "label": "حذف پیام خود (در مهلت مجاز)"
      },
      {
        "key": "messaging.moderate",
        "label": "مدیریت پیام‌ها طبق پالیسی"
      }
    ]
  },
  {
    "id": "activity",
    "name": "نظارت بر فعالیت کارمندان",
    "items": [
      {
        "key": "activity.view_live",
        "label": "مشاهده وضعیت آنلاین و فعالیت زنده"
      },
      {
        "key": "activity.view_history",
        "label": "مشاهده تاریخچه فعالیت"
      },
      {
        "key": "activity.view_details",
        "label": "مشاهده جزئیات رویدادها"
      },
      {
        "key": "activity.export",
        "label": "استخراج گزارش فعالیت"
      },
      {
        "key": "activity.manage_alerts",
        "label": "تنظیم اعلان‌های نظارتی"
      }
    ]
  },
  {
    "id": "sync",
    "name": "شبکه و همگام‌سازی",
    "items": [
      {
        "key": "sync.view_peers",
        "label": "مشاهده دستگاه‌های متصل"
      },
      {
        "key": "sync.pair_device",
        "label": "جفت‌سازی دستگاه جدید"
      },
      {
        "key": "sync.approve_device",
        "label": "تأیید اتصال دستگاه"
      },
      {
        "key": "sync.sync_receive",
        "label": "دریافت تغییرات همگام‌شده"
      },
      {
        "key": "sync.sync_send",
        "label": "ارسال تغییرات همگام‌شده"
      },
      {
        "key": "sync.resolve_conflict",
        "label": "حل تعارض اطلاعات"
      },
      {
        "key": "sync.manage_backup",
        "label": "مدیریت نسخه‌های پشتیبان"
      }
    ]
  },
  {
    "id": "settings",
    "name": "تنظیمات سیستم",
    "items": [
      {
        "key": "settings.view",
        "label": "مشاهده تنظیمات"
      },
      {
        "key": "settings.general",
        "label": "تغییر تنظیمات عمومی"
      },
      {
        "key": "settings.units",
        "label": "مدیریت واحدها و گمرک‌ها"
      },
      {
        "key": "settings.formulas",
        "label": "تغییر ضرایب و فرمول‌های مصوب"
      }
    ]
  }
];
const PERMISSIONS=Object.freeze(PERMISSION_GROUPS.flatMap(group=>group.items.map(item=>Object.freeze({key:item.key,module:group.id,label:item.label}))));
const PERMISSION_KEYS=new Set(PERMISSIONS.map(item=>item.key));
module.exports={PERMISSION_GROUPS,PERMISSIONS,PERMISSION_KEYS};
