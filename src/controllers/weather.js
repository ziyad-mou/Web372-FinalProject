import { get } from "../models/trip.js";
import { bad } from "../validation.js";
const cache = new Map();
async function external(url, fetcher) {
  const cached = cache.get(url);
  if (cached && cached.expires > Date.now()) return cached.value;
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok)
      throw Object.assign(Error(`Provider HTTP ${response.status}`), {
        code: response.status === 429 ? "WEATHER_RATE_LIMITED" : undefined,
      });
    const value = await response.json();
    if (value.error) throw Error("Provider error");
    if (cache.size >= 200) cache.delete(cache.keys().next().value);
    cache.set(url, { value, expires: Date.now() + 10 * 60000 });
    return value;
  } catch (error) {
    console.error("Weather upstream failure", {
      host: new URL(url).hostname,
      error: error.message,
      code: error.cause?.code || error.name,
    });
    throw Object.assign(bad(
      "Weather service is temporarily unavailable. Please try again shortly.",
      502,
    ), { code: error.code });
  }
}
export function weatherController(fetcher) {
  return {
    search: async (req, res) => {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 100)
        throw bad("Enter a city name between 2 and 100 characters.");
      const data = await external(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`,
        fetcher,
      );
      res.json({
        locations: (data.results || []).map((p) => ({
          city: p.name,
          country: p.country || p.country_code || "Unknown",
          region: p.admin1 || "",
          latitude: p.latitude,
          longitude: p.longitude,
        })),
      });
    },
    forecast: async (req, res) => {
      const trip = await get(req.params.id, req.user.id);
      if (!trip) throw bad("Trip not found.", 404);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${trip.latitude}&longitude=${trip.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&temperature_unit=fahrenheit&timezone=auto&forecast_days=7`;
      res.json(await external(url, fetcher));
    },
  };
}
