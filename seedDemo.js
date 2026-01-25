import bcrypt from "bcrypt";
import "dotenv/config";
import db from "./db/index.js";
import { usersTable } from "./db/schema.js";
import { eq } from "drizzle-orm";

async function createDemo() {
  try {
    const demoEmail = "demo@parking.com";
    const demoPassword = "demo123";
    const demoName = "Demo User";

    // Check if demo user already exists
    const [existingDemo] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, demoEmail));

    if (existingDemo) {
      console.log("Demo user already exists ✅");
      console.log(`Email: ${demoEmail}`);
      console.log(`Password: ${demoPassword}`);
      process.exit();
    }

    // Generate bcrypt hash
    const passwordHash = await bcrypt.hash(demoPassword, 10);

    // Insert into database
    await db.insert(usersTable).values({
      name: demoName,
      email: demoEmail,
      password: passwordHash,
      role: "demo",
    });

    console.log(`Demo user created successfully ✅`);
    console.log(`Email: ${demoEmail}`);
    console.log(`Password: ${demoPassword}`);
    process.exit();
  } catch (err) {
    console.error("Error creating demo user ❌", err);
    process.exit(1);
  }
}

createDemo();
