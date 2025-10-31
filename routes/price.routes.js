import express from 'express';
import {priceRanges,carsTable} from '../db/schema.js';
import db from "../db/index.js";
import {eq,sql,isNotNull} from "drizzle-orm";

const router = express.Router();

router.post("/admin/price", async(req,res) => {
    const { min_minutes, max_minutes,price } = req.body;

    if (
      min_minutes == null ||
      max_minutes == null ||
      price == null ||
      min_minutes >= max_minutes
    ) {
      return res.status(400).json({ error: "Invalid range or price." });
    }

   // Insert new range
    const [newRange] = await db
      .insert(priceRanges)
      .values({ min_minutes, max_minutes, price })
      .returning();

    res.json({ message: "Price range added successfully", range: newRange });
});


router.get('/admin/price',async (req,res) =>{
    const ranges = await db.select().from(priceRanges).orderBy(priceRanges.min_minutes);
    if (ranges.length === 0){
        return res.status(404).json({ error: "no price range found." });
    }
    return res.json(ranges);
});


//  UPDATE A PRICE RANGE
// -----------------------------------------
router.put("/admin/price/:id", async (req, res) => {
    const { id } = req.params;
    const { min_minutes, max_minutes, price } = req.body;

    const [updatedRange] = await db
      .update(priceRanges)
      .set({ min_minutes, max_minutes, price })
      .where(eq(priceRanges.id, id))
      .returning();

    if (!updatedRange)
      return res.status(404).json({ error: "Price range not found." });

    res.json({ message: "Price range updated successfully", range: updatedRange });
  });



  router.delete("/admin/price/:id", async (req, res) => {
    const { id } = req.params;

    const deleted = await db
      .delete(priceRanges)
      .where(eq(priceRanges.id, id))
      .returning();

    if (!deleted.length)
      return res.status(404).json({ error: "Price range not found." });

    res.json({ message: "Price range deleted successfully" });
   });


   // GET PRICE BY DURATION
    
    router.get("/admin/price/by-duration", async (req, res) => {
        const minutes = parseInt(req.query.minutes);
        if (isNaN(minutes) || minutes < 0)
        return res.status(400).json({ error: "Invalid minutes value." });

        const ranges = await db.select().from(priceRanges);
        const range = ranges.find(
        (r) => minutes >= r.min_minutes && minutes <= r.max_minutes
        );

        if (!range)
        return res.status(404).json({ error: "No price range found for this duration." });

        res.json({
        minutes,
        price: range.price,
        range: { min: range.min_minutes, max: range.max_minutes },
        });
    });

    // GET /admin/report
    router.get("/admin/report", async (req, res) => {
      try {
        const results = await db.execute(sql`
          SELECT
            DATE("end_time") AS date,
            COUNT(id) AS total_cars,
            SUM(price) AS total_revenue,
            AVG(EXTRACT(EPOCH FROM ("end_time" - "start_time")) / 60) AS avg_stay_minutes
          FROM cars
          WHERE "end_time" IS NOT NULL
          GROUP BY DATE("end_time")
          ORDER BY DATE("end_time") DESC
          LIMIT 30;
        `);

        res.json(results.rows);
      } catch (error) {
        console.error("Error generating report:", error);
        res.status(500).json({ message: "Error generating report" });
      }
    });

  
export default router;