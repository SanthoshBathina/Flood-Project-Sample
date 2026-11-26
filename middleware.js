import { NextResponse } from "next/server";

// Runs on the Edge runtime, so it verifies the session token with Web Crypto
// (same format as lib/auth.js). Full user lookup happens in the pages/routes.
const secret = () => process.env.AUTH_SECRET || "dev-only-secret-change-me";

const toB64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s) => atob(s.replace(/-/g, "+").replace(/_/g, "/"));

async function valid(token) {
  if (!token) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const good = toB64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  if (good.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return false;
  try { return JSON.parse(fromB64url(body)).exp > Date.now(); } catch { return false; }
}

export async function middleware(req) {
  if (await valid(req.cookies.get("fw_session")?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return Response.json({ error: "Please log in." }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/dashboard/:path*", "/rescue-dashboard/:path*", "/api/allocate/:path*", "/api/rescue-team/:path*"],
};
