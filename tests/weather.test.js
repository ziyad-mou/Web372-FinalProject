import { test } from "node:test";
import assert from "node:assert/strict";
import { loadWeather } from "../public/weather.js";

const forecast = { current: { temperature_2m: 78 }, daily: { time: ["2026-12-08"] } };
test("rate-limited server falls back without credentials and caches the forecast", async () => {
  let calls = 0;
  const trip = { id: 1, latitude: 25.77, longitude: -80.19 };
  const request = async () => { throw Object.assign(Error("limited"), { code: "WEATHER_RATE_LIMITED" }); };
  const fetcher = async (url, options) => {
    calls++;
    assert.equal(url.origin, "https://api.open-meteo.com");
    assert.equal(url.searchParams.get("latitude"), "25.77");
    assert.equal(options.credentials, "omit");
    return { ok: true, json: async () => forecast };
  };
  assert.deepEqual(await loadWeather(trip, request, fetcher), forecast);
  assert.deepEqual(await loadWeather(trip, request, fetcher), forecast);
  assert.equal(calls, 1);
});
test("authentication and other server errors never trigger a direct request", async () => {
  await assert.rejects(loadWeather({ id: 2, latitude: 10, longitude: 10 }, async () => {
    throw Error("Trip not found");
  }, () => assert.fail("No fallback expected")), /Trip not found/);
});
test("a rate-limited browser request fails honestly without retrying", async () => {
  let calls = 0;
  await assert.rejects(loadWeather({ id: 3, latitude: 20, longitude: 20 }, async () => {
    throw Object.assign(Error("limited"), { code: "WEATHER_RATE_LIMITED" });
  }, async () => { calls++; return { ok: false, status: 429 }; }), /temporarily unavailable/);
  assert.equal(calls, 1);
});
