import {
  pgTable,
  serial,
  decimal,
  date,
  varchar,
  timestamp,
  integer,
  index,
} from 'drizzle-orm/pg-core';
import { employees } from './employees';

export const salaryHistory = pgTable('salary_history', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').notNull().references(() => employees.id),
  baseSalary: decimal('base_salary', { precision: 10, scale: 2 }).notNull(),
  overtimeRate: decimal('overtime_rate', { precision: 10, scale: 2 }).notNull(),
  effectiveFrom: date('effective_from').notNull(),
  effectiveTo: date('effective_to'),
  changeReason: varchar('change_reason', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  employeeIdx: index('idx_salary_history_employee').on(table.employeeId),
}));
