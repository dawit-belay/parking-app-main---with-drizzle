import bcrypt from "bcrypt";
import "dotenv/config";
import db from "./db/index.js";
import { usersTable } from "./db/schema.js";
import { eq } from "drizzle-orm";

async function createAdmin() {
  try {
    const adminEmail = "dawit@parking.com";   
    const adminPassword = "dawit123"; 
    const adminName = "Dawit Admin";

    // Check if admin already exists
    const [existingAdmin] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, adminEmail));

    if (existingAdmin) {
      console.log("Admin already exists ✅");
      process.exit();
    }

    // Generate bcrypt hash
    const passwordHash = await bcrypt.hash(adminPassword, 10);

    // Insert into database
    await db.insert(usersTable).values({
      name: adminName,
      email: adminEmail,
      password: passwordHash,
      role: "admin",
    });

    console.log(`Admin created successfully ✅ Email: ${adminEmail}`);
    process.exit();
  } catch (err) {
    console.error("Error creating admin ❌", err);
    process.exit(1);
  }
}

createAdmin();