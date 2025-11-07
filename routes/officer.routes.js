// routes/officer.routes.js
import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import "dotenv/config";
import db from "../db/index.js";
import { usersTable } from "../db/schema.js";
import { eq } from "drizzle-orm";

const router = express.Router();

// Officer login
router.post("/officer/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const [officer] = await db.select().from(usersTable).where(eq(usersTable.email, email));

    if (!officer || officer.role !== "officer") {
      return res.status(401).json({ message: "Invalid email or not an officer." });
    }

    const isMatch = await bcrypt.compare(password, officer.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid password." });
    }

    const token = jwt.sign(
      { id: officer.id, email: officer.email, role: officer.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: officer.id,
        name: officer.name,
        email: officer.email,
        role: officer.role
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
