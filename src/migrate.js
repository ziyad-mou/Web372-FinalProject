import { readFile } from "node:fs/promises";
import { pool } from "./db.js";
export async function migrate() {
  const sql = await readFile(
    new URL("../sql/schema.sql", import.meta.url),
    "utf8",
  );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(3722026)");
    await client.query(sql);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
if (process.argv[1]?.endsWith("/migrate.js")) {
  try {
    await migrate();
    console.log("Database schema ready.");
  } finally {
    await pool.end();
  }
}
