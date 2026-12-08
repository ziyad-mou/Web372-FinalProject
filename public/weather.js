// Public, keyless API fallback for shared hosting IP rate limits.
// Only destination coordinates are sent; account credentials are never included.
const cache = new Map();
export async function loadWeather(trip, request, fetcher = fetch) {
  const key = `${trip.latitude},${trip.longitude}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.data;
  let data;
  try {
    data = await request(`/trips/${trip.id}/weather`);
  } catch (error) {
    if (error.code !== "WEATHER_RATE_LIMITED") throw error;
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: trip.latitude, longitude: trip.longitude,
      current: "temperature_2m,weather_code",
      daily: "temperature_2m_max,temperature_2m_min,weather_code",
      temperature_unit: "fahrenheit", timezone: "auto", forecast_days: "7",
    });
    try {
      const response = await fetcher(url, {
        credentials: "omit", signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw Error("Provider unavailable");
      data = await response.json();
      if (!data.current || !Array.isArray(data.daily?.time)) throw Error("Invalid forecast");
    } catch {
      throw Error("Weather service is temporarily unavailable. Please try again shortly.");
    }
  }
  if (cache.size >= 100) cache.delete(cache.keys().next().value);
  cache.set(key, { data, expires: Date.now() + 10 * 60_000 });
  return data;
}
