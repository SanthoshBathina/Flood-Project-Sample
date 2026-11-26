import { NextResponse } from "next/server";
import { read } from "../../../../lib/db";
import { verifyPassword, sessionCookie } from "../../../../lib/auth";

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "");
  const user = (await read("users")).find((u) => u.email === email);
  // Same message for unknown email and wrong password, so accounts can't be probed.
  if (!user || !verifyPassword(password, user.password)) return Response.json({ error: "Incorrect email or password." }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookie(user.id));
  return res;
}
