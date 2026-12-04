import { createApp } from "./app.js";
import { migrate } from "./migrate.js";
import { pool } from "./db.js";
if (!process.env.DATABASE_URL)
  throw Error("Set DATABASE_URL in .env. See README.md.");
await migrate();
const server = createApp().listen(process.env.PORT || 3000, "0.0.0.0", () =>
  console.log(
    `RoamList is ready at http://localhost:${process.env.PORT || 3000}`,
  ),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () =>
    server.close(async () => {
      await pool.end();
      process.exit(0);
    }),
  );
