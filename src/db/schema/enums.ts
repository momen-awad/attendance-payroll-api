import { pgEnum } from 'drizzle-orm/pg-core';

// صلاحيات المستخدمين
export const userRoleEnum = pgEnum('user_role', [
  'SUPER_ADMIN',    // مدير المنصة (أنت)
  'COMPANY_ADMIN',  // مدير الشركة
  'HR_MANAGER',     // مسؤول الموارد البشرية
  'EMPLOYEE',       // موظف عادي
]);

// حالة الحضور
export const attendanceStatusEnum = pgEnum('attendance_status', [
  'PRESENT',      // حاضر
  'ABSENT',       // غايب
  'LATE',         // متأخر
  'EARLY_LEAVE',  // انصرف بدري
  'HALF_DAY',     // نص يوم
  'ON_LEAVE',     // إجازة
  'HOLIDAY',      // عطلة رسمية
]);

// مصدر تسجيل الحضور
export const attendanceSourceEnum = pgEnum('attendance_source', [
  'BIOMETRIC',   // بصمة
  'MANUAL',      // يدوي (HR سجّله)
  'MOBILE_GPS',  // من الموبايل بالـ GPS
  'QR_CODE',     // مسح QR Code
  'WEB',         // من الويب
]);

// حالة الراتب
export const paymentStatusEnum = pgEnum('payment_status', [
  'DRAFT',       // مسودة (لسه بيتحسب)
  'CALCULATED',  // اتحسب
  'APPROVED',    // اتوافق عليه
  'PAID',        // اتصرف
  'CANCELLED',   // ملغي
]);

// نوع تعديل الراتب
export const adjustmentTypeEnum = pgEnum('adjustment_type', [
  'BONUS',             // مكافأة
  'DEDUCTION',         // خصم
  'TAX',               // ضريبة
  'INSURANCE',         // تأمينات
  'LOAN_INSTALLMENT',  // قسط سلفة
  'PENALTY',           // جزاء
  'COMMISSION',        // عمولة
  'ALLOWANCE',         // بدل
]);

// حالة طلب الإجازة
export const leaveStatusEnum = pgEnum('leave_status', [
  'PENDING',    // معلّق (في انتظار الموافقة)
  'APPROVED',   // موافق عليه
  'REJECTED',   // مرفوض
  'CANCELLED',  // ملغي
]);
