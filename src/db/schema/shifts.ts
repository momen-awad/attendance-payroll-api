import {
  pgTable,
  serial,
  varchar,
  boolean,
  timestamp,
  integer,
  time,
  index,
} from 'drizzle-orm/pg-core';
import { companies } from './companies';

export const shifts = pgTable('shifts', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull().references(() => companies.id),
  name: varchar('name', { length: 100 }).notNull(),
  startTime: time('start_time').notNull(),
  endTime: time('end_time').notNull(),
  isOvernight: boolean('is_overnight').notNull().default(false),
  breakDurationMinutes: integer('break_duration_minutes').notNull().default(0),
  gracePeriodMinutes: integer('grace_period_minutes').notNull().default(15),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  companyIdx: index('idx_shifts_company').on(table.companyId),
}));
