import { uuid, pgTable,varchar,timestamp,integer,numeric} from "drizzle-orm/pg-core";

// Users table (for admins, attendants, and car owners)
export const usersTable = pgTable("users", {
  id: uuid().defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 100 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  role: varchar('role', { length: 20 }).default('officer').notNull(),  // 'admin' | 'officer'
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// PARKING SPOTS TABLE — manages actual slots
export const parkingSpots = pgTable("parking_spots", {
  id: uuid().defaultRandom().primaryKey(),
  spot_number: varchar("spot_number", { length: 10 }).notNull().unique(),
  status: varchar("status", { length: 15 }).default("available"), // available | occupied | reserved
  last_updated: timestamp("last_updated").defaultNow().notNull(),
});


// Cars table (linked to a user)
export const carsTable = pgTable("cars", {
  id: uuid().defaultRandom().primaryKey(),
  plate_number: varchar('plate_number',{ length: 20 }).notNull(),
  owner_name: varchar('owner_name', { length: 100 }),   //  optional car owner info
  owner_phone: varchar('owner_phone', { length: 20 }),  //  optional car owner contact
  spot_id: uuid("spot_id").references(() => parkingSpots.id), //  parking spot
  checked_in_by: uuid('checked_in_by').references(() => usersTable.id),  //  attendant who checked in
  checked_out_by: uuid('checked_out_by').references(() => usersTable.id), //  attendant who checked out
  start_time: timestamp('start_time').defaultNow().notNull(),
  end_time: timestamp('end_time'),
  duration_minutes: integer('duration_minutes'),
  status: varchar('status', { length: 10 }).default('in'),
  price: numeric('price', { precision: 10, scale: 2 })
});

// PRICE RANGES TABLE — defines pricing tiers
export const priceRanges = pgTable("price_ranges", {
  id: uuid().defaultRandom().primaryKey(),
  min_minutes: integer('min_minutes').notNull(),
  max_minutes: integer('max_minutes').notNull(),
  price: numeric('price', { precision: 10, scale: 2 }).notNull()
});

// PAYMENTS TABLE — records all payments
export const payments = pgTable("payments", {
  id: uuid().defaultRandom().primaryKey(),
  car_id: uuid("car_id").references(() => carsTable.id).notNull(),
  user_id: uuid("user_id").references(() => usersTable.id).notNull(), // attendant who collected payment
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  method: varchar("method", { length: 20 }).default("cash"), // cash | card | mobile
  paid_at: timestamp("paid_at").defaultNow().notNull(),
});

// PARKING CONFIG TABLE — admin-configurable parking rates
export const parkingConfig = pgTable("parking_config", {
  id: uuid().defaultRandom().primaryKey(),
  grace_period_mins: integer('grace_period_mins').default(15).notNull(),      // Free parking period
  short_stay_max_mins: integer('short_stay_max_mins').default(120).notNull(), // Up to 2 hours
  short_stay_rate: numeric('short_stay_rate', { precision: 10, scale: 2 }).default('50').notNull(), // 50 ETB
  mid_stay_max_mins: integer('mid_stay_max_mins').default(240).notNull(),     // Up to 4 hours
  mid_stay_rate: numeric('mid_stay_rate', { precision: 10, scale: 2 }).default('100').notNull(),    // 100 ETB
  daily_flat_rate: numeric('daily_flat_rate', { precision: 10, scale: 2 }).default('200').notNull(), // 200 ETB
  currency: varchar('currency', { length: 10 }).default('ETB').notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
  updated_by: uuid('updated_by').references(() => usersTable.id),
});