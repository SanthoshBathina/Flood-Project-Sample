import crypto from "crypto";
import { update } from "../../../../lib/db";
import { hashPassword } from "../../../../lib/auth";

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const token = String(b.token || "");
  const password = String(b.password || "");
  if (password.length < 8) return Response.json({ error: "Password must be at least 8 characters." }, { status: 400 });

  const hash = sha(token);
  const userId = await update("resets", (all) => {
    const i = all.findIndex((r) => r.hash === hash && r.exp > Date.now());
    if (i === -1) return null;
    const id = all[i].userId;
    for (let j = all.length - 1; j >= 0; j--) if (all[j].userId === id) all.splice(j, 1); // single use; clears older links too
    return id;
  });
  if (!userId) return Response.json({ error: "This reset link is invalid or has expired. Request a new one." }, { status: 400 });

  await update("users", (users) => {
    const u = users.find((x) => x.id === userId);
    if (u) u.password = hashPassword(password);
  });
  return Response.json({ ok: true });
}
