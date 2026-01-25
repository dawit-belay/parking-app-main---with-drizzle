// src/routes/adminRoutes.js
import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import 'dotenv/config';
import db from "../db/index.js";
import { usersTable } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { verifyToken, verifyAdmin, verifyReadAccess, blockDemoWrite } from "../middleware/authMiddleware.js";
import { 
  getParkingRates, 
  updateRates, 
  calculateParkingFee,
  initializeParkingRates 
} from "../utils/parkingFee.js";

const router = express.Router();

// Admin Login
router.post("/admin/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));

    if (!user || user.role !== "admin") {
      return res.status(401).json({ message: "Invalid email or not authorized." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid password." });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({ message: "Login successful", token,
        admin: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
     });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/admin/register-officer", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Check if officer already exists
    const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    if (existing) {
      return res.status(400).json({ message: "Officer already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await db.insert(usersTable).values({
      name,
      email,
      password: hashedPassword,
      role: "officer",
    });

    res.status(201).json({ message: "Officer registered successfully ✅" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


// ✅ Get All Officers
router.get("/admin/officers", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const officers = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
      })
      .from(usersTable)
      .where(eq(usersTable.role, "officer"));

    res.json({ officers });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Delete Officer by ID
router.delete("/admin/officer/:id", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if officer exists
    const [officer] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    if (!officer || officer.role !== "officer") {
      return res.status(404).json({ message: "Officer not found or not an officer" });
    }

    await db.delete(usersTable).where(eq(usersTable.id, id));
    res.json({ message: "Officer deleted successfully ❌" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


// Protected Admin Route
router.get("/admindashboard", verifyToken, verifyAdmin, (req, res) => {
  res.json({ message: `Welcome Admin ${req.user.email}`, adminOnlyData: "Secret Info" });
});

// =====================================================
// PARKING RATES MANAGEMENT ROUTES
// =====================================================

/**
 * GET /admin/rates - Get current parking rates configuration
 * Returns all configurable parking rate values
 * Accessible by admin, officer, and demo users
 */
router.get("/admin/rates", verifyToken, verifyReadAccess, async (req, res) => {
  try {
    const rates = await getParkingRates();
    res.json({
      message: "Current parking rates",
      rates: {
        gracePeriodMins: rates.gracePeriodMins,
        shortStayMaxMins: rates.shortStayMaxMins,
        shortStayRate: `${rates.shortStayRate} ${rates.currency}`,
        midStayMaxMins: rates.midStayMaxMins,
        midStayRate: `${rates.midStayRate} ${rates.currency}`,
        dailyFlatRate: `${rates.dailyFlatRate} ${rates.currency}`,
        currency: rates.currency
      }
    });
  } catch (err) {
    console.error("Error fetching parking rates:", err);
    res.status(500).json({ message: "Server error fetching rates" });
  }
});

/**
 * PUT /admin/rates - Update parking rates (Admin only)
 * Allows admin to customize all parking rate values
 * Body can include any combination of:
 * - gracePeriodMins: Free parking period in minutes
 * - shortStayMaxMins: Maximum minutes for short stay tier
 * - shortStayRate: Price for short stay in ETB
 * - midStayMaxMins: Maximum minutes for mid stay tier
 * - midStayRate: Price for mid stay in ETB
 * - dailyFlatRate: Daily flat rate price in ETB
 */
router.put("/admin/rates", verifyToken, blockDemoWrite, verifyAdmin, async (req, res) => {
  try {
    const {
      gracePeriodMins,
      shortStayMaxMins,
      shortStayRate,
      midStayMaxMins,
      midStayRate,
      dailyFlatRate
    } = req.body;

    // Validate that at least one field is provided
    if (
      gracePeriodMins === undefined &&
      shortStayMaxMins === undefined &&
      shortStayRate === undefined &&
      midStayMaxMins === undefined &&
      midStayRate === undefined &&
      dailyFlatRate === undefined
    ) {
      return res.status(400).json({ 
        message: "At least one rate field must be provided",
        availableFields: [
          "gracePeriodMins",
          "shortStayMaxMins", 
          "shortStayRate",
          "midStayMaxMins",
          "midStayRate",
          "dailyFlatRate"
        ]
      });
    }

    const result = await updateRates(
      { gracePeriodMins, shortStayMaxMins, shortStayRate, midStayMaxMins, midStayRate, dailyFlatRate },
      req.user.id
    );

    // Format response with ETB labels
    const config = result.config;
    res.json({
      message: result.message,
      updatedRates: {
        gracePeriodMins: config.gracePeriodMins,
        shortStayMaxMins: config.shortStayMaxMins,
        shortStayRate: `${config.shortStayRate} ETB`,
        midStayMaxMins: config.midStayMaxMins,
        midStayRate: `${config.midStayRate} ETB`,
        dailyFlatRate: `${config.dailyFlatRate} ETB`,
        updatedAt: config.updatedAt
      }
    });
  } catch (err) {
    console.error("Error updating parking rates:", err);
    if (err.message) {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: "Server error updating rates" });
  }
});

/**
 * POST /admin/rates/calculate - Preview fee calculation
 * Allows admin/demo to test fee calculation with current or custom rates
 * Body: { minutes: number, customRates?: object }
 */
router.post("/admin/rates/calculate", verifyToken, verifyReadAccess, async (req, res) => {
  try {
    const { minutes, customRates } = req.body;

    if (minutes === undefined || minutes < 0) {
      return res.status(400).json({ message: "Valid minutes value is required" });
    }

    const result = await calculateParkingFee(minutes, customRates);

    res.json({
      message: "Fee calculation preview",
      calculation: {
        inputMinutes: result.durationMinutes,
        tier: result.tier,
        fee: result.formattedPrice,
        ratesUsed: {
          gracePeriodMins: result.ratesApplied.gracePeriodMins,
          shortStayMaxMins: result.ratesApplied.shortStayMaxMins,
          shortStayRate: `${result.ratesApplied.shortStayRate} ETB`,
          midStayMaxMins: result.ratesApplied.midStayMaxMins,
          midStayRate: `${result.ratesApplied.midStayRate} ETB`,
          dailyFlatRate: `${result.ratesApplied.dailyFlatRate} ETB`
        }
      }
    });
  } catch (err) {
    console.error("Error calculating fee:", err);
    res.status(500).json({ message: "Server error calculating fee" });
  }
});

/**
 * POST /admin/rates/reset - Reset rates to defaults (Admin only)
 * Resets all parking rates to system defaults
 */
router.post("/admin/rates/reset", verifyToken, blockDemoWrite, verifyAdmin, async (req, res) => {
  try {
    const result = await updateRates(
      {
        gracePeriodMins: 15,
        shortStayMaxMins: 120,
        shortStayRate: 50,
        midStayMaxMins: 240,
        midStayRate: 100,
        dailyFlatRate: 200
      },
      req.user.id
    );

    res.json({
      message: "Parking rates reset to defaults",
      defaultRates: {
        gracePeriodMins: 15,
        shortStayMaxMins: 120,
        shortStayRate: "50 ETB",
        midStayMaxMins: 240,
        midStayRate: "100 ETB",
        dailyFlatRate: "200 ETB"
      }
    });
  } catch (err) {
    console.error("Error resetting rates:", err);
    res.status(500).json({ message: "Server error resetting rates" });
  }
});

export default router;
