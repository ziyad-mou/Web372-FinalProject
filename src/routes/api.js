import { Router } from "express";
import * as auth from "../controllers/auth.js";
import * as trips from "../controllers/trips.js";
import { weatherController } from "../controllers/weather.js";
import { requireAuth } from "../middleware/auth.js";
import { tripId } from "../validation.js";
// A bounded per-process limiter; sufficient for this single-instance class project.
function limiter(max) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, value] of hits) if (value.until <= now) hits.delete(key);
    const key = req.ip;
    const hit = hits.get(key) || { count: 0, until: now + 60000 };
    hit.count++;
    hits.set(key, hit);
    if (hit.count > max) {
      res.set("Retry-After", "60");
      return res
        .status(429)
        .json({ error: "Too many requests. Please wait a minute." });
    }
    next();
  };
}
export function api(fetcher) {
  const router = Router();
  const weather = weatherController(fetcher);
  router.use("/auth", limiter(20));
  router.post("/auth/register", auth.register);
  router.post("/auth/login", auth.login);
  router.post("/auth/logout", auth.logout);
  router.get("/auth/me", requireAuth, (req, res) =>
    res.json({ user: req.user }),
  );
  router.use(requireAuth);
  router.get("/locations", limiter(40), weather.search);
  router.get("/trips", trips.list);
  router.post("/trips", trips.create);
  router.get("/trips/:id/weather", tripId, limiter(60), weather.forecast);
  router.put("/trips/:id", tripId, trips.update);
  router.delete("/trips/:id", tripId, trips.remove);
  return router;
}
