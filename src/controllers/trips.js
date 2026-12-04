import * as trips from "../models/trip.js";
import { bad, validateTrip } from "../validation.js";
export async function list(req, res) {
  res.json({ trips: await trips.list(req.user.id) });
}
export async function create(req, res) {
  res
    .status(201)
    .json({ trip: await trips.create(req.user.id, validateTrip(req.body)) });
}
export async function update(req, res) {
  const trip = await trips.update(
    req.params.id,
    req.user.id,
    validateTrip(req.body),
  );
  if (!trip) throw bad("Trip not found.", 404);
  res.json({ trip });
}
export async function remove(req, res) {
  if (!(await trips.remove(req.params.id, req.user.id)))
    throw bad("Trip not found.", 404);
  res.status(204).end();
}
