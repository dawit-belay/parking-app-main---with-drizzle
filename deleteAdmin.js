import "dotenv/config";
import db from "./db/index.js";
import { usersTable } from "./db/schema.js";
import { eq } from "drizzle-orm";

async function deleteAdmin() {
  try {
    const adminEmail = 'admin@parking.com'; // change as needed

    const deleted = await db.delete(usersTable).where(eq(usersTable.email, adminEmail));
    
    console.log(`Deleted admin with email: ${adminEmail}`);
    process.exit();
  } catch (err) {
    console.error('Error deleting admin ❌', err);
    process.exit(1);
  }
}

deleteAdmin();
