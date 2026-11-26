import crypto from "crypto";
import { cookies } from "next/headers";
import { read } from "./db";

export const COOKIE = "fw_session";
const WEEK = 60 * 60 * 24 * 7;

function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production") throw new Error("Set AUTH_SECRET in production");
  return "dev-only-secret-change-me"; // must match middleware.js
}

// ---------- passwords (scrypt + random salt) ----------
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const test = crypto.scryptSync(password, salt, 64);
  const real = Buffer.from(hash, "hex");
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

// ---------- signed session token: base64url(payload).base64url(hmac) ----------
export function makeToken(userId) {
  const body = Buffer.from(JSON.stringify({ id: userId, exp: Date.now() + WEEK * 1000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function readToken(token) {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const good = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

export function sessionCookie(userId) {
  return { name: COOKIE, value: makeToken(userId), httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: WEEK };
}

// Returns { id, name, email, phone, role } or null. Safe to call in pages, layouts and route handlers.
export async function getUser() {
  const p = readToken(cookies().get(COOKIE)?.value);
  if (!p) return null;
  const u = (await read("users")).find((x) => x.id === p.id);
  if (!u) return null;
  const responders = (process.env.RESPONDER_EMAILS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  return { id: u.id, name: u.name, email: u.email, phone: u.phone || "", role: responders.includes(u.email) ? "responder" : "user" };
}
