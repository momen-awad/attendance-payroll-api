import {
  pgTable,
  serial,
  varchar,
  boolean,
  timestamp,
  integer,
} from 'drizzle-orm/pg-core';

export const companies = pgTable('companies', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  timezone: varchar('timezone', { length: 50 }).notNull().default('UTC'),
  currency: varchar('currency_code', { length: 3 }).notNull().default('EGP'),
  isActive: boolean('is_active').notNull().default(true),
  subscriptionPlan: varchar('subscription_plan', { length: 50 }),
  maxEmployees: integer('max_employees'),
  phone: varchar('phone', { length: 20 }),
  address: varchar('address', { length: 500 }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
