import { uuid, pgTable,varchar,timestamp,integer,numeric} from "drizzle-orm/pg-core";

export const carsTable = pgTable("cars", {
  id: uuid().defaultRandom().primaryKey(),
  plate_number: varchar('plate_number',{ length: 20 }).notNull(),
  start_time: timestamp('start_time').defaultNow().notNull(),
  end_time: timestamp('end_time'),
  duration_minutes: integer('duration_minutes'),
  status: varchar('status', { length: 10 }).default('in'),
  price: numeric('price', { precision: 10, scale: 2 })
});


export const priceRanges = pgTable("price_ranges", {
  id: uuid().defaultRandom().primaryKey(),
  min_minutes: integer('min_minutes').notNull(),
  max_minutes: integer('max_minutes').notNull(),
  price: numeric('price', { precision: 10, scale: 2 }).notNull()
});