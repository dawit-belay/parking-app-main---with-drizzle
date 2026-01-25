import db from "../db/index.js";
import { parkingConfig } from "../db/schema.js";
import { eq } from "drizzle-orm";

// Default parking rates configuration
export const defaultParkingRates = {
  gracePeriodMins: 15,      // Free parking period (default: 15 minutes)
  shortStayMaxMins: 120,    // Short stay threshold (default: 2 hours)
  shortStayRate: 50,        // Short stay rate (default: 50 ETB)
  midStayMaxMins: 240,      // Mid stay threshold (default: 4 hours)
  midStayRate: 100,         // Mid stay rate (default: 100 ETB)
  dailyFlatRate: 200,       // Daily flat rate (default: 200 ETB)
  currency: 'ETB'
};

/**
 * Fetches the current parking configuration from the database
 * Falls back to default values if no config exists
 * @returns {Promise<Object>} The parking rates configuration
 */
export async function getParkingRates() {
  try {
    const [config] = await db.select().from(parkingConfig).limit(1);
    
    if (!config) {
      return defaultParkingRates;
    }

    return {
      gracePeriodMins: config.grace_period_mins,
      shortStayMaxMins: config.short_stay_max_mins,
      shortStayRate: Number(config.short_stay_rate),
      midStayMaxMins: config.mid_stay_max_mins,
      midStayRate: Number(config.mid_stay_rate),
      dailyFlatRate: Number(config.daily_flat_rate),
      currency: config.currency
    };
  } catch (error) {
    console.error("Error fetching parking rates:", error);
    return defaultParkingRates;
  }
}

/**
 * Calculates the parking fee based on duration and configurable rates
 * @param {number} durationMinutes - The parking duration in minutes
 * @param {Object} rates - Optional custom rates object, fetches from DB if not provided
 * @returns {Promise<Object>} Object containing fee, duration, tier, and formatted price
 */
export async function calculateParkingFee(durationMinutes, rates = null) {
  // Fetch rates from database if not provided
  const parkingRates = rates || await getParkingRates();
  
  const {
    gracePeriodMins,
    shortStayMaxMins,
    shortStayRate,
    midStayMaxMins,
    midStayRate,
    dailyFlatRate,
    currency
  } = parkingRates;

  let fee = 0;
  let tier = '';
  let days = 0;

  // Minutes in a day (24 hours)
  const MINUTES_PER_DAY = 1440;

  // Grace period - free parking
  if (durationMinutes <= gracePeriodMins) {
    fee = 0;
    tier = 'grace_period';
  }
  // Short stay (after grace period, up to short stay max)
  else if (durationMinutes <= shortStayMaxMins) {
    fee = shortStayRate;
    tier = 'short_stay';
  }
  // Mid stay (after short stay max, up to mid stay max)
  else if (durationMinutes <= midStayMaxMins) {
    fee = midStayRate;
    tier = 'mid_stay';
  }
  // Daily flat rate (beyond mid stay max) - multiplied for multi-day stays
  else {
    // Calculate number of days (minimum 1 day, then add for each additional 24 hours)
    days = Math.ceil(durationMinutes / MINUTES_PER_DAY);
    fee = dailyFlatRate * days;
    tier = days > 1 ? 'multi_day' : 'daily';
  }

  return {
    fee,
    durationMinutes,
    tier,
    days: days > 0 ? days : undefined,
    formattedPrice: `${fee} ${currency}`,
    currency,
    ratesApplied: {
      gracePeriodMins,
      shortStayMaxMins,
      shortStayRate,
      midStayMaxMins,
      midStayRate,
      dailyFlatRate
    }
  };
}

/**
 * Updates the parking rates in the database (Admin function)
 * @param {Object} newRates - Object containing the new rate values
 * @param {string} adminId - The ID of the admin making the update
 * @returns {Promise<Object>} The updated configuration
 */
export async function updateRates(newRates, adminId = null) {
  const {
    gracePeriodMins,
    shortStayMaxMins,
    shortStayRate,
    midStayMaxMins,
    midStayRate,
    dailyFlatRate
  } = newRates;

  // Validate the rate values
  if (gracePeriodMins !== undefined && (gracePeriodMins < 0 || !Number.isInteger(gracePeriodMins))) {
    throw new Error('Grace period must be a non-negative integer');
  }
  if (shortStayMaxMins !== undefined && shortStayMaxMins <= (gracePeriodMins || 0)) {
    throw new Error('Short stay max must be greater than grace period');
  }
  if (midStayMaxMins !== undefined && midStayMaxMins <= (shortStayMaxMins || 0)) {
    throw new Error('Mid stay max must be greater than short stay max');
  }
  if (shortStayRate !== undefined && shortStayRate < 0) {
    throw new Error('Short stay rate must be non-negative');
  }
  if (midStayRate !== undefined && midStayRate < 0) {
    throw new Error('Mid stay rate must be non-negative');
  }
  if (dailyFlatRate !== undefined && dailyFlatRate < 0) {
    throw new Error('Daily flat rate must be non-negative');
  }

  // Check if config exists
  const [existingConfig] = await db.select().from(parkingConfig).limit(1);

  const updateData = {
    ...(gracePeriodMins !== undefined && { grace_period_mins: gracePeriodMins }),
    ...(shortStayMaxMins !== undefined && { short_stay_max_mins: shortStayMaxMins }),
    ...(shortStayRate !== undefined && { short_stay_rate: String(shortStayRate) }),
    ...(midStayMaxMins !== undefined && { mid_stay_max_mins: midStayMaxMins }),
    ...(midStayRate !== undefined && { mid_stay_rate: String(midStayRate) }),
    ...(dailyFlatRate !== undefined && { daily_flat_rate: String(dailyFlatRate) }),
    updated_at: new Date(),
    ...(adminId && { updated_by: adminId })
  };

  let result;

  if (existingConfig) {
    // Update existing config by id
    [result] = await db
      .update(parkingConfig)
      .set(updateData)
      .where(eq(parkingConfig.id, existingConfig.id))
      .returning();
  } else {
    // Insert new config with defaults + updates
    [result] = await db
      .insert(parkingConfig)
      .values({
        grace_period_mins: gracePeriodMins ?? defaultParkingRates.gracePeriodMins,
        short_stay_max_mins: shortStayMaxMins ?? defaultParkingRates.shortStayMaxMins,
        short_stay_rate: String(shortStayRate ?? defaultParkingRates.shortStayRate),
        mid_stay_max_mins: midStayMaxMins ?? defaultParkingRates.midStayMaxMins,
        mid_stay_rate: String(midStayRate ?? defaultParkingRates.midStayRate),
        daily_flat_rate: String(dailyFlatRate ?? defaultParkingRates.dailyFlatRate),
        ...(adminId && { updated_by: adminId })
      })
      .returning();
  }

  return {
    message: 'Parking rates updated successfully',
    config: {
      gracePeriodMins: result.grace_period_mins,
      shortStayMaxMins: result.short_stay_max_mins,
      shortStayRate: Number(result.short_stay_rate),
      midStayMaxMins: result.mid_stay_max_mins,
      midStayRate: Number(result.mid_stay_rate),
      dailyFlatRate: Number(result.daily_flat_rate),
      currency: result.currency,
      updatedAt: result.updated_at
    }
  };
}

/**
 * Initializes default parking rates if none exist in the database
 * Call this during application startup
 */
export async function initializeParkingRates() {
  try {
    const [existingConfig] = await db.select().from(parkingConfig).limit(1);
    
    if (!existingConfig) {
      await db.insert(parkingConfig).values({
        grace_period_mins: defaultParkingRates.gracePeriodMins,
        short_stay_max_mins: defaultParkingRates.shortStayMaxMins,
        short_stay_rate: String(defaultParkingRates.shortStayRate),
        mid_stay_max_mins: defaultParkingRates.midStayMaxMins,
        mid_stay_rate: String(defaultParkingRates.midStayRate),
        daily_flat_rate: String(defaultParkingRates.dailyFlatRate),
        currency: defaultParkingRates.currency
      });
      console.log('Default parking rates initialized');
    }
  } catch (error) {
    console.error('Error initializing parking rates:', error);
  }
}
