import express from 'express';
import {carsTable} from '../db/schema.js';
import {priceRanges } from '../db/schema.js';
import db from "../db/index.js";
import {eq,desc,and,lte,gte} from "drizzle-orm";

import { verifyToken, verifyOfficer } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/cars/checkin",  verifyToken, async(req,res) => {
    const { plate_number } = req.body;

    if (!plate_number) {
      return res.status(400).json({ error: "Plate number is required." });
    }

    // Check if car is already in the parking
    const existingCar = await db
      .select()
      .from(carsTable)
      .where(eq(carsTable.plate_number, plate_number))
      .orderBy(desc(carsTable.start_time))
      .limit(1);

    if (existingCar.length && existingCar[0].status === "in") {
      return res.status(400).json({ error: "Car is already checked in." });
    }

    const [result] = await db
        .insert(carsTable)
        .values({plate_number})
        .returning();
    return res.json({message: `new car with plate_number of: ${plate_number} is parked`,result})
});

router.post("/cars/checkout",  verifyToken,  async (req, res) => {
  const { plate_number } = req.body;

  if (!plate_number) {
    return res.status(400).json({ error: "Plate number is required." });
  }

  try {
    // Find car that hasn't checked out yet
    const [car] = await db
      .select()
      .from(carsTable)
      .where(eq(carsTable.plate_number, plate_number))
      .orderBy(desc(carsTable.start_time))
      .limit(1);

    if (!car) {
      return res.status(404).json({ error: "Car not found or already checked out." });
    }

    const end_time = new Date();
    const minutes = Math.ceil((end_time - car.start_time) / (1000 * 60));

    // Find price range
    const [range] = await db
      .select()
      .from(priceRanges)
      .where(and(
        lte(priceRanges.min_minutes, minutes),
        gte(priceRanges.max_minutes, minutes)
      ))
      .limit(1);

    if (!range) {
      return res.status(404).json({ error: "No price range found for duration." });
    }

    const price = Number(range.price);

    // Update the car record
    await db
      .update(carsTable)
      .set({ end_time, price,duration_minutes: minutes,status: "out" })
      .where(eq(carsTable.id, car.id));

    res.json({
      plate_number,
      duration_minutes: minutes,
      price,
      message: "Checkout successful",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});



router.get('/cars',  verifyToken, async (req,res) =>{
    const cars = await db.select({
      plate_number: carsTable.plate_number,
      start_time: carsTable.start_time,
      status: carsTable.status
      })
    .from(carsTable)
    .where(eq(carsTable.status, "in"))
    return res.json(cars);
});

export default router;