import {
  pgTable,
  serial,
  varchar,
  timestamp,
  integer,
  decimal,
  date,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { attendanceStatusEnum, attendanceSourceEnum } from './enums';
import { companies } from './companies';
import { employees } from './employees';
import { shifts } from './shifts';

// الحضور اليومي (ملخص اليوم)
export const attendanceDays = pgTable('attendance_days', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull().references(() => companies.id),
  employeeId: integer('employee_id').notNull().references(() => employees.id),
  shiftId: integer('shift_id').references(() => shifts.id),
  date: date('date').notNull(),
  status: attendanceStatusEnum('status').notNull().default('PRESENT'),
  totalWorkMinutes: integer('total_work_minutes').notNull().default(0),
  totalBreakMinutes: integer('total_break_minutes').notNull().default(0),
  lateMinutes: integer('late_minutes').notNull().default(0),
  earlyLeaveMinutes: integer('early_leave_minutes').notNull().default(0),
  overtimeMinutes: integer('overtime_minutes').notNull().default(0),
  firstCheckIn: timestamp('first_check_in', { withTimezone: true }),
  lastCheckOut: timestamp('last_check_out', { withTimezone: true }),
  source: attendanceSourceEnum('source'),
  notes: varchar('notes', { length: 500 }),
  modifiedBy: integer('modified_by'),
  modificationReason: varchar('modification_reason', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  companyEmployeeDateIdx: uniqueIndex('idx_attendance_days_unique')
    .on(table.companyId, table.employeeId, table.date, table.shiftId),
  companyDateIdx: index('idx_attendance_days_company_date')
    .on(table.companyId, table.date),
  companyStatusIdx: index('idx_attendance_days_status')
    .on(table.companyId, table.status),
}));

// جلسات الحضور (التفاصيل)
export const attendanceSessions = pgTable('attendance_sessions', {
  id: serial('id').primaryKey(),
  attendanceDayId: integer('attendance_day_id').notNull().references(() => attendanceDays.id),
  checkInTime: timestamp('check_in_time', { withTimezone: true }).notNull(),
  checkOutTime: timestamp('check_out_time', { withTimezone: true }),
  workMinutes: integer('work_minutes'),
  source: attendanceSourceEnum('source'),
  checkInLatitude: decimal('check_in_lat', { precision: 10, scale: 8 }),
  checkInLongitude: decimal('check_in_lng', { precision: 11, scale: 8 }),
  checkOutLatitude: decimal('check_out_lat', { precision: 10, scale: 8 }),
  checkOutLongitude: decimal('check_out_lng', { precision: 11, scale: 8 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  attendanceDayIdx: index('idx_sessions_attendance_day').on(table.attendanceDayId),
}));
