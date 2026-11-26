"use client";
import { useState } from "react";
import Link from "next/link";

export default function ResetForm({ token }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setError(d.error || "Something went wrong. Try again.");
      else setDone(true);
    } catch { setError("Could not reach the server."); }
    setBusy(false);
  };

  if (!token) return (
    <section className="panel auth">
      <h1>Link not valid</h1>
      <p className="muted">This reset link is missing its token. <Link href="/forgot-password">Request a new one</Link>.</p>
    </section>
  );

  if (done) return (
    <section className="panel auth">
      <h1>Password updated</h1>
      <p className="muted">You can now log in with your new password.</p>
      <Link href="/login" className="btn">Log in</Link>
    </section>
  );

  return (
    <section className="panel auth">
      <h1>Set a new password</h1>
      <form onSubmit={submit} className="stack">
        <label className="field">New password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" required />
        </label>
        <label className="field">Confirm new password
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} autoComplete="new-password" required />
        </label>
        {error && <p className="error" role="alert">{error} {error.includes("expired") && <Link href="/forgot-password">Get a new link</Link>}</p>}
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Update password"}</button>
      </form>
    </section>
  );
}
