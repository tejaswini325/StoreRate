import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import pool from "./db.js";
dotenv.config();

const run = async () => {
  const name = "System Administrator";
  const email = "admin@example.com";
  const address = "Local development administrator account";
  const password = await bcrypt.hash("Admin@123", 10);
  await pool.query(
    `INSERT INTO users (name,email,address,password,role)
     VALUES ($1,$2,$3,$4,'SYSTEM_ADMIN')
     ON CONFLICT (email) DO NOTHING`,
    [name,email,address,password]
  );
  console.log("Admin ready: admin@example.com / Admin@123");
  await pool.end();
};
run().catch(e => { console.error(e); process.exit(1); });
