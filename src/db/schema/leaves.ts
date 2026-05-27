import {
  pgTable,
  serial,
  varchar,
  boolean,
  timestamp,
  integer,
  decimal,
  date,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { leaveStatusEnum } from './enums';
import { companies } from './companies';
import { employees } from './employees';

// أنواع الإجازات
export const leaveTypes = pgTable('leave_types', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull().references(() => companies.id),
  name: varchar('name', { length: 100 }).notNull(),
  daysPerYear: integer('days_per_year').notNull(),
  isPaid: boolean('is_paid').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  companyIdx: index('idx_leave_types_company').on(table.companyId),
}));

// طلبات الإجازات
export const leaveRequests = pgTable('leave_requests', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull().references(() => companies.id),
  employeeId: integer('employee_id').notNull().references(() => employees.id),
  leaveTypeId: integer('leave_type_id').notNull().references(() => leaveTypes.id),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  totalDays: decimal('total_days', { precision: 3, scale: 1 }).notNull(),
  status: leaveStatusEnum('status').notNull().default('PENDING'),
  reason: varchar('reason', { length: 500 }),
  approvedBy: integer('approved_by'),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  companyEmployeeIdx: index('idx_leave_requests_company_employee')
    .on(table.companyId, table.employeeId),
  companyStatusIdx: index('idx_leave_requests_status')
    .on(table.companyId, table.status),
}));

// رصيد الإجازات
export const leaveBalances = pgTable('leave_balances', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').notNull().references(() => employees.id),
  leaveTypeId: integer('leave_type_id').notNull().references(() => leaveTypes.id),
  year: integer('year').notNull(),
  totalDays: decimal('total_days', { precision: 3, scale: 1 }).notNull(),
  usedDays: decimal('used_days', { precision: 3, scale: 1 }).notNull().default('0'),
  remainingDays: decimal('remaining_days', { precision: 3, scale: 1 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueBalanceIdx: uniqueIndex('idx_leave_balances_unique')
    .on(table.employeeId, table.leaveTypeId, table.year),
}));
