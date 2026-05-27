import {
  pgTable,
  serial,
  boolean,
  timestamp,
  integer,
  date,
  index,
} from 'drizzle-orm/pg-core';
import { employees } from './employees';
import { shifts } from './shifts';

export const employeeShifts = pgTable('employee_shifts', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').notNull().references(() => employees.id),
  shiftId: integer('shift_id').notNull().references(() => shifts.id),
  effectiveFrom: date('effective_from').notNull(),
  effectiveTo: date('effective_to'),
  isCurrent: boolean('is_current').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  employeeIdx: index('idx_employee_shifts_employee').on(table.employeeId),
  shiftIdx: index('idx_employee_shifts_shift').on(table.shiftId),
}));
