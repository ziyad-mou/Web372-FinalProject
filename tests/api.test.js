import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
if (!process.env.TEST_DATABASE_URL)
  throw Error("Set TEST_DATABASE_URL to a dedicated test database.");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { pool } = await import("../src/db.js");
const { migrate } = await import("../src/migrate.js");
const { createApp } = await import("../src/app.js");
const suffix = Date.now();
const ids = [];
const app = createApp({
  fetcher: async (url) => ({
    ok: true,
    json: async () =>
      url.includes("geocoding")
        ? {
            results: [
              {
                name: "Miami",
                country: "United States",
                latitude: 25.77,
                longitude: -80.19,
              },
            ],
          }
        : {
            current: { temperature_2m: 78, weather_code: 0 },
            daily: {
              time: ["2026-12-03"],
              temperature_2m_max: [80],
              temperature_2m_min: [70],
              weather_code: [0],
            },
            timezone: "America/New_York",
          },
  }),
});
const alice = request.agent(app),
  bob = request.agent(app);
const trip = {
  city: "Miami",
  country: "United States",
  latitude: 25.77,
  longitude: -80.19,
  start_date: "2026-12-10",
  end_date: "2026-12-12",
  status: "planned",
  notes: "Walk along the beach.",
};
let tripId;
before(migrate);
after(async () => {
  for (const id of ids) await pool.query("DELETE FROM users WHERE id=$1", [id]);
  await pool.end();
});
test("unauthenticated users cannot read trips", async () => {
  await request(app).get("/api/trips").expect(401);
});
test("register hashes passwords and creates a persistent session", async () => {
  const res = await alice
    .post("/api/auth/register")
    .send({
      name: "Alice",
      email: `alice-${suffix}@example.com`,
      password: "test-password-123",
    })
    .expect(201);
  ids.push(res.body.user.id);
  assert.match(res.headers["set-cookie"][0], /HttpOnly/);
  const row = (
    await pool.query("SELECT password_hash FROM users WHERE id=$1", [ids[0]])
  ).rows[0];
  assert.notEqual(row.password_hash, "test-password-123");
  await alice.get("/api/auth/me").expect(200);
});
test("duplicate email and wrong password return correct errors", async () => {
  await request(app)
    .post("/api/auth/register")
    .send({
      name: "Alice",
      email: `alice-${suffix}@example.com`,
      password: "test-password-123",
    })
    .expect(409);
  await request(app)
    .post("/api/auth/login")
    .send({ email: `alice-${suffix}@example.com`, password: "wrong-password" })
    .expect(401);
});
test("POST creates a trip, GET reads it from PostgreSQL", async () => {
  const res = await alice.post("/api/trips").send(trip).expect(201);
  tripId = res.body.trip.id;
  const list = await alice.get("/api/trips").expect(200);
  assert.equal(list.body.trips[0].city, "Miami");
  assert.equal(list.body.trips[0].start_date, "2026-12-10");
  assert.equal(
    (await pool.query("SELECT city FROM trips WHERE id=$1", [tripId])).rows[0]
      .city,
    "Miami",
  );
});
test("PUT changes a saved trip", async () => {
  const res = await alice
    .put(`/api/trips/${tripId}`)
    .send({ ...trip, status: "visited", notes: "Great trip!" })
    .expect(200);
  assert.equal(res.body.trip.status, "visited");
});
test("invalid dates, coordinates, and status are rejected", async () => {
  for (const patch of [
    { end_date: "2026-12-01" },
    { start_date: "2026-02-30" },
    { latitude: 100 },
    { longitude: null },
    { status: "invalid" },
  ])
    await alice
      .post("/api/trips")
      .send({ ...trip, ...patch })
      .expect(400);
});
test("users cannot read, edit, delete, or check weather for another user’s trip", async () => {
  const res = await bob
    .post("/api/auth/register")
    .send({
      name: "Bob",
      email: `bob-${suffix}@example.com`,
      password: "test-password-123",
    })
    .expect(201);
  ids.push(res.body.user.id);
  assert.deepEqual((await bob.get("/api/trips")).body.trips, []);
  await bob.put(`/api/trips/${tripId}`).send(trip).expect(404);
  await bob
    .delete(`/api/trips/${tripId}`)
    .set("Content-Type", "application/json")
    .expect(404);
  await bob.get(`/api/trips/${tripId}/weather`).expect(404);
});
test("city search and weather use external API responses", async () => {
  assert.equal(
    (await alice.get("/api/locations?q=Miami").expect(200)).body.locations[0]
      .city,
    "Miami",
  );
  assert.equal(
    (await alice.get(`/api/trips/${tripId}/weather`).expect(200)).body.current
      .temperature_2m,
    78,
  );
});
test("cross-origin mutation, bad JSON, unknown routes, invalid IDs fail safely", async () => {
  await alice
    .post("/api/trips")
    .set("Origin", "https://evil.example")
    .send(trip)
    .expect(403);
  await alice
    .post("/api/trips")
    .set("Content-Type", "application/json")
    .send("{bad")
    .expect(400);
  await alice.get("/api/no-such-route").expect(404);
  await alice.put("/api/trips/nope").send(trip).expect(400);
});
test("external API outage returns 502 instead of fake weather", async () => {
  const unavailable = createApp({
    fetcher: async () => {
      throw Error("offline");
    },
  });
  const session = await request(unavailable)
    .post("/api/auth/login")
    .send({
      email: `alice-${suffix}@example.com`,
      password: "test-password-123",
    });
  await request(unavailable)
    .get("/api/locations?q=UniqueOutageCity")
    .set("Cookie", session.headers["set-cookie"])
    .expect(502);
});
test("provider rate limits return a specific fallback code and allow the forecast host", async () => {
  const limited = createApp({ fetcher: async () => ({ ok: false, status: 429 }) });
  const session = await request(limited).post("/api/auth/login").send({
    email: `alice-${suffix}@example.com`, password: "test-password-123",
  });
  const response = await request(limited).get("/api/locations?q=RateLimitTestCity")
    .set("Cookie", session.headers["set-cookie"]).expect(502);
  assert.equal(response.body.code, "WEATHER_RATE_LIMITED");
  assert.match(response.headers["content-security-policy"], /connect-src 'self' https:\/\/api.open-meteo.com;/);
});
test("DELETE removes a trip and repeated deletion returns 404", async () => {
  await alice
    .delete(`/api/trips/${tripId}`)
    .set("Content-Type", "application/json")
    .expect(204);
  await alice
    .delete(`/api/trips/${tripId}`)
    .set("Content-Type", "application/json")
    .expect(404);
  assert.equal((await alice.get("/api/trips")).body.trips.length, 0);
});
test("logout revokes the server-side session; login restores access", async () => {
  await alice.post("/api/auth/logout").send({}).expect(204);
  await alice.get("/api/trips").expect(401);
  await alice
    .post("/api/auth/login")
    .send({
      email: `alice-${suffix}@example.com`,
      password: "test-password-123",
    })
    .expect(200);
  await alice.get("/api/trips").expect(200);
});
