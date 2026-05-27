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
import { companies } from './companies';
import { departments } from './departments';

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull().references(() => companies.id),
  departmentId: integer('department_id').references(() => departments.id),
  employeeCode: varchar('employee_code', { length: 50 }),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }),
  phone: varchar('phone', { length: 20 }),
  nationalId: varchar('national_id', { length: 50 }),
  baseSalary: decimal('base_salary', { precision: 10, scale: 2 }).notNull(),
  hoursPerDay: decimal('hours_per_day', { precision: 5, scale: 2 }).notNull(),
  overtimeRate: decimal('overtime_rate', { precision: 10, scale: 2 }).notNull(),
  bankAccount: varchar('bank_account', { length: 50 }),
  hireDate: date('hire_date'),
  terminationDate: date('termination_date'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  companyIdx: index('idx_employees_company').on(table.companyId),
  companyActiveIdx: index('idx_employees_active').on(table.companyId, table.isActive),
  companyCodeIdx: uniqueIndex('idx_employees_code').on(table.companyId, table.employeeCode),
}));
