export function bad(message, status = 400) {
  return Object.assign(new Error(message), { status });
}
function date(value) {
  if (value === "" || value === null || value === undefined) return null;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw bad("Use a valid date in YYYY-MM-DD format.");
  return value;
}
export function validateTrip(body) {
  const t = {};
  for (const key of ["city", "country"]) {
    if (
      typeof body[key] !== "string" ||
      !body[key].trim() ||
      body[key].trim().length > 120
    )
      throw bad(`Provide a ${key} of 1–120 characters.`);
    t[key] = body[key].trim();
  }
  for (const [key, limit] of [
    ["latitude", 90],
    ["longitude", 180],
  ]) {
    if (
      typeof body[key] !== "number" ||
      !Number.isFinite(body[key]) ||
      Math.abs(body[key]) > limit
    )
      throw bad("Select a valid destination from city search.");
    t[key] = body[key];
  }
  t.start_date = date(body.start_date);
  t.end_date = date(body.end_date);
  if (t.end_date && (!t.start_date || t.end_date < t.start_date))
    throw bad("End date must be on or after the start date.");
  t.status = body.status ?? "wishlist";
  if (!["wishlist", "planned", "visited"].includes(t.status))
    throw bad("Choose a valid trip status.");
  t.notes = body.notes ?? "";
  if (typeof t.notes !== "string" || t.notes.length > 2000)
    throw bad("Notes must be no more than 2,000 characters.");
  return t;
}
export function tripId(req, res, next) {
  if (
    !/^[1-9]\d{0,9}$/.test(req.params.id) ||
    Number(req.params.id) > 2147483647
  )
    throw bad("Invalid trip ID.");
  next();
}
