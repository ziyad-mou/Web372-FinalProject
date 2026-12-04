import { randomBytes, scrypt as rawScrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import * as users from "../models/user.js";
import { cookieName, hashToken, tokenFrom } from "../middleware/auth.js";
import { bad } from "../validation.js";
const scrypt = promisify(rawScrypt);
const options = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 86400000,
});
async function session(req, res, user) {
  const previous = tokenFrom(req);
  if (previous) await users.deleteSession(hashToken(previous));
  const token = randomBytes(32).toString("hex");
  await users.saveSession(hashToken(token), user.id);
  res.cookie(cookieName, token, options());
  return { id: user.id, name: user.name, email: user.email };
}
function credentials(body) {
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw bad("Enter a valid email address.");
  if (
    typeof body.password !== "string" ||
    body.password.length < 8 ||
    body.password.length > 128
  )
    throw bad("Use a password between 8 and 128 characters.");
  return { email, password: body.password };
}
export async function register(req, res) {
  const { email, password } = credentials(req.body);
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 60)
    throw bad("Enter your name (up to 60 characters).");
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)).toString("hex");
  try {
    const user = await users.create(name, email, `${salt}:${hash}`);
    res.status(201).json({ user: await session(req, res, user) });
  } catch (error) {
    if (error.code === "23505")
      throw bad(
        "An account with this email already exists. Please log in.",
        409,
      );
    throw error;
  }
}
export async function login(req, res) {
  const { email, password } = credentials(req.body);
  const user = await users.byEmail(email);
  const [salt, expected] = (
    user?.password_hash || `${"0".repeat(32)}:${"0".repeat(128)}`
  ).split(":");
  const actual = await scrypt(password, salt, 64);
  if (!user || !timingSafeEqual(actual, Buffer.from(expected, "hex")))
    throw bad("Email or password is incorrect.", 401);
  res.json({ user: await session(req, res, user) });
}
export async function logout(req, res) {
  const token = tokenFrom(req);
  if (token) await users.deleteSession(hashToken(token));
  res.clearCookie(cookieName, { ...options(), maxAge: undefined });
  res.status(204).end();
}
