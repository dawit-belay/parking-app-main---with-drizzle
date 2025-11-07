// src/routes/adminRoutes.js
import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import 'dotenv/config';
import db from "../db/index.js";
import { usersTable } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { verifyToken, verifyAdmin } from "../middleware/authMiddleware.js";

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

export default router;
