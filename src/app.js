import express from "express";
import { fileURLToPath } from "node:url";
import { api } from "./routes/api.js";
import { pool } from "./db.js";
export function createApp({ fetcher = fetch } = {}) {
  const app = express();
  app.disable("x-powered-by");
  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self' https://api.open-meteo.com; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    });
    if (req.path.startsWith("/api")) res.set("Cache-Control", "no-store");
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const expected =
        process.env.APP_ORIGIN || `${req.protocol}://${req.get("host")}`;
      if (req.get("origin") && req.get("origin") !== expected)
        return res
          .status(403)
          .json({ error: "Request origin is not allowed." });
      if (!/^application\/json(?:\s*;|$)/i.test(req.get("content-type") || ""))
        return res.status(415).json({ error: "Send application/json." });
    }
    next();
  });
  app.use(express.json({ limit: "16kb" }));
  app.get("/health", async (req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  });
  app.use("/api", api(fetcher));
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "API route not found." }),
  );
  app.use(express.static(fileURLToPath(new URL("../public", import.meta.url))));
  app.use((req, res) => res.status(404).send("Page not found."));
  app.use((error, req, res, next) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error.message);
    res
      .status(status)
      .json({
        ...(error.code === "WEATHER_RATE_LIMITED" ? { code: error.code } : {}),
        error:
          status === 502
            ? "Weather service is temporarily unavailable. Please try again shortly."
            : status >= 500
              ? "Something went wrong. Please try again."
              : error.type === "entity.parse.failed"
                ? "Invalid JSON request."
                : error.message,
      });
  });
  return app;
}
