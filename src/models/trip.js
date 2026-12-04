import { pool } from "../db.js";
const fields =
  "city,country,latitude,longitude,start_date,end_date,status,notes";
export async function list(user) {
  return (
    await pool.query(
      "SELECT * FROM trips WHERE user_id=$1 ORDER BY created_at DESC,id DESC",
      [user],
    )
  ).rows;
}
export async function get(id, user) {
  return (
    await pool.query("SELECT * FROM trips WHERE id=$1 AND user_id=$2", [
      id,
      user,
    ])
  ).rows[0];
}
export async function create(user, t) {
  return (
    await pool.query(
      `INSERT INTO trips(user_id,${fields}) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [user, ...fields.split(",").map((k) => t[k])],
    )
  ).rows[0];
}
export async function update(id, user, t) {
  return (
    await pool.query(
      `UPDATE trips SET ${fields
        .split(",")
        .map((k, i) => `${k}=$${i + 3}`)
        .join(",")} WHERE id=$1 AND user_id=$2 RETURNING *`,
      [id, user, ...fields.split(",").map((k) => t[k])],
    )
  ).rows[0];
}
export async function remove(id, user) {
  return (
    await pool.query(
      "DELETE FROM trips WHERE id=$1 AND user_id=$2 RETURNING id",
      [id, user],
    )
  ).rowCount;
}
