import { createHash } from "node:crypto";
import { findSession } from "../models/user.js";
export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");
export const cookieName = "roamlist_session";
export function tokenFrom(req) {
  return (req.headers.cookie || "")
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
}
export async function requireAuth(req, res, next) {
  const token = tokenFrom(req);
  req.user = token ? await findSession(hashToken(token)) : null;
  if (!req.user)
    return res.status(401).json({ error: "Please log in to continue." });
  next();
}
