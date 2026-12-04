import { pool } from "../db.js";
export async function byEmail(email) {
  return (await pool.query("SELECT * FROM users WHERE email=$1", [email]))
    .rows[0];
}
export async function create(name, email, hash) {
  return (
    await pool.query(
      "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email",
      [name, email, hash],
    )
  ).rows[0];
}
export async function saveSession(hash, id) {
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  await pool.query(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+ interval '7 days')",
    [hash, id],
  );
}
export async function findSession(hash) {
  return (
    await pool.query(
      "SELECT u.id,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=$1 AND expires_at>now()",
      [hash],
    )
  ).rows[0];
}
export async function deleteSession(hash) {
  await pool.query("DELETE FROM sessions WHERE token_hash=$1", [hash]);
}
