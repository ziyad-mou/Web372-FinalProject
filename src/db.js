import pg from "pg";
// Keep DATE columns as YYYY-MM-DD strings rather than shifting dates across time zones.
pg.types.setTypeParser(1082, (value) => value);
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 10000,
});
pool.on("error", (error) =>
  console.error("Idle database connection error:", error.message),
);
