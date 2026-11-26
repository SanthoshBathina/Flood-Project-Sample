import { NextResponse } from "next/server";
import crypto from "crypto";
import { update } from "../../../../lib/db";
import { hashPassword, sessionCookie } from "../../../../lib/auth";

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim().slice(0, 60);
  const email = String(b.email || "").trim().toLowerCase();
  const phone = String(b.phone || "").replace(/[^\d+]/g, "").slice(0, 15);
  const password = String(b.password || "");

  if (name.length < 2) return Response.json({ error: "Enter your full name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  if (phone.length < 7) return Response.json({ error: "Enter a phone number rescuers can call." }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Password must be at least 8 characters." }, { status: 400 });

  const user = await update("users", (users) => {
    if (users.some((u) => u.email === email)) return null;
    const u = { id: crypto.randomUUID(), name, email, phone, password: hashPassword(password), createdAt: new Date().toISOString() };
    users.push(u);
    return u;
  });
  if (!user) return Response.json({ error: "An account with this email already exists." }, { status: 409 });

  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookie(user.id));
  return res;
}
