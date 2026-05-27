import {
  pgTable,
  serial,
  varchar,
  boolean,
  timestamp,
  integer,
  date,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { companies } from './companies';

export const holidays = pgTable('holidays', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull().references(() => companies.id),
  name: varchar('name', { length: 100 }).notNull(),
  date: date('date').notNull(),
  isRecurring: boolean('is_recurring').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  companyIdx: index('idx_holidays_company').on(table.companyId),
  uniqueHolidayIdx: uniqueIndex('idx_holidays_unique').on(table.companyId, table.date),
}));
