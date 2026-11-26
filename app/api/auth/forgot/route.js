import crypto from "crypto";
import { read, update } from "../../../../lib/db";
import { sendMail } from "../../../../lib/mail";

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const GENERIC = { ok: true, message: "If an account exists for that email, a reset link has been sent. It is valid for 30 minutes." };

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "Enter a valid email address." }, { status: 400 });

  const user = (await read("users")).find((u) => u.email === email);
  if (!user) return Response.json(GENERIC); // same answer either way, so emails can't be probed

  const token = crypto.randomBytes(32).toString("hex");
  const created = await update("resets", (all) => {
    const now = Date.now();
    for (let i = all.length - 1; i >= 0; i--) if (all[i].exp < now) all.splice(i, 1); // drop expired
    if (all.some((r) => r.userId === user.id && now - r.createdAt < 60000)) return false; // 1 email per minute
    all.push({ hash: sha(token), userId: user.id, createdAt: now, exp: now + 30 * 60 * 1000 });
    return true;
  });

  if (created) {
    const base = process.env.APP_URL || new URL(req.url).origin;
    try {
      await sendMail({
        to: email,
        subject: "Reset your FloodWatch password",
        text: `Hi ${user.name},\n\nUse this link to set a new password (valid for 30 minutes):\n${base}/reset-password?token=${token}\n\nIf you didn't ask for this, ignore this email.`,
      });
    } catch (e) {
      console.error("Reset email failed:", e.message);
    }
  }
  return Response.json(GENERIC);
}
