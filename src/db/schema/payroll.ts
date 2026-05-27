import {
  pgTable,
  serial,
  varchar,
  timestamp,
  integer,
  decimal,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { paymentStatusEnum, adjustmentTypeEnum } from './enums';
import { companies } from './companies';
import { employees } from './employees';

// الرواتب الشهرية
export const payrolls = pgTable('payrolls', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull().references(() => companies.id),
  employeeId: integer('employee_id').notNull().references(() => employees.id),
  month: integer('month').notNull(),
  year: integer('year').notNull(),
  workingDays: integer('working_days').notNull(),
  actualWorkingDays: integer('actual_working_days').notNull(),
  absentDays: integer('absent_days').notNull().default(0),
  baseSalary: decimal('base_salary', { precision: 10, scale: 2 }).notNull(),
  totalHours: decimal('total_hours', { precision: 6, scale: 2 }).notNull(),
  overtimeHours: decimal('overtime_hours', { precision: 6, scale: 2 }).notNull(),
  overtimePay: decimal('overtime_pay', { precision: 10, scale: 2 }).notNull().default('0'),
  grossSalary: decimal('gross_salary', { precision: 10, scale: 2 }).notNull(),
  bonuses: decimal('bonuses', { precision: 10, scale: 2 }).notNull().default('0'),
  deductions: decimal('deductions', { precision: 10, scale: 2 }).notNull().default('0'),
  lateDeductions: decimal('late_deductions', { precision: 10, scale: 2 }).notNull().default('0'),
  netSalary: decimal('net_salary', { precision: 10, scale: 2 }).notNull(),
  paymentStatus: paymentStatusEnum('payment_status').notNull().default('DRAFT'),
  calculatedAt: timestamp('calculated_at', { withTimezone: true }),
  approvedBy: integer('approved_by'),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  paidAt: timestamp('paid_at', { withTimezone: true }),
  paymentMethod: varchar('payment_method', { length: 50 }),
  paymentReference: varchar('payment_reference', { length: 100 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  companyPeriodIdx: index('idx_payrolls_company_period')
    .on(table.companyId, table.year, table.month),
  companyStatusIdx: index('idx_payrolls_status')
    .on(table.companyId, table.paymentStatus),
  uniquePayrollIdx: uniqueIndex('idx_payrolls_unique')
    .on(table.companyId, table.employeeId, table.month, table.year),
}));

// تعديلات الرواتب (مكافآت وخصومات)
export const payrollAdjustments = pgTable('payroll_adjustments', {
  id: serial('id').primaryKey(),
  payrollId: integer('payroll_id').notNull().references(() => payrolls.id),
  type: adjustmentTypeEnum('type').notNull(),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  reason: varchar('reason', { length: 500 }),
  createdBy: integer('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  payrollIdx: index('idx_adjustments_payroll').on(table.payrollId),
}));
